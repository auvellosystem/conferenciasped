export function start(modules,admin,loadDeveloper){
const {selectSQL,parse,compare,fmt,names}=modules.review
const {detectReport,saidas,decode,defaults,labels,targets,palette}=modules.saidas
const {keys:inboundKeys,colors:inboundColors,fields:inboundFields,extract,lines}=modules.extract
const icons={
 home:'M3 10L12 3L21 10V21H15V14H9V21H3Z',
 list:'M9 4H20V21H4V4H8M8 2H16V6H8Z M8 11L10 13L15 9 M8 17H16',
 lock:'M5 10H19V21H5Z M8 10V7A4 4 0 0 1 16 7V10 M12 15V17',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
 code:'M7 7L2 12L7 17 M17 7L22 12L17 17 M14 4L10 20',
 copy:'M8 8H21V21H8Z M16 5V3H3V16H5',
 file:'M5 2H14L20 8V22H5Z M14 2V8H20 M9 13H16 M9 17H14',
 upload:'M12 16V3 M6 9L12 3L18 9 M3 15V21H21V15',
 ok:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M7 12L10 15L17 8',
 alert:'M12 2L23 21H1Z M12 9V14 M12 17V17.2',menu:'M3 5H21M3 12H21M3 19H21'}
for(const i of document.querySelectorAll('[data-icon]'))i.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i.dataset.icon]+'"/></svg>'
const el=id=>document.getElementById(id),can=el('paper'),ctx=can.getContext('2d')
const node=(tag,text)=>{let e=document.createElement(tag);e.textContent=text;return e}
function menu(show){el('side').classList.toggle('open',show);el('shade').hidden=!show}
function route(){
 const home=location.hash==='#home'
 el('home').hidden=!home;const managing=admin&&location.hash==='#admin';el('adminPage').hidden=!managing;el('review').hidden=home||managing;el('adminLink').classList.toggle('on',managing)
 for(const id of ['homeLink','reviewLink']){
  const on=!managing&&(id==='homeLink')===home
  el(id).classList.toggle('on',on);el(id).setAttribute('aria-current',on?'page':'false')
 }
 menu(false)
}
el('mobile').onclick=()=>menu(true);el('shade').onclick=()=>menu(false)
document.querySelector('nav').onclick=()=>menu(false)
document.onkeydown=e=>{if(e.key==='Escape')menu(false)}
window.onhashchange=route;route()
const prev=new Date();prev.setDate(1);prev.setMonth(prev.getMonth()-1)
'Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro'.split(' ').forEach((s,i)=>el('month').add(new Option(s,i+1)))
el('month').value=prev.getMonth()+1;el('year').value=prev.getFullYear()
let movement="E"
const params=()=>[el('year').value,el('month').value,el('company').value.trim(),movement]
const sql=()=>{
 let query=selectSQL(...params())
 if(!query)return ''
 const inbound=movement==='E'
 const extra=inbound?'D.BCICMSE_DOC, D.ICMSE_DOC, D.ISENTO_DOC, D.OUTROS_DOC, D.CANC_DOC, D.ENTSAID_DOC AS NF_ENTRADA':'D.BCICMS_DOC, D.ICMS_DOC'
 if(inbound)query=query.replaceAll('D.EMISS_DOC','D.ENTSAID_DOC').replace('I.*','I.COD_DOC, I.COD_DOCIT, I.NOM_DOCIT, I.CANC_DOCIT, I.CFOP_DOCIT, I.TOTAL_DOCIT, I.IPI_DOCIT, I.ICMSDESO_DOCIT, I.VRDESC_DOCIT, I.CSTICMSE_DOCIT, I.BCICMSE_DOCIT, I.ALIQICMSE_DOCIT, I.ICMSE_DOCIT, I.ISENTO_DOCIT, I.OUTROS_DOCIT')
 return query.replace('D.NUM_DOC AS NF_NUMERO',extra+", (SELECT COUNT(*) FROM DOCIT J WHERE J.COD_DOC = D.COD_DOC AND J.CANC_DOCIT = 'N') AS NF_ITENS, D.NUM_DOC AS NF_NUMERO")
}
const period=()=>el('year').value+'-'+el('month').value.padStart(2,'0')
const status=(id,msg,err=false)=>{el(id).textContent=msg;el(id).classList.toggle('err',err)}
let result=null,parsed=null,source='',wait
function reset(){
 el('queryBox').hidden=true;el('sql').value='';el('copy').lastChild.textContent='Copiar código';status('msg','')
 if(source&&source!==params().join('/')){el('data').value='';source='';status('msg','Parâmetros alterados. Cole o resultado da nova consulta.')}
 ingest()
}
for(const id of ['year','month','company'])el(id).oninput=reset
function create(){
 if(!sql()){status('msg','Informe mês, ano e número positivo da empresa.',true);return}
 el('sql').value=sql();el('queryBox').hidden=false;el('copy').lastChild.textContent='Copiar código';status('msg','')
}
function changeMovement(next,fromFile=false){
 if(movement===next)return
 const visible=!el('queryBox').hidden
 movement=next
 configure()
 const kind=next==='E'?'entradas':'saídas'
 el('kind').textContent=kind
 el('inbound').setAttribute('aria-pressed',String(next==='E'))
 el('outbound').setAttribute('aria-pressed',String(next==='S'))
 if(fromFile)return
 el('data').value='';source='';clear();reset()
 if(visible)create()
}
el('inbound').onclick=()=>changeMovement('E')
el('outbound').onclick=()=>changeMovement('S')
el('create').onsubmit=e=>{e.preventDefault();create()}
el('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(el('sql').value);el('copy').lastChild.textContent='Copiado'}
 catch{el('sql').select();status('msg','Código selecionado. Use Ctrl + C.')}
}
function ingest(){
 clearTimeout(wait);parsed=null
 const text=el('data').value
 el('clearData').hidden=!text
 status('readStatus','')
 if(text.trim()){
  if(!sql())status('readStatus','Informe a empresa e o período na primeira etapa.',true)
  else try{
   source=params().join('/');parsed=parse(text,params()[2],period(),movement)
   status('readStatus',(movement==='S'?'CT-e por documento • NF-e por item • ':'')+parsed.data.length+' itens • '+new Set(parsed.data.map(x=>x.COD_DOC)).size+' documentos'+(parsed.outside?' • '+parsed.outside+' fora do mês ignorados':'')+(parsed.ignored?' • '+parsed.ignored+' cancelados ignorados':''))
  }catch(e){status('readStatus',e.message,true)}
 }
 run()
}
el('data').oninput=()=>{clearTimeout(wait);parsed=null;run();wait=setTimeout(ingest,220)}
el('clearData').onclick=()=>{el('data').value='';ingest()}
let active=0,marks=[],original=[],rows=[],ok=[],bad=[],page=1,n=0,pdf,img,seq=0,renderId=0
let keys,colors,fields,grand
const entryHint=el('taxHint').textContent
function configure(){
 const out=movement==='S'
 keys=out?labels:inboundKeys
 colors=out?palette:inboundColors
 fields=out?["NUM_DOC","TOTALG_DOC / TOTAL_DOCIT","Código contábil","CFOPS_DOC / CFOP_DOCIT","BCAUTO_DOC / BCICMS_DOCIT","ALIQAUTO_DOC / ALIQICMS_DOCIT","ICMSAUTO_DOC / ICMS_DOCIT","Isentas ou não tributadas","Outras"]:inboundFields
 el('legend').replaceChildren()
 el('markTitle').textContent=out?'Identifique as nove colunas':'Identifique as sete colunas'
 el('taxHint').textContent=out?'Cada CT-e é conferido uma vez pela DOC. A soma dos componentes é comparada ao total. NF-e permanece por item. A opção Contab × CST vale só para NF-e. Os cancelados são exibidos à parte e não entram nas somas.':entryHint
 el('cst').checked=false
 keys.forEach((name,i)=>{
 let b=node('button',name);b.style.setProperty('--ink',colors[i]);b.title=fields[i];b.onclick=()=>choose(i);el('legend').append(b)
})
}
configure()
function choose(i){
 active=i
 Array.from(el('legend').children).forEach((b,j)=>{b.textContent=keys[j]+(marks[j]!=null?' ✓':'');b.className=i===j?'active':''})
 el('position').textContent=keys[i]+' → '+fields[i]
 paint()
}
function paint(){
 if(!img)return
 can.width=img.width;can.height=img.height;ctx.drawImage(img,0,0)
 marks.forEach((v,i)=>{
 if(v==null)return
 let x=v*can.width,w=can.width*(movement==='S'?[.052,.07,.032,.03,.075,.03,.07,.07,.07]:[.044,.035,.025,.018,.059,.027,.05])[i]
 ctx.fillStyle=colors[i]+'25';ctx.fillRect(x-w/2,0,w,can.height)
 ctx.strokeStyle=colors[i];ctx.lineWidth=i===active?4:2;ctx.setLineDash([10,8]);ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,can.height);ctx.stroke()
 })
}
async function raster(p){
 let v=p.getViewport({scale:1800/p.getViewport({scale:1}).width}),canvas=document.createElement('canvas')
 canvas.width=Math.ceil(v.width);canvas.height=Math.ceil(v.height)
 await p.render({canvasContext:canvas.getContext('2d'),viewport:v}).promise
 return canvas
}
function nav(){
 el('pg').textContent='Página '+page+' de '+n
 el('backPage').disabled=page<=1;el('forwardPage').disabled=page>=n
}
async function go(number){
 let id=++renderId;page=number;nav()
 let view=await raster(await pdf.getPage(page))
 if(id!==renderId)return
 img=view;paint();el('sheet').scrollTop=0
}
function update(){
 ok=[];bad=[]
 el('outTotals').hidden=el('outPreview').hidden=true
 const missing=keys.filter((_,i)=>marks[i]==null)
 if(rows.length&&!missing.length){
  if(movement==='S'){
   const d=decode(rows,marks,grand)
   ok=d.ok;bad=d.bad
   if(!bad.length){
    el('outTotals').hidden=el('outPreview').hidden=false
    const totals=el('outTotals');totals.replaceChildren()
    for(const [i,label] of ['Valor contábil','Base de ICMS','ICMS debitado','Isentas','Outras'].entries()){
     const cell=node('div',label);cell.append(node('strong','R$ '+fmt(d.totals[i])));totals.append(cell)
    }
    const list=el('outList');list.replaceChildren()
    for(const p of [...ok,...d.cancelled]){
     const t=list.insertRow(),cancel=d.cancelled.includes(p)
     if(cancel)t.className='cancel'
     for(const value of [p.type+' '+p.num,p.serie,p.dt.slice(-2),p.uf,p.cf,...[p.op,p.bc,p.pct,p.tax,p.ex,p.other].map(fmt),cancel?'Cancelado':'Ativo'])t.insertCell().textContent=value
    }
   }
  }else ({ok,bad}=extract(rows,marks,true))
 }
 const types=['CT-e','NF-e'].map(type=>new Set(ok.filter(p=>p.type===type).map(p=>[p.cnpj,p.serie,p.num].join('/'))).size+' '+type).join(' • ')
 if(rows.length)status('feedback',missing.length?'Marque no PDF • '+missing.join(' • '):bad.length?'Revise as marcações. Linhas sem leitura segura • '+bad.slice(0,4).join(', '):movement==='S'?rows.length+' documentos • '+ok.length+' ativos ('+types+') • '+(rows.length-ok.length)+' cancelados • '+ok[0]?.dt.slice(0,7)+(grand?' • Totais conferem com o PDF':''):types+' • '+ok.length+' lançamentos lidos. Confira o alinhamento das cores.',!!bad.length)
 choose(active);run()
}
function clear(){
 status('detected','');grand=null;++seq;++renderId;pdf?.destroy();pdf=img=null;marks=[];rows=[];original=[];page=1;n=0;active=0;can.width=1
 el('viewer').hidden=el('undoMarks').hidden=el('clean').hidden=true;el('search').value='';el('feedback').textContent='';el('docName').textContent='Arraste o registro de entradas ou saídas aqui';update()
}
async function open(file){
 if(!file)return
 clear();let id=seq
 el('clean').hidden=false;el('docName').textContent=file.name;el('feedback').textContent='Abrindo PDF…'
 try{
 let lib=await import('./pdf.min.mjs?v=nov2');lib.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs?v=nov2',import.meta.url).href
 let doc=await lib.getDocument({data:await file.arrayBuffer(),useSystemFonts:true,isEvalSupported:false}).promise
 if(id!==seq)return
 pdf=doc;n=doc.numPages
 let found=[],auto=null,firstPage=null
 for(let i=1;i<=n;i++){
 el('feedback').textContent='Lendo página '+i+' de '+n+'…'
 let p=await doc.getPage(i),v=p.getViewport({scale:1}),text=await p.getTextContent()
 if(id!==seq)return
 const parts=text.items.filter(x=>x.str?.trim()).map(x=>[x.str,...v.convertToViewportPoint(...x.transform.slice(4)),x.width])
 const info=detectReport(parts)
 if(info.mov){
  if(auto&&(auto.mov!==info.mov||info.period&&auto.period&&info.period!==auto.period))throw Error('O arquivo mistura movimentos ou competências. Selecione um registro por vez.')
  if(!auto){
   auto=info
   const changed=info.mov!==movement||info.period&&period()!==info.period
   const visible=!el('queryBox').hidden
   changeMovement(info.mov,true)
   if(info.period){
    el('month').value=String(+info.period.slice(5))
    el('year').value=info.period.slice(0,4)
   }
   if(changed){
    el('queryBox').hidden=true;el('sql').value=''
    status('msg','')
    if(visible&&sql())create()
    if(el('data').value.trim()&&!/\b(?:NF_MOVIMENTO|MOV_DOC)\b/i.test(el('data').value.split('\n')[0])){
     clearTimeout(wait);parsed=null;status('readStatus','O PDF mudou a seleção. Cole o resultado do novo SELECT para confirmar o movimento.',true)
    }else ingest()
   }
   status('detected','Registro de '+el('kind').textContent+' reconhecido'+(info.period?' • '+info.period.split('-').reverse().join('/'):'')+(changed?' • Seleção atualizada pelo PDF.':''))
  }
 }
 let part
 if(movement==='S'){
  const out=saidas(parts,v.width,i)
  part=out.docs
  if(out.grand)grand=out.grand
 }else{
  if(parts.some(([s])=>/REGISTRO DE SA[IÍ]DAS/i.test(s)))throw Error('Selecione Saída na primeira etapa e envie este PDF novamente.')
  part=lines(parts,v.width,i)
 }
 if(part.length&&!found.length){
 firstPage=p
 page=i
 marks=Array(keys.length).fill(null);original=marks.slice()
 }
 found.push(...part)
 }
 if(!found.length)throw Error(movement==='S'?'Nenhum CT-e ou NF-e encontrado. Confira se o PDF contém o Registro de Saídas detalhado.':'Nenhuma linha de NF-e ou CT-e encontrada. Use o registro fiscal com texto selecionável, não o resumo da apuração nem uma digitalização.')
 rows=found;const sample=movement==='S'?defaults.slice():[114,287,305,319,350,378,410].map(x=>x/595.32);if(movement==='S'||!extract(rows,sample,true).bad.length)marks=sample;el('viewer').hidden=el('undoMarks').hidden=false;nav();active=Math.max(0,marks.findIndex(x=>x==null));update()
 const rendering=++renderId
 try{
  const image=await raster(firstPage)
  if(id===seq&&rendering===renderId){img=image;paint()}
 }catch{
  if(id===seq)el('feedback').textContent+=' Não foi possível exibir a imagem da página.'
 }
 }catch(e){if(id===seq)el('feedback').textContent='Não foi possível ler o documento. '+e.message}
}
can.onclick=e=>{
 let rect=can.getBoundingClientRect();marks[active]=(e.clientX-rect.left)/rect.width
 let next=marks.findIndex(x=>x==null);if(next>=0)active=next;update()
}

el('undoMarks').onclick=()=>{marks=original.slice();update()}
el('removeMark').onclick=()=>{marks[active]=null;update()}
el('clean').onclick=clear;el('openPdf').onclick=()=>el('pdfInput').click()
el('pdfInput').onchange=e=>{open(e.target.files[0]);e.target.value=''}
el('pdfDrop').ondragover=e=>{e.preventDefault();el('pdfDrop').classList.add('over')}
el('pdfDrop').ondragleave=()=>el('pdfDrop').classList.remove('over')
el('pdfDrop').ondrop=e=>{e.preventDefault();el('pdfDrop').ondragleave();return open(e.dataTransfer.files[0])}
el('backPage').onclick=()=>go(page-1);el('forwardPage').onclick=()=>go(page+1)
function run(){
 if(el("devDialog").open)el("devDialog").close()
 el("saveBar").hidden=true
 result=null
 if(ok.length&&!bad.length&&!parsed)status('summary','PDF lido. Cole o resultado do SELECT da mesma empresa e competência para comparar os itens.')
 else if(!parsed||!ok.length||bad.length)status('summary','Informe a empresa, cole os itens e identifique as colunas do PDF.')
 else if(ok.some(p=>p.dt.slice(0,7)!==period()))status('summary','O período do PDF não coincide com o período selecionado. Confira mês e ano.',true)
 else{
  const adjusted=parsed.data.map(r=>{
   if(movement!=='E'||!r.ICMSDESO_DOCIT)return r
   const relief=modules.review.money(r.ICMSDESO_DOCIT)
   const net=r.n.TOTAL_DOCIT+(r.n.IPI_DOCIT||0)-relief
   if(!(relief>0&&net>0&&ok.some(p=>+p.num===+r.num&&p.cnpj===r.key.slice(6,20)&&+p.serie===+r.key.slice(22,25)&&p.cf===r.CFOP_DOCIT&&p.op===net)))return r
   return {...r,n:{...r.n,TOTAL_DOCIT:net,IPI_DOCIT:0},net:true}
  })
  result=compare(adjusted,ok,{cst:el('cst').checked})
  el('saveBar').hidden=!window.cloudReady
  el('saveInfo').textContent='Somente mês, movimento e contagens.'
  status('summary',parsed.data.length+' itens do sistema • '+ok.length+' lançamentos no PDF • '+result.missing.length+' lançamentos sem vínculo. Valores exibidos em reais, do sistema para o PDF.')
 }
 show()
}
function show(){
 const q=el('search').value.trim().toLowerCase()
 for(let name of ['good','attention']){
  const box=el(name),arr=result?.[name]||[]
  const filtered=arr.filter(({r})=>[r.num,r.COD_DOC,r.COD_DOCIT,r.NOM_DOCIT,r.CFOP_DOCIT].join(' ').toLowerCase().includes(q))
  el(name==='good'?'nGood':'nAttention').textContent=q?filtered.length+' / '+arr.length:arr.length
  box.replaceChildren()
  if(!filtered.length){
   const p=node('div',!result?'Aguardando a conferência':q?'Nenhum resultado para a busca':name==='attention'?'Nenhum item pendente':'Nenhum item confirmado')
   p.className='empty';box.append(p)
  }
  for(let {r,p,why,changes} of filtered){
   let item=document.createElement('article')
   item.append(node('strong',(p?.type||(r.key?.slice(20,22)==='57'?'CT-e':r.key?.slice(20,22)==='55'?'NF-e':'Doc.'))+' '+(r.num||'—')+(r.cte?' · Documento':' · Item '+r.COD_DOCIT)+' · CFOP '+(r.CFOP_DOCIT||'—')))
   if(r.NOM_DOCIT)item.append(node('p',r.NOM_DOCIT))
   item.append(node('small','DOC '+r.COD_DOC+' • R$ '+fmt(r.n.TOTAL_DOCIT)+(p?' • PDF pág. '+p.page:'')+(r.key?'':' • vínculo por número')))
   if(r.net)item.append(node('p','Valor fiscal após IPI e ICMS desonerado. Valor comercial preservado.'))
   if(r.detail)item.append(node('p',r.detail))
   if(why)item.append(node('p',why))
   for(let c of changes){
    let line=node('div',(movement==='S'&&c.field==='ICMSE_DOCIT'?'ICMS debitado':movement==='S'&&c.field==='CSTICMSE_DOCIT'?'CST':names[c.field])+(c.group?' (grupo)':'')+'  ')
    line.append(node('em',c.from),document.createTextNode(' → '),node('b',c.to))
    item.append(line,node('small',c.column))
   }
   box.append(item)
  }
 }
 const miss=result?.missing||[]
 el('missing').hidden=!miss.length
 el('missingTitle').textContent='Sem vínculo no sistema • '+miss.length+' lançamentos do PDF'
 el('missingList').replaceChildren(...miss.map(r=>node('article',(r.type||'NF')+' '+r.num+' · Série '+r.serie+' · Emitente '+r.cnpj+' · CFOP '+r.cf+' · R$ '+fmt(r.op)+' · pág. '+r.page)))
}
el('search').oninput=show;el('cst').onchange=run
update()

function summary(){
 if(!result||source!==params().join('/'))return null
 return {period:period(),movement,matched:result.good.length,pending:result.attention.length,missing:result.missing.length}
}
if(admin){
 const modal=el('devDialog'),display=(k,t)=>el(k).textContent=t
 let snapshot,make,report,manual={},generation=0
 el('developer').hidden=false
 function resetDev(){
  generation++;snapshot=make=report=null;manual={}
  el('devSQL').value=''
  for(const k of ['allocRows','skips','devList'])el(k).replaceChildren()
  for(const k of ['allocBox','exceptions'])el(k).open=false
  el('devContent').hidden=true
  el('devTab').value='updates'
  display('devInfo','')
 }
 el('devClose').onclick=()=>modal.close()
 modal.onclose=resetDev
 function preview(){
  const audit=el('devTab').value==='audit'
  const lines=audit?report.audit:[...report.items,...report.headers]
  el('devSQL').value=lines.join('\r\n')
  const partial=!audit&&(report.forms.some(f=>!manual[f.id])||report.skip.some(x=>!x.includes('Sem vínculo único'))||report.missing)
  el('devCopy').disabled=el('devDownload').disabled=!lines.length
  if(partial){
   el('devSQL').value=''
   el('devCopy').disabled=el('devDownload').disabled=true
   display('devInfo','Lote incompleto. Resolva as pendências antes de copiar ou baixar os UPDATEs.')
   return
  }
  display('devInfo',lines.length?lines.length+' comandos · Firebird Dialeto 1 · sem COMMIT':'Nenhuma alteração liberada. Confira os documentos fora do SQL.')
 }
 function dialogList(id,rows){
  el(id).replaceChildren(...rows.map(t=>node('p',t)))
 }
 function populate(){
  report=make({...snapshot,manual})
  const {items,headers,notes,skip,forms,unchanged,missing}=report
  display('devCounts',(forms.some(f=>!manual[f.id])?'PENDÊNCIAS DE RATEIO · ':'')+items.length+' UPDATE DOCIT  ·  '+headers.length+' UPDATE DOC  ·  '+unchanged+' sem alteração')
  display('devSelected','Documentos incluídos ('+notes.length+')')
  dialogList('devList',notes)
  el('exceptions').hidden=!skip.length&&!missing
  display('skipTitle','Fora do SQL · '+skip.length+' documentos do sistema · '+missing+' lançamentos do PDF sem vínculo')
  dialogList('skips',[...skip,...snapshot.result.missing.map(x=>'PDF pág. '+x.page+' · '+x.type+' '+x.num+' · CFOP '+x.cf)])
  el('allocBox').hidden=!forms.length
  el('allocRows').replaceChildren()
  for(const {id,p,group,target} of forms){
   const block=node('section',''),table=document.createElement('table')
   block.append(node('strong',p.type+' '+p.num+' · CFOP '+p.cf+' · operação R$ '+fmt(p.op)))
   let title=table.insertRow()
   for(const label of ['Item / total','Base','ICMS','Isentas','Outras'])title.insertCell().textContent=label
   group.forEach((i,j)=>{
    const row=table.insertRow()
    row.insertCell().textContent=i.COD_DOCIT+' / '+fmt(i.n.TOTAL_DOCIT)
    target.forEach((v,k)=>{
     const inp=document.createElement('input')
     inp.inputMode='decimal'
     inp.setAttribute('aria-label','Item '+i.COD_DOCIT+' '+title.cells[k+1].textContent)
     inp.value=manual[id]?.[j][k]??(v===0?'0,00':'')
     inp.oninput=()=>{
      if(!manual[id])manual[id]=group.map(()=>target.map(n=>n===0?'0,00':''))
      manual[id][j][k]=inp.value
      el('devCopy').disabled=el('devDownload').disabled=el('devTab').disabled=true
      el('devSQL').value=''
      display('devInfo','Valide os valores para atualizar o arquivo.')
     }
     row.insertCell().append(inp)
    })
   })
   const last=table.insertRow()
   for(const v of ['PDF',...target.map(fmt)])last.insertCell().textContent=v
   block.append(table, node('small',notes.some(n=>n.includes(' DOC '+group[0].COD_DOC+' ·'))?'Incluído no SQL':'Fora do SQL até validação da nota'))
   el('allocRows').append(block)
  }
  el('devTab').disabled=false
  preview()
 }
 el('developer').onclick=async()=>{
  menu(false);resetDev()
  const version=generation
  modal.showModal()
  const label=(movement==='E'?'Entrada':'Saída')+' · '+period()+' · Empresa '+params()[2]
  if(!result||source!==params().join('/')){display('devState',label+' — Conclua a conferência com o SELECT e o PDF do mesmo movimento.');return}
  if(parsed.data.some(r=>!r.NF_ITENS||movement==='E'&&!('ICMSDESO_DOCIT' in r))){display('devState',label+' — Gere o novo SELECT da conferência e cole o resultado completo com NF_ITENS.');return}
  display('devState',label+' · Verificando permissão…')
  const ref=result
  try{
   const fn=await loadDeveloper()
   if(!modal.open||version!==generation||ref!==result)return
   make=fn
   snapshot={data:parsed.data,result,company:params()[2],period:period(),movement,cst:el('cst').checked}
   display('devState',label)
   display('devRule',movement==='E'?'Entradas · ICMS creditado em ICMSE e valor da operação do código 3 em Outras. '+(snapshot.cst?'Contab será usado como CST de entrada. Confira antes de executar.':'CST preservado.'):'Saídas · NF-e por item e totais da DOC. CT-e somente no cabeçalho da DOC. CST preservado.')
   populate()
   el('devContent').hidden=false
  }catch{display('devState','Não foi possível abrir o gerador. Verifique o acesso de administrador e o script 06_developer.sql no Supabase.')}
 }
 const upload=document.createElement('input')
 upload.type='file';upload.accept='.json'
 const wrap=node('label','Importar divisão conferida por item (.json)')
 wrap.append(upload)
 el('allocBox').insertBefore(wrap,el('allocRows'))
 upload.onchange=async()=>{
  const file=upload.files[0],version=generation
  upload.value=''
  if(!file)return
  try{
   const src=JSON.parse(await file.text())
   if(version!==generation||!snapshot)return
   if(movement!=='E'||src.period!==snapshot.period||String(src.company)!==snapshot.company||!Array.isArray(src.groups))throw Error()
   const staged={}
   for(const f of report.forms){
    const first=f.group[0],match=src.groups.find(x=>x.key===first.key&&x.cf===f.p.cf)
    if(!match)continue
    if(match.items.length!==f.group.length||match.credit!==f.p.tax||match.op!==f.p.op||f.p.bc||f.p.ex||f.p.other!==f.p.op)throw Error()
    const lines=f.group.map(i=>{
     const row=match.items.find(x=>x.item===i.COD_DOCIT&&x.doc===i.COD_DOC)
     if(!row||row.total!==i.n.TOTAL_DOCIT||!Number.isSafeInteger(row.credit)||row.credit<0||row.credit>row.total)throw Error()
     return ['0',fmt(row.credit),'0',fmt(row.total)]
    })
    if(lines.reduce((n,l)=>n+modules.review.money(l[1]),0)!==f.p.tax)throw Error()
    staged[f.id]=lines
   }
   const count=Object.keys(staged).length
   if(!count)throw Error()
   Object.assign(manual,staged)
   populate()
   display('devInfo',count+' grupos importados. Confira os valores antes de baixar o SQL.')
  }catch{display('devInfo','Arquivo incompatível ou sem correspondências. Confira chave, documento, item e totais.')}
 }
 el('recalc').onclick=populate
 el('devTab').onchange=preview
 el('devCopy').onclick=async()=>{
  try{await navigator.clipboard.writeText(el('devSQL').value);display('devInfo','SQL copiado.')}
  catch{el('devSQL').select();display('devInfo','Pressione Ctrl + C para copiar.')}
 }
 el('devDownload').onclick=()=>{
  const link=document.createElement('a')
  link.download=[el('devTab').value,movement==='E'?'Entradas':'Saidas',period(),params()[2]].join('_')+'.sql'
  link.href=URL.createObjectURL(new Blob([el('devSQL').value+'\r\n'],{type:'text/plain'}))
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500)
 }
}

return summary
}