import {rss} from './feeds.mjs'
import {trends} from './socialTrends.mjs'
const H=3600000
const sources=[
 ['Blogs','ProPakistani','https://propakistani.pk/feed/'],
 ['Blogs','TechJuice','https://www.techjuice.pk/feed/'],
 ['Forums','PakWheels','https://www.pakwheels.com/forums/latest.rss'],
 ['RSS','The News','https://www.thenews.com.pk/rss/1/1'],
 ['RSS','Jang','https://jang.com.pk/rss/1/1'],
 ['Podcasts','The Pakistan Experience','https://anchor.fm/s/d124a00/podcast/rss']
]
async function read(url,headers={}){
 const res=await fetch(url,{headers,redirect:Object.keys(headers).length?'manual':'follow',signal:AbortSignal.timeout(13000)})
 if(!res.ok)throw Error('HTTP '+res.status)
 return res
}
async function textPosts(key,now){
 const q=new URLSearchParams({query:'(Pakistan OR Karachi OR Lahore OR Islamabad OR پاکستان OR کراچی OR لاہور) -has:media -is:retweet -is:reply',max_results:'10',sort_order:'recency',start_time:new Date(now-24*H).toISOString(),expansions:'author_id','user.fields':'username','tweet.fields':'public_metrics,created_at,possibly_sensitive,withheld'})
 const b=await (await read('https://api.x.com/2/tweets/search/recent?'+q,{Authorization:'Bearer '+key})).json()
 return (b.data||[]).filter(x=>!x.possibly_sensitive&&/^\d+$/.test(x.id)).map(x=>{
 const m=x.public_metrics||{}
 return {key:'X:'+x.id,platform:'X posts',title:x.text.slice(0,500),author:'@'+(b.includes?.users?.find(u=>u.id===x.author_id)?.username||x.author_id),u:'https://x.com/i/status/'+x.id,d:Date.parse(x.created_at),total:(m.like_count||0)+(m.retweet_count||0)+(m.reply_count||0)+(m.quote_count||0),pk:!!x.withheld?.country_codes?.includes('PK')}
 })
}
async function comments(key,id){
 const q=new URLSearchParams({videoId:id,part:'snippet',order:'time',textFormat:'plainText',maxResults:'20'})
 const b=await (await read('https://www.googleapis.com/youtube/v3/commentThreads?'+q,{'X-Goog-Api-Key':key})).json()
 return (b.items||[]).map(i=>{
 const c=i.snippet.topLevelComment,x=c.snippet
 return {key:'comment:'+c.id,platform:'YouTube comments',title:x.textDisplay.slice(0,450),author:x.authorDisplayName,u:'https://www.youtube.com/watch?v='+id+'&lc='+encodeURIComponent(c.id),d:Date.parse(x.publishedAt),total:x.likeCount}
 })
}
export async function expand(get,put,keys,now){
 const old=await get('extraFeed',{})
 if(Math.floor(old.at/H)===Math.floor(now/H))return old
 const health=[],jobs=[]
 const run=(name,fn)=>jobs.push((async()=>{
 try{const rows=await fn();health.push({name,n:rows.length});return rows}
 catch(e){health.push({name,error:/^HTTP \d{3}$/.test(e.message)?e.message:'Unavailable'});return []}
 })())
 for(const [platform,author,url] of sources)run(author,async()=>{
 const raw=await (await read(url)).text()
 const list=rss(raw,author)
 if(!list.length)throw Error()
 return list.map(x=>({platform,author,title:x.t.slice(0,400),u:x.u.replace(/^http:/,'https:'),d:x.d,key:platform+':'+x.u}))
 })
 if(keys.HourlyX)run('X posts',()=>textPosts(keys.HourlyX,now))
 if(keys.HourlyYouTube){
 const videos=(await get('snapshotYouTube',[])).filter(x=>!x.pk&&x.d>now-24*H&&/^[\w-]{11}$/.test(x.id)).sort((a,b)=>b.total-a.total)
 for(const x of videos.slice(0,3))run('Comments · '+x.id,()=>comments(keys.HourlyYouTube,x.id))
 }
 const rows=[...new Map([...(old.rows||[]),...(await Promise.all(jobs)).flat()].filter(x=>x.d>now-24*H&&x.d<=now&&x.title).map(x=>[x.u,x])).values()].sort((a,b)=>b.d-a.d).slice(0,900)
 const data={at:now,health,rows}
 await put('extraFeed',data)
 return data
}
const family=p=>({'X posts':'X','YouTube comments':'YouTube',RSS:'News',Blogs:'News'})[p]||p
const ignore=/^(?:#?(?:pakistan|پاکستان|karachi|کراچی|lahore|لاہور|islamabad|viral|trending|shorts|news|fyp|short|breakingnews|pti|video|reels)|breaking news|social media|read more|prime minister|click here|latest news|وزیر اعظم|مزید پڑھیں|پاکستان میں|کی جانب|کے ساتھ|کے لیے|کے لئے|کے خلاف|کے بعد|کے دوران|کے بارے|کی وجہ|نے کہا)$/iu
export function cross(rows,news,now){
 const seen=new Set(),groups=new Map()
 const headlines=trends({at:now,posts:news.filter(x=>!x.post).map(x=>({platform:'News',title:x.t,d:x.d,u:x.u,author:x.s}))}).rows
 for(const x of [...rows,...headlines]){
 if(x.d<=now-6*H||x.d>now||x.decision==='hide'||x.shared||!x.author)continue
 const norm=x.title.toLowerCase().replace(/https?:\/\/\S+/g,'').replace(/[^\p{L}\p{N}]/gu,'')
 if(norm.length<8||seen.has(norm)||seen.has(x.u))continue
 seen.add(norm);seen.add(x.u)
 for(const term of new Set(x.terms||[])){
 if(ignore.test(term)||term.length<5||!/[\p{L}]/u.test(term))continue
 const g=groups.get(term)||{term,prev:0,items:[],authors:new Set(),net:new Set()}
 if(x.d<=now-3*H)g.prev++
 else{g.items.push(x);g.authors.add(x.author.toLowerCase());g.net.add(family(x.platform))}
 groups.set(term,g)
 }
 }
 const out=[]
 for(const g of [...groups.values()].sort((a,b)=>b.net.size-a.net.size||b.items.length-a.items.length)){
 const n=g.items.length
 if(g.net.size<2||g.authors.size<3||n<4||n<2*g.prev||out.some(t=>g.items.filter(i=>t.urls.includes(i.u)).length>=.75*n))continue
 out.push({term:g.term,n,prev:g.prev,platforms:[...g.net],urls:g.items.map(i=>i.u)})
 if(out.length===12)break
 }
 return out
}
export function digestCross(current,prior,queue,now,sent){
 const pending=queue.filter(x=>x.at>now-6*H&&current.some(y=>y.term===x.term)&&!sent['cross:'+x.term])
 for(const x of current)if(!prior.some(p=>p.term===x.term)&&!pending.some(p=>p.term===x.term)&&!sent['cross:'+x.term])pending.push({...x,at:now})
 const selected=pending.slice(0,4)
 return {pending,keys:selected.map(x=>'cross:'+x.term),text:'IdeationPulse · Pakistan · Cross-platform rise\n'+selected.map(x=>x.term+' · '+x.prev+' → '+x.n+' mentions in 3h · '+x.platforms.join(', ')).join('\n')+'\n'}
}
