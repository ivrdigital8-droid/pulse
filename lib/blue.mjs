import {extractLinks} from './links.mjs'
export const accounts=['saghirbhatti.bsky.social','dailytimes.com.pk.web.brid.gy','pakobserver.net.web.brid.gy','en.dailypakistan.com.pk.web.brid.gy','humenglish.com.web.brid.gy']
const H=3600000
export function parseBlue(body,now){
 const rows=[]
 for(const {post:p,reason} of body.feed||[]){
 if(!p?.record||reason||p.record.reply||[...(p.labels||[]),...(p.author.labels||[]),...(p.record.labels?.values||[])].some(l=>['porn','sexual','nudity','graphic-media','!hide','!no-unauthenticated'].includes(l.val)))continue
 const d=Date.parse(p.record.createdAt),id=p.uri?.split('/').pop()
 if(!id||!d||d>now||now-d>24*H||!p.author.did)continue
 const media=p.embed?.media||p.embed||{},link=media.external,facets=(p.record.facets||[]).flatMap(f=>f.features||[])
 const t=(p.record.text?.trim()||link?.title||media.alt||'').slice(0,1200)
 if(!t&&!media.thumbnail&&!media.images?.length)continue
 const image=media.images?.[0]?.thumb||media.thumbnail||link?.thumb
 const links=extractLinks([t,link?.uri,...facets.map(x=>x.uri)].join(' '))
 const tags=[...new Set([...(p.record.tags||[]),...facets.map(x=>x.tag)].filter(Boolean))].slice(0,25)
 rows.push({network:'Bluesky',s:'@'+p.author.handle,t:t||'View media on Bluesky',u:'https://bsky.app/profile/'+encodeURIComponent(p.author.did).replaceAll('%3A',':')+'/post/'+encodeURIComponent(id),d,links,tags,likes:p.likeCount||0,replies:p.replyCount||0,shares:p.repostCount||0,quotes:p.quoteCount||0,thumb:/^https:\/\/(cdn|video)\.bsky\.app\//.test(image)?image:undefined,video:!!media.playlist})
 }
 return rows
}
export async function loadBlue(get){
 const now=Date.now(),failed=[]
 const feeds=await Promise.all(accounts.map(async handle=>{
 try{
 const r=await get('https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor='+handle+'&limit=40&filter=posts_no_replies')
 const body=await r.json()
 if(!Array.isArray(body.feed))throw Error()
 return parseBlue(body,now)
 }catch{failed.push(handle);return []}
 }))
 const rows=Array.from(new Map(feeds.flat().map(x=>[x.u,x])).values()).sort((a,b)=>b.d-a.d)
 return {rows,failed,at:now}
}
const relevant=/\b(pakistan(?:i|is)?|islamabad|karachi|lahore|quetta|peshawar|balochistan|punjab|sindh|rawalpindi|khyber|sialkot|faisalabad|pti|pmln|ppp|psl|pcb|reko diq|imran khan|shehbaz|as[iy]m munir|babar azam|ispr|pk)\b|پاکستان|اسلام آباد|پشاور|کراچی|لاہور|بلوچستان|پنجاب|سندھ|عمران خان|ریکو ڈک/iu
export function blueScan(rows,previous,now){
 const history={},hot=[]
 for(const row of rows){
 const total=row.likes+row.shares+row.quotes+row.replies
 const old=(previous[row.u]||[]).filter(x=>x.at>=now-90*60000)
 const baseline=old.filter(x=>now-x.at>=15*60000).sort((a,b)=>Math.abs(now-a.at-H)-Math.abs(now-b.at-H))[0]
 history[row.u]=[...old,{at:now,total}].slice(-22)
 const delta=baseline?total-baseline.total:total
 if(!relevant.test(row.t+' '+row.tags.join(' ')))continue
 if((baseline&&delta>=5&&delta>=baseline.total*.25)||(!baseline&&now-row.d<=H&&total>=10)){
 hot.push({u:row.u,s:row.s,t:row.t.slice(0,155),delta,minutes:Math.max(1,Math.round((now-(baseline?.at||row.d))/60000)),total})
 }
 }
 return {history,hot:hot.sort((a,b)=>b.delta-a.delta)}
}
export function blueDigest(hot,sent,now){
 const chosen=hot.filter(x=>!(sent['blue:'+x.u]>now-6*H)).slice(0,2)
 return {keys:chosen.map(x=>'blue:'+x.u),text:chosen.length?'🦋 Bluesky · Pakistan-related posts\n'+chosen.map(x=>x.s+' · +'+x.delta+' interactions in '+x.minutes+' min\n'+x.t+'\n'+x.u).join('\n\n')+'\n\n':''}
}
