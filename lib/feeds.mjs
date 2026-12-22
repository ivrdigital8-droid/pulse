import {extractLinks} from "./links.mjs"
export const feeds={
 'Aaj Urdu':'https://www.aaj.tv/feeds/latest-news',
 'BBC Urdu':'https://feeds.bbci.co.uk/urdu/rss.xml',
 'Express Urdu':'https://www.express.pk/feed/',
 Dawn:'https://www.dawn.com/feeds/home',
 'Geo News':'https://www.geo.tv/rss/1/0',
 'Business Recorder':'https://www.brecorder.com/feeds/latest-news',
 'Express Tribune':'https://tribune.com.pk/feed/home',
 GDELT:'https://api.gdeltproject.org/api/v2/doc/doc?query=Pakistan&mode=artlist&format=json&timespan=24h&sort=datedesc&maxrecords=250'
}
const clean=s=>s.replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(+n)).trim()
export function rss(xml,s){
 return xml.split(/<item\b/i).slice(1,121).map(x=>{
 const tag=k=>clean(x.split('<'+k+'>')[1]?.split('</'+k+'>')[0]||'')
 return {links:extractLinks(x.split('</item>')[0]),s,t:tag('title'),u:tag('link'),d:Date.parse(tag('pubDate').replace(/([A-Za-z]{3}) (\d\d) /,'$1 20$2 '))}
 }).filter(x=>x.t&&x.d&&/^https?:\/\//.test(x.u))
}
export const social={
 'Geo News videos':'UC_vt34wimdCzdkrzVejwX9g',
 'DawnNews videos':'UCaxR-D8FjZ-2otbU0_Y2grg',
 'BBC Urdu videos':'UCvm8V4Dwtz0fbPGbpk7RYAg',
 'Mastodon':'pakistan','Bluesky':'PK'
}
export function socialRows(s,body){
 if(s==='Mastodon')return JSON.parse(body).filter(x=>x.visibility==='public'&&!x.sensitive&&!x.spoiler_text&&!x.reblog&&/^https:\/\//.test(x.url)).map(x=>({
 tags:(x.tags||[]).slice(0,25).map(t=>t.name.slice(0,55)),links:extractLinks(x.content),t:clean(x.content.replace(/<br\s*\/?>|<\/p>/gi,' ')).replace(/\s+/g,' ').slice(0,1200),u:x.url,s:'@'+x.account.acct,d:Date.parse(x.created_at),network:'Mastodon',likes:x.favourites_count,shares:x.reblogs_count,replies:x.replies_count
 })).filter(x=>x.t&&x.d)
 return body.split('<entry>').slice(1).map(x=>{
 const tag=n=>clean(x.split('<'+n+'>')[1]?.split('</'+n+'>')[0]||'')
 const id=tag('yt:videoId')
 return {t:tag('title'),s:tag('name'),u:'https://www.youtube.com/watch?v='+id,d:Date.parse(tag('published')),id,network:'YouTube',views:x.match(/statistics views="(\d+)"/)?.[1]}
 }).filter(x=>/^[a-zA-Z0-9_-]{11}$/.test(x.id)&&x.t&&x.d)
}
export function googleRows(xml,news=false){
 const rows=xml.split(/<item\b/i).slice(1).map(x=>{
 const tag=k=>clean(x.split('<'+k+'>')[1]?.split('</'+k+'>')[0]||'')
 let t=tag('title'),d=Date.parse(tag('pubDate'))
 if(news){
 const s=clean(x.match(/<source[^>]*>([^<]+)<\/source>/)?.[1]||'Google News')
 if(t.endsWith(' - '+s))t=t.slice(0,-s.length-3)
 return {s,t,d,u:tag('link')}
 }
 return {s:'Google Trends',t,d,traffic:tag('ht:approx_traffic'),u:'https://trends.google.com/trends/explore?geo=PK&date=now%201-d&q='+encodeURIComponent(t)}
 })
 return rows.filter(x=>x.t&&x.d&&(!news||x.u.startsWith('https://news.google.com/')))
}
