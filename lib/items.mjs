import {identify} from './links.mjs'
import {social} from './feeds.mjs'
import {collect} from './collect.mjs'
const H=3600000
export function restricted(r){
 return !!r&&(Array.isArray(r.blocked)&&r.blocked.includes('PK')||Array.isArray(r.allowed)&&!r.allowed.includes('PK'))
}
export function candidates(saved,observed,news,uploads,now){
 const map=new Map()
 const add=x=>{if(!map.has(x.key))map.set(x.key,{...x,refs:[]});return map.get(x.key)}
 for(const x of saved)add(x).watched=true
 for(const x of observed)if(x.item&&x.confirmed&&x.d>now-24*H){
 const a=add(x.item)
 if(!a.test||x.d>a.test.d)a.test={id:x.id,d:x.d,network:x.network}
 }
 for(const n of news)if(n.d>now-6*H&&n.d<=now){
 for(const item of n.links||[]){
 const a=add(item)
 if(!a.refs.some(r=>r.u===n.u||r.t===n.t))a.refs.push({s:n.s,t:n.t.slice(0,180),u:n.u,d:n.d})
 }}
 for(const n of uploads){const x=identify(n.u);if(x)Object.assign(add(x),{title:n.t,author:n.s})}
 return [...map.values()].map(a=>{
 a.refs.sort((x,y)=>y.d-x.d)
 const recent=a.refs.filter(r=>r.d>now-3*H),before=a.refs.length-recent.length
 const distinct=new Set(recent.map(r=>r.s.replace('.web.brid.gy','.brid.gy'))).size
 return {...a,refs:a.refs.slice(0,8),count:recent.length,before,distinct,rising:distinct>=2&&recent.length>before}
 }).sort((a,b)=>Number(!!b.watched)-Number(!!a.watched)||Number(b.rising)-Number(a.rising)||b.count-a.count).slice(0,150)
}
async function api(url,headers){
 const r=await fetch(url,{headers,redirect:'manual',signal:AbortSignal.timeout(9500)})
 if(!r.ok)throw Error()
 return r.json()
}
export async function verify(list,keys){
 const errors=[]
 await Promise.all(['YouTube','X'].map(async name=>{
 const items=list.filter(x=>x.platform===name)
 if(!keys[name]||!items.length)return
 for(let i=0;i<items.length;i+=50){
 const batch=items.slice(i,i+50),ids=batch.map(x=>x.id).join(',')
 try{
 if(name==='YouTube'){
 const a=await api('https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status&id='+ids,{'X-Goog-Api-Key':keys.YouTube})
 for(const x of batch){
 const v=a.items.find(v=>v.id===x.id)
 if(!v)continue
 x.checked=true;x.pk=restricted(v.contentDetails?.regionRestriction)
 x.title=v.snippet.title;x.author=v.snippet.channelTitle;x.noEmbed=v.status?.embeddable===false
 }
 }else{
 const a=await api('https://api.x.com/2/tweets?ids='+ids+'&tweet.fields=withheld',{Authorization:'Bearer '+keys.X})
 for(const x of batch){
 const p=a.data?.find(y=>y.id===x.id)
 if(!p)continue
 x.checked=true;x.pk=p.withheld?.country_codes?.includes('PK')===true
 }
 }
 }catch{errors.push(name);break}
 }
 }))
 return errors
}
export async function scanItems({get,put,news,keep,now,keys}){
 const missing=[]
 const rows=await Promise.all(Object.keys(social).map(async s=>{
 try{const a=await (await collect(new Request('https://internal/feed/'+encodeURIComponent(s)),{})).json();if(!a.rows)throw Error();return a.rows}
 catch{missing.push(s);return []}
 }))
 const posts=Array.from(new Map([...(await get('postRefs',[])),...rows.flat()].filter(x=>x.links?.length&&x.d>now-6*H).map(x=>[x.u,x])).values()).slice(-200)
 await put('postRefs',posts)
 const publisherPosts=(await Promise.all(['Facebook','Instagram'].map(n=>get('pubContent:'+n)))).flatMap(x=>x?.posts||[]).filter(x=>x.d>now-7*24*H).map(x=>({u:x.u,t:x.text,s:x.page}))
 const items=candidates(await get('watch',[]),keep,[...news,...posts],[...rows.flat().filter(x=>x.id),...publisherPosts],now)
 const errors=await verify(items,keys)
 return {at:now,items,missing,errors}
}
export function itemDigest(items,sent,now){
 const selected=items.filter(x=>x.rising&&(x.pk||x.test)&&!(sent['item:'+x.key]>now-6*H)).slice(0,4)
 return {keys:selected.map(x=>'item:'+x.key),text:selected.map(x=>'🔗 '+x.platform+' · '+(x.pk?'Pakistan restriction':'PK network test confirmed · '+x.test.network)+'\n'+(x.title||x.refs[0]?.t||x.key).slice(0,130)+'\n'+x.before+' → '+x.count+' references · '+x.distinct+' sources in 3h\n'+x.u).join('\n\n')}
}
