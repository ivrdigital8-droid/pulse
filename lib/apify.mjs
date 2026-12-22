import {defaults} from './pakTopics.mjs'
const H=3600000
const actors={
 'apify~instagram-hashtag-scraper':{resultsType:'posts',resultsLimit:10},
 'apify~facebook-posts-scraper':{startUrls:['JunaidAkram','shahveerjay','BekaarFilms','BabarAzam','WasimAkramLive'].map(name=>({url:'https://www.facebook.com/'+name+'/'})),resultsLimit:3,onlyPostsNewerThan:'7 days'}
}
const number=n=>Number.isFinite(n)&&n>=0?n:0
function mediaUrl(value){
 if(typeof value!=='string'||value.length>4500)return
 try{
 const u=new URL(value)
 if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/\.(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname))return u.href
 }catch{}
}
export function normalize(x,now){
 if(!x||x.error||x.errorCode||x.paidPartnership===true)return
 let u
 try{u=new URL(x.url||x.postUrl)}catch{return}
 const host=u.hostname.replace(/^(www|m)\./,'')
 if(u.protocol!=='https:'||u.username||u.password||u.port||!['instagram.com','facebook.com'].includes(host))return
 const ig=host==='instagram.com',platform=ig?'Instagram':'Facebook'
 const id=ig?x.shortCode:x.postId
 if(!/^[a-zA-Z0-9_-]{4,120}$/.test(id||''))return
 const d=typeof x.timestamp==='number'?x.timestamp*(x.timestamp<1e12?1000:1):Date.parse(x.time||x.timestamp)
 if(!d||d>now||d<now-14*24*H)return
 const title=String(x.caption||x.text||'').replace(/\s+/g,' ').trim().slice(0,600)
 const author=String(ig?x.ownerUsername||'':x.pageName||x.user?.name||'').slice(0,80)
 if(!author||/news|bulletin|journalist|newsroom|نیوز|tv\b|khabar/i.test(author)||/breaking news|#breakingnews|#news\b/i.test(title))return
 const media=x.media?.[0],src=media?.videoDeliveryLegacyFields
 const poster=mediaUrl(ig?x.displayUrl:media?.preferred_thumbnail?.image?.uri||media?.photo_image?.uri||media?.image?.uri||media?.thumbnail)
 const stream=mediaUrl(ig?x.videoUrl:src?.browser_native_sd_url||src?.browser_native_hd_url)
 const video=stream?true:ig?x.type==='Video'||x.productType==='clips':!!(x.isVideo||/\/(reel|videos)\//.test(u.pathname))
 const likes=number(ig?x.likesCount:x.likes),comments=number(ig?x.commentsCount:x.comments),shares=number(ig?x.sharesCount:x.shares)
 for(const k of [...u.searchParams.keys()])if(!['fbid','id','story_fbid','v'].includes(k))u.searchParams.delete(k)
 u.hash=''
 return {poster,stream,key:platform+':'+id,id:String(id),platform,author:'@'+author,title:title||platform+(video?' video':' post'),video,u:u.href,d,likes,comments,shares,total:likes+comments+shares,views:x.videoPlayCount??x.videoPostViewCount??x.viewsCount,apifyAt:now}
}
async function api(path,token,input){
 const r=await fetch('https://api.apify.com/v2/'+path,{method:input?'POST':'GET',redirect:'manual',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:input?JSON.stringify(input):undefined,signal:AbortSignal.timeout(35000)})
 if(!r.ok)throw Error('HTTP '+r.status)
 return r.json()
}
export async function refreshMeta({get,put,db,token,now,ids,launch}){
 const state=await get('apifyData',{})
 let runs=ids||await get('apifyPending',[])
 const issues=[]
 if(launch){
 if(runs.length)throw Error('Pending')
 const lock=await db.prepare("INSERT INTO radar_state(id,value,updated) VALUES('metaLock','1',?) ON CONFLICT(id) DO UPDATE SET updated=excluded.updated WHERE updated<?").bind(now,now-H).run()
 if(!lock.meta.changes)throw Error('Cooldown')
 const hashtags=await get('apifyHashtags',defaults)
 await Promise.all(Object.entries(actors).map(async([name,input])=>{
 try{
 const r=await api('acts/'+name+'/runs?maxTotalChargeUsd=0.10&timeout=90',token,name.includes('instagram')?{...input,hashtags,resultsLimit:Math.floor(30/hashtags.length)}:input)
 if(r.data?.id)runs.push(r.data.id)
 }catch(e){issues.push((name.includes('instagram')?'Instagram':'Facebook')+' · '+safe(e))}
 }))
 await put('apifyPending',runs)
 }
 const pending=[],items=[]
 let skipped=0
 await Promise.all(runs.map(async id=>{
 try{
 const run=(await api('actor-runs/'+id+'?waitForFinish=12',token)).data
 if(['READY','RUNNING','TIMING-OUT','ABORTING'].includes(run.status)){pending.push(id);return}
 if(run.status!=='SUCCEEDED'||!/^\w+$/.test(run.defaultDatasetId)){issues.push('Incomplete collection');return}
 const posts=await api('datasets/'+run.defaultDatasetId+'/items?clean=true&limit=40',token)
 for(const x of posts){
 if(x.errorCode==='RATE_LIMITED'&&!issues.includes('Facebook keyword search rate limited'))issues.push('Facebook keyword search rate limited')
 const v=normalize(x,now)
 if(v)items.push(v);else skipped++
 }
 }catch(e){issues.push(safe(e))}
 }))
 const map=new Map((state.rows||[]).filter(x=>now-x.d<336*H).map(x=>[x.key,x]))
 for(const v of new Map(items.map(x=>[x.key,x])).values()){
 const old=map.get(v.key)
 if(old&&now-old.apifyAt>=H/2&&now-old.apifyAt<=3*H){
 v.delta=v.total-old.total
 v.rising=now-v.d<24*H&&v.delta>=10&&v.delta>=.25*old.total
 }
 map.set(v.key,v)
 }
 const data={at:now,issues,skipped,pending:pending.length,rows:[...map.values()].sort((a,b)=>b.d-a.d).slice(0,240)}
 await put('apifyData',data)
 await put('apifyPending',pending)
 return data
}
const safe=e=>/^HTTP \d{3}$/.test(e.message)?e.message:'Apify unavailable'
