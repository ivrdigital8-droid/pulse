import {useState,useEffect} from 'react'
import {TrendingUp,Hash,ShieldAlert,Activity,MessageSquare,Eye,Play,ChevronLeft,ChevronRight,RefreshCw,ExternalLink,Radio} from 'lucide-react'
import {embed} from './Restricted'
const stamp=(t:number)=>new Date(t).toLocaleString('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' PKT'
const colors=['#089f9b','#b72b8e','#ed6924','#daaa00']
const growth=(g:any)=>g.prev?((g.n>g.prev?'+':'')+Math.round(100*(g.n/g.prev-1))+'%'):g.n?'New':'Quiet'
export default function Trends({go}:{go:(t:string)=>void}){
 const [a,A]=useState<any>({rows:[],tags:[],phrases:[]}),[busy,B]=useState(true),[error,E]=useState(''),[filter,F]=useState('Top'),[term,T]=useState(''),[index,I]=useState(0),[reveal,R]=useState(''),[play,V]=useState(''),[q,Q]=useState('')
 async function load(action='trends',body?:any){
 B(true);E('')
 try{
 const r=await fetch('/monitor/'+action,{method:body?'POST':'GET',headers:body?{'X-Radar':action,'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store'})
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'Could not load posts')
 if(!data.at&&!body)return await load('trends',{})
 A(data)
 }catch(e:any){E(e.message)}finally{B(false)}
 }
 useEffect(()=>{load();const id=setInterval(()=>load(),120000);return()=>clearInterval(id)},[])
 function select(f:string,t=''){F(f);T(t);I(0);V('');R('');Q('')}
 function review(key:string,choice:string){R('');V('');load('review',{key,choice})}
 const rows:any[]=a.rows,active=rows.filter(x=>x.decision!=='hide'),pending=active.filter(x=>x.flag&&!x.decision)
 const modes:Record<string,any[]>={Top:active,Rising:active.filter(x=>x.hot),Review:pending,Hidden:rows.filter(x=>x.decision==='hide')}
 const filtered=modes[filter].filter(x=>(!term||x.terms.includes(term))&&(!q||[x.author,x.title,x.platform].join(' ').toLowerCase().includes(q.toLowerCase())))
 const sorted=filtered.slice().sort((x,y)=>Number(!!(y.video&&y.thumb))-Number(!!(x.video&&x.thumb))||Number(!!y.thumb)-Number(!!x.thumb))
 const pos=index%Math.max(1,sorted.length),x=sorted[pos],masked=x&&(x.flag&&!x.decision||x.decision==='hide')&&reveal!==x.key
 const top=[...a.tags,...a.phrases].find(g=>g.term===term)||a.tags[0]
 const lines=[...(top?[top]:[]),...a.tags.filter((g:any)=>g!==top)].slice(0,4)
 const max=Math.max(1,...lines.flatMap(g=>g.bins))
 const choose=(s:string)=>select('Top',s===term?'':s)
 const buttons=(arr:any[])=>arr.map(g=><button className={g.term===term?'pick':''} key={g.term} onClick={()=>choose(g.term)}>{g.term} <b>{g.n}</b></button>)
 return <div className="st">
 <div className="sttools"><span>{a.at?stamp(a.at):busy?'Scanning public posts…':'Waiting for data'}</span><button onClick={()=>go('Alerts')}>Telegram {a.connected?'paired':'setup'}</button><button className="refresh" disabled={busy} onClick={()=>load('trends',{})}><RefreshCw className={busy?'spin':''}/>Refresh</button></div>
 {error&&<p className="notice">{error}</p>}
 <div className="stnav"><div className="cats">{Object.entries(modes).map(([k,v])=><button key={k} onClick={()=>select(k)} className={filter===k?'active':''}>{k} · {v.length}</button>)}</div>
 {term&&<button onClick={()=>select('Top')}>{term} ×</button>}
 <input type="search" placeholder="Search posts or accounts" aria-label="Search social posts" value={q} onChange={e=>{Q(e.target.value);I(0)}}/>
 <button onClick={()=>go('Videos')}>Video & audio review</button></div>
 <div className="stgrid">
 <section className="stpost"><h2><Radio/>{filter==='Top'?'Top results':filter} <small>{sorted.length?pos+1:0} / {sorted.length}</small>
 <button aria-label="Previous post" disabled={!x} onClick={()=>I((pos+sorted.length-1)%sorted.length)}><ChevronLeft/></button><button aria-label="Next post" disabled={!x} onClick={()=>I(pos+1)}><ChevronRight/></button></h2>
 {x?<><div className="stauthor"><strong>{x.author}</strong><small>{x.platform} · {stamp(x.d)}</small></div>
 {x.flag&&<div className="stwarn">{x.flag} · {x.decision==='allow'?'Reviewed':'Check context'}</div>}
 {masked?<button className="stmask" onClick={()=>R(x.key)}><Eye/>Reveal post for review</button>:<>
 <p dir="auto" className="stcaption">{x.title}</p>
 {play===x.key&&embed(x)?<iframe title="Original post" src={embed(x)} allowFullScreen/>:x.thumb?<button className="stpic" aria-label="View original media" onClick={()=>x.video&&embed(x)?V(x.key):window.open(x.u,'_blank','noopener,noreferrer')}><img alt="" src={x.thumb} referrerPolicy="no-referrer"/>{x.video&&<Play fill="white"/>}</button>:null}
 <div className="ststats">{x.likes!=null?x.likes+' likes · '+x.shares+' reposts · '+x.replies+' replies':x.views!=null?x.views+' views':x.total!=null?x.total+' interactions':''}</div>
 <a href={x.u} target="_blank" rel="noreferrer">Original on {x.platform} <ExternalLink size={14}/></a></>}
 <div className="stacts">{x.decision?<button disabled={busy} onClick={()=>review(x.key,'reset')}>Restore to feed</button>:<button disabled={busy} onClick={()=>review(x.key,'allow')}>Mark reviewed</button>}
 {x.decision!=='hide'&&<button disabled={busy} onClick={()=>review(x.key,'hide')}>Hide post</button>}</div></>:<p>{busy?'Loading posts…':filter==='Review'?'No posts waiting for review.':'No matching posts.'}</p>}</section>
 <div className="stmid"><section><h2><TrendingUp/>Spike detection</h2><strong className="stname">{top?.term||'Awaiting tags'}</strong><b className="stnum">{top?.n??0}</b><small>{top?growth(top)+' · was '+top.prev:'Posts'} in prior 3h</small></section>
 <section><h2><Activity/>Rising tags</h2><strong className="stname">Last 3 hours</strong><b className="stnum">{a.tags.filter((g:any)=>g.rising).length}</b><small>Among {a.tags.length} tracked tags</small></section>
 <section className="stchart"><h2><MessageSquare/>Mentions trend</h2>
 <svg viewBox="0 0 390 202" role="img" aria-label="Post counts in two-hour intervals over 24 hours">
 {[0,1,2,3,4].map(i=><line key={i} x1="26" x2="382" y1={14+i*40} y2={14+i*40} stroke="#e0e8e7"/>)}
 <text x="0" y="18">{max}</text><text x="7" y="176">0</text>
 {lines.map((g,i)=><polyline key={g.term} stroke={colors[i]} strokeWidth="2.6" fill="none" points={g.bins.map((n:number,j:number)=>(28+j*32)+','+(174-160*n/max)).join(' ')}/>)}
 <text x="23" y="198">24h ago</text><text x="179" y="198">12h ago</text><text x="350" y="198">Now</text></svg>
 <div className="stlegend">{lines.map((g,i)=><button key={g.term} onClick={()=>choose(g.term)}><i style={{background:colors[i]}}/>{g.term}</button>)}</div></section></div>
 <div className="stright"><section><h2><ShieldAlert/>Review summary</h2>
 <p>{top?<><b>{top.term}</b> appeared in {top.n} posts by {top.authors} accounts in the last 3 hours, compared with {top.prev} posts in the previous 3. </>:null}{pending.length} of {active.length} posts need review.</p>
 <button onClick={()=>select('Review')}>Review flagged posts · {pending.length}</button></section>
 <section><h2><Hash/>Trending hashtags</h2><div className="sttags">{buttons(a.tags.slice(0,9))}</div>
 <h2><MessageSquare/>Emerging phrases</h2><div className="sttags">{buttons(a.phrases.slice(0,5))}</div></section></div></div>
 <details><summary>Review rules &amp; coverage</summary>
 <p>Counts cover sampled Pakistan-related public posts, mainly Bluesky, with available creator video feeds. They do not measure the location of viewers. Each chart point covers two hours. A rising hashtag needs three mentions by two accounts and at least 50% growth. Click a tag to see matching posts. Refresh uses a five-minute cache.</p>
 <p>English, Roman Urdu and Urdu text rules flag possible threats, abuse, explicit content and scams. For optional video and audio checks, open Videos and choose AI review. Flagged posts are covered until revealed. Hide removes a post from Trends and Videos only. Hourly scans can send new flags and rising hashtags to your paired Telegram chat.</p>
 <form key={JSON.stringify(a.custom)} onSubmit={e=>{e.preventDefault();load('review',{terms:String(new FormData(e.currentTarget).get('terms')).split(/[,،]/).map(x=>x.trim()).filter(Boolean)})}}><input name="terms" placeholder="Add words or phrases to flag, separated by commas" aria-label="Custom review terms" defaultValue={a.custom?.join(', ')}/><button className="refresh" disabled={busy}>Save rules</button></form>
 {a.failed?.length>0&&<p>Unavailable · {a.failed.join(', ')}</p>}</details></div>
}
