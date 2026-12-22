"use client"
import {useState,useEffect,useRef} from "react"
import {TrendingUp,Bell,Activity,Bookmark,Search,RefreshCw,ArrowUpRight,Radio,ChartNoAxesCombined,Database,X,Info,Globe2,Play,Clock3} from "lucide-react"
import snap from "./snapshot.json"
import Dashboard from './Dashboard'
import Trends from './Trends'
import Videos from './Videos'
import Insights from './Insights'
import Restricted from './Restricted'
import Monitor from './Monitor'
import Radar from './Radar'
import Social from './Social'
import {feeds,social} from "../lib/feeds.mjs"
type Item={s:string,t:string,u:string,d:number,views?:number}
const sources=['Google Trends','Google News',...Object.keys(feeds),...Object.keys(social),'Wikipedia','YouTube']
const hour=3600000
const pk=(d:number)=>new Date(d).toLocaleString('en-GB',{timeZone:'Asia/Karachi',hour:'2-digit',minute:'2-digit'})
const day=(d:number)=>new Date(d).toLocaleDateString('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short',year:'numeric'})
function cat(t:string){
 return /cricket|psl|\bipl\b|match|football|trophy|babar|travis head|fifa|sports|wicket|\bcup\b|PCB|tennis/i.test(t)?'Sports':/oil|trade|stock|bank|tax|rupee|dollar|prices?\b|imf|imports?|exports?|econom|gold|kse|psx|inflation|business/i.test(t)?'Economy':/minister|govt|government|shehbaz|imran|\bpti\b|billo|pml|ppp|court|FCC|election|senate|parliament|zardari/i.test(t)?'Politics':/tech|google|openai|internet|\bAI\b|apple|cyber|meta\b/i.test(t)?'Tech':/trump|israel|iran|china|ukraine|gaza|russia|saudi|bangladesh|oman|washington|afghan|india/i.test(t)?'World':'General'
}
const stop=new Set('pakistan pakistani pakistanis says after before over from with that have this they will their amid into about than under more first last live been other could would should against through were where which what when while again report reports latest news year years down back govt warns calls said meets takes urges some next today still only says during following ahead make most wants people open seeks faces plans three four five killed comes rise time updates announces'.split(' '))
function rank(items:Item[],now:number,span:number){
 const map=new Map<string,Item[]>()
 for(const x of items){
 const words=x.t.replace(/[’']s\b/g,'').match(/[\p{L}0-9-]+/gu)||[]
 const keys=new Set<string>()
 words.forEach((w,i)=>{
 if(!stop.has(w.toLowerCase())&&(/^[A-Z]{2,}$/.test(w)||w.length>=4)&&!/^[0-9-]+$/.test(w))keys.add(w.toLowerCase())
 if(i&&/^[A-Z]/.test(w)&&/^[A-Z]/.test(words[i-1])&&!stop.has(w.toLowerCase())&&!stop.has(words[i-1].toLowerCase()))keys.add(words[i-1].toLowerCase()+' '+w.toLowerCase())
 })
 for(const k of keys){if(!map.has(k))map.set(k,[]);map.get(k)!.push(x)}
 }
 const list=Array.from(map,([k,a])=>{
 const n=new Set(a.map(x=>x.s)).size
 const bins=Array(12).fill(0)
 a.forEach(x=>bins[Math.min(11,Math.max(0,11-Math.floor((now-x.d)*12/span)))]++)
 const label=k.split(' ').map(w=>a.some(x=>x.t.split(/\W/).includes(w.toUpperCase()))?w.toUpperCase():w[0].toUpperCase()+w.slice(1)).join(' ')
 return {k,label,a,n,bins,score:(a.length+n*3+bins[11])*(n===1?0.5:1)*(k.includes(' ')?1.25:1)}
 }).filter(x=>x.a.length>1).sort((a,b)=>b.score-a.score)
 return list.filter((x,i)=>!list.slice(0,i).some(y=>x.a.filter(z=>y.a.includes(z)).length>=x.a.length*.8)).slice(0,15)
}
function Spark({v}:{v:number[]}){
 const p=v.map((n,i)=>i*8+','+(28-n*24/Math.max(...v,1))).join(' ')
 return <svg width="88" height="32" viewBox="0 0 88 32" aria-label={'Article counts '+v.join(', ')}><polygon points={'0,31 '+p+' 88,31'} fill="#d8f6eb"/><polyline points={p} stroke="#008765" strokeWidth="2" fill="none" strokeLinejoin="round"/></svg>
}
export default function Page(){
 const [data,set]=useState<Record<string,any>>({}),[busy,B]=useState(false),[now,N]=useState(snap.at),[tab,T]=useState('Dashboard'),[q,Q]=useState(''),[category,C]=useState('All'),[period,P]=useState(24),[topic,F]=useState(''),[saved,S]=useState<Item[]>([]),[count,L]=useState(18),[info,I]=useState(false)
 const reader=useRef(false)
 const key=useRef(''),lock=useRef(false),last=useRef<Record<string,number>>({})
 async function load(force=false,only=''){
 if(lock.current&&!only)return
 if(!only){lock.current=true;B(true)}
 await Promise.all(sources.map(async s=>{
 if(s==='Google News'&&!reader.current)return
 if(only&&s!==only)return
 if(!force&&Date.now()-(last.current[s]||0)<(s==='YouTube'||s==='Wikipedia'?hour:s==='GDELT'?900000:299000))return
 last.current[s]=Date.now()
 try{
 const r=await fetch('/feed/'+encodeURIComponent(s),{cache:'no-store',headers:s==='YouTube'&&key.current?{'X-Video-Key':key.current}:{},signal:AbortSignal.timeout(22000)})
 const a=await r.json()
 if(!a.rows)throw Error(a.error||'No data')
 set(prev=>({...prev,[s]:a}))
 if(Object.hasOwn(feeds,s)){
 try{const history:Item[]=JSON.parse(localStorage.getItem('history:'+s)||'[]')
 const rows=Array.from(new Map<string,Item>([...history,...a.rows].filter(x=>x.d>Date.now()-hour*24).map(x=>[x.u,x])).values()).slice(-1500)
 localStorage.setItem('history:'+s,JSON.stringify(rows))
 set(prev=>({...prev,[s]:{...a,rows}}))}catch{}
 }
 }catch(e:any){set(prev=>({...prev,[s]:{...prev[s],error:e.message.startsWith('Provider')||['Key required','No reports available'].includes(e.message)?e.message:'Unavailable'}}))}
 }))
 if(!only){lock.current=false;B(false)}
 }
 useEffect(()=>{
 N(Date.now());const cache:Record<string,any>={}
 try{S(JSON.parse(localStorage.getItem('saved')||'[]'));for(const s of Object.keys(feeds)){const a=localStorage.getItem('history:'+s);if(a)cache[s]={rows:JSON.parse(a),error:'Cached'}}}catch{}
 set(cache);if(tab==='Dashboard')return;load()
 const id=setInterval(()=>{N(Date.now());load()},30000);return()=>clearInterval(id)
 },[tab==="Dashboard"])
 function change(t:string){window.scrollTo(0,0);T(t);F('');C('All');Q('');L(18)}
 const names=Object.keys(feeds),fresh=names.filter(s=>data[s]?.at&&!data[s].error),cached=!fresh.length
 const all:Item[]=names.flatMap(s=>data[s]?.rows||[])
 const fallback=!all.some(x=>x.d>now-hour*24)
 const end=fallback?snap.at:now
 const unique=new Set<string>()
 const articles=(fallback?snap.rows:all).filter(x=>x.d>end-period*hour&&x.d<=end+60000).sort((a,b)=>b.d-a.d).filter(x=>{
 const k=x.t.toLowerCase().replace(/[^\p{L}\d]/gu,'')
 if(unique.has(k)||unique.has(x.u))return false
 unique.add(k);unique.add(x.u);return true})
 const match=(x:Item)=>(x.t+' '+x.s).toLowerCase().includes(q.trim().toLowerCase())
 const filtered=articles.filter(x=>match(x)&&(category==='All'||cat(x.t)===category))
 const topics=rank(filtered,end,period*hour),selected=topics.find(x=>x.k===topic)
 const rows:Item[]=tab==='Overview'?selected?.a||filtered:tab==='Saved'?saved.filter(match):(data[tab]?.rows||[]).filter(match)
 function save(x:Item){const next=saved.some(y=>x.u===y.u)?saved.filter(y=>x.u!==y.u):[x,...saved];S(next);localStorage.setItem('saved',JSON.stringify(next))}
 const overview=tab==='Overview'
 const online=Object.keys(social).filter(s=>data[s]?.at&&!data[s].error).length; const archived=tab==="Social"?!online:fallback||cached
 if(tab==='Dashboard')return <Dashboard go={change}/>
 return <><header><div className="wrap bar"><strong><b><Activity size={25}/></b>Ideation<span>Pulse</span></strong><button className="refresh" onClick={()=>change('Dashboard')}>Back to dashboard</button><div className="clock">{pk(now)} PKT</div></div></header>
 <main className="wrap"><div className="line"><div><small className="eyebrow">PAKISTAN &nbsp; / &nbsp; {day(now).toUpperCase()}</small><h1>{tab==='Trends'?'Social trends':tab==='Videos'?'Creator videos':tab==='Insights'?'Pakistan trends':tab==='Restricted'?'Restricted posts & videos':tab==='Alerts'?'Telegram alerts':tab==='Access'?'Access monitor':tab==='Radar'?'Trend radar':tab==='Social'?'Social feed':overview?'News overview':tab==='Saved'?'Saved stories':tab==='Sources'?'Source status':tab==='YouTube'?'YouTube Pakistan':'Wikipedia Pakistan'}</h1></div><div className="actions" hidden={tab==='Trends'||tab==='Insights'||tab==='Videos'}><button onClick={()=>change('Sources')} className="status"><i className={archived?'off':''}/>{busy?'Updating':tab==='Social'?online+' social feeds online':archived?'Cached':fresh.length+' news feeds online'}</button><button className="refresh" disabled={busy} onClick={()=>{N(Date.now());load(true)}}><RefreshCw className={busy?'spin':''}/>Refresh</button></div></div>
 {tab==='Trends'?<Trends go={change}/>:tab==='Videos'?<Videos alerts={()=>change('Alerts')} restricted={()=>change('Restricted')}/>:tab==='Insights'?<Insights alerts={()=>change('Alerts')}/>:tab==='Restricted'?<Restricted alerts={()=>change('Alerts')}/>:tab==='Alerts'||tab==='Access'?<Monitor access={tab==='Access'}/>:tab==='Radar'?<Radar data={data} now={end} archived={archived} items={fallback?snap.rows:all} reader={reader.current} read={()=>{reader.current=true;set(p=>({...p}));load(true,'Google News')}}/>:tab==='Social'?<Social data={data} alerts={()=>change('Alerts')}/>:tab==='Sources'?<section><h2><Database/>Connected services</h2>{sources.map(s=><div className="source" key={s}><div><em>{s}</em><small>{s.startsWith('Google')?'Pakistan RSS • 5 min':s==='Wikipedia'?'Daily country report':s==='YouTube'?'Hourly chart':Object.hasOwn(social,s)?'Social feed • 5 min':s==='GDELT'?'Global coverage • 15 min':'Publisher RSS • 5 min'}</small></div>{s==='Google News'&&!reader.current?'Personal reader off':data[s]?.error||(!data[s]?'Checking…':data[s].rows.length+' records · '+pk(data[s].at)+' PKT')}</div>)}<p>Checks run while this dashboard is open. News history and bookmarks stay in this browser. Connect a key on the YouTube tab.</p></section>:<>
 {overview&&archived&&<p className="notice">{fallback?'Publisher snapshot · '+day(snap.at)+' at '+pk(snap.at)+' PKT':'Cached coverage'} · {busy?'Checking feeds…':'Live updates unavailable'}</p>}
 {tab==='YouTube'&&<section className="setup"><h2><Play/>Most popular in Pakistan</h2><p>YouTube’s chart covers music, movies and gaming. View counts are global. Enter a restricted YouTube Data API v3 key for this session. It is sent to the private backend and never saved.</p><form onSubmit={e=>{e.preventDefault();const f=e.currentTarget;key.current=String(new FormData(f).get('key')).trim();f.reset();set(p=>({...p,YouTube:null}));load(true,'YouTube')}}><input type="password" name="key" placeholder="YouTube API key" autoComplete="off" required/><button className="refresh">Connect</button></form></section>}
 {tab==='Wikipedia'&&<p>Most read articles in Pakistan · {data[tab]?.date||'Latest available day in the past week'} · Wikimedia Analytics</p>}
 <div className="filters"><label><Search/><input value={q} onChange={e=>{Q(e.target.value);F('')}} placeholder="Search headlines or publishers" aria-label="Search"/>{q&&<button onClick={()=>Q('')}><X/></button>}</label>{overview&&<><div className="cats">{['All','Politics','Economy','Sports','World','Tech','General'].map(c=><button key={c} className={category===c?'active':''} onClick={()=>{C(c);F('')}}>{c}</button>)}</div><select aria-label="Time range" value={period} onChange={e=>{P(+e.target.value);F('')}}>{[1,6,12,24].map(n=><option key={n} value={n}>Last {n}h</option>)}</select></>}</div>
 <div className={overview?'grid':''}>{overview&&<section className="trends"><h2><ChartNoAxesCombined/>Trending topics<button aria-label="How topics rank" onClick={()=>I(!info)}><Info/></button></h2>
 {info&&<p>Ranked by headline mentions, distinct publishers and recent activity. Phrases get a small boost. Lines show counts in 12 equal time intervals. Select a topic to filter the feed.</p>}
 <div className="trend meta"><span>#</span><span>Topic</span><span>Coverage</span><span>Articles</span></div>
 {topics.map((x,i)=><button key={x.k} className={'trend '+(selected===x?'chosen':'')} onClick={()=>{F(selected===x?'':x.k);L(18);if(innerWidth<850)document.querySelector('#stories')?.scrollIntoView()}}><span>{String(i+1).padStart(2,'0')}</span><div><em>{x.label}</em><small>{x.n} publisher{x.n===1?'':'s'}</small></div><Spark v={x.bins}/><b>{x.a.length}</b></button>)}{!topics.length&&<p>No repeated topics in this view. Try a wider time range.</p>}</section>}
 <section id="stories"><h2>{overview?<Radio/>:<Globe2/>}{overview?selected?.label||'Latest headlines':tab==='Saved'?'Bookmarks':tab+' results'}<sub>{rows.length}</sub>{selected&&<button onClick={()=>F('')}><X/></button>}</h2>
 {rows.slice(0,count).map(x=><article key={x.u}><div><div className="by"><strong>{x.s}</strong>{x.d?<><span>·</span>{day(x.d)!==day(now)?day(x.d)+' ':''}{pk(x.d)} PKT <small className={cat(x.t)}>{cat(x.t)}</small></>:x.views&&<span>{tab==='Wikipedia'?'Up to ':''}{Number(x.views).toLocaleString()} views</span>}</div><a href={x.u} target="_blank" rel="noopener noreferrer" dir="auto">{x.t} <ArrowUpRight size={15}/></a></div>{!!x.d&&<button aria-label="Toggle bookmark" onClick={()=>save(x)}><Bookmark fill={saved.some(y=>y.u===x.u)?'#008765':'none'}/></button>}</article>)}
 {!rows.length&&<p>{data[tab]?.error||(!overview&&!data[tab]&&tab!=='Saved'?'Checking provider…':tab==='Saved'?'Bookmark a headline on Overview to save it here.':'No matching stories. Try changing your filters.')}</p>}
 {count<rows.length&&<button className="more" onClick={()=>L(count+25)}>Show more</button>}</section></div></>}</main></>
}
