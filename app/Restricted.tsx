import {useState,useEffect} from 'react'
import {Play,ArrowUpRight,Bookmark} from 'lucide-react'
const stamp=(d:number)=>d?new Date(d).toLocaleString('en-GB',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'})+' PKT':'Awaiting scan'
export function embed(x:any){
 switch(x.platform){
 case 'Bluesky':{const [did,id]=x.id.split('/');return did.startsWith('did:')?'https://embed.bsky.app/embed/'+did+'/app.bsky.feed.post/'+id+'?colorMode=light':undefined}
 case 'Dailymotion':return 'https://www.dailymotion.com/embed/video/'+x.id
 case 'Threads':return x.u+'/embed'
 case 'Mastodon':return x.u+'/embed'
 case 'YouTube':return 'https://www.youtube-nocookie.com/embed/'+x.id
 case 'X':return 'https://platform.twitter.com/embed/Tweet.html?id='+x.id
 case 'Instagram':return x.u+'embed/'
 case 'TikTok':return 'https://www.tiktok.com/player/v1/'+x.id
 case 'Facebook':return x.id.startsWith('share-')?undefined:'https://www.facebook.com/plugins/'+(x.u.includes('/posts/')?'post':'video')+'.php?show_text=true&href='+encodeURIComponent(x.u)
 }
}
export default function Restricted({alerts}:{alerts:()=>void}){
 const [state,S]=useState<any>({}),[msg,M]=useState(''),[busy,B]=useState(false),[filter,F]=useState('Restricted'),[open,O]=useState(''),[q,Q]=useState('')
 async function read(){
 try{const r=await fetch('/monitor/items',{cache:'no-store'});if(!r.ok)throw Error();S(await r.json())}catch{M('Could not read the latest scan.')}
 }
 useEffect(()=>{read();const t=setInterval(read,60000);return()=>clearInterval(t)},[])
 async function act(action:string,body:any={}){
 B(true);M('')
 try{
 const r=await fetch('/monitor/'+action,{method:'POST',headers:{'X-Radar':action,'Content-Type':'application/json'},body:JSON.stringify(body)})
 const a=await r.json()
 if(!r.ok)throw Error(a.error||'Request failed.')
 if(action==='watch'&&!body.remove)F('Watchlist')
 M(a.cached?'Recent scan available. Wait four minutes between checks.':a.busy?'A scan is already running.':action==='scan'?'Scan complete.':action==='platform'?body.value?'Key saved. Run a scan to check it.':'Key removed.':body.remove?'Removed from watchlist.':'Watching this link. It will be checked on the next scan.')
 await read()
 }catch(e:any){M(e.message)}finally{B(false)}
 }
 const all:any[]=state.items||[]
 const tabs:Record<string,any[]>={'Restricted':all.filter(x=>x.pk||x.test),'Rising':all.filter(x=>x.rising&&(x.pk||x.test)),'Watchlist':all.filter(x=>x.watched),'All links':all}
 const rows=tabs[filter].filter(x=>[x.u,x.title,x.author,x.platform].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 return <div className="restricted">
 <div className="scanbar"><span>{stamp(state.at)} · <button onClick={alerts}>Telegram {state.connected?'paired':'setup ↗'}</button></span><button className="refresh" onClick={()=>act('scan')} disabled={busy}>{busy?'Working…':'Scan now'}</button></div>
 <section><h2>Track a specific post or video</h2>
 <form onSubmit={e=>{e.preventDefault();const f=e.currentTarget;act('watch',{url:new FormData(f).get('url')});f.reset()}}><input name="url" type="url" required placeholder="Paste a YouTube, X, Instagram, Facebook, Threads or TikTok URL" aria-label="Post or video URL"/><button disabled={busy} className="refresh">Watch link</button></form>
 <details><summary>Platform connections · {state.configured?.join(', ')||'OONI only'}</summary>
 <p>OONI checks exact URLs in sampled Pakistan tests. Add a YouTube Data API v3 key for video region checks or an X bearer token for withheld posts. Credentials are encrypted on the server. Scheduled checks continue while this page is closed.</p>
 {['YouTube','X'].map(name=>state.configured?.includes(name)?<button disabled={busy} className="more" key={name} onClick={()=>act('platform',{name,value:''})}>Disconnect {name}</button>:<form key={name} onSubmit={e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f);act('platform',{name,value:String(d.get('key')).trim(),paid:d.has('consent')});f.reset()}}>
 {name==='X'&&<label><input type="checkbox" required name="consent"/>I authorize recurring X API lookups of discovered and watched posts. X charges may apply.</label>}
 <input name="key" type="password" autoComplete="off" required placeholder={name==='X'?'X bearer token':'YouTube API key'} aria-label={name+' credential'}/><button disabled={busy} className="refresh">Connect {name}</button></form>)}</details>
 {msg&&<p role="status" className="notice">{msg}</p>}
 {!!state.errors?.length&&<p className="notice">API check failed · {state.errors.join(', ')}</p>}
 {!!state.missing?.length&&<p>Feed unavailable · {state.missing.join(', ')}</p>}
 </section>
 <div className="filters"><div className="cats">{Object.keys(tabs).map(t=><button key={t} className={filter===t?'active':''} onClick={()=>F(t)}>{t} ({tabs[t].length})</button>)}</div><label><input aria-label="Filter tracked posts" placeholder="Filter by platform, title or ID" value={q} onChange={e=>Q(e.target.value)}/></label></div>
 <section><p>Rising means more references to the same link over the last 3 hours than the previous 3, from at least two distinct publishers or accounts. This measures discussion in the monitored feeds. A confirmed network test applies only to that URL, network and time. Platform players enforce regional availability.</p></section>
 {!rows.length&&<section><h2>{filter==='Restricted'?'No verified restricted items in this scan':'No matching links'}</h2><p>Only a Pakistan platform restriction or a confirmed test on an exact post URL in the last 24 hours qualifies. A site-wide outage cannot identify a blocked post.</p><button className="more" onClick={()=>{Q('');F('All links')}}>Review all discovered links ↗</button></section>}
 <div className="postcards">{rows.map(x=><section key={x.key}>
 <div className="signal"><div className="by"><strong>{x.platform}</strong>{x.pk?'Restricted in PK by platform':x.test?'Confirmed URL test · '+x.test.network:x.checked?'No PK restriction reported':'Unverified'}{x.rising&&(x.pk||x.test)&&<b>Rising</b>}<button disabled={busy} aria-label={x.watched?'Remove watch':'Watch link'} onClick={()=>act('watch',{url:x.u,remove:!!x.watched})}><Bookmark fill={x.watched?'#00785e':'none'}/></button></div>
 {x.test&&<a className="gn" target="_blank" rel="noreferrer" href={'https://explorer.ooni.org/m/'+encodeURIComponent(x.test.id)}>OONI test · {stamp(x.test.d)} ↗</a>}
 <a href={x.u} target="_blank" rel="noreferrer" dir="auto">{x.title||x.u} <ArrowUpRight size={15}/></a><small>{x.author}</small>
 {open===x.key?<iframe title={x.key} src={embed(x)} allowFullScreen referrerPolicy="strict-origin-when-cross-origin" style={{height:x.platform==='YouTube'?'auto':440}}/>:x.platform==='YouTube'&&<img loading="lazy" alt="" src={'https://i.ytimg.com/vi/'+x.id+'/hqdefault.jpg'}/>}
 {!x.noEmbed&&embed(x)&&<button className="gn" onClick={()=>O(open===x.key?'':x.key)}><Play/>{open===x.key?'Close preview':'Open platform preview'}</button>}
 <div className="evidence">{x.before} → {x.count} references · {x.distinct||0} sources in 3h</div>
 {!!x.refs.length&&<details><summary>View sources</summary>{x.refs.map((r:any)=><a key={r.u} target="_blank" rel="noreferrer" href={r.u}><small>{r.s} · {stamp(r.d)}</small>{r.t}</a>)}</details>}
 </div></section>)}</div></div>
}
