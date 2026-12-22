import {identify} from './links.mjs'
import {verify,restricted} from './items.mjs'
const H=3600000, day=24*H
const publisher=/news|reporter|journalist|broadcast|broadcaster|khabar|khabrain|dailytimes|dailypakistan|dawn\.com|bbc|aljazeera|television|radio|bulletin|network|tribune|timesof|channel|press agency|magazine|media group|mirror|\.brid\.gy|\.bot\b|official|technologies|updates|alerts|briefing|brief\b|osint|\.tv\b|tv\b|tvofficial|tvlive|digital media|marketing|agency|consultant|job[s]?\b|academy|خبر|نیوز|صحافی|ٹی وی|تازہ ترین|سرکاری نوکری|bluephonix786|ownfeed|transitionprotocol|skillzdunya|markitmall|perspectivex01|superlives|audio tales|spa ajman|drama|movies|entertainment|production|studi[o]s?|\bAI videos?\b/i
const bulletin=/\bnews\b|was arrested|#breakingnews|lecture \d+|book your|limited seats|space station @|breaking\b|headlines|press (briefing|conference)|news (update|live|report|alert)|bulletin|live updates|newscast|newshour|correspondent|footage released by|official statement|according to|reportedly|exclusive interview|watch live|daily update|#news|#breaking|#viralnews|خبرنامہ|بریکنگ|پریس کانفرنس|رپورٹ کے مطابق|ذرائع کے مطابق|#نیوز|#خبر|subscribe to|episode \d+|trailer|book now|limited offer|discount|order now|jobs?\s+202\d|whatsapp us|advertisement|massag[e]|#ad\b/i
const isPerson=(name,title)=>!!name&&!publisher.test(name)&&!bulletin.test(title)
const trim=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,400)
const thumb=(s,re)=>typeof s==='string'&&re.test(s)?s:undefined
async function json(url,token){
 const r=await fetch(url,{signal:AbortSignal.timeout(10500),redirect:'manual',headers:{'User-Agent':'IdeationPulse/1.0',...(token?{Authorization:'Bearer '+token}:{})}})
 if(!r.ok)throw Error('HTTP '+r.status)
 return r.json()
}
export function fromBlue(data,sample=[]){
 const rows=[]
 for(const p of data.posts){
 const a=p.author,rec=p.record,media=p.embed?.media||p.embed
 if(!a?.did||!rec||rec.reply||[...p.labels||[],...a.labels||[],...rec.labels?.values||[]].some(x=>/porn|sex|nudity|graphic|!hide|!no-unauthenticated|!warn/i.test(x.val)))continue
 const author='@'+a.handle,d=Date.parse(rec.createdAt),title=trim(rec.text||media?.alt||media?.external?.title)
 if(!isPerson(author+' '+a.displayName,title)||publisher.test((a.description||'').slice(0,160)))continue
 const post=identify('https://bsky.app/profile/'+a.did+'/post/'+p.uri.split('/').pop())
 if(!post)continue
 if(title&&!/trending topics|holiday letting|pictured design/i.test(title)&&(title.match(/#/g)||[]).length<=10)sample.push({...post,author,title,d,total:(p.likeCount||0)+(p.repostCount||0)+(p.replyCount||0)+(p.quoteCount||0),likes:p.likeCount,shares:p.repostCount,replies:p.replyCount,thumb:thumb(media?.images?.[0]?.thumb,/^https:\/\/cdn\.bsky\.app\//)})
 if(media?.playlist&&media.$type==='app.bsky.embed.video#view'){
 const file=(rec.embed?.media||rec.embed)?.video;rows.push({...post,did:a.did,cid:file?.ref?.$link,bytes:file?.size,author,title,d,thumb:thumb(media.thumbnail,/^https:\/\/(video|cdn)\.bsky\.app\//),total:(p.likeCount||0)+(p.repostCount||0)+(p.replyCount||0)+(p.quoteCount||0)})
 }
 const urls=[media?.external?.uri,...(rec.facets||[]).flatMap(f=>f.features.map(x=>x.uri)),...(rec.text||'').match(/https?:\/\/[^\s]+/g)||[]]
 for(const url of new Set(urls)){
 const item=identify(url)
 if(!item||!['Instagram','Facebook','TikTok','X','Threads'].includes(item.platform))continue
 if(item.platform==='Instagram'&&!item.u.includes('/reel/')||item.platform==='Facebook'&&item.u.includes('/posts/'))continue
 if(publisher.test(new URL(url).pathname.split('/')[1]))continue
 const possible=item.platform==='Threads'||item.platform==='X'&&!/\/video\/\d+/.test(url)
 if(possible&&!/\b(video|clip|footage|filmed|watch)\b|ویڈیو/i.test(title))continue
 rows.push({...item,title:trim(title.replace(/(?:https?:\/\/|www\.)\S+/g,''))||item.platform+' video link',author,d,shared:post.u,possible})
 }
 }
 return rows
}
function mastodon(a){
 const rows=[]
 for(const p of a){
 const m=p.media_attachments?.find(x=>x.type==='video'),item=identify(p.url)
 const title=trim(p.content.replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&')),author='@'+p.account.acct
 if(!item||item.platform!=='Mastodon'||!m||p.account.bot||p.reblog||p.visibility!=='public'||p.sensitive||p.spoiler_text||!isPerson(author+' '+p.account.display_name,title))continue
 rows.push({...item,author,title,d:Date.parse(p.created_at),total:p.reblogs_count+p.favourites_count+p.replies_count,thumb:thumb(m.preview_url,/^https:\/\/(files\.mastodon\.social|media\.mastodon\.social)\//)})
 }
 return rows
}
export function geo(rule){
 if(!Array.isArray(rule))return {}
 const [mode,...list]=rule.map(s=>s.toLowerCase())
 if(!['deny','allow'].includes(mode)||list.some(c=>!/^[a-z]{2}$/.test(c)))return {}
 return {checked:true,pk:list.length>0&&(mode==='deny'?list.includes('pk'):!list.includes('pk')),rule:list.length?mode==='deny'?'Country block list':'Country allow list':'No countries listed'}
}
function daily(body){
 const rows=[]
 for(const v of body.list){
 const author=v['owner.screenname'],title=trim(v.title),item=identify('https://www.dailymotion.com/video/'+v.id)
 if(!item||v['owner.type']!=='ugc'||!isPerson(author,title)||v.channel==='news'||!v.duration||v.duration>900)continue
 if(v.country!=='PK'&&!/pakistan|lahore|karachi|islamabad|پاکستان|لاہور|کراچی/i.test(title+' '+(v.description||'').slice(0,150)))continue
 rows.push({...item,...geo(v.geoblocking),author,title,d:v.created_time*1000,views:v.views_total,thumb:thumb(v.thumbnail_480_url,/^https:\/\/s\d+\.dmcdn\.net\//)})
 }
 return rows
}
function xVideos(data){
 const out=[]
 for(const v of data.data||[]){
 const user=data.includes?.users?.find(x=>x.id===v.author_id),media=data.includes?.media?.find(m=>m.type==='video'&&v.attachments?.media_keys?.includes(m.media_key))
 if(!media||!user||v.possibly_sensitive||!isPerson(user.name+' '+user.username,v.text)||user.verified_type==='business'||user.verified_type==='government')continue
 const item=identify('https://x.com/'+user.username+'/status/'+v.id),m=v.public_metrics||{}
 if(item)out.push({...item,author:'@'+user.username,title:trim(v.text),d:Date.parse(v.created_at),total:(m.like_count||0)+(m.retweet_count||0)+(m.reply_count||0)+(m.quote_count||0),thumb:thumb(media.preview_image_url,/^https:\/\/pbs\.twimg\.com\//),checked:true,pk:!!v.withheld?.country_codes?.includes('PK')})
 }
 return out
}
function meta(body,platform){
 const rows=[]
 for(const v of body.data){
 const item=identify(v.permalink),title=trim(v.text||v.caption)
 if(item?.platform!==platform||v.media_type!=='VIDEO'||!isPerson(v.username||'User',title))continue
 rows.push({...item,author:v.username?'@'+v.username:'Public #Pakistan video',title,d:Date.parse(v.timestamp),thumb:thumb(v.thumbnail_url,/^https:\/\/[\w.-]+\.(?:cdninstagram\.com|fbcdn\.net)\//)})
 }
 return rows
}
async function instagram(cfg){
 const base='https://graph.facebook.com/v27.0/',user='user_id='+cfg.user
 const r=await json(base+'ig_hashtag_search?'+user+'&q=pakistan',cfg.token)
 const id=r.data?.[0]?.id
 if(!/^\d+$/.test(id||''))throw Error()
 return meta(await json(base+id+'/recent_media?'+user+'&fields=id,media_type,permalink,caption,timestamp&limit=50',cfg.token),'Instagram')
}
export function networkEvidence(row,url,now,window){
 if(row.probe_cc!=='PK'||row.test_name!=='web_connectivity'||row.input!==url||row.failure||!row.measurement_uid)return
 const d=Date.parse(row.measurement_start_time)
 if(!d||d>now||d<now-window)return
 return {id:row.measurement_uid,d,network:row.probe_asn,confirmed:row.confirmed===true,anomaly:row.anomaly===true}
}
export async function checkVideo(item,keys,now){
 const errors=[]
 const lookup=async()=>{
 try{
 const since=new Date(now-30*day).toISOString().slice(0,10)
 const body=await json('https://api.ooni.io/api/v1/measurements?probe_cc=PK&test_name=web_connectivity&input='+encodeURIComponent(item.u)+'&since='+since+'&limit=100')
 const tests=body.results.map(r=>networkEvidence(r,item.u,now,30*day)).filter(Boolean).sort((a,b)=>b.d-a.d)
 item.sample=tests.length
 item.test=tests.find(t=>t.confirmed)||tests[0]
 }catch{errors.push('OONI')}
 }
 const platform=async()=>{
 if(item.platform==='Dailymotion'){
 try{const v=await json('https://api.dailymotion.com/video/'+item.id+'?fields=id,geoblocking,title,owner.screenname')
 if(v.id===item.id)Object.assign(item,geo(v.geoblocking),{title:trim(v.title),author:v['owner.screenname']})}catch{errors.push('Dailymotion')}
 }else errors.push(...await verify([item],keys))
 }
 await Promise.all([lookup(),platform()])
 return {...item,at:now,errors}
}
export async function discover(keys,now,prior,observed){
 const failed=[],ok=[],sample=[]
 const run=async(name,fn)=>{try{const rows=await fn();ok.push(name);return rows}catch(e){failed.push(name+" "+(/^HTTP \d+$/.test(e.message)?e.message:e.name));return []}}
 const jobs=['Pakistan','Karachi','Lahore','پاکستان','Islamabad','Pakistan video',...['instagram.com','facebook.com','x.com','threads.com','tiktok.com'].map(x=>'Pakistan domain:'+x)].map(q=>run('Bluesky · '+q,async()=>fromBlue(await json('https://api.bsky.app/xrpc/app.bsky.feed.searchPosts?q='+encodeURIComponent(q)+'&limit=100&sort=latest'),q.includes('domain:')?[]:sample)))
 for(const tag of ['pakistan','karachi','lahore'])jobs.push(run('Mastodon · '+tag,async()=>mastodon(await json('https://mastodon.social/api/v1/timelines/tag/'+tag+'?only_media=true&limit=40'))))
 jobs.push(run('Dailymotion',async()=>daily(await json('https://api.dailymotion.com/videos?search=Pakistan&sort=recent&fields=id,title,created_time,thumbnail_480_url,geoblocking,owner.screenname,owner.type,channel,views_total,duration,description,country&limit=100'))))
 if(keys.Threads)jobs.push(run('Threads',async()=>meta(await json('https://graph.threads.net/keyword_search?q=Pakistan&search_type=RECENT&fields=id,username,text,media_type,permalink,timestamp,thumbnail_url',keys.Threads),'Threads')))
 if(keys.Instagram)jobs.push(run('Instagram',()=>instagram(keys.Instagram)))
 if(keys.XSearch)jobs.push(run('X',async()=>xVideos(await json('https://api.x.com/2/tweets/search/recent?query='+encodeURIComponent('(Pakistan OR Karachi OR Lahore OR پاکستان) has:videos -is:retweet -is:reply -news')+'&max_results=25&expansions=author_id,attachments.media_keys&tweet.fields=created_at,withheld,public_metrics,possibly_sensitive,attachments&media.fields=type,preview_image_url&user.fields=name,username,verified_type',keys.XSearch))))
 const all=(await Promise.all(jobs)).flat().filter(x=>x.d<=now&&x.d>now-(x.shared?30:7)*day)
 const map=new Map(),authors=new Map()
 for(const x of all.sort((a,b)=>Number(!!a.shared)-Number(!!b.shared)||b.d-a.d)){
 const k=x.platform+':'+x.author,n=authors.get(k)||0
 if(map.has(x.key)||n>=3)continue
 authors.set(k,n+1);map.set(x.key,x)
 }
 const rows=[...map.values()].sort((a,b)=>b.d-a.d).slice(0,120)
 const previous=new Map((prior?.rows||[]).map(x=>[x.key,x]))
 for(const x of rows){
 const old=previous.get(x.key)
 const test=observed.find(t=>t.input===x.u&&t.d>now-day&&t.d<=now&&t.confirmed)
 if(test)x.test={id:test.id,d:test.d,network:test.network,confirmed:true}
 if(!Number.isFinite(x.total))continue
 const baseline=old?.history?.filter(t=>now-t.at>=H/4&&now-t.at<=1.5*H).sort((a,b)=>Math.abs(now-a.at-H)-Math.abs(now-b.at-H))[0]
 x.history=[...(old?.history||[]).filter(t=>now-t.at<1.5*H),{at:now,total:x.total}].slice(-20)
 x.delta=x.total-(baseline?.total||0)
 x.minutes=Math.max(1,Math.round((now-(baseline?.at||x.d))/60000))
 x.rising=baseline?x.delta>=5&&x.delta>=baseline.total*.25:now-x.d<=H&&x.total>=10
 }
 const posts=new Map()
 for(const x of [...(prior?.posts||[]),...sample,...rows.filter(v=>!v.shared).map(v=>({...v,video:true}))]){
 if(x.d>now-day&&x.d<=now)posts.set(x.u,{...posts.get(x.u),...x})
 }
 return {posts:[...posts.values()].sort((a,b)=>b.d-a.d).slice(0,800),rows,at:now,failed,ok:ok.length}
}
export function creatorDigest(rows,sent,now){
 const hot=rows.filter(x=>!x.possible&&x.rising&&(x.pk||x.test?.confirmed)&&!(sent['item:'+x.key]>now-6*H)).slice(0,2)
 return {keys:hot.map(x=>'item:'+x.key),text:hot.map(x=>'Rising video · '+x.platform+' · '+(x.pk?'Platform restriction in Pakistan':'OONI confirmed URL block on '+x.test.network)+'\n'+x.author+' · +'+x.delta+' interactions in '+x.minutes+' min\n'+x.u+'\n\n').join('')}
}

export async function fetchClips(name,value,now,chart=false){
 const since=new Date(now-day).toISOString()
 if(name==='X'){
 const params=new URLSearchParams({query:'(Pakistan OR Karachi OR Lahore OR پاکستان OR کراچی OR لاہور) has:videos -is:retweet -is:reply -news',start_time:since,sort_order:'relevancy',max_results:'10',expansions:'author_id,attachments.media_keys','tweet.fields':'created_at,withheld,public_metrics,possibly_sensitive,attachments','media.fields':'type,preview_image_url','user.fields':'name,username,verified_type'})
 const data=await json('https://api.x.com/2/tweets/search/recent?'+params,value)
 if(data.errors?.length&&!data.data)throw Error('X search unavailable')
 return {count:data.data?.length||0,rows:xVideos(data)}
 }
 if(name!=='YouTube')throw Error('Invalid provider')
 async function youtube(path,params){
 const r=await fetch('https://www.googleapis.com/youtube/v3/'+path+'?'+new URLSearchParams(params),{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'X-Goog-Api-Key':value}})
 const body=await r.json()
 if(!r.ok){
 const code=body.error?.errors?.[0]?.reason
 throw Error('HTTP '+r.status+(['quotaExceeded','accessNotConfigured','dailyLimitExceeded','keyInvalid','ipRefererBlocked'].includes(code)?' '+code:''))
 }
 return body.items||[]
 }
 const hits=chart?[]:await youtube('search',{part:'snippet',type:'video',videoDuration:'short',order:'date',q:'Pakistan|Karachi|Lahore|Islamabad|پاکستان|کراچی|لاہور -news -breaking',publishedAfter:since,maxResults:'50'})
 const id=hits.map(x=>x.id.videoId).filter(Boolean).join(',')
 const rows=[]
 const videos=chart?await youtube('videos',{part:'snippet,contentDetails,statistics,status',chart:'mostPopular',regionCode:'PK',maxResults:'50'}):id?await youtube('videos',{part:'snippet,contentDetails,statistics,status',id}):[]
 for(const [index,v] of videos.entries()){
 const s=v.snippet,m=v.statistics||{},item=identify('https://youtu.be/'+v.id)
 if(!item||s.categoryId==='25'||v.status.privacyStatus!=='public'||s.liveBroadcastContent!=='none'||!isPerson(s.channelTitle,s.title))continue
 rows.push({...item,rank:chart?index+1:undefined,author:trim(s.channelTitle),title:trim(s.title),d:Date.parse(s.publishedAt),views:Number(m.viewCount||0),total:Number(m.likeCount||0)+Number(m.commentCount||0),thumb:thumb(s.thumbnails?.medium?.url,/^https:\/\/i\.ytimg\.com\//),checked:true,pk:restricted(v.contentDetails?.regionRestriction)})
 }
 return {count:chart?videos.length:hits.length,rows}
}
