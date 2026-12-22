const hour=3600000
export async function updateXTrends(db,get,put,token,now){
 const prior=await get('xTrends',{})
 if(!token)return prior
 const slot=Math.floor(now/hour)*hour
 const lock=await db.prepare("INSERT INTO radar_state(id,value,updated) VALUES('xTrendSlot','1',?) ON CONFLICT(id) DO UPDATE SET updated=excluded.updated WHERE updated<?").bind(now,slot).run()
 if(!lock.meta.changes)return prior
 let result
 try{
 const r=await fetch('https://api.x.com/2/trends/by/woeid/23424922',{headers:{Authorization:'Bearer '+token},redirect:'manual',signal:AbortSignal.timeout(15000)})
 if(!r.ok)throw Error('HTTP '+r.status)
 const body=await r.json(),loc=body.meta?.location
 if(loc?.woeid&&String(loc.woeid)!=='23424922'||loc?.country_code&&loc.country_code!=='PK'||!Array.isArray(body.data))throw Error()
 const compare=prior.at>now-3*hour
 const rows=[]
 for(const item of body.data){
 const name=typeof item.trend_name==='string'?item.trend_name.trim():''
 if(!name||rows.some(x=>x.name.toLowerCase()===name.toLowerCase()))continue
 const old=compare&&prior.rows?.find(x=>x.name.toLowerCase()===name.toLowerCase())
 const rank=rows.length+1
 rows.push({name,rank,count:Number.isSafeInteger(item.tweet_count)?item.tweet_count:null,move:old?old.rank-rank:null,entered:!!(compare&&!old)})
 }
 if(!rows.length)throw Error('Empty')
 result={at:now,checked:now,previous:compare?prior.at:null,rows}
 }catch(e){
 result={...prior,checked:now,error:/^HTTP \d{3}$/.test(e.message)?e.message:e.message==='Empty'?'No trends returned':'Feed unavailable'}
 }
 await put('xTrends',result)
 return result
}
