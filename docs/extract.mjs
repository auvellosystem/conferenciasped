export const keys=['Número','Contab','Fis','Cod (*)','Base / operação','Alíq.','Imposto creditado'],colors=['#687383','#da2335','#ee7900','#f5cc00','#18934a','#245ddf','#db349a']
export const fields=['NUM_DOC','CSTICMSE_DOCIT','CFOP_DOCIT','Destino do imposto','BCICMSE_DOCIT','ALIQICMSE_DOCIT','ICMSE_DOCIT / OUTROS_DOCIT']
export function lines(items,w,page){
 let rows=[]
 for(let [s,x,y,width] of items.sort((a,b)=>a[2]-b[2])){
 let row=rows.at(-1)
 if(!row||Math.abs(row.y-y)>1.6){row={y,page,t:[]};rows.push(row)}
 for(let m of s.matchAll(/\S+/g)){
 let a=(x+m.index*width/s.length)/w,b=a+m[0].length*width/s.length/w
 row.t.push({a,b,v:m[0]})
 }
 }
 let entries=[],last
 for(let row of rows){
 row.t.sort((a,b)=>a.a-b.a)
 if(row.t.some(t=>/^(?:NF|CT)-?e$/i.test(t.v))){last=row;entries.push(row)}
 else if(last&&row.y-last.y<14&&row.t[0]?.v==='0,00'&&['2','3'].includes(row.t[1]?.v)){
 last.extra=row.t;last=null
 }
 }
 return entries
}
const cents=s=>/^([0-9]{1,3}(\.\d{3})+|\d+),\d{2}$/.test(s)?Number(s.replace(/[.,]/g,'')):NaN
export function extract(rows,marks,legacy=false){
 let ok=[],bad=[]
 for(let {page,t,extra} of rows){
 let a=t.map(o=>o.v),[date,type,serie,num,issued,cnpj,uf,value]=a
 let day=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date)
 let start=a[8]?.length===3?9:8
 let indices=[3,8,start,start+1,start+2,start+3,start+4]
 let [number,contab,cf,cod,base,rate,credit]=indices.map(i=>a[i])
 if(start===8)contab=''
 const pink=o=>o&&o.a>marks[5]+.011&&o.a<marks[6]+.031&&o.b>=marks[6]-.031
 const emptyPink=!t[start+4]||t[start+4].a>marks[6]+.06
 if(emptyPink)credit='0,00'
 let op=cents(value),amount=cents(base),paid=cents(credit),pct=cents(rate)
 let aligned=indices.every((i,k)=>{
 if(k===6)return emptyPink||pink(t[i])
 if(k===1&&!contab)return marks[1]>t[7].b&&marks[1]<t[8].a
 let o=t[i];return o&&Math.max(o.a-marks[k],marks[k]-o.b,0)<[.02,.012,.011,.009,.032,.012,.031][k]
 })
 if(!aligned||!marks.every((x,i)=>i===0||x>marks[i-1])||!day||!/^(?:NF|CT)-?e$/i.test(type)||!/^\d{1,3}$/.test(serie)||!/^\d{1,9}$/.test(num)||!/^\d{14}$/.test(cnpj)||!/^\d{4}$/.test(cf)||contab&&!/^\d{3}$/.test(contab)||!(/^[123]$/.test(cod))||!([op,amount,paid,pct].every(Number.isSafeInteger))||pct>10000||amount>op||paid>op||extra&&(cod!=='1'||cents(extra[2]?.v)!==op-amount||cents(extra[3]?.v)!==0||extra[1].v!=='3')){bad.push('pág. '+page+' • '+(num||'linha sem número'));continue}
 let dt=day[3]+'-'+day[2]+'-'+day[1],bc=legacy?(cod==='1'?amount:0):amount,ex=cod==='2'?amount:0
 let other=legacy?(cod==='3'?amount:cod==='1'?op-bc:0):(cod==='3'?paid:0)
 let tax=legacy?paid:cod==='1'?paid:0
 let portion=0,credit3=null
 if(extra){
 portion=cents(extra[2].v)
 let v=extra.find((o,i)=>i>3&&pink(o))
 if(v)credit3=cents(v.v)
 if(v&&(!Number.isSafeInteger(credit3)||credit3>portion)){bad.push('pág. '+page+' • '+num+' complemento inválido');continue}
 if(!legacy)other=credit3??0
 else tax+=credit3??0
 }
 ok.push({type:/^CT/i.test(type)?'CT-e':'NF-e',portion,credit3,page,num,serie,cnpj,cf,dt,op,amount,tax,pct,cod,bc,ex,other,contab,paid,legacy,split:!!extra})
 }
 return {ok,bad}
}
export function group(rows){
 let m=new Map()
 for(let r of rows){let id=[r.type,r.cnpj,r.serie,r.num].join('-');if(!m.has(id))m.set(id,[]);m.get(id).push(r)}
 return [...m.values()]
}
export const total=(arr,k)=>arr.reduce((s,r)=>s+r[k],0)
