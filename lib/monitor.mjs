import {updateApifyTrends} from './apifyTrends.mjs'
import {publishers,readPublishers,publisherDigest} from './publishers.mjs'
import {defaults,parseTags,topicsFor} from './pakTopics.mjs'
import {refreshMeta} from './apify.mjs'
import {expand,cross,digestCross} from './cross.mjs'
import {updateXTrends} from './xtrends.mjs'
import {hourly} from './hourly.mjs'
import {fetchClips} from './creators.mjs'
import {shiftAlert} from './board.mjs'
import {mediaWatch,scanMedia,eligible,flagged} from './mediaAI.mjs'
import {trends,socialAlert} from './socialTrends.mjs'
import {discover,checkVideo,creatorDigest} from './creators.mjs'
import {blueScan,blueDigest} from './blue.mjs'
import {analyze,merge,spikeDigest} from './pulse.mjs'
import {identify} from './links.mjs'
import {scanItems,itemDigest,verify} from './items.mjs'
import {collect} from './collect.mjs'
import {feeds} from './feeds.mjs'
import {rising} from './rising.mjs'
const H=3600000
export function measurements(rows){
 const out=[]
 for(const x of rows){
 try{
 const url=new URL(x.input),d=Date.parse(x.measurement_start_time)
 if(x.probe_cc!=='PK'||x.test_name!=='web_connectivity'||x.failure||!(x.anomaly||x.confirmed)||!d||!/^https?:$/.test(url.protocol)||!x.measurement_uid)continue
 out.push({input:identify(x.input)?.u===x.input?x.input:undefined,item:identify(x.input),host:url.hostname.replace(/^www\./,''),path:url.pathname.slice(0,170),network:x.probe_asn,id:x.measurement_uid,d,confirmed:x.confirmed===true})
 }catch{}
 }
 return out
}
export function reports(rows,news,trends,now){
 const groups=new Map()
 for(const x of rows){if(!groups.has(x.host))groups.set(x.host,[]);groups.get(x.host).push(x)}
 return Array.from(groups,([host,all])=>{
 const list=all.sort((a,b)=>b.d-a.d),recent=list.filter(x=>x.d>now-3*H),previous=list.filter(x=>x.d<=now-3*H&&x.d>now-6*H).length
 const networks=new Set(recent.map(x=>x.network).filter(x=>x&&x!=='AS0')).size
 const k=host.split('.')[0],aliases={twitter:'twitter',youtube:'youtube',facebook:'facebook',instagram:'instagram','t':'telegram',telegram:'telegram','x':'twitter',youtu:'youtube'}
 const term=aliases[k]||k
 const matches=t=>t.toLowerCase().includes(host)||(term.length>=5&&t.toLowerCase().split(/[^a-z0-9]+/).includes(term))
 const mentions=news.filter(x=>now-x.d<3*H&&matches(x.t)).slice(0,4)
 const google=trends.some(x=>matches(x.t))
 const confirmed=list.find(x=>x.confirmed)
 const surge=recent.length>=3&&networks>=2&&recent.length>previous
 return {host,last:list[0],confirmed,count:recent.length,previous,networks,mentions,google,surge,priority:Number(surge)*4+Number(!!confirmed)*2+Number(!!mentions.length||google)}
 }).sort((a,b)=>b.priority-a.priority||b.last.d-a.last.d)
}
const enc=new TextEncoder()
async function secret(env,value,open=false){
 const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(env.RADAR_STORE_KEY),c=>c.charCodeAt(0)),'AES-GCM',false,['encrypt','decrypt'])
 if(open){
 const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0))
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))))
 }
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(value)))
 return btoa(String.fromCharCode(...iv,...new Uint8Array(encrypted)))
}
async function telegram(token,method,body){
 const r=await fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'manual',signal:AbortSignal.timeout(10000)})
 if(!r.ok)throw Error('Telegram unavailable')
 const a=await r.json()
 if(!a.ok)throw Error('Telegram error')
 return a.result
}
const send=(cfg,text)=>telegram(cfg.token,'sendMessage',{chat_id:cfg.chat,text:text.slice(0,3900),link_preview_options:{is_disabled:true}})
export function digest(signals,access,sent,now,link){
 const candidates=[...signals.filter(x=>x.recent[0].d>now-3*H).map(x=>({keys:['topic:'+x.k,...x.recent.map(y=>y.u)],text:'📈 '+x.k.toUpperCase()+'\n'+x.previous+' → '+x.recent.length+' articles · '+x.publishers+' publishers'+(x.google?' · Google Trends match':'')+'\n'+x.recent[0].t.slice(0,180)+'\n'+x.recent[0].u.slice(0,340)})),...access.filter(x=>x.surge).map(x=>({keys:['access:'+x.host],text:'🌐 '+x.host+' · OONI reports rising\n'+x.previous+' → '+x.count+' flagged tests on '+x.networks+' networks. This does not establish a nationwide block or popularity.'}))]
 const chosen=candidates.filter(x=>!x.keys.some(k=>sent[k]>now-6*H)).slice(0,5)
 return {keys:chosen.flatMap(x=>x.keys),text:'IdeationPulse · Pakistan · 3h early signals\n'+new Date(now).toLocaleString('en-GB',{timeZone:'Asia/Karachi'})+' PKT\n\n'+chosen.map(x=>x.text).join('\n\n')+'\n\nVerify before publishing.\n'+link}
}
export async function monitor(req,env){
 const db=env.DB,action=new URL(req.url).pathname==='/trends/briefing/run'?'briefing':new URL(req.url).pathname.slice(9)
 const get=async(id,def=null)=>{const row=await db.prepare('SELECT value FROM radar_state WHERE id=?').bind(id).first();return row?JSON.parse(row.value):def}
 const put=(id,x)=>db.prepare('INSERT OR REPLACE INTO radar_state(id,value,updated) VALUES(?,?,?)').bind(id,JSON.stringify(x),Date.now()).run()
 const del=id=>db.prepare('DELETE FROM radar_state WHERE id=?').bind(id).run()
 const reply=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'no-store'}})
 const now=Date.now()
 try{
 const keys=async()=>{const a=await get('platformKeys');return a?await secret(env,a,true):{}}
 const metaView=async()=>{
 const a=await get('apifyData',{})
 const {rows}=trends({at:now,posts:(a.rows||[]).filter(x=>x.d>now-336*H)},await get('decisions',{}),await get('reviewTerms',[]))
 const hashtags=await get('apifyHashtags',defaults)
 return {...a,hashtags,rows:rows.filter(x=>x.decision!=='hide').map(x=>({...x,pending:!!x.flag&&!x.decision})).map(x=>({...x,topics:topicsFor(x,hashtags)})),enabled:!!await get('apifyAuto'),configured:!!await get('apifyToken')}
 }
 const withClips=async()=>{
 const v=await get('creatorVideos',{}),extra=await get('extraFeed',{})
 const meta=(await get("apifyData",{})).rows?.filter(x=>x.d>now-24*H)||[]
 const clips=[...await get('snapshotYouTube',[]),...await get('snapshotX',[])].filter(x=>x.d>now-24*H&&x.fetched>now-24*H)
 const merge=arr=>[...new Map([...clips,...(arr||[]).filter(x=>!clips.some(c=>c.key===x.key&&c.fetched>v.at))].map(x=>[x.key,x])).values()].sort((a,b)=>b.d-a.d)
 return {...v,at:Math.max(...meta.map(x=>x.apifyAt),extra.at||0,v.at||0,...clips.map(x=>x.fetched)),rows:merge(v.rows),posts:merge([...meta,...(v.posts||[]),...(extra.rows||[]).filter(x=>x.d>now-24*H)])}
 }
 const reportSocial=async(v)=>trends(v,await get('decisions',{}),await get('reviewTerms',[]))
 const viewSocial=async()=>{
 const a=await reportSocial(await withClips()),reviews=await get('mediaAI',{})
 for(const x of a.rows)if(flagged(reviews[x.key]))x.flag='AI review · '+reviews[x.key].category
 return {...a,custom:await get('reviewTerms',[]),connected:!!await get('chat')}
 }
 if(action==='trends'&&req.method==='GET')return reply(await viewSocial())
 const videoState=async()=>{const {posts,...a}=await withClips()
 const decisions=await get('decisions',{})
 const reviews=await get('mediaAI',{})
 a.rows=a.rows?.filter(x=>decisions[x.key]!=='hide').map(x=>({...x,eligible:eligible(x),ai:reviews[x.key]}))
 return {...a,configured:Object.keys(await keys()),connected:!!await get('chat')}}
 const refreshVideos=async(keep)=>{
 const old=await get('creatorVideos')
 if(old?.posts&&old.at>now-300000&&old.ok)return old
 const a=await discover(await keys(),now,old,keep)
 if(a.ok)await put('creatorVideos',a)
 return a
 }
 if(action==='videos'&&req.method==='GET')return reply(await videoState())
 if(action==='board'&&req.method==='GET'){
 const {seen,signals,access,...status}=await get('state',{})
 const {records,groups,history,settings}=await get('analytics',{})
 const platform=await videoState()
 const {items}=await get('itemScan',{})
 return reply({publishers:await readPublishers(get,now),meta:await metaView(),extraHealth:(await get('extraFeed',{})).health,cross:await get('crossNow',[]),xTrends:await get("xTrends",{}),metaTrends:await get("apifyTrends",{}),hourly:await get('videoClock',{}),pendingVideos:(await get('videoQueue',[])).length,chart:(await get('pkChart',[])).filter(x=>x.fetched>now-24*H),social:await viewSocial(),videos:platform,news:{records,groups:groups?.slice(0,50),history,settings},status,access:access?.filter(x=>x.confirmed||x.surge).slice(0,6),restricted:items?.filter(x=>x.pk||x.test),rule:await get('shiftRule',{enabled:false,min:10,points:20})})
 }
 if(action==='bluesky'&&req.method==='GET')return reply({...await get('blueStatus',{}),connected:!!await get('chat')})
 if(action==='analytics'&&req.method==='GET'){
 const a=await get('analytics',{}),settings=await get('tracking',[])
 return reply({...a,settings,connected:!!await get('chat')})
 }
 if(action==='items'&&req.method==='GET'){
 const data=await get('itemScan',{}),watch=await get('watch',[])
 const rows=data.items||[]
 for(const x of watch)if(!rows.some(y=>y.key===x.key))rows.push({...x,refs:[],count:0,before:0})
 return reply({...data,items:rows.map(x=>({...x,watched:watch.some(y=>y.key===x.key)})),configured:Object.keys(await keys()),connected:!!await get('chat')})
 }
 if(action==='status'&&req.method==='GET'){
 const {seen,...state}=await get('state',{})
 return reply({...state,connected:!!await get('chat')})
 }
 if(req.method!=='POST'||req.headers.get('X-Radar')!==action)return reply({error:'Invalid request'},403)
 if(action==='xtrends')return reply(await updateXTrends(db,get,put,(await keys()).HourlyX,now))
 if(action==='briefing'){
 const {mode}=await req.json()
 if(!['all','publishers','poll'].includes(mode))return reply({error:'Invalid job'},400)
 const stored=await get('apifyToken')
 const token=stored?await secret(env,stored,true):env.APIFY_API_TOKEN
 const [jobs,scan]=await Promise.all([
 publishers({get,put,del,db,token,gemini:(await keys()).Gemini,poll:mode==='poll'}),
 mode==='all'?monitor(new Request(new URL('/monitor/scan',req.url),{method:'POST',headers:{'X-Radar':'scan'}}),env):null
 ])
 const cards=await readPublishers(get,Date.now())
 const cfg=await get('chat')
 let delivery=cfg?'No new signals':'Not connected'
 if(cfg&&Object.values(jobs).includes('Ready')){
 const digest=publisherDigest(cards,jobs,await get('publisherSent',{}),Date.now())
 if(digest.text){
 try{
 await send(await secret(env,cfg,true),digest.text)
 await put('publisherSent',digest.sent)
 delivery='Sent'
 }catch{delivery='Telegram delivery failed'}
 }
 }
 return reply({jobs,delivery,scan:scan?await scan.json():undefined,publishers:cards})
 }
 if(action==='metatrends'){
 const token=(await keys()).Apify
 if(!token)return reply({error:'Connect Apify first.'},400)
 return reply(await updateApifyTrends(db,get,put,token,now))
 }
 if(action==='apify'){
 const {mode,token,ids,enabled,tags}=await req.json()
 if(mode==='tags'){
 const values=parseTags(tags)
 if(!values)return reply({error:'Enter 1–6 hashtags of 2–45 letters, digits or underscores each.'},400)
 await put('apifyHashtags',values)
 return reply({ok:true})
 }
 if(mode==='disconnect'){await del('apifyToken');await del('apifyAuto');await del('apifyPending');return reply({ok:true})}
 if(mode==='save'){
 if(!/^apify_api_[a-zA-Z0-9_-]{20,100}$/.test(token||''))return reply({error:'Invalid token format'},400)
 await put('apifyToken',await secret(env,token));await put('apifyAuto',enabled===true)
 return reply({ok:true})
 }
 if(!['import','refresh','poll'].includes(mode))return reply({error:'Unknown mode'},400)
 const key=mode==='import'?token:await secret(env,await get('apifyToken'),true)
 if(!key||mode==='import'&&(!Array.isArray(ids)||ids.length>6||!ids.every(x=>/^[a-zA-Z0-9]{17}$/.test(x))))return reply({error:'Check Apify access'},400)
 try{
 const a=await refreshMeta({get,put,db,token:key,now,ids:mode==='import'?ids:null,launch:mode==='refresh'})
 return reply({count:a.rows.length,pending:a.pending,issues:a.issues})
 }catch(e){return reply({error:e.message==='Cooldown'?'Limit of one refresh per hour.':e.message==='Pending'?'Check the pending run first.':'Unable to update Apify.'},409)}
 }
 if(action==='clips'){
 const {name,value,paid,chart}=await req.json()
 if(!['YouTube','X'].includes(name)||typeof value!=='string'||!(name==='X'?/^(?!AIza)[a-zA-Z0-9_%+.~=-]{30,1024}$/:/^AIza[\w-]{35}$/).test(value)||name==='X'&&paid!==true)return reply({error:'Check the credential and provider.'},400)
 let result
 const ranked=chart===true&&name==="YouTube"
 try{result=await fetchClips(name,value,now,ranked)}catch(e){
 const status=/^HTTP [0-9]{3}(?: [A-Za-z]+)?$/.test(e.message)?e.message:'Request failed'
 return reply({error:name+' · '+status},502)
 }
 const rows=result.rows.filter(x=>(ranked||x.d>now-24*H)&&x.d<=now).map(x=>({...x,video:true,fetched:now}))
 if(ranked)await put('pkChart',rows)
 else if(rows.length){
 const prior=await get('snapshot'+name,[])
 await put('snapshot'+name,[...new Map([...rows,...prior.filter(x=>x.d>now-24*H&&!rows.some(y=>y.key===x.key))].map(x=>[x.key,x])).values()].slice(0,100))
 }
 return reply({found:result.count,shown:rows.length,restricted:rows.filter(x=>x.pk).length})
 }
 if(action==='riskSummary'){
 const {approved,counts}=await req.json()
 const fields=['hours','mentions','news','social','videos','negative','positive','pending','rising','interactions','measuredPosts','latestThreeHours','previousThreeHours']
 if(approved!==true||!Array.isArray(counts)||counts.length!==fields.length||counts.some(n=>!Number.isSafeInteger(n)||n<0))return reply({error:'Check the selected data.'},400)
 const key=(await keys()).Gemini
 if(!key)return reply({error:'Connect Gemini in video review first.'},400)
 const prompt='Summarize this filtered sample of Pakistan-related mentions in up to 65 words for a newsroom. Identify one operational risk and a concrete next check. Sentiment uses keywords. Interactions are global on measured posts. If hours is 3, ignore previousThreeHours. Avoid national popularity claims or conclusions about illegality. Use plain English without markup. '+JSON.stringify(Object.fromEntries(fields.map((f,i)=>[f,counts[i]])))
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/json','x-goog-api-key':key},signal:AbortSignal.timeout(24000),body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})})
 if(!r.ok)return reply({error:'Gemini unavailable. Check model access and quota.'},502)
 const c=(await r.json()).candidates?.[0]
 const text=c?.content?.parts?.filter(p=>!p.thought).map(p=>p.text).join('')
 if(!text||c.finishReason!=='STOP')return reply({error:'No complete summary returned.'},502)
 return reply({text:text.slice(0,800)})
 }
 if(action==='shiftRule'){
 const {enabled,min,points}=await req.json()
 if(typeof enabled!=='boolean'||!Number.isInteger(min)||min<2||min>500||!Number.isInteger(points)||points<1||points>100)return reply({error:'Check the threshold range.'},400)
 await put('shiftRule',{enabled,min,points})
 return reply({ok:true})
 }
 if(action==='mediaKey'){
 const {value,consent}=await req.json()
 const k=await keys()
 if(value===''){
 delete k.Gemini
 const saved=await get('mediaAI',{})
 await put('mediaAI',Object.fromEntries(Object.entries(saved).filter(([,r])=>!r.queued)))
 }else{
 if(consent!==true||typeof value!=='string'||!/^[-_a-zA-Z0-9.]{20,250}$/.test(value))return reply({error:'Check the key and privacy acknowledgement.'},400)
 const test=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite',{headers:{'x-goog-api-key':value},redirect:'manual',signal:AbortSignal.timeout(9000)})
 if(!test.ok)return reply({error:'Could not verify Gemini model access. Check your key, project and quota.'},400)
 k.Gemini=value
 }
 await put('platformKeys',await secret(env,k))
 return reply({ok:true})
 }
 if(action==='media'){
 const key=req.headers.get('X-Clip'),mode=req.headers.get('X-Mode')
 const x=(await withClips()).rows?.find(v=>v.key===key)
 const k=(await keys()).Gemini
 if(!x||!['queue','upload','scan','remove'].includes(mode))return reply({error:'Refresh and select a current clip.'},400)
 if(mode!=='remove'&&(!k||req.headers.get('X-Consent')!=='approved'))return reply({error:'Connect Gemini and approve this clip first.'},400)
 if(['queue','scan'].includes(mode)&&!eligible(x))return reply({error:'Please supply an authorized media file.'},400)
 const result=mode==='queue'?{queued:true,at:now,cid:x.cid}:mode==='remove'?null:await scanMedia(mode==='upload'?req:null,k,x)
 if(result?.error)return reply({error:result.error},422)
 const saved=await get('mediaAI',{})
 delete saved[key]
 if(result)saved[key]=result
 await put('mediaAI',Object.fromEntries(Object.entries(saved).slice(-300)))
 return reply({ok:true})
 }
 if(action==='trends'){
 const a=await refreshVideos((await get('state',{})).seen||[])
 if(!a.ok)return reply({error:'No social sources available. '+a.failed[0]},503)
 return reply(await viewSocial())
 }
 if(action==='review'){
 const {key,choice,terms}=await req.json()
 if(Array.isArray(terms)&&terms.length<=30&&terms.every(s=>typeof s==='string'&&s.trim()&&s.length<=60))await put('reviewTerms',terms)
 else if(['allow','hide','reset'].includes(choice)&&(await withClips()).posts?.some(x=>x.key===key)){
 const d=await get('decisions',{})
 if(choice==='reset')delete d[key];else d[key]=choice
 await put('decisions',Object.fromEntries(Object.entries(d).slice(-2000)))
 }else return reply({error:'Check the post or use up to 30 terms of 60 characters each.'},400)
 return reply(await viewSocial())
 }
 if(action==='videos'){
 const a=await refreshVideos((await get('state',{})).seen||[])
 if(!a.ok)return reply({error:'Video sources are unavailable. Please retry later.'},503)
 return reply(await videoState())
 }
 if(action==='checkVideo'){
 const {url}=await req.json()
 const item=typeof url==='string'&&url.length<=2048&&identify(url)
 if(!item)return reply({error:'Use a direct link to a public post, Reel or video, including the post ID.'},400)
 return reply(await checkVideo(item,await keys(),now))
 }
 if(action==='tracking'){
 const {terms}=await req.json()
 if(!Array.isArray(terms)||terms.length>30||terms.some(t=>typeof t!=='string'||t.length>100||!/[\p{L}\p{N}]/u.test(t)))return reply({error:'Use up to 30 terms of 100 characters each.'},400)
 await put('tracking',terms)
 return reply({ok:true})
 }
 if(action==='platform'){
 const {name,value,paid,user}=await req.json()
 if(!['HourlyYouTube','HourlyX','YouTube','X','XSearch','Threads','Instagram','Apify'].includes(name)||typeof value!=='string'||value.length>1600||value&&(value.length<20||/\s/.test(value)||['HourlyX','X','XSearch'].includes(name)&&!paid||name==='HourlyYouTube'&&!/^AIza[\w-]{35}$/.test(value)||name==='HourlyX'&&value.startsWith('AIza')||name==='Apify'&&(!paid||!/^apify_api_[A-Za-z0-9]{20,80}$/.test(value))||name==='Instagram'&&!/^\d{5,30}$/.test(user||'')))return reply({error:'Check credentials and permissions.'},400)
 const k=await keys()
 if(value)k[name]=name==='Instagram'?{token:value,user:String(user)}:value
 else delete k[name]
 await put('platformKeys',await secret(env,k))
 return reply({ok:true})
 }
 if(action==='watch'){
 const {url,remove}=await req.json()
 const item=identify(url)
 if(!item)return reply({error:'Use a direct video or post link including its ID.'},400)
 const w=(await get('watch',[])).filter(x=>x.key!==item.key)
 if(!remove&&w.length>=50)return reply({error:'Remove a link before adding more than 50.'},400)
 if(!remove)w.unshift(item)
 await put('watch',w)
 const a=await get('itemScan')
 if(remove&&a){a.items=a.items.filter(x=>x.key!==item.key);await put('itemScan',a)}
 return reply({ok:true})
 }
 if(action==='disconnect'){await del('chat');return reply({ok:true})}
 if(action==='connect'){
 const {token,code}=await req.json()
 if(!/^\d{5,15}:[\w-]{25,80}$/.test(token)||!/^\w{16}$/.test(code))return reply({error:'Check the BotFather token.'},400)
 const updates=await telegram(token,'getUpdates',{limit:100,timeout:0})
 const m=updates.map(x=>x.message).find(x=>x?.chat.type==='private'&&x.from?.id===x.chat.id&&x.text==='/start '+code&&Math.abs(now-x.date*1000)<900000)
 if(!m)return reply({error:'Send the exact pairing command to the new bot in a private chat within 15 minutes. Then retry.'},400)
 const config={token,chat:m.chat.id}
 await send(config,'IdeationPulse · Test successful. Pakistan early signals will appear here after scans when the criteria are met.')
 await put('chat',await secret(env,config))
 return reply({ok:true})
 }
 if(action!=='scan')return reply({error:'Unknown action'},400)
 const lock=await db.prepare("INSERT INTO radar_state(id,value,updated) VALUES('lock','1',?) ON CONFLICT(id) DO UPDATE SET updated=excluded.updated WHERE updated<?").bind(now,now-120000).run()
 if(!lock.meta.changes)return reply({busy:true})
 try{
 const state=await get('state',{})
 const autoKeys=await keys()
 const due=(await Promise.all(['X','YouTube'].map(async n=>autoKeys['Hourly'+n]&&Math.floor((await get('hourSlot'+n,0))/H)!==Math.floor(now/H)))).some(Boolean)
 if(!due&&await get("extraFeed")&&state.at>now-240000&&await get('blueStatus'))return reply({at:state.at,cached:true})
 const names=[...Object.keys(feeds),'Google Trends']
 const available=[],issues=[]
 if(autoKeys.HourlyX){
 try{
 const trendsPK=await updateXTrends(db,get,put,autoKeys.HourlyX,now)
 if(trendsPK.error)issues.push('X trends')
 else available.push('X trends')
 }catch{issues.push('X trends')}
 }
 const fetchFeed=async s=>{
 try{const r=await collect(new Request('https://internal/feed/'+encodeURIComponent(s)),env);const a=await r.json()
 if(!a.rows)throw Error()
 available.push(s);return a.rows}catch{issues.push(s);return []}}
 const ooni=async type=>{
 try{
 const r=await fetch('https://api.ooni.io/api/v1/measurements?probe_cc=PK&test_name=web_connectivity&'+type+'=true&limit=100',{signal:AbortSignal.timeout(22000)})
 if(!r.ok)throw Error()
 const rows=measurements((await r.json()).results);available.push('OONI '+type);return rows
 }catch{issues.push('OONI '+type);return []}}
 const result=await Promise.all([...names.map(fetchFeed),ooni('confirmed'),ooni('anomaly')])
 const observed=result.splice(-2).flat(),trends=result.pop()
 const news=Array.from(new Map([...await get('news',[]),...result.flat()].filter(x=>x.d>now-6*H&&x.d<=now).map(x=>[x.u,x])).values()).slice(-900)
 const seen=Array.from(new Map([...(state.seen||[]),...observed].filter(x=>x.d>now-30*24*H&&x.d<=now).map(x=>[x.id,x])).values()).sort((a,b)=>b.d-a.d)
 const keep=[...seen.filter(x=>x.confirmed).slice(0,150),...seen.filter(x=>!x.confirmed&&x.d>now-6*H).slice(0,900)]
 const access=reports(keep,news,trends,now),signals=rising(news,trends,now,3)
 const sent=Object.fromEntries(Object.entries(await get('sent',{})).filter(([,v])=>Number(v)>now-6*H))
 const previous=await get('analytics',{})
 const [mastodon,blue]=await Promise.all([fetchFeed('Mastodon'),fetchFeed('Bluesky')])
 const social=[...blue,...mastodon]
 const {history,hot}=blueScan(blue,await get('blueHistory',{}),now)
 if(blue.length)await put('blueHistory',history)
 const blueMsg=blueDigest(hot,sent,now)
 await put('blueStatus',{at:now,posts:blue.length,hot})
 const publishers=result.flat()
 const records=merge([...publishers,...social.map(x=>({...x,post:true})),...(previous.records||[])],now)
 const report=analyze(records,trends,now,await get('tracking',[]))
 report.available=available.filter(s=>!s.startsWith('OONI'))
 report.issues=issues.filter(s=>!s.startsWith('OONI'))
 report.start=previous.start||now
 report.history=(previous.history||[]).filter(x=>x.at>now-24*H)
 const prior=new Set((previous.groups||[]).filter(x=>x.alert).map(x=>x.key))
 for(const g of report.groups.filter(x=>x.alert&&!prior.has(x.key)))report.history.unshift({key:g.key,label:g.label,stage:g.stage,n:g.n,score:g.score,at:now})
 report.history=report.history.slice(0,80)
 await put('analytics',report)
 const spikes=available.some(s=>s in feeds||s==='Mastodon'||s==='Bluesky')?spikeDigest(report,sent,now):{keys:[],text:''}
 const reserved={...sent}
 for(const k of spikes.keys)reserved[k]=now
 const itemData=await scanItems({get,put,news,keep,now,keys:await keys()})
 await put('itemScan',itemData)
 let videos
 try{videos=await refreshVideos(keep)}catch{}
 if(!videos?.ok)issues.push('Creator videos')
 const hidden=await get('decisions',{})
 let ai={keys:[],text:''}
 try{if(videos?.ok)ai=await mediaWatch(videos,hidden,sent,now,get,put,(await keys()).Gemini,new URL(req.url).origin)}catch{issues.push('AI review')}
 const clips=creatorDigest((videos?.rows||[]).filter(x=>hidden[x.key]!=='hide'),sent,now)
 const moderation=videos?.ok?socialAlert(await reportSocial(videos),sent,now,new URL(req.url).origin):{keys:[]}
 const specific=itemDigest(itemData.items.filter(x=>!clips.keys.includes('item:'+x.key)),sent,now)
 const msg=digest(available.some(s=>s in feeds)?signals:[],available.includes('OONI anomaly')?access:[],reserved,now,new URL(req.url).origin)
 if(specific.keys.length){
 const head='IdeationPulse · Rising restricted links · PK\n'+specific.text+'\n\n'
 if(head.length+msg.text.length>3850||!msg.keys.length){msg.keys=[];msg.text=new URL(req.url).origin}
 msg.text=head+msg.text;msg.keys.push(...specific.keys)
 }
 if(spikes.keys.length){
 if(spikes.text.length+msg.text.length>3800||!msg.keys.length){msg.keys=[];msg.text=new URL(req.url).origin}
 msg.text=spikes.text+msg.text;msg.keys.push(...spikes.keys)
 }
 if(blueMsg.keys.length){
 if(blueMsg.text.length+msg.text.length>3800||!msg.keys.length){
 msg.keys=[...spikes.keys];msg.text=spikes.text+new URL(req.url).origin
 }
 msg.text=blueMsg.text+msg.text;msg.keys.push(...blueMsg.keys)
 }
 if(clips.keys.length){
 if(clips.text.length+msg.text.length>3850){msg.keys=[];msg.text=new URL(req.url).origin}
 msg.text=clips.text+msg.text;msg.keys.push(...clips.keys)
 }
 if(moderation.keys.length){
 if(!msg.keys.length||moderation.text.length+msg.text.length>3850){msg.text='';msg.keys=[]}
 msg.text=moderation.text+msg.text;msg.keys.push(...moderation.keys)
 }
 if(ai.keys.length){
 if(!msg.keys.length||ai.text.length+msg.text.length>3850){msg.text='';msg.keys=[]}
 msg.text=ai.text+msg.text;msg.keys.push(...ai.keys)
 }
 const shift=videos?.ok&&shiftAlert(videos,hidden,await get('shiftRule'),sent,now,new URL(req.url).origin)
 if(shift&&shift.length+msg.text.length<3850){msg.text=shift+(msg.keys.length?msg.text:'');msg.keys.push('tone-shift')}
 let auto={state:{},pending:[]}
 try{auto=await hourly(get,put,autoKeys,now,hidden)}catch{issues.push('Video monitoring')}
 for(const [name,s] of Object.entries(auto.state))if(autoKeys['Hourly'+name]){
 if(s.checked)available.push(name)
 for(const issue of s.issues)issues.push(name+' '+issue)
 }
 const queued=auto.pending.filter(x=>!sent[x.id])
 const alerts=queued.slice(0,10)
 if(alerts.length){
 const head='IdeationPulse · Video alerts · Pakistan\n'+alerts.map(x=>x.text).join('\n\n')+'\n\n'
 if(!msg.keys.length||head.length+msg.text.length>3900){msg.text=new URL(req.url).origin;msg.keys=[]}
 msg.text=head+msg.text
 msg.keys.push(...alerts.map(x=>x.id))
 }
 if(await get('apifyToken')){
 const pending=(await get('apifyPending',[])).length
 const lastMeta=(await get("apifyData",{})).at||0
 if(pending||await get("apifyAuto")&&now-lastMeta>=55*60000){
 try{await refreshMeta({get,put,db,token:await secret(env,await get('apifyToken'),true),now,launch:!pending})}catch{issues.push('Apify')}
 }
 }
 let multi={keys:[],pending:[],text:''}
 try{
 const extra=await expand(get,put,autoKeys,now)
 for(const h of extra.health)(h.error?issues:available).push(h.name)
 const current=cross((await viewSocial()).rows,records,now)
 multi=digestCross(current,await get('crossNow',[]),await get('crossQueue',[]),now,sent)
 await put('crossQueue',multi.pending)
 await put('crossNow',current)
 }catch{issues.push('Cross-platform trends')}
 const config=await get('chat')
 let delivery=config?'No new signals':'Not connected',lastSent=state.lastSent
 if(config&&multi.keys.length){
 try{
 await send(await secret(env,config,true),multi.text+new URL(req.url).origin)
 for(const k of multi.keys)sent[k]=now
 await put('sent',sent)
 await put('crossQueue',multi.pending.filter(x=>!sent['cross:'+x.term]))
 delivery='Sent';lastSent=now
 }catch{delivery='Telegram delivery failed'}
 }
 if(config&&msg.keys.length){
 try{await send(await secret(env,config,true),msg.text);for(const k of msg.keys)sent[k]=now;await put('sent',sent);if(delivery!=='Telegram delivery failed')delivery='Sent';lastSent=now}catch{delivery='Telegram delivery failed'}
 }
 if(auto.pending.length)await put('videoQueue',queued.filter(x=>!sent[x.id]))
 await put('news',news)
 const summary={at:now,crossSignals:multi.keys.length,hourly:auto.state,videoAlerts:alerts.length,mediaAlerts:ai.keys.length,creatorVideos:videos?.rows?.length||0,creatorAlerts:clips.keys.length,blueskyPosts:blue.length,blueskyRising:hot.length,spikes:report.groups.filter(x=>x.alert).length,sample:report.records.length,itemsChecked:itemData.items.length,restricted:itemData.items.filter(x=>x.pk||x.test).length,itemSignals:specific.keys.length,available,issues,delivery,lastSent,topics:signals.length,measurements:keep.length}
 await put('state',{...summary,seen:keep,access,signals:signals.map(x=>({...x,recent:x.recent.slice(0,3)}))})
 return reply(summary)
 }finally{await del('lock')}
 }catch{return reply({error:action==='connect'?'Could not pair. Verify the new bot token and Telegram availability.':'Monitor unavailable'},502)}
}
