function split(s,sep){
 let a=[],v='',q=false
 for(let i=0;i<s.length;i++){let x=s[i]
 if(x==='"'){if(q&&s[i+1]==='"'){v+='"';i++}else q=!q}
 else if(!q&&x===sep){a.push(v.trim());v=''}else v+=x}
 if(q)throw Error('Aspas incompletas no arquivo.')
 a.push(v.trim());return a
}
export function selectSQL(year,month,company,mov='E'){
 if(!['E','S'].includes(mov))return ''
 if(!/^\d{4}$/.test(year)||year<1900||year>9998||!/^([1-9]|1[012])$/.test(month)||!/^\d{1,9}$/.test(company)||+company<1)return ''
 const fmt=d=>d.toISOString().slice(0,10).split('-').reverse().join('.')
 const start=fmt(new Date(Date.UTC(+year,month-1,1))),end=fmt(new Date(Date.UTC(+year,+month,1)))
 const fields=mov==='S'?'I.COD_DOC, I.COD_DOCIT, I.NOM_DOCIT, I.CANC_DOCIT, I.CFOP_DOCIT, I.TOTAL_DOCIT, I.IPI_DOCIT, I.VRDESC_DOCIT, I.CST_DOCIT, I.BCICMS_DOCIT, I.ALIQICMS_DOCIT, I.ICMS_DOCIT, I.ISENTO_DOCIT, I.OUTROS_DOCIT, D.CFOPS_DOC, D.TOTALG_DOC, D.BCAUTO_DOC, D.ALIQAUTO_DOC, D.ICMSAUTO_DOC, D.CSTICMS_DOC, D.ISENTO_DOC, D.OUTROS_DOC, D.CANC_DOC':'I.*'
 return "SELECT "+fields+", D.NUM_DOC AS NF_NUMERO, D.CHAVENFE_DOC AS NF_CHAVE, D.COD_ESTAB AS NF_EMPRESA, D.EMISS_DOC AS NF_EMISSAO, D.MOV_DOC AS NF_MOVIMENTO FROM DOCIT I JOIN DOC D ON D.COD_DOC = I.COD_DOC WHERE D.EMISS_DOC >= '"+start+"' AND D.EMISS_DOC < '"+end+"' AND D.COD_ESTAB = "+Number(company)+" AND D.MOV_DOC = '"+mov+"'"
}
export const names={TOTAL_DOCIT:'Valor da operação',CFOP_DOCIT:'CFOP',BCICMSE_DOCIT:'Base ICMS',ALIQICMSE_DOCIT:'Alíquota',ICMSE_DOCIT:'Crédito ICMS',OUTROS_DOCIT:'Outras',ISENTO_DOCIT:'Isentas',CSTICMSE_DOCIT:'CST de entrada'}
const numeric=['TOTAL_DOCIT','BCICMSE_DOCIT','ALIQICMSE_DOCIT','ICMSE_DOCIT','OUTROS_DOCIT','ISENTO_DOCIT']
export function money(s){
 let v=String(s??'').trim().replace(/^R\$\s*/,'')
 if(!v||/^(null|<null>|\(null\))$/i.test(v))return null
 if(v.includes(','))v=v.replace(/\.(?=\d{3}(?:\.|,))/g,'').replace(',','.')
 if(!/^-?\d+(\.\d+)?$/.test(v)||!Number.isSafeInteger(Math.round(Number(v)*100)))return NaN
 return Math.round(Number(v)*100)
}
const norm=s=>String(s||'').replace(/^0+(?=\d)/,'')
export function parse(text,company,period,mov='E'){
 let lines=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/).filter(l=>l.trim()),header=lines.shift()||''
 let sep=['\t',';','|',','].find(s=>header.includes(s))
 if(!sep||!lines.length)throw Error('Cole os títulos das colunas e pelo menos uma linha. Use tabulação, ponto e vírgula ou CSV.')
 const cols=split(header,sep).map(x=>x.toUpperCase().replace(/^\w+\./,''))
 const mapped={}
 if(mov==='S'){
  for(const [k,candidates] of Object.entries({BCICMSE_DOCIT:['BCICMS_DOCIT','BCICMSS_DOCIT'],ALIQICMSE_DOCIT:['ALIQICMS_DOCIT','ALIQICMSS_DOCIT'],ICMSE_DOCIT:['ICMS_DOCIT','ICMSS_DOCIT'],CSTICMSE_DOCIT:['CST_DOCIT','CSTICMSS_DOCIT']})){
   const col=candidates.find(x=>cols.includes(x))
   if(col)mapped[k]=col
  }
 }
 const needed=['COD_DOC','COD_DOCIT','CFOP_DOCIT',...numeric].filter(k=>!cols.includes(mapped[k]||k))
 if(needed.length)throw Error('Colunas ausentes — '+needed.join(', '))
 if(!['NF_NUMERO','NF_CHAVE','NUM_DOC','CHAVENFE_DOC'].some(k=>cols.includes(k)))throw Error('Falta o número ou a chave da NF-e. Use o SELECT com DOC na etapa 1.')
 let data=[],seen=new Set(),ignored=0,outside=0
 for(let [idx,line] of lines.entries()){
  let values=split(line,sep)
  if(values.length>cols.length&&values.slice(cols.length).some(Boolean))throw Error('Linha '+(idx+2)+' com colunas a mais. Copie a grade com tabulação.')
  if(values.length<cols.length&&['COD_DOC','COD_DOCIT','TOTAL_DOCIT','CFOP_DOCIT',...numeric].some(k=>cols.indexOf(mapped[k]||k)>=values.length)&&idx!==lines.length-1)throw Error('Linha '+(idx+2)+' incompleta. Confira a seleção copiada.')
  let r=Object.fromEntries(cols.map((k,i)=>[k,values[i]??'']))
  r.mapped=mapped;r.outbound=mov==='S'
  for(const [k,col] of Object.entries(mapped))r[k]=r[col]
  const movement=(r.NF_MOVIMENTO||r.MOV_DOC||'').toUpperCase()
  if(movement&&movement!==mov)throw Error('Movimento diferente na linha '+(idx+2)+'. Confira se o resultado corresponde a '+(mov==='E'?'Entrada':'Saída')+'.')
  const est=r.NF_EMPRESA||r.COD_ESTAB||''
  if(est&&+est!==+company)throw Error('Empresa diferente na linha '+(idx+2)+'. Confira o SELECT.')
  const date=(r.NF_EMISSAO||r.EMISS_DOC||'').split(/[T ]/)[0].replace(/^(\d\d)[./-](\d\d)[./-](\d{4})$/,'$3-$2-$1')
  if(date&&/^\d{4}-\d\d-/.test(date)&&date.slice(0,7)!==period){outside++;continue}
  if([r.CANC_DOCIT,r.CANC_DOC].some(v=>v==='S')){ignored++;continue}
  const key=r.NF_CHAVE||r.CHAVENFE_DOC||''
  r.key=/^\d{44}$/.test(key)?key:''
  r.num=norm(r.NF_NUMERO||r.NUM_DOC||r.key.slice(25,34))
  if(!/^\d+$/.test(r.COD_DOC)||!/^\d+$/.test(r.COD_DOCIT))throw Error('Confira COD_DOC e COD_DOCIT na linha '+(idx+2)+'.')
  let id=norm(r.COD_DOC)+'/'+norm(r.COD_DOCIT)
  if(seen.has(id))throw Error('Item duplicado na exportação — '+id)
  seen.add(id)
  r.issue=!/^\d+$/.test(r.num)?'Número ausente. Use o SELECT com DOC.':r.key&&norm(r.key.slice(25,34))!==r.num?'Número incompatível com a chave.':key&&!r.key&&!/^(null|<null>)$/i.test(key)?'Chave inválida. Exporte como texto.':''
  r.n=Object.fromEntries([...numeric,'IPI_DOCIT','VRDESC_DOCIT'].map(k=>[k,money(r[k])]))
  for(const k of numeric)if(Number.isNaN(r.n[k])||r.n[k]===null&&k==='TOTAL_DOCIT')r.issue='Confira '+k+' na exportação.'
  data.push(r)
 }
 if(!data.length)throw Error('Nenhum item ativo na competência selecionada.')
 return {data,ignored,outside,mapped}
}
export const fmt=v=>(v/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})
function show(k,v){return v==null?'Vazio':typeof v==='number'?fmt(v)+(k==='ALIQICMSE_DOCIT'?'%':''):v}
const sum=(a,k)=>a.reduce((t,r)=>t+(r.n[k]||0),0)
const matches=(a,p)=>a.length&&(sum(a,'TOTAL_DOCIT')===p.op||sum(a,'TOTAL_DOCIT')+sum(a,'IPI_DOCIT')===p.op)
function assign(items,pdf){
 if(pdf.length===1)return {pairs:[[items,pdf[0]]],left:[],todo:[]}
 let left=items.slice(),todo=[...pdf],pairs=[]
 function take(a,p){pairs.push([a,p]);left=left.filter(x=>!a.includes(x));todo=todo.filter(x=>x!==p)}
 for(const p of pdf){
  const same=left.filter(r=>r.CFOP_DOCIT===p.cf)
  if(matches(same,p)&&pdf.filter(o=>o.cf===p.cf).length===1)take(same,p)
 }
 for(const p of todo.slice()){
  let choices=[...new Set(left.map(r=>r.CFOP_DOCIT))].map(k=>left.filter(r=>r.CFOP_DOCIT===k)).filter(a=>matches(a,p))
  if(!choices.length)choices=left.filter(r=>matches([r],p)).map(r=>[r])
  if(choices.length===1&&todo.filter(o=>matches(choices[0],o)).length===1)take(choices[0],p)
 }
 if(todo.length===1&&left.length&&left.every(r=>r.CFOP_DOCIT===todo[0].cf))take(left,todo[0])
 return {pairs,left,todo}
}
const headerMap={CFOP_DOCIT:'CFOPS_DOC',TOTAL_DOCIT:'TOTALG_DOC',BCICMSE_DOCIT:'BCAUTO_DOC',ALIQICMSE_DOCIT:'ALIQAUTO_DOC',ICMSE_DOCIT:'ICMSAUTO_DOC',ISENTO_DOCIT:'ISENTO_DOC',OUTROS_DOCIT:'OUTROS_DOC'}
function reviewCT(rs,entries,mark){
 const h=rs[0],p=entries[0],parts=sum(rs,'TOTAL_DOCIT')
 const r={...h,cte:true,CFOP_DOCIT:h.CFOPS_DOC||'',COD_DOCIT:'',NOM_DOCIT:rs.map(x=>x.COD_DOCIT+' • '+(x.NOM_DOCIT||'Componente')+' R$ '+fmt(x.n.TOTAL_DOCIT)).join(' + '),n:{TOTAL_DOCIT:parts}}
 const stop=msg=>mark(r,msg,[],p)
 if(!h.key)return stop('Falta a chave do CT-e para confirmar modelo, série e emitente.')
 if(entries.length!==1)return stop('Há mais de um lançamento para este CT-e no PDF. Confira a divisão por CFOP.')
 const cols=[...Object.values(headerMap),'CSTICMS_DOC']
 if(cols.some(k=>!(k in h)))return stop('O SELECT antigo não inclui os dados da DOC. Crie e cole o novo SELECT de Saída.')
 if(cols.some(k=>rs.some(x=>x[k]!==h[k])))return stop('O cabeçalho da DOC varia entre componentes. Revise a exportação.')
 const v=Object.fromEntries(Object.entries(headerMap).map(([k,col])=>[k,k==='CFOP_DOCIT'?h[col]:money(h[col])]))
 if(Object.entries(v).some(([k,x])=>k==='CFOP_DOCIT'?!x:!Number.isFinite(x)))return stop('Campo fiscal ausente ou inválido na DOC. Confira '+cols.filter(k=>!h[k]||k!=='CFOPS_DOC'&&!Number.isFinite(money(h[k]))).join(', ')+'.')
 const changes=[],cst=h.CSTICMS_DOC.padStart(2,'0')
 const check=(field,column,a,b)=>{if(a!==b)changes.push({field,column,from:show(field,a),to:show(field,b)})}
 const total=v.TOTAL_DOCIT
 r.n.TOTAL_DOCIT=total
 r.detail='DOC • Base R$ '+fmt(v.BCICMSE_DOCIT)+' • '+fmt(v.ALIQICMSE_DOCIT)+'% • ICMS R$ '+fmt(v.ICMSE_DOCIT)+' • CST '+(h.CSTICMS_DOC?cst:'ausente')
 if(['40','41'].includes(cst)&&['ISENTO_DOCIT','OUTROS_DOCIT','BCICMSE_DOCIT','ALIQICMSE_DOCIT','ICMSE_DOCIT'].every(k=>v[k]===0)){
  v.ISENTO_DOCIT=total
  r.detail+=' • Isentas ou não tributadas R$ '+fmt(total)+' pelo CST '+cst+' e TOTALG_DOC. ISENTO_DOC está zerado.'
 }
 const expected={TOTAL_DOCIT:p.op,CFOP_DOCIT:p.cf,BCICMSE_DOCIT:p.bc,ALIQICMSE_DOCIT:p.pct,ICMSE_DOCIT:p.tax,ISENTO_DOCIT:p.ex,OUTROS_DOCIT:p.other}
 for(const [k,b] of Object.entries(expected))check(k,k==='ISENTO_DOCIT'&&v[k]!==money(h.ISENTO_DOC)?'CSTICMS_DOC / TOTALG_DOC':headerMap[k],v[k],b)
 const notes=[]
 if(parts!==total)notes.push('Soma da DOCIT R$ '+fmt(parts)+' diverge da DOC de R$ '+fmt(total)+'.')
 if(!h.CSTICMS_DOC)notes.push('CST ausente na DOC.')
 if(['40','41'].includes(cst)&&(v.BCICMSE_DOCIT||v.ICMSE_DOCIT||v.ALIQICMSE_DOCIT))notes.push('Revise o CST e os valores de ICMS da DOC.')
 mark(r,notes.join(' '),changes,p)
}
export function compare(data,pdf,{cst=false}={}){
 let good=[],attention=[],missing=[],docs=new Map(),refs=new Map(),used=new Set(),candidates=new Map(),counts=new Map()
 const put=(m,k,v)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(v)}
 for(let r of data)put(docs,r.COD_DOC,r)
 for(let p of pdf)put(refs,[norm(p.num),p.cnpj,norm(p.serie),p.type==='CT-e'?'57':'55'].join('/'),p)
 for(let [id,rs] of docs){
  let r=rs[0],keys=[...refs.keys()].filter(k=>k.split('/')[0]===r.num&&(!r.key||k===[r.num,r.key.slice(6,20),norm(r.key.slice(22,25)),r.key.slice(20,22)].join('/')))
  if(rs.some(x=>x.num!==r.num||x.key!==r.key||x.issue))keys=[]
  candidates.set(id,keys)
  if(keys.length===1)counts.set(keys[0],(counts.get(keys[0])||0)+1)
 }
 const mark=(r,why,changes=[],p=null)=>{(why||changes.length?attention:good).push({r,why,changes,p})}
 for(let [id,rs] of docs){
  const keys=candidates.get(id),k=keys[0]
  if(keys.length!==1||counts.get(k)!==1){
   for(const r of rs)mark(r,r.issue||rs.find(x=>x.issue)?.issue||(keys.length?'Mais de um vínculo possível. Confira modelo, série, emitente e chave.':'Sem correspondência no PDF. Confira nota, chave e período.'))
   continue
  }
  used.add(k)
  let entries=refs.get(k)
  if(rs[0].outbound&&entries[0].type==='CT-e'){reviewCT(rs,entries,mark);continue}
  const a=assign(rs,entries)
  let {pairs,left,todo}=a
  for(let r of left)mark(r,'Vínculo por CFOP inconclusivo. Confira os valores e a divisão dos itens.')
  missing.push(...todo)
  for(let [set,p] of pairs){
   let grouped=set.length>1
   let base={BCICMSE_DOCIT:p.bc,ICMSE_DOCIT:p.tax,OUTROS_DOCIT:p.other,ISENTO_DOCIT:p.ex}
   if(!matches(set,p))base.TOTAL_DOCIT=p.op
   for(let r of set){
    const changes=[]
    function check(k,actual,target,group=false){
     if(actual!==target)changes.push({field:k,column:r.mapped?.[k]||k,from:show(k,actual),to:show(k,target),group})
    }
    check('CFOP_DOCIT',r.CFOP_DOCIT,p.cf)
    for(let [field,target] of Object.entries(base)){
     let actual=grouped?sum(set,field):r.n[field]??0
     check(field,actual,target,grouped)
    }
    if(!grouped||p.bc===0||r.n.BCICMSE_DOCIT>0)check('ALIQICMSE_DOCIT',r.n.ALIQICMSE_DOCIT??0,p.pct)
    if(cst&&p.contab)check('CSTICMSE_DOCIT',r.CSTICMSE_DOCIT?.padStart(3,'0')||null,p.contab)
    let why=''
    if(grouped){
     const simple=p.bc===0&&p.tax===0&&p.ex===0&&p.other===p.op&&matches(set,p)
     if(simple){
      const op=r.n.TOTAL_DOCIT+(sum(set,'TOTAL_DOCIT')===p.op?0:r.n.IPI_DOCIT||0)
      for(let field of Object.keys(base)){
       const i=changes.findIndex(x=>x.field===field)
       if(i!==-1)changes.splice(i,1)
       check(field,r.n[field]??0,field==='OUTROS_DOCIT'?op:0)
      }
     }else why='PDF agrupado em '+set.length+' itens. '+(changes.some(x=>x.group)?'Revise o total do grupo.':'Confira a divisão individual mesmo com os totais iguais.')
    }
    if(changes.some(x=>x.field==='TOTAL_DOCIT'))why+=' Confira IPI e descontos antes de alterar valores comerciais.'
    mark(r,why,changes,p)
   }
  }
 }
 for(let [k,entries] of refs)if(!used.has(k))missing.push(...entries)
 return {good,attention,missing}
}
