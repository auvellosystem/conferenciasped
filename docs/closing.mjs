const fields=['Valor contábil','Base','Crédito','Isentas','Outras']
const empty=()=>[0,0,0,0,0]
const add=(a,b)=>a.map((v,i)=>v+b[i])
const total=m=>[...m.values()].reduce(add,empty())
const put=(m,k,row)=>m.set(k,add(m.get(k)||empty(),row))
const check=(b,t)=>{if(!b)throw Error(t)}
const compare=(a,b,label)=>a.forEach((v,i)=>check(v===b[i],label+' · '+fields[i]+' diverge em R$ '+((v-b[i])/100).toFixed(2).replace('.',',')))
export function monthly(pages){
 const rows=[]
 for(const page of pages){
  const groups=[]
  for(const t of [...page].sort((a,b)=>a[2]-b[2])){
   if(!groups.length||t[2]-groups.at(-1)[0][2]>1.8)groups.push([])
   groups.at(-1).push(t)
  }
  for(const g of groups)rows.push(g.sort((a,b)=>a[1]-b[1]).map(t=>t[0].trim()).join(' ').replace(/\s+/g,' '))
 }
 const start=rows.findIndex(s=>/RESUMO MENSAL.*C.DIGO FISCAL/i.test(s))
 if(start<0)return null
 const map=new Map()
 let grand
 const numbers=s=>[...s.matchAll(/(?:\d+\.)*\d+,\d{2}/g)].map(x=>Number(x[0].replace(/[.,]/g,'')))
 for(let i=start;i<rows.length;i++){
  const s=rows[i],k=s.match(/^([123]\d{3})\s*-/)?.[1]
  if(/TOTAL GERAL/i.test(s)){grand=numbers(s);break}
  if(!k)continue
  const a=numbers(s),b=numbers(rows[i+1]||''),c=numbers(rows[i+2]||'')
  check(!map.has(k)&&a.length===5&&b.length===2&&c.length===2&&/\s1\s/.test(s)&&/^2\s/.test(rows[i+1])&&/^3\s/.test(rows[i+2]),'Resumo mensal ilegível no CFOP '+k)
  map.set(k,[a[0],a[1],a[2],b[0],c[0]])
 }
 const sum=total(map)
 check(map.size&&grand?.length===5&&grand[0]===sum[0]&&grand[1]===sum[1]+sum[3]+sum[4]&&grand[2]===sum[2],'Confira o Total Geral e a leitura do resumo mensal.')
 return map
}
// Projeta apenas as atribuições constantes que o módulo gera. Nenhum SQL é executado no navegador.
export function closing(snapshot,report,lines,pages,money,fmt,projectedItems){
 const summary=monthly(pages),docs=new Map(),items=new Map(),raw=new Map(),groups=new Map()
 const rowId=r=>r.COD_DOC+'/'+r.COD_DOCIT
 for(const r of snapshot.data){
  raw.set(rowId(r),r)
  items.set(rowId(r),{...r})
  docs.set(r.COD_DOC,{...r})
 }
 for(const s of [...report.items,...report.headers]){
  const m=s.match(/^UPDATE (DOCIT|DOC) SET (.+?) WHERE COD_DOC = (\d+)(?: AND COD_DOCIT = (\d+))? AND /)
  check(m,'Formato SQL desconhecido. Confira a versão do gerador.')
  const row=m[1]==='DOC'?docs.get(m[3]):items.get(m[3]+'/'+m[4])
  check(row,'Documento ausente na projeção.')
  for(const set of m[2].split(', ')){
   const a=set.match(/^([A-Z_0-9]+) = ('\d+'|\d+(?:\.\d+)?)$/)
   check(a&&Object.hasOwn(row,a[1]),'Campo inválido na projeção.')
   row[a[1]]=a[2].replaceAll("'","")
  }
 }
 const links=[...snapshot.result.good,...snapshot.result.attention]
 for(const {r,p} of links)if(p){
  if(!groups.has(p))groups.set(p,[])
  groups.get(p).push(rowId(r))
 }
 const forecast=new Map(),heads=new Map(),seen=new Set()
 const vals=(r,s)=>['BCICMSE','ICMSE','ISENTO','OUTROS'].map(k=>money(r[k+'_'+s])??0)
 for(const p of lines){
  const ids=groups.get(p)
  const label='NF '+p.num+' · CFOP '+p.cf
  check(ids?.length,label+' sem vínculo completo.')
  const orig=ids.map(id=>raw.get(id))
  const gross=orig.reduce((n,r)=>n+r.n.TOTAL_DOCIT,0)
  const withIPI=orig.reduce((n,r)=>n+(r.n.IPI_DOCIT||0),gross)
  const net=orig.reduce((n,r)=>n-(money(r.ICMSDESO_DOCIT)||0),withIPI)
  check([gross,withIPI,net].includes(p.op),label+' · operação não confere.')
  let projected=[p.op,0,0,0,0]
  for(const id of ids){
   const r=items.get(id)
   check(!seen.has(id)&&r.CFOP_DOCIT===p.cf,label+' · item repetido ou CFOP divergente.')
   seen.add(id)
   const v=[0,...vals(r,'DOCIT')]
   projectedItems?.set(id,v)
   projected=add(projected,v);put(heads,r.COD_DOC,v)
  }
  compare(projected,[p.op,p.bc,p.tax,p.ex,p.other],label)
  put(forecast,p.cf,projected)
 }
 for(const [id,v] of heads)compare([0,...vals(docs.get(id),'DOC')],v,'DOC '+id)
 if(summary){
  check(summary.size===forecast.size,'Lista de CFOPs diferente do resumo.')
  for(const [k,row] of forecast){
   check(summary.has(k),'CFOP '+k+' ausente no resumo.')
   compare(row,summary.get(k),'CFOP '+k)
  }
 }
 const sum=total(forecast)
 return (summary?forecast.size+' CFOPs conferem com o resumo mensal.':'Sem resumo mensal reconhecido. Projeção conferida apenas com as linhas do PDF.')+' '+heads.size+' notas · '+seen.size+' itens. '+fields.map((k,i)=>k+' R$ '+fmt(sum[i])).join(' · ')+'. Valores projetados antes da execução.'
}
