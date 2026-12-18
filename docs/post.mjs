import {monthly} from './closing.mjs?v=210'
const must=(b,s)=>{if(!b)throw Error(s)}
const zero=()=>[0,0,0,0,0]
const add=(a,b)=>a.map((n,i)=>n+b[i])
const sum=rows=>Array.from(rows).reduce(add,zero())
const push=(m,k,v)=>m.set(k,add(m.get(k)||zero(),v))
const group=(rows,key)=>{
 const m=new Map()
 for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}
 return m
}
const code=p=>[+p.num,+p.serie,p.cnpj,p.type==='CT-e'?'57':'55'].join('/')
const identity=r=>[+r.num,+r.key.slice(22,25),r.key.slice(6,20),r.key.slice(20,22)].join('/')
const pdfVal=p=>[p.op,p.bc,p.tax,p.ex,p.other]
const day=v=>v?.slice(0,10).replace(/^(\d\d)[./-](\d\d)[./-](\d{4})$/,'$3-$2-$1')
export function queryFor(s){
 const at=s.indexOf(' FROM DOCIT I JOIN DOC D ')
 must(at>0,'Gere novamente o SELECT.')
 const from=s.slice(at)+" AND D.CANC_DOC = 'N' AND I.CANC_DOCIT = 'N'"
 return s.slice(0,at)+', (SELECT COUNT(*)'+from.replace(/\bI\b/g,'IX').replace(/\bD\b/g,'DX')+') AS LOTE_ITENS'+from+' ORDER BY D.COD_DOC, I.COD_DOCIT;'
}
export function audit(raw,ctx,file,review){
 const {period,movement,company}=ctx,entry=movement==='E'
 must(raw.trim(),'Cole o resultado do SELECT de conferência.')
 must(file?.ok?.length,'Selecione o PDF da contabilidade.')
 const pdf=file.ok
 must(pdf.every(p=>p.dt.slice(0,7)===period),'Competência do PDF diferente da consulta.')
 const {data,ignored,outside}=review.parse(raw,company,period,movement)
 must(!ignored&&!outside,'O resultado contém cancelamentos ou outra competência. Use a consulta desta seção.')
 const docs=group(data,r=>r.COD_DOC),ref=group(pdf,code),seen=new Set()
 const fields=['Valor contábil','Base ICMS',entry?'Crédito ICMS':'Débito ICMS','Isentas','Outras']
 const cf=new Map(),expected=new Map(),issues=[],extra=[]
 const num=(r,k)=>{
  must(Object.hasOwn(r,k),'Falta '+k+'. Copie o SELECT desta seção.')
  const n=review.money(r[k])
  must(!Number.isNaN(n),'Valor inválido em '+k+' no documento '+r.num)
  return n??0
 }
 const label=r=>'NF '+r.num+' · DOC '+r.COD_DOC
 const diff=(id,key,a,b)=>{if(a!==b)issues.push([id,key,review.fmt(a),review.fmt(b),review.fmt(a-b)])}
 const check=(id,a,b,start=0)=>{for(let j=start;j<5;j++)diff(id,fields[j],a[j],b[j])}
 const flag=(id,desc)=>issues.push([id,desc,'—','—','—'])
 const head=entry?['BCICMSE_DOC','ICMSE_DOC','ISENTO_DOC','OUTROS_DOC']:['BCICMS_DOC','ICMS_DOC','ISENTO_DOC','OUTROS_DOC']
 const base=entry?'BCICMSE_DOCIT':'BCICMS_DOCIT',tax=entry?'ICMSE_DOCIT':'ICMS_DOCIT'
 const val=r=>['TOTAL_DOCIT',base,tax,'ISENTO_DOCIT','OUTROS_DOCIT'].map(k=>num(r,k))
 for(const p of pdf)push(expected,p.cf,pdfVal(p))
 let matched=0,items=0,grouped=0
 const unique=new Set()
 for(const [id,rs] of docs){
  const h=rs[0],name=label(h)
  for(const r of rs){
   must(+r.LOTE_ITENS===data.length,'A consulta indica '+(r.LOTE_ITENS||'total desconhecido')+' itens e a grade contém '+data.length+'. Copie todas as linhas com os títulos.')
   must(r.CANC_DOC==='N'&&r.CANC_DOCIT==='N'&&r.NF_MOVIMENTO===movement&&+r.NF_EMPRESA===+company&&+r.NF_ITENS===rs.length&&r.num===h.num&&r.key===h.key&&day(r.NF_EMISSAO)?.slice(0,7)===period&&day(r.NF_EMISSAO)===day(h.NF_EMISSAO),name+' · resultado inconsistente ou incompleto. '+(r.issue||''))
  }
  if(entry&&rs.every(r=>['1933','2933'].includes(r.CFOP_DOCIT))&&!pdf.some(p=>+p.num===+h.num)){
   extra.push([h.num,id,[...new Set(rs.map(r=>r.CFOP_DOCIT))].join(', '),rs.length,'Serviço fora do relatório de ICMS · valores mantidos'])
   continue
  }
  if(!h.key){extra.push([h.num,id,'Sem chave',rs.length,'Sem vínculo']);if(pdf.some(p=>+p.num===+h.num))flag(name,'Sem chave para confirmar o vínculo');continue}
  must(rs.every(r=>!r.issue),name+' · dados fiscais inválidos.')
  const k=identity(h)
  must(!unique.has(k),'Documento repetido na consulta · '+name)
  unique.add(k)
  if(!ref.has(k)){extra.push([h.num,id,[...new Set(rs.map(r=>r.CFOP_DOCIT))].join(', '),rs.length,'Sem correspondência no PDF']);continue}
  seen.add(k);matched++;items+=rs.length
  const entries=ref.get(k)
  if(entries.some(p=>p.dt!==day(h.NF_EMISSAO)))flag(name,'Data diferente do PDF')
  if(!entry&&h.key.slice(20,22)==='57'){
   const ident='CT-e '+h.num+' · DOC '+id
   const ct=review.compare(rs,entries)
   for(const x of ct.attention){
    if(x.why)flag(ident,x.why)
    for(const f of x.changes)issues.push([ident,f.column,f.from,f.to,'—'])
   }
   const row=['TOTALG_DOC','BCAUTO_DOC','ICMSAUTO_DOC','ISENTO_DOC','OUTROS_DOC'].map(t=>num(h,t))
   if(['40','41'].includes(h.CSTICMS_DOC?.padStart(2,'0'))&&row.slice(1).every(v=>v===0)&&num(h,'ALIQAUTO_DOC')===0)row[3]=row[0]
   push(cf,h.CFOPS_DOC,row)
   continue
  }
  must(rs.every(r=>head.every(col=>r[col]===h[col])),name+' · cabeçalhos inconsistentes.')
  if(entry&&ctx.expected)for(const r of rs){
   const target=ctx.expected.get(r.COD_DOC+'/'+r.COD_DOCIT)
   if(target&&target.key===r.key)check(name+' · item '+r.COD_DOCIT+' × lote',val(r),target.vals,1)
  }
  check(name+' · DOC × itens',[0,...head.map(col=>num(h,col))],sum(rs.map(val)),1)
  const sg=group(rs,r=>r.CFOP_DOCIT),pg=group(entries,p=>p.cf)
  for(const key of new Set([...sg.keys(),...pg.keys()])){
   const a=sg.get(key)||[],b=pg.get(key)||[],title=name+' · '+key
   const current=sum(a.map(val)),want=sum(b.map(pdfVal))
   if(!a.length||!b.length)flag(title,a.length?'CFOP ausente no PDF':'CFOP ausente no sistema')
   if(a.length>1&&a.length>b.length)grouped++
   const ipi=current[0]+a.reduce((s,r)=>s+num(r,'IPI_DOCIT'),0)
   const net=entry?ipi-a.reduce((s,r)=>s+num(r,'ICMSDESO_DOCIT'),0):ipi
   if(current[0]!==want[0]&&(ipi===want[0]||net===want[0]))current[0]=want[0]
   if(a.length)push(cf,key,current)
   check(title,current,want)
   if(b.length===1){
    for(const r of a){
     if((a.length===1||r.n.BCICMSE_DOCIT>0||!b[0].bc)&&(r.n.ALIQICMSE_DOCIT??0)!==b[0].pct)diff(title+' · item '+r.COD_DOCIT,'Alíquota (%)',r.n.ALIQICMSE_DOCIT??0,b[0].pct)
     if(entry&&ctx.cst&&b[0].contab&&r.CSTICMSE_DOCIT?.padStart(3,'0')!==b[0].contab)flag(title+' · item '+r.COD_DOCIT,'Contab e CST diferentes')
    }
   }else if(b.length>1&&a.length){
    const detail=review.compare(a,b,{cst:entry&&ctx.cst})
    if(detail.missing.length||detail.attention.some(x=>!x.p||x.changes.length))flag(title,'Lançamentos individuais divergentes ou ambíguos')
   }
  }
 }
 for(const [k,ps] of ref)if(!seen.has(k))flag(ps[0].type+' '+ps[0].num+' · série '+ps[0].serie,'Documento do PDF ausente no sistema')
 const summary=entry?monthly(file.pages):null
 const target=summary||expected
 if(summary)for(const key of new Set([...summary.keys(),...expected.keys()])){
  if(!summary.has(key)||!expected.has(key))flag(key,'CFOP ausente no detalhe ou resumo')
  check(key+' · detalhe × resumo',expected.get(key)||zero(),summary.get(key)||zero())
 }
 if(!entry&&file.grand)check('Saídas × Total Geral',sum(expected.values()),file.grand)
 const rows=(a,b,title)=>fields.map((field,j)=>[title,field,review.fmt(a[j]),review.fmt(b[j]),review.fmt(a[j]-b[j])])
 const totals=rows(sum(cf.values()),sum(target.values()),'Total')
 const byCF=[...new Set([...target.keys(),...cf.keys()])].sort().flatMap(k=>rows(cf.get(k)||zero(),target.get(k)||zero(),k))
 const full=entry?!!summary:!!file.grand
 return {totals,byCF,issues,extra,matched,items,grouped,full,pass:!issues.length&&!byCF.some(row=>row[4]!==review.fmt(0))}
}
const companyOf=pages=>pages?.[0]?.map(t=>t[0]).join(' ').match(/CNPJ\s*:\s*([\d./-]+)/i)?.[1].replace(/\D/g,'')
export async function readReport(file,ctx,modules){
 const lib=await import('./pdf.min.mjs?v=nov2')
 lib.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs?v=nov2',import.meta.url).href
 const pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise
 const pages=[],rows=[],entry=ctx.movement==='E'
 let grand,identified=false
 try{
  for(let i=1;i<=pdf.numPages;i++){
   const p=await pdf.getPage(i),v=p.getViewport({scale:1}),text=await p.getTextContent()
   const parts=text.items.filter(x=>x.str?.trim()).map(x=>[x.str,...v.convertToViewportPoint(...x.transform.slice(4)),x.width])
   pages.push(parts.slice())
   const info=modules.saidas.detectReport(parts)
   if(info.mov){identified=true;must(info.mov===ctx.movement,'Movimento diferente do selecionado.')}
   if(info.period)must(info.period===ctx.period,'Competência diferente da selecionada.')
   if(entry)rows.push(...modules.extract.lines(parts,v.width,i))
   else{const r=modules.saidas.saidas(parts,v.width,i);rows.push(...r.docs);if(r.grand)grand=r.grand}
  }
 }finally{await pdf.destroy()}
 must(identified&&rows.length,'Relatório não reconhecido. Use o PDF completo com texto selecionável.')
 const defaults=entry?[114,287,305,319,350,378,410].map(x=>x/595.32):modules.saidas.defaults
 const read=m=>entry?modules.extract.extract(rows,m,true):modules.saidas.decode(rows,m,grand)
 let result=read(defaults)
 if(result.bad.length&&ctx.marks.length===defaults.length&&ctx.marks.every(Number.isFinite))result=read(ctx.marks)
 must(!result.bad.length&&result.ok.length,'Leitura incompleta. Marque as colunas na Conferência Item a Item e reutilize o PDF.')
 must(result.ok.every(p=>p.dt.slice(0,7)===ctx.period),'Período incorreto no PDF.')
 const before=companyOf(ctx.original?.pages),after=companyOf(pages)
 must(!before||!after||before===after,'CNPJ diferente do PDF inicial.')
 return {pages,grand,ok:result.ok,name:file.name}
}
export function afterUpdate(modules,el,node){
 const $=k=>el('post'+k),text=(id,s)=>$(id).textContent=s
 let version=0,ctx,file,records
 const verdict=(title,info='',tone='')=>{
  $('Verdict').className=tone
  $('Verdict').replaceChildren()
  $('Verdict').append(node('strong',title),node('span',info))
 }
 function invalidate(){
  records=null;$('CSV').disabled=true;$('Output').replaceChildren()
  $('Run').disabled=!file||!$('Data').value.trim()
  verdict('Aguardando conferência',file?'Cole a consulta atualizada e clique em Comparar.':'Selecione o relatório da contabilidade.')
 }
 function clear(){
  version++;ctx=file=null;el('post').hidden=true;$('Data').value=$('SQL').value=$('File').value=''
  text('CopyMsg','');text('Count','');invalidate()
 }
 function use(src){
  file=src
  text('FileName',file?file.name+' · '+file.ok.length+' lançamentos'+(companyOf(file.pages)?' · CNPJ '+companyOf(file.pages):''):'Nenhum PDF selecionado.')
  invalidate()
 }
 function open(settings){
  clear();ctx=settings
  $('SQL').value=queryFor(ctx.sql);text('Scope',ctx.label)
  $('Use').hidden=!ctx.original
  use(ctx.original);el('post').hidden=false
 }
 $('Pick').onclick=()=>$('File').click()
 $('Use').onclick=()=>{version++;use(ctx.original)}
 $('File').onchange=async e=>{
  const picked=e.target.files[0];if(!picked)return
  const v=++version;e.target.value='';use(null);text('FileName','Lendo '+picked.name+'…')
  try{const src=await readReport(picked,ctx,modules);if(v===version)use(src)}
  catch(error){if(v===version){text('FileName','PDF não utilizado.');verdict('Conferência incompleta',error.message,'warn')}}
 }
 $('Data').oninput=()=>{
  const s=$('Data').value.trim()
  text('Count',s?Math.max(0,s.split(/\r?\n/).length-1)+' linhas após o cabeçalho':'')
  invalidate()
 }
 $('Clear').onclick=()=>{$('Data').value='';$('Data').oninput();$('Data').focus()}
 $('Copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('SQL').value);text('CopyMsg','SELECT copiado.')}
  catch{$('SQL').select();text('CopyMsg','Pressione Ctrl + C.')}
 }
 const download=(s,ext,type)=>{
  const a=node('a','');a.href=URL.createObjectURL(new Blob([s],{type}))
  a.download=['Conferencia',ctx.movement,ctx.period,ctx.company].join('_')+'.'+ext
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 $('Save').onclick=()=>download($('SQL').value,'sql','text/plain;charset=utf-8')
 $('CSV').onclick=()=>{
  if(!records)return
  const safe=x=>{
   const v=String(x)
   return '"'+(/^\s*[=+@-]/.test(v)&&!/^-[0-9.,]+$/.test(v)?"'":"")+v.replaceAll('"','""')+'"'
  }
  download('\uFEFF'+records.map(row=>row.map(safe).join(';')).join('\r\n'),'csv','text/csv;charset=utf-8')
 }
 $('Run').onclick=()=>{
  invalidate()
  try{
   const r=audit($('Data').value,ctx,file,modules.review)
   const info=r.matched+' documentos vinculados · '+r.items+' itens · '+r.byCF.length/5+' CFOPs · '+r.extra.length+' documentos fora do PDF.'
   if(!r.pass)verdict('NÃO BATEU · Há divergências',info,'fail')
   else if(!r.full)verdict('INCONCLUSIVO · Detalhe confere, resumo ausente',info,'warn')
   else verdict(r.extra.length?'BATEU no escopo do PDF':'BATEU com a contabilidade',info,'pass')
   const out=$('Output')
   out.append(node('p','Diferença = sistema − contabilidade. No confronto DOC × itens, a referência é a soma dos itens. Valores em R$.'))
   if(r.grouped)out.append(node('p',r.grouped+' grupos têm mais itens que lançamentos no PDF. A soma desses grupos não confirma o rateio individual.'))
   if(r.extra.length)out.append(node('p','Os documentos fora do PDF estão excluídos dos totais. Confira a lista antes de concluir o mês.'))
   records=[['Empresa',ctx.company,'Competência',ctx.period,'Movimento',ctx.movement],['PDF',file.name],[$('Verdict').textContent],['Grupos com rateio individual não confirmado',r.grouped]]
   const table=(title,rows,headers,expanded=false)=>{
    if(!rows.length)return
    records.push([], [title],headers,...rows)
    const box=node('details','');box.open=expanded;box.append(node('summary',title))
    const scroll=node('div','');scroll.className='gridPost'
    const grid=node('table','')
    for(const [i,row] of [headers,...rows].entries()){
     const tr=node('tr','')
     if(i&&row.length===5&&row[4]!=='0,00')tr.className='dif'
     for(const cell of row)tr.append(node(i?'td':'th',cell))
     grid.append(tr)
    }
    scroll.append(grid);box.append(scroll);out.append(box)
   }
   const cols=['Grupo','Campo','Redsis','Referência','Diferença']
   table('Totais do período',r.totals,cols,true)
   table('Divergências por documento ('+r.issues.length+')',r.issues,['Documento',...cols.slice(1)],true)
   table('Comparação por CFOP',r.byCF,['CFOP',...cols.slice(1)])
   table('Fora do PDF ('+r.extra.length+')',r.extra,['Número','COD_DOC','CFOP','Itens','Motivo'])
   $('CSV').disabled=false
  }catch(e){verdict('INCONCLUSIVO · Confira os dados',e.message,'warn')}
  $('Verdict').scrollIntoView?.({block:'nearest'})
 }
 return {clear,open,expected(value){if(ctx){ctx.expected=value;invalidate()}}}
}
