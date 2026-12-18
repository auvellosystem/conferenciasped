export const itemKey=r=>r.COD_DOC+'/'+r.COD_DOCIT
export function buckets(result){
 const grouped=new Map()
 for(const x of [...result.good,...result.attention]){
  if(!x.p||x.r.cte)continue
  if(!grouped.has(x.p))grouped.set(x.p,[])
  grouped.get(x.p).push(x.r)
 }
 return [...grouped].filter(([,g])=>g.length>1)
}
export function service(r,pdf){
 return ['1933','2933'].includes(r.CFOP_DOCIT)&&!pdf.some(p=>+p.num===+r.num)
}
export function classify(result,pdf){
 const together=[],outside=[],pending=[]
 for(const x of result.attention){
  if(!x.p&&service(x.r,pdf))outside.push(x)
  else if(x.p&&x.why?.startsWith('PDF agrupado em ')&&!x.changes.length)together.push(x)
  else pending.push(x)
 }
 return {together,outside,pending}
}
export function credits(p,g,xml,money){
 if(p.type!=='NF-e'||p.bc||p.ex||p.pct||!p.tax||p.other!==p.op||g.reduce((a,r)=>a+r.n.TOTAL_DOCIT,0)!==p.op)return
 const db=g.map(i=>money(i.ICMSMONORET_DOCIT))
 const valid=values=>values.every((v,j)=>Number.isSafeInteger(v)&&v>=0&&v<=g[j].n.TOTAL_DOCIT)&&values.reduce((n,x)=>n+x,0)===p.tax
 const k=g[0].key
 if(xml.has(k)){
  const items=xml.get(k)
  if(!items||items.size!==+g[0].NF_ITENS)return {error:'XML duplicado ou número de itens divergente'}
  const rows=g.map(r=>items.get(+r.COD_DOCIT))
  if(rows.some((r,j)=>!r||r.total!==g[j].n.TOTAL_DOCIT))return {error:'Itens ou valores do XML divergentes'}
  const values=rows.map(r=>r.credit)
  if(!valid(values)||db.some((v,j)=>v>0&&v!==values[j]))return {error:'Créditos do XML incompatíveis com o banco ou PDF'}
  return {values,source:'XML'}
 }
 if(valid(db))return {values:db,source:'ICMSMONORET_DOCIT'}
}
// Vínculos individuais somente com origem por item. A projeção continua
// conferindo os valores resultantes contra o lançamento original do PDF.
export function detailed(result,xml,money){
 const mapping=new Map(),errors=[],exact=[],eligible=[]
 for(const [p,g] of buckets(result)){
  if(p.bc||p.ex||p.pct||!p.tax||p.other!==p.op||p.type!=='NF-e')continue
  eligible.push(g[0].key)
  const evidence=credits(p,g,xml,money)
  if(!evidence)continue
  if(evidence.error){errors.push('NF '+p.num+' · '+evidence.error);continue}
  exact.push('NF '+p.num+' · '+evidence.source+' · '+g.length+' itens')
  g.forEach((r,j)=>mapping.set(itemKey(r),{...p,op:r.n.TOTAL_DOCIT,amount:r.n.TOTAL_DOCIT,other:r.n.TOTAL_DOCIT,tax:evidence.values[j],paid:evidence.values[j]}))
 }
 const map=x=>mapping.has(itemKey(x.r))?{...x,p:mapping.get(itemKey(x.r))}:x
 return {errors,exact,eligible,result:{...result,good:result.good.map(map),attention:result.attention.map(map)}}
}
