// A regra por volume só se aplica ao padrão de entrada já conciliado.
// Valores monetários em centavos e quantidade em milionésimos de litro.
const div=(n,d)=>(n+d/2n)/d
function micros(value){
 const s=String(value??'').trim().replace(',','.')
 if(!/^\d{1,10}(\.\d{1,6}0*)?$/.test(s))return 0n
 const [a,b='']=s.split('.')
 return BigInt(a+b.padEnd(6,'0').slice(0,6))
}
export function byVolume(p,g){
 if(!p.legacy||p.split||p.cod!=='3'||p.contab!=='061'||!['1653','2653'].includes(p.cf)||p.tax<=0||p.bc||p.ex||p.pct||p.other!==p.op)return
 const q=[]
 let kind=''
 for(const r of g){
  if(r.CFOP_DOCIT!==p.cf||r.n.ICMSE_DOCIT||r.n.VRDESC_DOCIT||r.n.IPI_DOCIT)return
  const name=r.NOM_DOCIT.trim().toUpperCase()
  const diesel=/\bDIESEL\b/.test(name),gas=/\bGASOLINA\b/.test(name)
  const excluded=/\b(ETANOL|ADITIVO)\b/.test(name)
  if(excluded&&!gas&&!diesel){q.push(0n);continue}
  if(excluded||diesel===gas||!['L','LT','LITRO','LITROS'].includes(r.UN_DOCIT?.trim().toUpperCase()))return
  const fuel=diesel?'diesel':'gasolina'
  if(kind&&kind!==fuel)return
  kind=fuel
  const v=micros(r.QTDE_DOCIT)
  if(!v)return
  q.push(v)
 }
 const total=q.reduce((s,n)=>s+n,0n)
 if(!total)return
 const rate=div(BigInt(p.tax)*1000000n,total)
 // Conferir o padrão histórico. Não estender a outros valores por litro.
 if(rate!==(kind==='diesel'?117n:157n))return
 const calc=a=>a.map(n=>Number(div(n*rate,1000000n)))
 const matches=a=>a.reduce((s,n)=>s+n,0)===p.tax&&a.every((v,i)=>v<=g[i].n.TOTAL_DOCIT)
 let values=calc(q),mode='litros do SELECT'
 if(!matches(values)){
  // Algumas NF-e informam qBCMonoRet com duas casas, mesmo com qCom mais precisa.
  values=calc(q.map(n=>div(n,10000n)*10000n))
  if(!matches(values))return
  mode='litros arredondados a 2 casas'
 }
 return {values,source:'estimativa por volume · '+mode+' × R$ '+(Number(rate)/100).toFixed(2).replace('.',',')+' · '+g.map((r,j)=>'item '+r.COD_DOCIT+' R$ '+(values[j]/100).toFixed(2).replace('.',',')).join(', ')}
}
