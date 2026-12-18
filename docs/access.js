import {url,key} from './config.js'
import {start} from './studio.mjs?v=217'
const el=id=>document.getElementById(id)
let session,me,summary,items=[],editing,checking=false

const date=s=>s.split('-').reverse().join('/')
const msg=(id,text)=>el(id).textContent=text
function leave(reason=''){
 document.querySelectorAll('dialog[open]').forEach(x=>x.close())
 el('app').hidden=true
 session=null
 location.replace(location.pathname+'?status='+reason)
}
const info={blocked:'Acesso bloqueado. Fale com o administrador.',expired:'Seu prazo terminou. Solicite a renovação.',updated:'Senha salva com sucesso. Entre com sua nova senha.',unknown:'Usuário sem acesso. Consulte o administrador.',timeout:'Sua sessão terminou. Entre novamente.',offline:'Não foi possível confirmar o acesso. Verifique a conexão.'}
msg('loginMsg',info[new URLSearchParams(location.search).get('status')]||'')
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[\w-]+$/.test(key)){
 msg('loginMsg','Serviço indisponível. Verifique a configuração do Supabase.')
 el('loginForm').hidden=true
}
const errors={...info,login:'Usuário ou senha incorretos. Após cinco erros, aguarde 10 minutos.',current:'Confira sua senha atual.',reuse:'Escolha uma senha diferente da atual.',temporary:'Troque a senha temporária.',password:'Informe uma senha de pelo menos 12 caracteres.',username:'Use de 3 a 32 letras sem acento, números, ponto, hífen ou sublinhado. Comece com letra ou número.',denied:'Acesso negado.'}
async function post(name,body){
 let res
 try{res=await fetch(url+'/rest/v1/rpc/av22_'+name,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(18000),cache:'no-store',redirect:'error'})}
 catch{throw Error('Sem resposta do servidor. Verifique a conexão.')}
 const data=await res.json().catch(()=>null)
 if(!res.ok||!data)throw Error(data?.code==='23505'?'Usuário já cadastrado.':data?.message==='senha_invalida'?errors.password:'Falha na solicitação. Confira a instalação da versão 2.2 no Supabase.')
 if(data.error){
  if(session&&['timeout','blocked','expired'].includes(data.error))leave(data.error)
  throw Error(errors[data.error]||'Acesso indisponível.')
 }
 return data
}
const rpc=(name,args={})=>post('api',{p_token:session?.access_token,p_action:name,p_body:args})
function strong(value){
 if(value.trim().length<12||new TextEncoder().encode(value).length>72)throw Error('Use pelo menos 12 caracteres e no máximo 72 bytes. Acentos ocupam mais de um byte.')
}
function action(id,output,fn){
 const obj=el(id),form=obj.tagName==='FORM'
 obj[form?'onsubmit':'onclick']=async e=>{
  e.preventDefault()
  const button=form?obj.querySelector('button:not([type])'):obj
  button.disabled=true
  msg(output,'')
  try{await fn(e)}catch(err){msg(output,err.message)}finally{button.disabled=false}
 }
}
async function validate(){
 const access=await rpc('access')
 if(access?.status!=='ok'){leave(access?.status||'unknown');return false}
 if(me&&me.admin!==access.admin){leave('timeout');return false}
 me=access
 msg('validity',me.admin?'Administrador':'Válido até '+date(me.expires))
 return true
}
async function check(){
 if(checking||!session||!summary)return
 checking=true
 try{await validate()}catch{leave('offline')}finally{checking=false}
}
let first=false
function reveal(show){
 for(const id of ['nextPass','repeatPass'])el(id).type=show?'text':'password'
 msg('viewPass',show?'Ocultar novas senhas':'Mostrar novas senhas')
 el('viewPass').setAttribute('aria-pressed',String(show))
}
el('viewPass').onclick=()=>reveal(el('nextPass').type==='password')
el('nextPass').oninput=el('repeatPass').oninput=()=>{
 const a=el('nextPass').value,b=el('repeatPass').value
 msg('passMsg','')
 let hint=''
 try{strong(a);hint=b?(a===b?'As senhas coincidem.':'As senhas ainda não coincidem.'):'Confirme a nova senha.'}
 catch(err){hint=err.message}
 msg('passHelp',hint)
}
function openPassword(initial){
 first=initial
 reveal(false)
 msg("passHelp","")
 el('changeForm').reset()
 el('currentLabel').hidden=initial
 el('current').required=!initial
 msg('passMsg','')
 msg('passTitle',initial?'Defina sua senha pessoal':'Alterar senha')
 el('changePass').showModal()
}
el('change').onclick=()=>openPassword(false)
el('backPass').onclick=()=>el('changePass').close()
el('changePass').onclose=()=>{
 el('changeForm').reset()
 if(first){session=null;el('password').value='';first=false}
}
action('changeForm','passMsg',async()=>{
 const password=el('nextPass').value
 strong(password)
 if(password!==el('repeatPass').value)throw Error('As senhas não coincidem.')
 const saved=await rpc('password',{current:first?el('password').value:el('current').value,password})
 if(!saved.ok)throw Error('Não foi possível confirmar a troca de senha.')
 leave('updated')
})
action('loginForm','loginMsg',async e=>{
 const change=e.submitter===el('definePass')
 if(el('definePass').disabled)return
 el('definePass').disabled=true
 try{
 msg('loginMsg','Verificando acesso…')
 const data=await post('login',{p_login:el('username').value.trim().toLowerCase(),p_password:el('password').value})
 if(!data?.access_token)throw Error(errors.login)
 session=data
 msg('loginMsg','')
 if(data.temporary||change){openPassword(true);return}
 try{
  if(!await validate())return
  const src=await rpc('engine'),modules={}
  for(const k of ['review','saidas','extract']){
   if(!src?.[k])throw Error('Módulo ausente.')
   const uri=URL.createObjectURL(new Blob([src[k]],{type:'text/javascript'}))
   try{modules[k]=await import(uri)}finally{URL.revokeObjectURL(uri)}
  }
  window.cloudReady=true
  summary=start(modules,me.admin,async()=>{
   if(!me.admin||!await validate()||!me.admin)throw Error('Acesso restrito.')
   const {source: original}=await rpc('developer')
   const source=adaptarPrecisao(original)
   const uri=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
   try{return (await import(uri)).generate}finally{URL.revokeObjectURL(uri)}
  },validate,async hash=>{
   if(!me?.admin||!await validate()||!me?.admin)throw Error('É necessário entrar como administrador.')
   let response
   try{response=await post('issue217',{p_token:session.access_token,p_hash:hash})}
   catch(e){throw Error('Sem autorização. Confira a sessão de administrador, a conexão e a instalação da autorização 2.17 no Supabase.')}
   if(!/^[a-f0-9]{64}$/.test(response?.permit))throw Error('O Supabase não autorizou a gravação.')
   return response.permit
  })
 }catch{session=null;me=null;throw Error('Falha ao abrir o sistema. Confira a instalação do banco e entre novamente.')}
 el('password').value=''
 el('gate').hidden=true;el('app').hidden=false;el('account').hidden=false
 msg('identity',me.login+' · '+el('validity').textContent)
 el('signed').hidden=false;el('adminLink').hidden=!me.admin
 setTimeout(()=>leave('timeout'),Math.max(1,data.expires_in||3600)*1000)
 setInterval(check,30000)
 window.addEventListener('focus',check)
 if(me.admin){
  window.addEventListener('hashchange',()=>{if(location.hash==='#admin')el('refresh').click()})
  if(location.hash==='#admin')el('refresh').click()
 }
 }finally{el('definePass').disabled=false}
})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
async function exit(){
 el('app').hidden=true
 try{await rpc('logout')}finally{leave()}
}
el('exit').onclick=el('logout').onclick=exit
el('closeAccount').onclick=()=>el('profile').close()
const dialog=el('profile')
function notice(text){msg('notice',text)}
async function history(){
 const owner=session
 const rows=await rpc('history')
 if(session!==owner)return
 const list=el('records')
 list.replaceChildren()
 if(!rows.length)list.textContent='Nenhum resumo salvo.'
 for(const row of rows){
  const card=document.createElement('article'),info=document.createElement('small'),remove=document.createElement('button')
  card.textContent=row.period.split('-').reverse().join('/')+' · '+(row.movement==='E'?'Entrada':'Saída')+' · '+new Date(row.created_at).toLocaleDateString('pt-BR')
  info.textContent=row.matched+' conferem · '+row.pending+' pendentes · '+row.missing+' sem vínculo'
  remove.textContent='Excluir'
  remove.onclick=async()=>{
   if(!confirm('Excluir este resumo?'))return
   try{await rpc('delete',{id:row.id});await history()}catch(e){notice(e.message)}
  }
  card.append(info,remove)
  list.append(card)
 }
}
el('closeAccount').onclick=()=>dialog.close()
action("account","notice",async()=>{
 dialog.showModal()
 if(session)await history()
})
action('saveReport','saveInfo',async()=>{
 const report=summary()
 if(report){await rpc('report',report);msg('saveInfo','Resumo salvo no histórico privado.')}
})
const node=(tag,text)=>{const x=document.createElement(tag);x.textContent=text;return x}
const state=u=>u.blocked?'Bloqueado':u.expires<me.today?'Vencido':'Ativo'
function render(){
 const query=el('find').value.toLowerCase().trim()
 const stats=el('stats'),list=el('members')
 stats.replaceChildren();list.replaceChildren()
 for(const [status,label] of [['Ativo','Ativos'],['Vencido','Vencidos'],['Bloqueado','Bloqueados']]){
  const box=node('div',label)
  box.append(node('strong',items.filter(u=>state(u)===status).length))
  stats.append(box)
 }
 for(const u of items.filter(u=>(u.full_name+' '+u.login).toLowerCase().includes(query))){
  const row=node('div',''),who=node('div',''),tag=node('span',state(u))
  row.className='member';tag.className='badge '+state(u)
  who.append(node('strong',u.full_name),node('small',u.login+(u.needs_password?' · Definir senha':u.temporary?' · Senha temporária':'')))
  const edit=node('button','Editar / renovar'),block=node('button',u.blocked?'Desbloquear':'Bloquear')
  edit.onclick=()=>openEditor(u)
  block.onclick=async()=>{
   if(!confirm(block.textContent+' o acesso de '+u.login+'?'))return
   block.disabled=true
   try{await rpc('block',{id:u.id,blocked:!u.blocked});await refresh()}
   catch(e){msg('adminMsg',e.message)}finally{block.disabled=false}
  }
  row.append(who,tag,node('span',date(u.expires)),edit,block);list.append(row)
 }
 if(!list.children.length)list.append(node('p',query?'Nenhum resultado.':'Cadastre a primeira pessoa para liberar o acesso.'))
}
async function refresh(){
 if(!await validate())return
 items=await rpc('members')
 render()
}
action('refresh','adminMsg',refresh)
el('find').oninput=render
function openEditor(u){
 editing=u
 msg('editTitle',u?'Editar acesso':'Cadastrar pessoa')
 msg('editMsg',!u||u.needs_password?'Defina uma senha temporária e entregue-a ao cliente em privado.':'Deixe a senha vazia para manter a atual. Ao salvar, a sessão do cliente será encerrada. O bloqueio é mantido.')
 el('newPassword').required=!u||u.needs_password
 el('newPassword').value=''
 el('person').value=u?.full_name||''
 el('address').value=u?.login||''
 el('address').readOnly=false
 el('until').value=u?.expires||''
 el('edit').showModal()
}
el('newUser').onclick=()=>openEditor(null)
el('cancel').onclick=()=>el('edit').close()
for(const b of document.querySelectorAll('[data-days]'))b.onclick=()=>{
 const input=el('until'),dt=new Date((input.value>me.today?input.value:me.today)+'T00:00:00Z')
 dt.setUTCDate(dt.getUTCDate()+Number(b.dataset.days))
 input.value=dt.toISOString().slice(0,10)
}
el('edit').onclose=()=>{el('newPassword').value=''}
action('editForm','editMsg',async()=>{
 const login=el('address').value.trim().toLowerCase(),password=el('newPassword').value
 if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(login))throw Error(errors.username)
 if(login===me.login)throw Error('Este usuário é o administrador.')
 if(password)strong(password)
 await rpc('save',{id:editing?.id||null,login,name:el('person').value.trim(),until:el('until').value,password})
 el('edit').close()
 el('find').value=''
 el('refresh').click()
})

// Compatibilidade com o gerador privado anterior à 2.13.
// Apenas o valor original usado no WHERE pode ter mais de duas casas.
// Mantém o cálculo de destino e os controles de acesso do gerador.
function adaptarPrecisao(source){
 const marcador='dec(cents(r[k]))'
 if(!source.includes(marcador))return source
 const origem=String.raw`
function valorOriginal(r,k){
 const bruto=String(r[k]).trim()
 const valor=/^-?(?:\d+|\d{1,3}(?:\.\d{3})+),\d+$/.test(bruto)
   ?bruto.replaceAll('.','').replace(',','.'):bruto
 const partes=/^(-?)(\d+)(?:\.(\d+))?$/.exec(valor)
 const erro=k+(k.endsWith('_DOCIT')?' · item '+r.COD_DOCIT:'')+' · valor inválido ou fora da precisão suportada ('+bruto.slice(0,40)+')'
 need(partes,erro)
 const inteiro=partes[2].replace(/^0+(?=\d)/,'')
 const fracao=(partes[3]||'').replace(/0+$/,'')
 need(inteiro.length<=12&&fracao.length<=18&&inteiro.length+fracao.length<=18,erro)
 return (inteiro==='0'&&!fracao?'':partes[1])+inteiro+'.'+fracao.padEnd(2,'0')
}
`
 return source.replace(marcador,'valorOriginal(r,k)')+'\n'+origem
}
