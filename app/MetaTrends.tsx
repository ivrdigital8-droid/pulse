import {useEffect,useState} from 'react'
const time=(at:number)=>new Date(at).toLocaleString('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const day=(at:number)=>new Date(at).toLocaleDateString('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short'})
const fmt=(n:number)=>n.toLocaleString('en-US')
export default function MetaTrends({data,enabled,api,refresh}:{data:any,enabled:boolean,api:(path:string,body?:any)=>Promise<any>,refresh:()=>void}){
 const [tab,set]=useState('Instagram'),[more,expand]=useState(false),[busy,B]=useState(false),[note,N]=useState(''),[live,setLive]=useState<any>(null)
 // A direct response is newer than the board until the board reloads.
 const d=(live?.from===data?live.value:data)||{},L=(value:any)=>setLive({from:data,value})
 // Apify runs take a minute or two. Poll until they finish.
 useEffect(()=>{
 if(!enabled||!d.pending)return
 const timer=setInterval(async()=>{try{const a=await api('metatrends',{});L(a);if(!a.pending){N(a.error?'':'Updated.');refresh()}}catch{}},10000)
 return()=>clearInterval(timer)
 },[enabled,d.pending])
 async function run(action:string,body:any,done:(a:any)=>string){
 B(true);N('')
 try{const a=await api(action,body);if(action==='metatrends')L(a);N(done(a));if(action==='platform')refresh()}catch(e:any){N(e.message)}finally{B(false)}
 }
 const rows=(d.rows||[]).filter((x:any)=>x.platform===tab)
 const tags=d.tags||[]
 return <section className="clipChart xt">
 <div className="row" style={{flexWrap:'wrap'}}><h2>Instagram & Facebook · Pakistan tags</h2>
 {['Instagram','Facebook','Hashtags'].map(t=><button key={t} aria-pressed={t===tab} onClick={()=>{set(t);expand(false)}}>{t}</button>)}
 <small style={{marginLeft:'auto'}}>{d.at?'Updated '+time(d.at)+' PKT':''}</small></div>
 {!enabled?<form className="row" style={{flexWrap:'wrap'}} onSubmit={e=>{e.preventDefault();const f=e.currentTarget,value=String(new FormData(f).get('value')).trim();f.reset();run('platform',{name:'Apify',value,paid:true},()=>'Apify connected. Select Refresh to fetch.')}}>
 <input type="password" name="value" autoComplete="off" required placeholder="Apify API token"/>
 <label><input type="checkbox" required/> Allow paid Apify runs on each manual refresh</label><button disabled={busy} className="outline">Connect Apify</button></form>
 :<div className="row" style={{flexWrap:'wrap'}}><button className="outline" disabled={busy||!!d.pending} onClick={()=>run('metatrends',{},a=>a.wait?'Already refreshed in the last six hours.':a.pending?'Fetching from Apify. This takes a minute or two.':a.error?'':'Updated.')}>{d.pending?'Fetching…':'Refresh'}</button>
 <button disabled={busy} onClick={()=>run('platform',{name:'Apify',value:''},()=>'Apify disconnected and token removed.')}>Disconnect Apify</button></div>}
 {d.error&&<p role="status">Apify · {d.error} · Last attempt {time(d.checked)} PKT</p>}
 {!!d.failed?.length&&<p role="status">No results from {d.failed.join(' or ')} in this update.</p>}
 <p role="status">{note}</p>
 {tab==='Hashtags'?<div className="xtGrid">{tags.slice(0,more?tags.length:6).map((g:any,i:number)=><a key={g.term} href={'https://www.instagram.com/explore/tags/'+encodeURIComponent(g.term.slice(1))+'/'} target="_blank" rel="noreferrer">
 <span>{i+1}</span><div><strong dir="auto">{g.term}</strong><small>{g.n} sampled posts{g.recent?' · '+g.recent+' in the last 14 days':''}</small></div> ↗</a>)}</div>
 :<div className="xtGrid">{rows.slice(0,more?rows.length:6).map((x:any,i:number)=><a key={x.u} href={x.u} target="_blank" rel="noreferrer">
 <span>{i+1}</span><div><strong dir="auto">{x.title||x.author||'Open post'}</strong>
 <small>{[x.title&&x.author?(x.platform==='Instagram'?'@':'')+x.author:'',x.verified?'Verified':'','#'+x.tag,x.likes!=null?fmt(x.likes)+' likes':'',x.comments!=null?fmt(x.comments)+' comments':'',x.plays!=null?fmt(x.plays)+' plays':'',x.d?day(x.d):''].filter(Boolean).join(' · ')}</small></div>
 <b>{x.recent?'Recent':''}</b> ↗</a>)}</div>}
 {enabled&&!d.at&&!d.pending&&!d.error&&<p>Select Refresh to fetch top posts for #pakistan, #karachi and #lahore.</p>}
 {!!d.at&&!(tab==='Hashtags'?tags:rows).length&&<p>No {tab==='Hashtags'?'repeated hashtags':tab+' posts'} in this update.</p>}
 {(tab==='Hashtags'?tags:rows).length>6&&<button onClick={()=>expand(!more)}>{more?'Show less':'View all '+(tab==='Hashtags'?tags:rows).length}</button>}
 <small> Top posts for #pakistan, #karachi and #lahore, fetched through your Apify account. Each refresh costs about $0.30 of Apify credit and is limited to one every six hours. Counts are global and posts may come from outside Pakistan. Instagram top posts can be weeks old. Recent marks the last 14 days. Facebook provides play counts only.</small>
 </section>
}
