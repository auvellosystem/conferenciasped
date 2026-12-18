import {url,key} from './config.js'
import {start} from './studio.mjs?v=21'
const el=id=>document.getElementById(id)
let session,me,summary,items=[],editing,checking=false
const table='/rest/v1/auvello_reports'
const date=s=>s.split('-').reverse().join('/')
const msg=(id,text)=>el(id).textContent=text
function leave(reason=''){
 document.querySelectorAll('dialog[open]').forEach(x=>x.close())
 el('app').hidden=true
 session=null
 location.replace(location.pathname+'?status='+reason)
}
const info={blocked:'Acesso bloqueado. Fale com o administrador.',expired:'Seu prazo terminou. Solicite a renovação.',unknown:'E-mail sem acesso. Consulte o administrador.',timeout:'Sua sessão terminou. Entre novamente.',offline:'Não foi possível confirmar o acesso. Verifique a conexão.'}
msg('loginMsg',info[new URLSearchParams(location.search).get('status')]||'')
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[\w-]+$/.test(key)){
 msg('loginMsg','Serviço indisponível. Verifique a configuração do Supabase.')
 el('sendCode').hidden=true
}
async function request(path,method='GET',body){
 const headers={apikey:key,'Content-Type':'application/json'}
 if(session)headers.Authorization='Bearer '+session.access_token
 let res
 try{res=await fetch(url+path,{method,headers,body:JSON.stringify(body),signal:AbortSignal.timeout(12000),cache:'no-store',redirect:'error'})}
 catch{throw Error('Sem resposta do servidor. Verifique a conexão.')}
 if(!res.ok){
  if(res.status===401&&session)leave('timeout')
  const err=await res.json().catch(()=>({}))
  throw Error(err.code==='23505'?'E-mail já cadastrado. Edite a validade existente.':res.status===429?'Aguarde antes de solicitar outro código.':path.endsWith('/otp')?'Não foi possível enviar o código. Verifique seu cadastro com o administrador.':path.endsWith('/verify')?'Código inválido ou vencido.':res.status===403?'Acesso negado.':'Não foi possível concluir a solicitação. Confira a configuração do Supabase.')
 }
 const raw=await res.text()
 return raw?JSON.parse(raw):null
}
const rpc=(name,args={})=>request('/rest/v1/rpc/av_'+name,'POST',args)
function action(id,output,fn){
 const obj=el(id),form=obj.tagName==='FORM'
 obj[form?'onsubmit':'onclick']=async e=>{
  e.preventDefault()
  const button=form?obj.querySelector('button:not([type])'):obj
  button.disabled=true
  msg(output,'')
  try{await fn()}catch(err){msg(output,err.message)}finally{button.disabled=false}
 }
}
let email
action('sendCode','loginMsg',async()=>{
 email=el('email').value.trim()
 await request('/auth/v1/otp','POST',{email,create_user:true})
 el('sendCode').hidden=true;el('verify').hidden=false
 msg('loginMsg','Confira a caixa de entrada de '+email+'.')
 el('otp').focus()
})
action('again','loginMsg',()=>{el('sendCode').hidden=false;el('verify').hidden=true;el('otp').value=''})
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
action('verify','loginMsg',async()=>{
 const data=await request('/auth/v1/verify','POST',{email,token:el('otp').value.trim(),type:'email'})
 if(!data?.access_token)throw Error('Código inválido.')
 session=data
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
   const source=await rpc('developer')
   const uri=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
   try{return (await import(uri)).generate}finally{URL.revokeObjectURL(uri)}
  })
 }catch{session=null;me=null;throw Error('Falha ao abrir o sistema. Confira a instalação do banco e solicite outro código.')}
 el('otp').value=''
 el('gate').hidden=true;el('app').hidden=false;el('account').hidden=false
 msg('identity',me.email+' · '+el('validity').textContent)
 el('signed').hidden=false;el('adminLink').hidden=!me.admin
 setTimeout(()=>leave('timeout'),Math.max(1,data.expires_in||3600)*1000)
 setInterval(check,30000)
 window.addEventListener('focus',check)
 if(me.admin){
  window.addEventListener('hashchange',()=>{if(location.hash==='#admin')el('refresh').click()})
  if(location.hash==='#admin')el('refresh').click()
 }
})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
async function exit(){
 el('app').hidden=true
 try{await request('/auth/v1/logout?scope=local','POST')}finally{leave()}
}
el('exit').onclick=el('logout').onclick=exit
el('closeAccount').onclick=()=>el('profile').close()
const dialog=el('profile')
function notice(text){msg('notice',text)}
async function history(){
 const owner=session
 const rows=await request(table+'?select=id,period,movement,matched,pending,missing,created_at&order=created_at.desc&limit=30')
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
   try{await request(table+'?id=eq.'+encodeURIComponent(row.id),'DELETE');await history()}catch(e){notice(e.message)}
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
 if(report){await request(table,'POST',report);msg('saveInfo','Resumo salvo no histórico privado.')}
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
 for(const u of items.filter(u=>(u.full_name+' '+u.email).toLowerCase().includes(query))){
  const row=node('div',''),who=node('div',''),tag=node('span',state(u))
  row.className='member';tag.className='badge '+state(u)
  who.append(node('strong',u.full_name),node('small',u.email))
  const edit=node('button','Editar / renovar'),block=node('button',u.blocked?'Desbloquear':'Bloquear')
  edit.onclick=()=>openEditor(u)
  block.onclick=async()=>{
   if(!confirm(block.textContent+' o acesso de '+u.email+'?'))return
   block.disabled=true
   try{await save(u.email,u.full_name,u.expires,!u.blocked,false);await refresh()}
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
 msg('editMsg',u?.blocked?'A renovação mantém o bloqueio. Desbloqueie na lista.':'O usuário receberá o código ao entrar no site.')
 el('person').value=u?.full_name||''
 el('address').value=u?.email||''
 el('address').readOnly=!!u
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
const save=(p_email,p_name,p_until,p_block,p_new)=>rpc('save',{p_email,p_name,p_until,p_block,p_new})
action('editForm','editMsg',async()=>{
 const address=el('address').value.trim().toLowerCase()
 if(address===me.email)throw Error('A conta administradora já tem acesso permanente.')
 await save(address,el('person').value.trim(),el('until').value,editing?.blocked||false,!editing)
 el('edit').close()
 el('find').value=''
 el('refresh').click()
})
