// Instagram and Facebook hashtag samples for Pakistan, fetched through Apify.
// Each refresh starts two paid actor runs, so refreshes are manual and spaced out.
const H=3600000,api='https://api.apify.com/v2/'
export const seeds=['pakistan','karachi','lahore']
export const gap=6*H
const actors={
 Instagram:{id:'apify~instagram-hashtag-scraper',cap:'0.15',input:{hashtags:seeds,resultsType:'posts',resultsLimit:15},fields:'inputUrl,id,caption,hashtags,url,commentsCount,likesCount,videoPlayCount,igPlayCount,timestamp,ownerUsername'},
 Facebook:{id:'apify~facebook-hashtag-scraper',cap:'0.18',input:{keywordList:seeds,resultsLimit:10},fields:'hashtag,id,play_count,permalink_url,video_owner'}
}
const count=n=>Number.isSafeInteger(n)&&n>=0?n:null
const text=(s,max)=>typeof s==='string'?s.replace(/\s+/gu,' ').trim().slice(0,max):''
export function shape(ig,fb,now){
 const rows=new Map(),tags=new Map()
 for(const x of Array.isArray(ig)?ig:[]){
 const d=Date.parse(x?.timestamp),u=text(x?.url,200)
 if(!d||d>now||!/^https:\/\/www\.instagram\.com\/(?:p|reel)\/[\w-]+\/?$/.test(u)||rows.has(u))continue
 const recent=d>now-14*24*H
 rows.set(u,{platform:'Instagram',tag:text(String(x.inputUrl||'').split('/').pop(),60).toLowerCase(),author:text(x.ownerUsername,60),title:text(x.caption,220),u,d,recent,likes:count(x.likesCount),comments:count(x.commentsCount),plays:count(x.videoPlayCount)??count(x.igPlayCount)})
 for(const h of new Set((Array.isArray(x.hashtags)?x.hashtags:[]).map(h=>text(h,60).toLowerCase()))){
 if(!h||seeds.includes(h))continue
 const g=tags.get(h)||{term:'#'+h,n:0,recent:0}
 g.n++;if(recent)g.recent++
 tags.set(h,g)
 }
 }
 for(const x of Array.isArray(fb)?fb:[]){
 const u=text(x?.permalink_url,200)
 if(!/^https:\/\/www\.facebook\.com\/[\w.\-/]+$/.test(u)||rows.has(u))continue
 rows.set(u,{platform:'Facebook',tag:text(x.hashtag,60).toLowerCase(),author:text(x.video_owner?.name,80),verified:x.video_owner?.is_verified===true,title:'',u,d:null,recent:false,likes:null,comments:null,plays:count(x.play_count)})
 }
 const score=x=>x.platform==='Facebook'?x.plays||0:(x.likes||0)+(x.comments||0)
 return {
 rows:[...rows.values()].sort((a,b)=>Number(b.recent)-Number(a.recent)||score(b)-score(a)),
 tags:[...tags.values()].filter(g=>g.n>=2).sort((a,b)=>b.recent-a.recent||b.n-a.n).slice(0,20)
 }
}
async function call(token,path,body){
 const r=await fetch(api+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)})
 if(!r.ok)throw Error('HTTP '+r.status)
 return r.json()
}
const message=e=>/^HTTP \d{3}$/.test(e?.message)?e.message==='HTTP 401'?'Apify rejected the token':e.message==='HTTP 402'||e.message==='HTTP 403'?'Apify credit or access limit reached':e.message:'Apify unavailable'
// Stored state: apifyTrends is what the dashboard reads. apifyRuns tracks the runs in flight.
export async function updateApifyTrends(db,get,put,token,now){
 const prior=await get('apifyTrends',{})
 if(!token)return prior
 const runs=await get('apifyRuns')
 if(runs){
 let done
 try{
 const states=await Promise.all(Object.entries(runs.ids).map(async([name,r])=>[name,r,(await call(token,'actor-runs/'+encodeURIComponent(r.run))).data?.status]))
 if(states.some(([,,s])=>s==='READY'||s==='RUNNING')){
 if(now-runs.started<15*60000)return {...prior,pending:true}
 throw Error('Timed out')
 }
 const out={},failed=[]
 for(const [name,r,s] of states){
 if(s!=='SUCCEEDED'){failed.push(name);continue}
 try{out[name]=await call(token,'datasets/'+encodeURIComponent(r.data)+'/items?clean=true&limit=100&fields='+actors[name].fields)}catch{failed.push(name)}
 }
 const made=shape(out.Instagram,out.Facebook,now)
 done=made.rows.length?{at:now,checked:now,...made,failed}:{...prior,pending:false,checked:now,error:'No posts returned'}
 }catch(e){
 done={...prior,pending:false,checked:now,error:e.message==='Timed out'?'Apify runs timed out':message(e)}
 }
 await put('apifyRuns',null)
 await put('apifyTrends',done)
 return done
 }
 const lock=await db.prepare("INSERT INTO radar_state(id,value,updated) VALUES('apifySlot','1',?) ON CONFLICT(id) DO UPDATE SET updated=excluded.updated WHERE updated<?").bind(now,now-gap).run()
 if(!lock.meta.changes)return {...prior,wait:true}
 const started=await Promise.allSettled(Object.entries(actors).map(async([name,a])=>{
 const r=(await call(token,'acts/'+a.id+'/runs?memory=1024&timeout=600&maxTotalChargeUsd='+a.cap,a.input)).data
 if(typeof r?.id!=='string'||typeof r.defaultDatasetId!=='string')throw Error()
 return [name,{run:r.id,data:r.defaultDatasetId}]
 }))
 const ids=Object.fromEntries(started.filter(x=>x.status==='fulfilled').map(x=>x.value))
 if(!Object.keys(ids).length){
 // Nothing was started and nothing was charged, so allow an immediate retry.
 await db.prepare("UPDATE radar_state SET updated=0 WHERE id='apifySlot'").run()
 const failed={...prior,pending:false,checked:now,error:message(started[0].reason)}
 await put('apifyTrends',failed)
 return failed
 }
 await put('apifyRuns',{started:now,ids})
 const next={...prior,pending:true,error:undefined}
 await put('apifyTrends',next)
 return next
}
