import {fetchClips} from './creators.mjs'
import {restricted} from './items.mjs'
const H=3600000
const unique=rows=>[...new Map(rows.map(x=>[x.key,x])).values()]
export function evaluate(x,old,now,baseline){
 const delta=x.total-(old?.total||0)
 const span=now-(old?.fetched||0)
 const rising=!!((old&&span>=H/2&&span<=2*H&&delta>=10&&delta>=old.total*.25)||
 (!old&&now-x.d<H&&x.total>=10)||
 (x.rank&&baseline&&(!old?.rank||old.rank-x.rank>=5)))
 const blocked=x.pk===true&&old?.pk!==true
 return {...x,rising,delta:old?delta:null,video:true,fetched:now,
 event:blocked?(old?.pk===false?'New Pakistan restriction':'Pakistan restriction detected'):rising&&!old?.rising?(x.rank?'Pakistan chart rise':'Rising interactions'):null}
}
async function recheck(name,old,key){
 if(!old.length)return []
 const ids=old.map(x=>x.id).join(',')
 const yt=name==='YouTube'
 const r=await fetch(yt?'https://www.googleapis.com/youtube/v3/videos?part=contentDetails,statistics&id='+ids:'https://api.x.com/2/tweets?tweet.fields=withheld,public_metrics&ids='+ids,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:yt?{'X-Goog-Api-Key':key}:{Authorization:'Bearer '+key}})
 if(!r.ok)throw Error('Lookup failed')
 const data=await r.json()
 const rows=[]
 for(const x of old){
 const v=(data.items||data.data||[]).find(y=>y.id===x.id)
 if(!v)continue
 const m=v.statistics||v.public_metrics||{}
 rows.push({...x,rank:undefined,views:yt?Number(m.viewCount??x.views):undefined,total:yt?Number(m.likeCount||0)+Number(m.commentCount||0):(m.like_count||0)+(m.retweet_count||0)+(m.reply_count||0)+(m.quote_count||0),pk:yt?restricted(v.contentDetails?.regionRestriction):!!v.withheld?.country_codes?.includes('PK')})
 }
 return rows
}
export async function hourly(get,put,keys,now,hidden){
 const state=await get('videoClock',{})
 const queue=await get('videoQueue',[])
 const chart=await get('pkChart',[])
 await Promise.all(['X','YouTube'].map(async name=>{
 const key=keys['Hourly'+name]
 if(!key||Math.floor((await get('hourSlot'+name,0))/H)===Math.floor(now/H))return
 const yt=name==='YouTube'
 const before=await get('snapshot'+name,[])
 const old=unique([...before,...(yt?chart:[])].filter(x=>x.fetched>now-24*H))
 const status=state[name]={at:now,issues:[],checked:0}
 await put('hourSlot'+name,now)
 const run=async(label,fn)=>{try{return await fn()}catch{status.issues.push(label);return null}}
 const [search,top]=await Promise.all([run('Search',()=>fetchClips(name,key,now)),yt?run('Chart',()=>fetchClips(name,key,now,true)):null])
 const current=unique([...(search?.rows||[]),...(top?.rows||[])])
 const known=new Set(current.map(x=>x.key))
 const watch=old.filter(x=>!known.has(x.key)&&(x.rank||x.d>now-24*H)).sort((a,b)=>b.total-a.total).slice(0,yt?50:10)
 const more=await run('Recheck',()=>recheck(name,watch,key))
 const updated=unique([...(more||[]),...current]).map(x=>evaluate(x,old.find(o=>o.key===x.key),now,chart.some(o=>o.fetched>now-2*H)))
 status.checked=updated.length
 status.rechecked=more?.length||0
 status.restricted=updated.filter(x=>x.pk).length
 status.rising=updated.filter(x=>x.rising).length
 for(const x of updated)if(x.event&&hidden[x.key]!=='hide'){
 queue.push({id:(x.pk?'blocked:':'rise:')+x.key,key:x.key,at:now,text:x.platform+' · '+x.event+'\n'+x.title.slice(0,100)+'\n'+(x.rank?'PK rank #'+x.rank+' · ':'')+x.total+' global interactions\n'+x.u})
 }
 if(yt&&top)await put('pkChart',updated.filter(x=>x.rank).sort((a,b)=>a.rank-b.rank))
 await put('snapshot'+name,unique([...before,...updated.filter(x=>!x.rank||before.some(y=>y.key===x.key))]).filter(x=>x.d>now-24*H&&x.fetched>now-24*H).sort((a,b)=>b.fetched-a.fetched).slice(0,120))
 }))
 await put('videoClock',state)
 const pending=[...new Map(queue.filter(x=>x.at>now-6*H&&hidden[x.key]!=='hide').map(x=>[x.id,x])).values()].sort((a,b)=>Number(b.id.startsWith('blocked:'))-Number(a.id.startsWith('blocked:'))||b.at-a.at)
 await put('videoQueue',pending)
 return {state,pending}
}
