import {useEffect,useState} from 'react'
import {ArrowUpRight,Play,Search,MessageCircle,Heart,Repeat2} from 'lucide-react'
import {social} from '../lib/feeds.mjs'
import clips from './videos.json'
type Post={s:string,t:string,u:string,network:string,id?:string,d:number,views?:string,likes?:number,replies?:number,shares?:number}
const stamp=(d:number)=>new Date(d).toLocaleString('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+' PKT'
export default function Social({data,alerts}:{data:Record<string,any>,alerts:()=>void}){
 const [q,Q]=useState(''),[source,S]=useState('All'),[limit,L]=useState(15)
 const [blue,setBlue]=useState<any>({})
 useEffect(()=>{const load=()=>fetch('/monitor/bluesky',{cache:'no-store'}).then(r=>r.json()).then(setBlue).catch(()=>{});load();const timer=setInterval(load,60000);return()=>clearInterval(timer)},[])
 const hot=new Map<string,number>((blue.hot||[]).map((x:any)=>[x.u,x.delta]))
 const term=encodeURIComponent(q.trim()||'Pakistan')
 const links={Bluesky:'https://bsky.app/search?q='+term,'X':'https://x.com/search?f=live&q='+term,'Instagram':'https://www.instagram.com/explore/tags/'+encodeURIComponent((q.trim()||'Pakistan').replace(/[^\p{L}\p{N}_]/gu,''))+'/','TikTok':'https://www.tiktok.com/search?q='+term,'Facebook':'https://www.facebook.com/search/posts/?q='+term,'Reddit':'https://www.reddit.com/r/pakistan/search/?restrict_sr=1&sort=new&q='+term,'YouTube':'https://www.youtube.com/results?search_query='+term}
 const names=Object.keys(social)
 const ok=names.filter(n=>data[n]?.rows&&!data[n].error)
 const video=names.slice(0,3).flatMap(n=>data[n]?.rows||[])
 const posts:Post[]=[...(video.length?video:clips.rows),...(data.Mastodon?.rows||[]),...(data.Bluesky?.rows||[])]
 const shown=posts.filter(x=>(source==='All'||source==='Rising on Bluesky'&&hot.has(x.u)||source===x.network||source===x.s)&&[x.t,x.s].join(' ').toLowerCase().includes(q.trim().toLowerCase())).sort((a,b)=>b.d-a.d)
 return <><div className="filters"><label><Search/><input placeholder="Search posts, videos or accounts" aria-label="Search social content" value={q} onChange={e=>Q(e.target.value)}/></label><div className="cats">{['All','Bluesky','Rising on Bluesky','YouTube','Mastodon',...new Set(posts.filter(x=>x.id).map(x=>x.s))].map(n=><button key={n} className={source===n?'active':''} onClick={()=>{S(n);L(15)}}>{n}</button>)}</div></div>
  {source.includes('Bluesky')&&<section className="bluepanel"><h2>Bluesky · Pakistan watch <sub>{data.Bluesky?.rows?.length||0} posts</sub></h2>
 <p>Public posts from five Pakistan-focused accounts over the last 24 hours. Engagement counts are global. The scanner flags Pakistan-related posts with 10 interactions in their first hour or a gain of at least five and 25% between samples.</p>
 <div className="bluebar"><small>{blue.at?'Scan · '+stamp(blue.at):'Awaiting scan'} · {hot.size} rising</small><button onClick={alerts}>{blue.connected?'Telegram paired':'Connect Telegram'} ↗</button></div>
 {data.Bluesky?.error&&<p className="notice">{data.Bluesky.error} · Showing any previously loaded results.</p>}
 {!!data.Bluesky?.failed?.length&&<p className="notice">Unavailable · {data.Bluesky.failed.join(', ')}</p>}
 </section>}
 <div className="socialgrid"><section><h2>Latest posts & videos <sub>{shown.length}</sub></h2>
 {!video.length&&!source.includes('Bluesky')&&source!=='Mastodon'&&<p className="notice">Video snapshot · {stamp(clips.at)} · {names.slice(0,3).every(n=>data[n])?'Live videos unavailable':'Checking channels…'}</p>}
 {shown.slice(0,limit).map(x=><article className="post" key={x.u}>{x.thumb&&<a className="thumb" href={x.u} target="_blank" rel="noreferrer" aria-label="View original on Bluesky"><img loading="lazy" src={x.thumb} alt=""/>{x.video&&<Play fill="white"/>}</a>}{x.id&&<a className="thumb" href={x.u} target="_blank" rel="noreferrer" aria-label="Play on YouTube"><img loading="lazy" referrerPolicy="no-referrer" src={'https://i.ytimg.com/vi/'+x.id+'/hqdefault.jpg'} alt=""/><Play fill="white"/></a>}<div><div className="by"><strong>{x.network}</strong>{x.s}{hot.has(x.u)&&<strong>Rising · +{hot.get(x.u)} interactions</strong>}</div><a href={x.u} target="_blank" rel="noreferrer" dir="auto">{x.t} <ArrowUpRight size={15}/></a><small>{stamp(x.d)} {x.views?' · '+Number(x.views).toLocaleString('en-US')+' views':''}</small>{!x.id&&<div className="metrics"><Heart size={15}/>{x.likes}<Repeat2 size={16}/>{x.shares}<MessageCircle size={15}/>{x.replies}{x.quotes!==undefined&&<span>{x.quotes} quotes</span>}</div>}</div></article>)}
 {!shown.length&&<p>No matching posts. Check source status or try a broader search.</p>}{shown.length>limit&&<button className="more" onClick={()=>L(limit+15)}>Load more</button>}</section>
 <aside><section><h2>Search on platforms</h2><p>Open results for “{q.trim()||'Pakistan'}” directly on each platform. Sign-in may be required.</p>{Object.entries(links).map(([name,url])=><a className="source" key={name} href={url} target="_blank" rel="noreferrer">{name}<ArrowUpRight size={16}/></a>)}</section>
 <section><h2>Social sources <sub>{ok.length}/{names.length} online</sub></h2>{names.map(n=><div key={n} className="source"><span>{n}</span><small>{data[n]?.error||(data[n]?data[n].rows.length+' items':'Checking…')}</small></div>)}<p>Latest channel uploads, selected Bluesky feeds and public #Pakistan posts visible on mastodon.social. Posts may come from anywhere and are unverified. Updates every five minutes while open.</p></section></aside></div></>
}
