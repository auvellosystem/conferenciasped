import {itemKey,buckets,classify,detailed} from './groups.mjs?v=210'
import {afterUpdate} from './post.mjs?v=210'
import {closing} from './closing.mjs?v=210'
import {byVolume} from './fuel.mjs?v=210'
export function start(modules,admin,loadDeveloper,validate,authorize){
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
 if(inbound)query=query.replaceAll('D.EMISS_DOC','D.ENTSAID_DOC').replace('I.*','I.COD_DOC, I.COD_DOCIT, I.NOM_DOCIT, I.CANC_DOCIT, I.CFOP_DOCIT, I.TOTAL_DOCIT, I.IPI_DOCIT, I.ICMSDESO_DOCIT, I.ICMSMONORET_DOCIT, I.QTDE_DOCIT, I.UN_DOCIT, I.VRDESC_DOCIT, I.CSTICMSE_DOCIT, I.BCICMSE_DOCIT, I.ALIQICMSE_DOCIT, I.ICMSE_DOCIT, I.ISENTO_DOCIT, I.OUTROS_DOCIT')
 return query.replace('D.NUM_DOC AS NF_NUMERO',extra+", (SELECT COUNT(*) FROM DOCIT J WHERE J.COD_DOC = D.COD_DOC AND J.CANC_DOCIT = 'N') AS NF_ITENS, D.NUM_DOC AS NF_NUMERO")
}
const period=()=>el('year').value+'-'+el('month').value.padStart(2,'0')
const status=(id,msg,err=false)=>{el(id).textContent=msg;el(id).classList.toggle('err',err)}
let result=null,parsed=null,source='',wait
function reset(){
 status('localState','Confira o período e a empresa antes de consultar.')
 el('queryBox').hidden=true;el('sql').value='';el('copy').lastChild.textContent='Copiar código';status('msg','')
 if(source&&source!==params().join('/')){el('data').value='';source='';status('msg','Parâmetros alterados. Cole o resultado da nova consulta.')}
 ingest()
}
for(const id of ['year','month','company'])el(id).oninput=()=>{if(id==='company')localCompany.value=el('company').value;reset()}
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
// Nenhum SQL, token do Supabase ou senha do banco segue para a API local.
let localRead=null
const localCode=el('localCode'),localCompany=el('localCompany')
function chooseCompany(){
 if(!localCompany.value)return
 el('company').value=localCompany.value
 reset()
}
localCompany.onchange=chooseCompany
localCode.oninput=()=>{
 localRead=null
 localCompany.replaceChildren(new Option('Selecione',''))
 status('localState','Liste as empresas para conferir o banco selecionado.')
}
async function consult(action){
 const list=action==='companies', code=localCode.value.trim().toLowerCase()
 const before=params().join('/'),old=el('data').value
 if(!/^[a-f0-9]{12}$/.test(code))return status('localState','Use o código de 12 caracteres do conector.',true)
 if(!list)localRead=null
 if(!list&&!sql())return status('localState','Escolha a empresa, o mês e o ano.',true)
 if(!list&&old.trim()&&!window.confirm('Substituir os dados da etapa 2 pela nova consulta?'))return
 const [year,month,company,mov]=params()
 const controls=['loadCompanies','loadItems','localCode','localCompany']
 controls.forEach(k=>el(k).disabled=true)
 status('localState','Consultando a cópia local…')
 try{
  if(!await validate())return
  const body=list?{action}:{action,year:+year,month:+month,company:+company,movement:mov}
  const res=await fetch('http://127.0.0.1:18764/consulta',{
   method:'POST',headers:{'Content-Type':'application/json','X-Auvello':code},body:JSON.stringify(body),
   redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(125000)
  })
  const txt=await res.text()
  if(!res.ok)throw Error(txt.slice(0,180))
  if(!await validate())return
  if(list){
   const [head,...ids]=txt.trim().split(/\r?\n/)
   if(head!=='COD_ESTAB'||!ids.every(x=>/^\d{1,9}$/.test(x)))throw Error('Lista de empresas inválida.')
   localCompany.replaceChildren(new Option('Selecione',''),...ids.map(x=>new Option('Empresa ['+x+']',x)))
   if(ids.length===1&&!el('company').value){localCompany.value=ids[0];chooseCompany()}
   status('localState',ids.length+' empresa(s) com documentos. Selecione o número e clique em Consultar banco.')
   return
  }
  if(before!==params().join('/')||el('data').value!==old)throw Error('Os dados mudaram durante a consulta. Consulte novamente.')
  if(!txt.trim().includes('\n'))throw Error('Nenhum item encontrado. Confira período, empresa e movimento.')
  const verified=parse(txt,company,period(),mov)
  if(!verified.data.length)throw Error('Nenhum item ativo para a conferência.')
  localRead={scope:before,code,text:txt,write:res.headers.get('X-Auvello-Write')==='217'}
  el('data').value=txt
  ingest()
  status('localState','Empresa ['+company+'] · '+period()+' · '+(mov==='E'?'Entradas':'Saídas')+' · '+verified.data.length+' itens recebidos. Confira o PDF da mesma empresa.')
 }catch(e){
  status('localState',(e instanceof TypeError?'Não foi possível acessar o conector. Abra o programa e permita a conexão local no navegador.':e.message)+(old.trim()?' Os dados anteriores permanecem na etapa 2.':''),true)
 }finally{controls.forEach(k=>el(k).disabled=false)}
}
el('loadCompanies').onclick=()=>consult('companies')
el('loadItems').onclick=()=>consult('items')
el('data').oninput=()=>{localRead=null;clearTimeout(wait);parsed=null;run();wait=setTimeout(ingest,220)}
el('clearData').onclick=()=>{localRead=null;el('data').value='';ingest()}
let active=0,marks=[],original=[],rows=[],ok=[],bad=[],page=1,n=0,pdf,img,seq=0,renderId=0
let keys,colors,fields,grand,pages=[]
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
  }else {
   ;({ok,bad}=extract(rows,marks,true))
   for(const p of ok)if(p.split&&p.cod==='1'){
    p.bc=p.amount
    p.other=p.portion
    p.tax=p.paid+(p.credit3??0)
   }
  }
 }
 const types=['CT-e','NF-e'].map(type=>new Set(ok.filter(p=>p.type===type).map(p=>[p.cnpj,p.serie,p.num].join('/'))).size+' '+type).join(' • ')
 if(rows.length)status('feedback',missing.length?'Marque no PDF • '+missing.join(' • '):bad.length?'Revise as marcações. Linhas sem leitura segura • '+bad.slice(0,4).join(', '):movement==='S'?rows.length+' documentos • '+ok.length+' ativos ('+types+') • '+(rows.length-ok.length)+' cancelados • '+ok[0]?.dt.slice(0,7)+(grand?' • Totais conferem com o PDF':''):types+' • '+ok.length+' lançamentos lidos. Confira o alinhamento das cores.',!!bad.length)
 choose(active);run()
}
function clear(){
 status('detected','');pages=[];grand=null;++seq;++renderId;pdf?.destroy();pdf=img=null;marks=[];rows=[];original=[];page=1;n=0;active=0;can.width=1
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
 pages.push(parts.slice())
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
 const split=movement==='E'&&result?classify(result,ok):{pending:result?.attention||[],together:[],outside:[]}
 for(const [prefix,rows,title] of [['service',split.outside,'Serviços fora do relatório de ICMS'],['group',split.together,'Itens com totais conferidos por grupo']]){
  const selected=rows.filter(({r})=>[r.num,r.COD_DOC,r.COD_DOCIT,r.NOM_DOCIT,r.CFOP_DOCIT].join(' ').toLowerCase().includes(q))
  el(prefix+'Panel').hidden=!rows.length
  el(prefix+'Summary').textContent=title+' · '+selected.length+(q?' de '+rows.length:'')
  const list=el(prefix+'List');list.replaceChildren()
  for(const {r} of selected){
   const id='Doc. '+r.num+' · DOC '+r.COD_DOC+' · item '+r.COD_DOCIT+' · CFOP '+r.CFOP_DOCIT+' · R$ '+fmt(r.n.TOTAL_DOCIT)
   const line=node('p','')
   if(prefix==='service'){
    line.append(node('strong',(r.NOM_DOCIT||'Serviço tomado').trim().replace(/\s+/g,' ')),node('br',''),node('span',id),node('br',''),node('small','Serviço fora do relatório de ICMS. Nenhum UPDATE gerado.'))
   }else line.append(node('span',id+' · '+(r.NOM_DOCIT||'')))
   list.append(line)
  }
 }
 for(let name of ['good','attention']){
  const box=el(name),arr=name==='attention'?split.pending:result?.good||[]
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
   if(why)item.append(node('p',why.startsWith('PDF agrupado em ')?'Diferença no grupo. Consulte o destino de cada item na Ferramenta de Desenvolvedor.':why))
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
 const split=movement==='E'?classify(result,ok):{pending:result.attention,together:[]}
 return {period:period(),movement,matched:result.good.length+split.together.length,pending:split.pending.length,missing:result.missing.length}
}
if(admin){
 const post=afterUpdate(modules,el,node)
 const modal=el('devDialog'),display=(k,t)=>el(k).textContent=t
 let detail,snapshot,make,report,manual={},generation=0,partial=false,xml=new Map(),sources={}
 el('developer').hidden=false
 el('readingRole').textContent='Administrador'
 el('writeBox').hidden=false
 let serviceSkip=new Set()
 const applyButton=el('applyLocal'), applyMessage=el('applyState')
 let writing=false
 const sha=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('')
 const fromLocal=()=>localRead&&localRead.scope===params().join('/')&&localRead.code===localCode.value.trim().toLowerCase()&&localRead.text===el('data').value
 const patch=line=>{
  const m=/^UPDATE (DOCIT|DOC) SET (.+?) WHERE COD_DOC = (\d+)(?: AND COD_DOCIT = (\d+))? AND /.exec(line)
  if(!m||(m[1]==='DOCIT')!==!!m[4])throw Error('Formato de atualização não reconhecido.')
  const fields={}
  for(const part of m[2].split(', ')){
   const pair=/^([A-Z_0-9]+) = (?:'(\d+)'|(\d+\.\d{2}))$/.exec(part)
   if(!pair||Object.hasOwn(fields,pair[1]))throw Error('Campo incompatível com a aplicação automática.')
   fields[pair[1]]=pair[2]??pair[3]
  }
  return {doc:m[3],item:m[4]||'',fields}
 }
 function presentWrite(lines,audit){
  applyButton.hidden=audit
  const blocked=partial||report.skip.some(x=>!x.includes('Sem vínculo único')||!movement.startsWith('E')||!serviceSkip.has(x))
  applyButton.disabled=!!(writing||audit||blocked||!lines.length||!fromLocal()||!localRead.write)
  applyMessage.textContent=audit?'':!lines.length?'':blocked?'Lote pendente. A aplicação automática está bloqueada.':!fromLocal()?'Para aplicar, use Consultar banco e mantenha os dados originais.':!localRead.write?'Atualize o conector para 2.17 e consulte de novo.':'Confira o lote e mantenha um backup. A confirmação grava na cópia aberta pelo conector.'
 }
 modal.addEventListener?.('cancel',e=>{if(writing)e.preventDefault()})
 applyButton.onclick=async()=>{
  if(writing||applyButton.disabled||!fromLocal()||!localRead.write||!report||partial||el('devTab').value!=='updates')return
  const original=localRead,lines=[...report.items,...report.headers]
  if(!lines.length||lines.join('\r\n').replaceAll('\r','')!==el('devSQL').value.replaceAll('\r',''))return
  const info='Empresa ['+params()[2]+'] · '+period()+' · '+(movement==='E'?'Entradas':'Saídas')+'\n'+report.items.length+' itens e '+report.headers.length+' cabeçalhos. '+report.skip.length+' documentos excluídos.'
  const estimated=Object.values(sources).filter(s=>s.startsWith('estimativa')).length
  if(!window.confirm('Gravar na cópia do banco aberta no conector?\n'+info+(estimated?'\nAtenção: '+estimated+' grupo(s) com rateio estimado por volume.':'')+'\nConfirme que conferiu a prévia e tem um backup. O lote será confirmado automaticamente após a verificação.'))return
  writing=true
  const locks=['devClose','devTab','xmlFiles','applyLocal','devCopy','devDownload'].map(el)
  const prior=locks.map(x=>x.disabled)
  locks.forEach(x=>x.disabled=true)
  let sent=false,committed=false
  try{
   applyMessage.textContent='Validando o administrador no Supabase…'
   const [year,month,company,mov]=params()
   const payload=JSON.stringify({scope:{action:'items',year:+year,month:+month,company:+company,movement:mov},snapshot:await sha(original.text),changes:lines.map(patch)})
   const permit=await authorize(await sha(original.code+'\n'+payload))
   if(!fromLocal()||localRead!==original||!modal.open)throw Error('Dados alterados. Consulte novamente.')
   applyMessage.textContent='Aplicando as alterações e conferindo os registros. Aguarde…'
   sent=true
   const res=await fetch('http://127.0.0.1:18764/aplicar',{method:'POST',headers:{'Content-Type':'application/json','X-Auvello':original.code},body:JSON.stringify({permit,payload}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(130000)})
   const txt=await res.text()
   if(!res.ok)throw Error(txt.slice(0,220))
   committed=true
   parse(txt,company,period(),mov)
   el('data').value=txt
   localRead={...original,text:txt}
   ingest()
   status('localState','Alterações confirmadas. '+lines.length+' registros atualizados e relidos. Confira o novo resultado abaixo.')
   window.alert('Lote gravado e relido. A conferência foi recalculada.\n'+info)
  }catch(e){
   if(sent)localRead=null
   applyMessage.textContent=committed?'Lote confirmado. Consulte novamente para atualizar a conferência.':sent&&(e.name==='TimeoutError'||e instanceof TypeError)?'Resposta interrompida. Consulte novamente antes de repetir.':e.message
  }finally{
   writing=false
   locks.forEach((x,i)=>x.disabled=prior[i])
   if(sent){applyButton.disabled=true;el('devCopy').disabled=el('devDownload').disabled=true}
  }
 }

 function resetDev(){
  applyButton.disabled=true;applyMessage.textContent=''
  post.clear()
  generation++;snapshot=make=report=null;manual={};sources={};partial=false;xml=new Map()
  display('xmlState','');display('resolved','');el('groupQuery').oninput=null;el('groupItems').replaceChildren()
  el('xmlFiles').value='';el('xmlFiles').disabled=false
  el('devTab').disabled=false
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
  applyButton.disabled=true;applyMessage.textContent=''
  const audit=el('devTab').value==='audit'
  let error=''
  display('closingInfo','')
  el('groupBatch').hidden=true
  post.expected(null)
  if(movement==='E'){
   try{
    if(detail.errors.length)throw Error(detail.errors.join(' · '))
    if(partial){
     const motivos=report.skip.filter(x=>!x.includes('Sem vínculo único'))
     if(report.missing)motivos.push(report.missing+' lançamento(s) do PDF sem vínculo.')
     throw Error(motivos.slice(0,3).join(' · ')+' Consulte Fora do SQL.')
    }
    const projected=new Map()
    display('closingInfo',closing(snapshot,report,ok,pages,modules.review.money,fmt,projected))
    const grouped=buckets(snapshot.result).sort(([a],[b])=>Number(!!(b.tax||b.split))-Number(!!(a.tax||a.split)))
    const changed=new Map(report.items.map((line,j)=>{
     const m=line.match(/WHERE COD_DOC = (\d+) AND COD_DOCIT = (\d+) /)
     return [m[1]+'/'+m[2],j+1]
    }))
    const rows=[],expected=new Map()
    let count=0
    for(const [p,g] of grouped)for(const r of g){
     const id=itemKey(r),v=projected.get(id),order=changed.get(id)
     if(order)count++
     expected.set(id,{key:r.key,vals:v})
     rows.push('NF '+p.num+' · DOC '+r.COD_DOC+' · item '+r.COD_DOCIT+' · '+(order?'UPDATE DOCIT nº '+order:'Sem alteração no item')+' · Base '+fmt(v[1])+' · ICMS '+fmt(v[2])+' · Isentas '+fmt(v[3])+' · Outras '+fmt(v[4]))
    }
    post.expected(expected)
    el('groupBatch').hidden=!rows.length
    display('groupTitle','Itens agrupados · '+count+' com UPDATE · '+(rows.length-count)+' sem alteração')
    el('groupQuery').value=''
    el('groupQuery').oninput=()=>{
     const term=el('groupQuery').value.trim().toLowerCase()
     dialogList('groupItems',rows.filter(t=>t.toLowerCase().includes(term)))
    }
    el('groupQuery').oninput()
   }catch(e){error='Projeção não conciliada. '+e.message;display('closingInfo',error)}
  }
  if(error&&!audit){
   el('devSQL').value=''
   el('devCopy').disabled=el('devDownload').disabled=true
   display('devInfo','UPDATE indisponível. '+error)
   return
  }
  const lines=audit?report.audit:[...report.items,...report.headers]
  presentWrite(lines,audit)
  el('devSQL').value=lines.join('\r\n')
  el('devCopy').disabled=el('devDownload').disabled=!lines.length
  display('devInfo',lines.length?(partial?'Lote parcial · ':'')+lines.length+' comandos · Firebird Dialeto 1 · sem COMMIT':report.skip.length||report.missing?'Nenhum comando para os documentos elegíveis. Veja os motivos em Fora do SQL.':'Os documentos conferidos já estão atualizados.')
 }
 function dialogList(id,rows){
  el(id).replaceChildren(...rows.map(t=>node('p',t)))
 }
 function resolve(f){
  const {group:g,p}=f
  // Em operações mistas, preserve as bases e créditos já conciliados.
  // Só complete Outras se cada item fechar e todas as somas coincidirem.
  if(movement==='E'&&p.type==='NF-e'&&g.length>1&&p.split&&p.cod==='1'&&
     p.bc>0&&p.other>0&&p.ex===0&&p.pct>0&&p.bc+p.other===p.op){
   const rows=[]
   for(const r of g){
    const n=r.n,b=n.BCICMSE_DOCIT,t=n.ICMSE_DOCIT,v=n.TOTAL_DOCIT
    if(r.CFOP_DOCIT!==p.cf||n.ALIQICMSE_DOCIT!==p.pct||
       ![v,b,t].every(Number.isSafeInteger)||v<=0||b<0||b>v||t<0||t>b||
       (n.ISENTO_DOCIT??0)!==0||[r.IPI_DOCIT,r.ICMSDESO_DOCIT,r.VRDESC_DOCIT].some(x=>(modules.review.money(x)??0)!==0))return
    rows.push([b,t,0,v-b])
   }
   if(![p.bc,p.tax,p.ex,p.other].every((target,j)=>rows.reduce((a,row)=>a+row[j],0)===target))return
   manual[f.id]=rows.map(row=>row.map(v=>(v/100).toFixed(2)))
   sources[f.id]='Outras por item = total menos base. Bases e créditos conferidos com o grupo.'
   return
  }
  if(movement!=='E'||p.type!=='NF-e'||p.bc||p.ex||p.pct||!p.tax||p.other!==p.op||g.reduce((v,i)=>v+i.n.TOTAL_DOCIT,0)!==p.op)return
  const key=g[0].key,items=xml.get(key)
  const valid=values=>values.every((v,j)=>Number.isSafeInteger(v)&&v>=0&&v<=g[j].n.TOTAL_DOCIT)&&values.reduce((n,x)=>n+x,0)===p.tax
  const db=g.map(i=>/^\d+(?:[.,]\d{1,2}0*)?$/.test(i.ICMSMONORET_DOCIT||'')?modules.review.money(i.ICMSMONORET_DOCIT):null)
  let values=db,source='SELECT'
  if(xml.has(key)){
   if(!items||items.size!==+g[0].NF_ITENS)return
   const rows=g.map(i=>items.get(+i.COD_DOCIT))
   if(rows.some((r,j)=>!r||r.total!==g[j].n.TOTAL_DOCIT))return
   values=rows.map(r=>r.credit);source='XML'
   if(db.some((v,j)=>v>0&&v!==values[j]))return
  }
  if(!items&&!valid(db)&&db.every(v=>v===null||v===0)&&g.every(i=>!i.ICMSMONORET_DOCIT||/^(?:0+(?:[.,]0+)?|null|<null>|\(null\))$/i.test(i.ICMSMONORET_DOCIT))){
   const estimate=byVolume(p,g)
   if(!estimate)return
   values=estimate.values;source=estimate.source
  }
  if(!valid(values))return
  manual[f.id]=g.map((i,j)=>['0',fmt(values[j]),'0',fmt(i.n.TOTAL_DOCIT)])
  sources[f.id]=source
 }
 function populate(){
  manual={};sources={}
  detail=movement==='E'?detailed(snapshot.result,xml,modules.review.money):{result:snapshot.result,errors:[],eligible:[],exact:[]}
  for(;;){
   report=make({...snapshot,result:detail.result,manual})
   const start=Object.keys(manual).length
   for(const f of report.forms)if(!manual[f.id])resolve(f)
   if(Object.keys(manual).length===start)break
  }
  const {items,headers,notes,skip,forms,unchanged,missing}=report
  const pending=forms.filter(f=>!manual[f.id])
  const blocked=skip.filter(x=>!x.includes('Sem vínculo único')).length
  partial=!!(blocked||missing)
  display('devCounts',(partial?'LOTE PARCIAL · ':skip.length?'ESCOPO DO PDF · ':'')+items.length+' UPDATE DOCIT · '+headers.length+' UPDATE DOC · '+unchanged+' sem alteração · '+skip.length+' documentos excluídos · '+missing+' lançamentos sem vínculo no sistema')
  const resolved=forms.filter(f=>manual[f.id])
  el('resolution').hidden=!resolved.length&&!detail.exact.length
  display('sourceInfo',(detail.exact.length+resolved.length)+' grupos calculados automaticamente · '+resolved.filter(f=>sources[f.id].startsWith('estimativa')).length+' por volume. O PDF confirma a soma do grupo. A divisão estimada pode diferir do XML.')
  dialogList('resolved',detail.exact.concat(resolved.map(f=>'NF '+f.p.num+' · '+sources[f.id])))
  display('devSelected','Documentos incluídos ('+notes.length+')')
  dialogList('devList',notes)
  el('exceptions').hidden=!skip.length&&!missing
  display('skipTitle','Fora do SQL · '+skip.length+' documentos do sistema · '+missing+' lançamentos do PDF sem vínculo')
  const serviceRows=movement==='E'?classify(snapshot.result,ok).outside:[]
  const reason=msg=>{
   const n=msg.match(/^Doc\. (\d+) · Sem vínculo único/ )?.[1]
   const matches=serviceRows.filter(x=>x.r.num===n)
   if(!n||!matches.length||snapshot.data.some(r=>r.num===n&&!matches.some(x=>x.r===r||itemKey(x.r)===itemKey(r))))return msg
   return 'Doc. '+n+' · CFOP '+[...new Set(matches.map(x=>x.r.CFOP_DOCIT))].join(', ')+' · Serviço fora do relatório de ICMS. Valores mantidos.'
  }
  serviceSkip=new Set(skip.filter(s=>reason(s).includes('Serviço fora do relatório de ICMS')))
  dialogList('skips',[...skip.map(reason),...snapshot.result.missing.map(x=>'PDF pág. '+x.page+' · '+x.type+' '+x.num+' · CFOP '+x.cf)])
  el('allocBox').hidden=!blocked&&!missing&&!forms.length&&!detail.eligible.length
  el('xmlZone').hidden=movement!=='E'||!detail.eligible.length
  el('pendingDetails').hidden=!pending.length
  el('pendingInfo').hidden=!blocked&&!missing
  display('pendingInfo',blocked+' documento(s) com pendência e '+missing+' lançamento(s) do PDF sem vínculo. O SQL exclui a nota inteira quando não consegue identificar a divisão por item. Consulte também Fora do SQL.')
  dialogList('allocRows',pending.map(f=>'NF '+f.p.num+' · CFOP '+f.p.cf+' · '+f.group.length+' itens · ICMS do grupo R$ '+fmt(f.p.tax)+' · valores individuais ausentes ou incompatíveis.'))
  el('devTab').disabled=false
  preview()
 }
 el('developer').onclick=async()=>{
  menu(false);resetDev()
  const version=generation
  modal.showModal()
  const label=(movement==='E'?'Entrada':'Saída')+' · '+period()+' · Empresa '+params()[2]
  if(sql())post.open({sql:sql(),period:period(),company:params()[2],movement,label,marks:marks.slice(),cst:el('cst').checked,original:ok.length&&!bad.length?{ok,pages,grand,name:el('docName').textContent}:null})
  if(!result||source!==params().join('/')){display('devState',label+(sql()?' · Para gerar UPDATEs, conclua a conferência inicial. Para conferir o banco, use a seção abaixo.':' · Informe a empresa e a competência em Conferência Item a Item.'));return}
  if(parsed.data.some(r=>!r.NF_ITENS||movement==='E'&&!('ICMSDESO_DOCIT' in r))){display('devState',label+' — Gere o novo SELECT da conferência e cole o resultado completo com NF_ITENS.');return}
  display('devState',label+' · Verificando permissão…')
  const ref=result
  try{
   const fn=await loadDeveloper()
   if(!modal.open||version!==generation||ref!==result)return
   make=fn
   snapshot={data:parsed.data,result,company:params()[2],period:period(),movement,cst:el('cst').checked}
   display('devState',label+' · v2.17'+(movement==='E'&&parsed.data.some(i=>!('QTDE_DOCIT' in i)||!('UN_DOCIT' in i))?' · Gere o novo SELECT com quantidade e unidade para calcular por volume.':''))
   display('devRule',movement==='E'?'Entradas · ICMS creditado em ICMSE e valor da operação do código 3 em Outras. '+(snapshot.cst?'Contab será usado como CST de entrada. Confira antes de executar.':'CST preservado.'):'Saídas · NF-e por item e totais da DOC. CT-e somente no cabeçalho da DOC. CST preservado.')
   populate()
   el('devContent').hidden=false
  }catch{display('devState','Não foi possível abrir o gerador. Verifique o acesso de administrador e o script 06_developer.sql no Supabase.')}
 }
 el('xmlFiles').onchange=async e=>{
  const files=Array.from(e.target.files),version=generation
  if(!snapshot||!files.length)return
  e.target.value='';e.target.disabled=true
  applyButton.disabled=true
  el('devTab').disabled=el('devCopy').disabled=el('devDownload').disabled=true
  el('devSQL').value=''
  display('xmlState','Lendo XMLs no navegador…')
  const next=new Map(),keys=new Set(detail.eligible)
  let rejected=0
  for(const file of files){
   try{
    if(file.size>12000000)throw Error()
    const parsed=readInvoice(await file.text())
    if(!keys.has(parsed.key))throw Error()
    if(next.has(parsed.key)){next.set(parsed.key,null);throw Error()}
    next.set(parsed.key,parsed.items)
   }catch{rejected++}
   if(version!==generation||!modal.open)return
  }
  xml=next;e.target.disabled=false
  populate()
  display('xmlState',files.length+' arquivo(s) lidos · '+rejected+' ignorado(s) ou repetido(s). Veja as notas identificadas e as pendências.')
 }
 el('devTab').onchange=preview
 el('devCopy').onclick=async()=>{
  try{await navigator.clipboard.writeText(el('devSQL').value);display('devInfo',partial?'SQL parcial copiado. Confira as exclusões.':'SQL copiado.')}
  catch{el('devSQL').select();display('devInfo','Pressione Ctrl + C para copiar.')}
 }
 el('devDownload').onclick=()=>{
  const link=document.createElement('a')
  link.download=[partial?'PARCIAL':'PDF',el('devTab').value,movement==='E'?'Entradas':'Saidas',period(),params()[2]].join('_')+'.sql'
  link.href=URL.createObjectURL(new Blob([el('devSQL').value+'\r\n'],{type:'text/plain'}))
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500)
 }
}

return summary
}
function readInvoice(text){
 const check=b=>{if(!b)throw Error('XML incompatível')}
 check(!/<!DOCTYPE|<!ENTITY/i.test(text))
 const dom=new DOMParser().parseFromString(text,'application/xml')
 const ns='http://www.portalfiscal.inf.br/nfe'
 const many=(e,tag)=>Array.from(e.children).filter(x=>x.localName===tag&&x.namespaceURI===ns)
 const one=(e,tag)=>{const a=many(e,tag);check(a.length===1);return a[0]}
 const val=(e,t)=>one(e,t).textContent.trim()
 const cents=s=>{check(/^\d{1,13}(\.\d{1,2})?$/.test(s));return Math.round(Number(s)*100)}
 const root=one(dom,'nfeProc'),inf=one(one(root,'NFe'),'infNFe'),prot=one(one(root,'protNFe'),'infProt')
 const key=val(prot,'chNFe')
 check(/^\d{44}$/.test(key)&&key.slice(20,22)==='55'&&inf.getAttribute('Id')==='NFe'+key&&['100','150'].includes(val(prot,'cStat')))
 const items=new Map()
 for(const det of many(inf,'det')){
  const n=Number(det.getAttribute('nItem')),prod=one(det,'prod')
  check(Number.isInteger(n)&&n>0&&!items.has(n))
  const icms=one(one(det,'imposto'),'ICMS')
  const ret=icms.getElementsByTagNameNS(ns,'vICMSMonoRet')
  check(ret.length<=1)
  const credit=ret.length?cents(ret[0].textContent.trim()):0
  items.set(n,{total:cents(val(prod,'vProd')),credit})
 }
 check(items.size)
 return {key,items}
}
