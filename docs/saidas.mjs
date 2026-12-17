export const labels=['Número','Valor contábil','Contab','Fis','Base de cálculo','Alíq.','Imposto debitado','Isentas ou não tributadas','Outras']
export const targets=['NUM_DOC','TOTAL_DOCIT','Código contábil','CFOP_DOCIT','Base ICMS','Alíquota ICMS','Débito ICMS','ISENTO_DOCIT','OUTROS_DOCIT']
export const palette=['#687383','#087e83','#da2335','#ee7900','#18934a','#245ddf','#db349a','#9964cc','#976120']
export const defaults=[104,201,239,261,318,354,394,452,506].map(x=>x/595.32)
const cent=s=>/^(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}$/.test(s)?Number(s.replace(/[.,]/g,'')):NaN
export function saidas(parts,w,page){
 const text=parts.map(x=>x[0]).join(' ')
 const cnpj=text.match(/CNPJ\s*:\s*([\d.\/-]+)/i)?.[1].replace(/\D/g,'')||''
 const period=text.match(/(\d\d)\/(\d\d)\/(\d{4})\s+a\s+\d\d\/\d\d\/\d{4}/)
 const rows=[]
 for(const [s,x,y,width] of parts.sort((a,b)=>a[2]-b[2])){
  let r=rows.at(-1)
  if(!r||Math.abs(r.y-y)>1.6){r={y,t:[],cnpj,page,month:period?.[2],year:period?.[3]};rows.push(r)}
  for(const m of s.matchAll(/\S+/g))r.t.push({a:(x+m.index*width/s.length)/w,b:(x+(m.index+m[0].length)*width/s.length)/w,v:m[0]})
 }
 let docs=[],grand
 for(const r of rows){
  r.t.sort((a,b)=>a.a-b.a)
  const words=r.t.map(t=>t.v),line=words.join(' ')
  if(/^TOTAL GERAL\b/i.test(line)&&words.includes('ICMS'))grand=words.map(cent).filter(Number.isFinite).slice(0,5)
  if(/^(CT-?e|NF-?e)$/i.test(words[0]))docs.push(r)
  if(/\bcancelad[ao]\b/i.test(line)&&docs.length&&r.y-docs.at(-1).y<13)docs.at(-1).cancel=true
 }
 return {docs,grand}
}
export function decode(rows,marks,grand){
 const ok=[],bad=[],cancelled=[]
 for(const {t,page,cnpj,month,year,cancel} of rows){
  const a=t.map(x=>x.v),[kind,serie,num,day,uf,value]=a
  const at=a.indexOf('ICMS'),cf=a[at-1],contab=at===8?a[6]:''
  const [bc,pct,tax,ex,other]=a.slice(at+1,at+6).map(cent),op=cent(value)
  const indexes=[2,5,at===8?6:null,at-1,at+1,at+2,at+3,at+4,at+5]
  const aligned=indexes.every((idx,k)=>{
   if(idx==null)return marks[k]>t[5]?.b&&marks[k]<t[6]?.a
   const token=t[idx]
   return token&&Math.max(token.a-marks[k],marks[k]-token.b,0)<[.04,.046,.018,.016,.046,.019,.045,.055,.05][k]
  })
  if(!aligned||!marks.every((x,i)=>x!=null&&(!i||x>marks[i-1]))||![7,8].includes(at)||!/^\d{1,3}$/.test(serie)||!/^\d{1,9}$/.test(num)||!/^\d{2}$/.test(day)||!month||!year||+day<1||+day>new Date(+year,+month,0).getDate()||!/^\d{14}$/.test(cnpj)||!/^\d{4}$/.test(cf)||![op,bc,pct,tax,ex,other].every(Number.isSafeInteger)||pct>10000){
   bad.push('pág. '+page+' • '+(num||'sem número'));continue
  }
  const doc={type:/^CT/i.test(kind)?'CT-e':'NF-e',serie,num,cnpj,dt:year+'-'+month+'-'+day,uf,op,cf,contab,bc,pct,tax,ex,other,page}
  ;(cancel?cancelled:ok).push(doc)
 }
 const totals=['op','bc','tax','ex','other'].map(k=>ok.reduce((s,r)=>s+r[k],0))
 if(!bad.length&&grand&&(grand.length!==5||totals.some((v,i)=>grand[i]!==v)))bad.push('Soma dos documentos ativos diferente do Total Geral. Confira as páginas e os cancelamentos.')
 return {ok,bad,cancelled,totals}
}

export function detectReport(parts){
 const text=parts.map(x=>x[0]).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ')
 const title=text.match(/REGISTRO DE (SAIDAS|ENTRADAS)\b/)
 const range=text.match(/\b\d{2}\/(\d{2})\/(\d{4})\s+A\s+\d{2}\/(\d{2})\/(\d{4})\b/)
 const mov=title?title[1]==='SAIDAS'?'S':'E':null
 return {mov,period:mov&&range&&range[1]===range[3]&&range[2]===range[4]&&+range[1]>=1&&+range[1]<=12?range[2]+'-'+range[1]:null}
}
