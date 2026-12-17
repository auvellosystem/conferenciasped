import {url,key} from './config.js'
import {summary} from './studio.mjs?v=cte3'
const el=id=>document.getElementById(id)
const dialog=el('profile')
let session,expiry
const table='/rest/v1/auvello_reports'
const ready=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)&&/^sb_publishable_[\w-]+$/.test(key)
window.cloudReady=ready
el('account').hidden=!ready
if((url||key)&&!ready)console.warn('Confira docs/config.js. Use a URL do projeto sem barra final e a chave publicável.')
function notice(message){el('notice').textContent=message}
async function request(path,method='GET',payload){
 const headers={apikey:key,'Content-Type':'application/json'}
 if(session)headers.Authorization='Bearer '+session.access_token
 const response=await fetch(url+path,{method,headers,body:JSON.stringify(payload),cache:'no-store',redirect:'error'})
 if(!response.ok){
  if(response.status===401&&session)clear()
  throw Error(response.status===429?'Limite atingido. Aguarde e tente novamente.':
   path===table||path.startsWith(table+'?')?'Falha no histórico. Confira a sessão e a configuração do banco.':
   path.endsWith('verify')?'Código inválido ou expirado.':'Falha de acesso. Confira a configuração e tente novamente.')
 }
 const text=await response.text()
 return text?JSON.parse(text):null
}
function action(id,fn){
 const target=el(id),form=target.tagName==='FORM'
 target[form?'onsubmit':'onclick']=async e=>{
  e.preventDefault()
  const button=form?target.querySelector('button'):target
  button.disabled=true
  notice('')
  try{await fn()}catch(error){
   const msg=error instanceof TypeError?'Verifique sua conexão.':error.message
   if(dialog.open)notice(msg)
   else el('saveInfo').textContent=msg
  }finally{button.disabled=false}
 }
}
function clear(){
 clearTimeout(expiry)
 session=null
 el('signed').hidden=el('verify').hidden=true
 el('sendCode').hidden=false
 el('records').replaceChildren()
 el('identity').textContent=el('otp').value=el('email').value=''
 el('account').textContent='Minha conta'
 notice('Sessão encerrada. Entre novamente para consultar seu histórico.')
}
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
action('account',async()=>{
 dialog.showModal()
 if(session)await history()
})
let email
action('sendCode',async()=>{
 email=el('email').value.trim()
 await request('/auth/v1/otp','POST',{email,create_user:true})
 el('sendCode').hidden=true
 el('verify').hidden=false
 notice('Confira o código enviado para '+email+'.')
 el('otp').focus()
})
action('again',()=>{el('sendCode').hidden=false;el('verify').hidden=true;el('otp').value=''})
action('verify',async()=>{
 const data=await request('/auth/v1/verify','POST',{email,token:el('otp').value.trim(),type:'email'})
 if(!data?.access_token)throw Error('Sessão inválida.')
 session=data
 expiry=setTimeout(clear,(data.expires_in||3600)*1000)
 el('verify').hidden=el('sendCode').hidden=true
 el('otp').value=''
 el('identity').textContent=email
 el('signed').hidden=false
 el('account').textContent='Meu histórico'
 await history()
})
action('saveReport',async()=>{
 if(!session){el('account').click();notice('Entre e clique novamente em Salvar resumo.');return}
 const report=summary()
 if(!report)return
 await request(table,'POST',report)
 el('saveInfo').textContent='Resumo salvo no histórico privado.'
})
action('logout',async()=>{
 try{await request('/auth/v1/logout?scope=local','POST')}finally{clear();location.reload()}
})
