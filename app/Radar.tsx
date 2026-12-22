import {useState} from 'react'
import {ArrowUpRight,TrendingUp,Search} from 'lucide-react'
import {rising} from '../lib/rising.mjs'
import searches from './searches.json'
const stamp=(d:number)=>new Date(d).toLocaleString('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+' PKT'
const news=(q:string)=>q?'https://news.google.com/search?q='+encodeURIComponent(q)+'&hl=en-PK&gl=PK&ceid=PK:en':'https://news.google.com/?hl=en-PK&gl=PK&ceid=PK:en'
type Row={s:string,t:string,d:number,u:string,traffic?:string}
export default function Radar({data,items,now,archived,read,reader}:{data:Record<string,any>,items:Row[],now:number,archived:boolean,read:()=>void,reader:boolean}){
 const [hours,H]=useState(3),[q,Q]=useState(''),[tab,T]=useState('Rising now')
 const g=data['Google Trends'],n=data['Google News'],key=q.trim().toLowerCase()
 const live=g?.rows&&!g.error&&Math.abs(now-g.at)<3600000&&!archived
 const trends:Row[]=g?.rows||searches.rows
 const list=rising(items,live?trends:[],now,hours).filter(x=>x.k.includes(key)||x.recent.some((y:Row)=>y.t.toLowerCase().includes(key)))
 const rows:Row[]=(tab==='Google News'?n?.rows||[]:trends).filter((x:Row)=>(x.t+' '+x.s).toLowerCase().includes(key))
 const trendPanel=<section><h2><TrendingUp/>Google Trends · PK</h2><p>{!g?.rows||g.error?'Cached · ':''}{stamp(g?.at||searches.at)} · Approximate search volume</p>
 {rows.map(x=><div className="query" key={x.u}><div><a href={x.u} target="_blank" rel="noreferrer" dir="auto">{x.t} <ArrowUpRight size={14}/></a><small>{stamp(x.d)}</small><a className="gn" href={news(x.t)} target="_blank" rel="noreferrer">Google News ↗</a></div><b>{x.traffic}</b></div>)}
 {!rows.length&&<p>No matching searches in the current feed.</p>}</section>
 return <div className="radar"><div className="filters"><div className="cats">{['Rising now','Google Trends','Google News'].map(t=><button className={t===tab?'active':''} key={t} onClick={()=>T(t)}>{t}</button>)}</div><label><Search/><input value={q} onChange={e=>Q(e.target.value)} placeholder="Find a topic or headline" aria-label="Find a topic"/></label><a className="gn" target="_blank" rel="noreferrer" href={news(q.trim())}>{key?'Search Google News':'Google News Pakistan'} ↗</a></div>
 {tab==='Google News'?<section><h2>Google News · Pakistan</h2><p>For newsroom use, open <a className="gn" target="_blank" rel="noreferrer" href={news(q.trim())}>Google News ↗</a> to browse coverage. The embedded RSS reader is restricted to personal, non-commercial use. Its headlines stay separate from trend scoring.</p>
 {!reader?<button className="more" onClick={read}>Open personal reader</button>:<><p>{n?.error||(!n?'Fetching headlines…':stamp(n.at)+' · '+rows.length+' matches')}</p>{rows.map(x=><article key={x.u}><div><div className="by"><strong>{x.s}</strong>{stamp(x.d)}</div><a href={x.u} target="_blank" rel="noreferrer">{x.t} ↗</a></div></article>)}</>}</section>:tab==='Google Trends'?trendPanel:
 <div className="signals"><section><h2><TrendingUp/>Early signals <sub>{list.length}</sub><select aria-label="Comparison window" value={hours} onChange={e=>H(+e.target.value)}>{[1,3,6,12].map(h=><option key={h} value={h}>Last {h}h</option>)}</select></h2>
 <p>Comparing the last {hours}h with the preceding {hours}h. Coverage must increase and reach two publishers or match a current Google trend. Counts reflect available headlines. These are leads, not predictions of virality.</p>
 {archived&&<p className="notice">Historical coverage · {stamp(now)} · Live ranking unavailable</p>}
 {!list.length&&<p>No matching signals. Try a longer window or clear the search.</p>}
 {list.map(x=><div key={x.k} className="signal"><div className="by"><b>{archived?'Historical':x.publishers<2?'Watch':x.google?'Search + coverage':'Rising coverage'}</b><strong>{x.k}</strong></div>
 <a href={x.recent[0].u} target="_blank" rel="noreferrer">{x.recent[0].t} ↗</a>
 <div className="evidence"><b>{x.previous} → {x.recent.length} articles</b><span>{x.publishers} publisher{x.publishers===1?'':'s'}</span>{x.google&&<span>Google Trends match</span>}</div>
 <details><summary>View coverage</summary>{x.recent.map((y:Row)=><a key={y.u} href={y.u} target="_blank" rel="noreferrer"><small>{y.s} · {stamp(y.d)}</small>{y.t} ↗</a>)}</details><a className="gn" href={news(x.k)} target="_blank" rel="noreferrer">Find related stories on Google News ↗</a></div>)}</section>{trendPanel}</div>}</div>
}
