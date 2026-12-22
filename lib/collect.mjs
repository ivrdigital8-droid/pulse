import {loadBlue} from './blue.mjs'
import {feeds,rss,social,socialRows,googleRows} from './feeds.mjs'
const memory=new Map()
async function get(url,headers={}){
 const r=await fetch(url,{headers:{'User-Agent':'IdeationPulse/1.0 (https://lafzh-pulse-pk-7291.plumcurl128.chatgpt.site)',...headers},signal:AbortSignal.timeout(12500)})
 if(!r.ok)throw Error(String(r.status))
 return r
}
export async function collect(request,env){
 const s=decodeURIComponent(new URL(request.url).pathname.slice(6))
 const send=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
 try{
 if(s==='YouTube'){
 const key=env.YOUTUBE_API_KEY||request.headers.get('X-Video-Key')
 if(!key)return send({error:'Key required'},401)
 const r=await get('https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&chart=mostPopular&regionCode=PK&maxResults=40',{'X-Goog-Api-Key':key})
 const {items}=await r.json()
 return send({at:Date.now(),rows:items.map(x=>({s:x.snippet.channelTitle,t:x.snippet.title,u:'https://www.youtube.com/watch?v='+x.id,views:x.statistics?.viewCount}))})
 }
 const old=memory.get(s)
 if(old&&Date.now()-old.at<(s==='Wikipedia'?3600000:s==='GDELT'?900000:300000))return send(old)
 if(s==='Bluesky'){
 const data=await loadBlue(get)
 if(!data.rows.length)return send({error:data.failed.length?'Feed unavailable':'No recent posts'},503)
 memory.set(s,data);return send(data)
 }
 let rows=[],date
 if(s==='Google Trends'||s==='Google News'){
 const news=s==='Google News'
 const r=await get(news?'https://news.google.com/rss?hl=en-PK&gl=PK&ceid=PK:en':'https://trends.google.com/trending/rss?geo=PK')
 rows=googleRows(await r.text(),news)
 }else if(Object.hasOwn(social,s)){
 const url=s==='Mastodon'?'https://mastodon.social/api/v1/timelines/tag/pakistan?limit=30':'https://www.youtube.com/feeds/videos.xml?channel_id='+social[s]
 rows=socialRows(s,await (await get(url)).text())
 }else if(s==='Wikipedia'){
 for(let n=1;n<=7;n++){
 date=new Date(Date.now()-86400000*n).toISOString().slice(0,10)
 try{
 const r=await get('https://wikimedia.org/api/rest_v1/metrics/pageviews/top-per-country/PK/all-access/'+date.replaceAll('-','/'))
 rows=(await r.json()).items[0].articles.filter(a=>/^[a-z-]+\.wikipedia$/.test(a.project)&&!a.article.includes(':')&&a.article!=='Main_Page').slice(0,60).map(a=>({s:a.project,t:a.article.replaceAll('_',' '),u:'https://'+a.project+'.org/wiki/'+encodeURIComponent(a.article),views:a.views_ceil}))
 if(rows.length)break
 }catch(e){if(e.message!=='404')throw e}
 }
 }else if(Object.hasOwn(feeds,s)){
 const r=await get(feeds[s])
 if(s==='GDELT')rows=(await r.json()).articles.map(a=>({s:a.domain,t:a.title,u:a.url,d:Date.parse(a.seendate.replace(/^(....)(..)(..T..)(..)(..Z)$/,'$1-$2-$3:$4:$5'))})).filter(a=>a.d&&a.t&&/^https?:\/\//.test(a.u))
 else rows=rss(await r.text(),s)
 }
 if(!rows.length)return send({error:'No reports available'},503)
 const result={at:Date.now(),rows,date};memory.set(s,result);return send(result)
 }catch(e){return send({error:/^\d{3}$/.test(e.message)?'Provider HTTP '+e.message:'Source unavailable'},502)}
}
