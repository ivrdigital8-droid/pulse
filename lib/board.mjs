import {tone} from './pulse.mjs'
export const H=3600000
export function combine(d){
 const map=new Map(),hidden=new Set()
 for(const x of d.social?.rows||[])if(x.decision==='hide')hidden.add(x.u)
 for(const x of d.news?.records||[]){
 if(x.post||hidden.has(x.u))continue
 map.set(x.u,{...x,title:x.t,platform:'News',author:x.s,kind:'News',key:x.u})
 }
 for(const x of [...d.videos?.rows||[],...d.social?.rows||[]]){
 if(hidden.has(x.u))continue
 const prev=map.get(x.u)
 const video=x.video||prev?.kind==='Videos'||!x.terms
 map.set(x.u,{...prev,...x,kind:video?'Videos':'Social',tone:tone(x.title||''),hot:x.hot||x.rising})
 }
 return [...map.values()].filter(x=>x.d&&/^https:\/\//.test(x.u)).map(x=>({...x,lang:/[\u0600-\u06ff]/.test(x.title)?'Urdu script':'Other scripts',pending:!!x.flag&&!x.decision}))
}
export function matches(row,q){
 const value=[row.title,row.platform,row.author,...row.terms||[]].join(' ').toLowerCase()
 return q.toLowerCase().split(/\s+or\s+|\|/).some(group=>group.split(/\s+and\s+/).every(t=>{const s=t.trim().replaceAll('"','');return s.startsWith('-')?!value.includes(s.slice(1)):value.includes(s)}))
}
export function countBy(rows,field){
 const m=new Map()
 for(const r of rows)for(const k of new Set([r[field]].flat().filter(Boolean)))m.set(k,(m.get(k)||0)+1)
 return [...m].sort((a,b)=>b[1]-a[1])
}
export function graph(rows,now,hours){
 const n=12,series=Array.from({length:n},(_,i)=>({at:now-(n-i)*hours*H/n,News:0,Social:0,Videos:0,Positive:0,Negative:0,Neutral:0,interactions:0,n:0}))
 for(const x of rows){
 const i=Math.min(n-1,Math.floor((x.d-now+hours*H)*n/(hours*H))),b=series[i]
 if(!b)continue
 b[x.kind]++;b[x.tone]++;b.interactions+=x.total||0;b.n++
 }
 return series
}
export function pulses(rows,at){
 const current=rows.filter(x=>x.d>at-3*H),before=rows.filter(x=>x.d>at-6*H&&x.d<=at-3*H)
 const old=new Map(countBy(before,'terms'))
 return countBy(current,'terms').map(([term,n])=>{
 const prev=old.get(term)||0
 const authors=new Set(current.filter(x=>x.terms?.includes(term)).map(x=>x.author)).size
 return {term,n,prev,authors,rising:n>=3&&authors>=2&&n>=1.5*prev}
 }).sort((a,b)=>Number(b.rising)-Number(a.rising)||(b.n-b.prev)-(a.n-a.prev)||b.n-a.n)
}
export function changes(rows,at){
 const stats=[0,1].map(i=>{
 const list=rows.filter(x=>x.d>at-(i+1)*3*H&&x.d<=at-i*3*H)
 const negative=list.filter(x=>tone(x.title)==='Negative').length
 return {n:list.length,negative,pct:list.length?Math.round(negative*100/list.length):0}
 })
 return {latest:stats[0],prior:stats[1],delta:stats[0].pct-stats[1].pct}
}
export function shiftAlert(v,hidden,settings,sent,now,origin){
 if(!settings?.enabled||sent['tone-shift']>now-6*H)return
 const s=changes(v.posts.filter(x=>hidden[x.key]!=='hide'),now)
 if(s.latest.n<settings.min||s.prior.n<settings.min||s.delta<settings.points)return
 return 'Negative language rose from '+s.prior.pct+'% to '+s.latest.pct+'% in sampled Pakistan-related social posts. Last 3h vs prior 3h · keyword estimate, verify context.\n'+origin+'\n\n'
}
