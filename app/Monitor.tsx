import {useState,useEffect} from 'react'
import {Bell,Globe2,Search} from 'lucide-react'
const stamp=(d:number)=>d?new Date(d).toLocaleString('en-GB',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'})+' PKT':'Pending'
export default function Monitor({access}:{access:boolean}){
 const [s,S]=useState<any>({}),[code,C]=useState(''),[busy,B]=useState(false),[msg,M]=useState(''),[filter,F]=useState('All'),[q,Q]=useState('')
 async function status(){try{const r=await fetch('/monitor/status',{cache:'no-store'});if(!r.ok)throw Error();S(await r.json())}catch{M('Unable to read scan status.')}}
 useEffect(()=>{C(crypto.randomUUID().replaceAll('-','').slice(0,16));status();const i=setInterval(status,60000);return()=>clearInterval(i)},[])
 async function act(action:string,token=''){
 B(true);M('')
 try{
 const r=await fetch('/monitor/'+action,{method:'POST',headers:{'X-Radar':action,'Content-Type':'application/json'},body:JSON.stringify({code,token})})
 const a=await r.json()
 M(a.error||(a.busy?'Scan in progress.':a.cached?'Showing the last scan. Checks are limited to once every four minutes.':action==='connect'?'Test sent. Telegram connected.':action==='disconnect'?'Telegram disconnected.':'Scan complete.'))
 await status()
 }catch{M('Unable to reach the monitor.')}finally{B(false)}
 }
 const items=(s.access||[]).filter((x:any)=>x.host.includes(q.toLowerCase())&&(filter==='All'||(filter==='Confirmed'?x.confirmed:filter==='Rising reports'?x.surge:filter==='News matches'?x.mentions.length||x.google:!x.confirmed)))
 return <><div className="scanbar"><span>Last scan · {stamp(s.at)}</span><button className="refresh" disabled={busy} onClick={()=>act('scan')}>{busy?'Working…':'Scan now'}</button></div>
 {msg&&<p className="notice" role="status">{msg}</p>}
 {access?<><div className="filters"><label><Search/><input aria-label="Find domain" placeholder="Filter domains" value={q} onChange={e=>Q(e.target.value)}/></label><div className="cats">{['All','Confirmed','Anomalies','Rising reports','News matches'].map(v=><button className={v===filter?'active':''} key={v} onClick={()=>F(v)}>{v}</button>)}</div></div>
 <section className="monitor"><h2><Globe2/>Pakistan web access <sub>{items.length}</sub></h2>
 <p>OONI tests from Pakistani networks. A confirmed result applies to the tested address, network and date. Anomalies can be false positives. More tests can increase counts independently of blocking or public interest.</p>
 {s.issues?.some((x:string)=>x.startsWith('OONI'))&&<p className="notice">OONI data incomplete. Check individual test dates.</p>}
 {!items.length&&<p>No matching measurements in the available sample. This does not establish that sites are accessible.</p>}
 {items.map((x:any)=>{const test=x.confirmed||x.last;return <div className="signal" key={x.host}><div className="by"><b>{x.confirmed?'Confirmed test':'Anomaly only'}</b>{x.surge&&<strong>Rising reports</strong>}{x.google&&<strong>Google Trends match</strong>}</div>
 <h3>{x.host}</h3><small>{test.path} · {test.network} · {stamp(test.d)}</small>
 <div className="evidence">{x.previous} → {x.count} flagged tests · {x.networks} networks in the latest 3h</div>
 <a className="gn" href={'https://explorer.ooni.org/m/'+encodeURIComponent(test.id)} target="_blank" rel="noreferrer">OONI evidence ↗</a>
 {x.mentions.map((y:any)=><a key={y.u} href={y.u} target="_blank" rel="noreferrer">{y.s} · {y.t} ↗</a>)}</div>})}</section></>:
 <div className="signals monitor"><section><h2><Bell/>Telegram · {s.connected?'Connected':'Setup'}</h2>
 {s.connected?<><p>Private chat paired. Last successful alert · {s.lastSent?stamp(s.lastSent):'No alerts yet'}</p><button disabled={busy} className="more" onClick={()=>act('disconnect')}>Disconnect and remove stored credentials</button></>:<>
 <ol><li>Create a dedicated bot in <a className="gn" href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather ↗</a> using /newbot.</li><li>Open your new bot in Telegram. Send this exact command in a private chat within 15 minutes of connecting.<code>/start {code}</code><button className="gn" onClick={async()=>{try{await navigator.clipboard.writeText('/start '+code);M('Command copied.')}catch{M('Select and copy the command manually.')}}}>Copy command</button></li><li>Paste the bot token below. It is encrypted on the server. Connecting sends a test and enables alerts to the paired chat.</li></ol>
 <form onSubmit={e=>{e.preventDefault();const f=e.currentTarget;const token=String(new FormData(f).get('token')).trim();f.reset();act('connect',token)}}><input name="token" type="password" autoComplete="off" placeholder="BotFather token" aria-label="BotFather token" required/><button className="refresh" disabled={!code||busy}>Connect & test</button></form></>}
 <p>Bluesky alerts track Pakistan-related posts with 10 interactions in the first hour, or an increase of at least five interactions and 25% between samples. Insights checks the latest hour against a 12-hour baseline. Spike and search-match alerts include the topic score, sources and headline. The original radar also compares consecutive three-hour periods. Alerts require growing coverage at two publishers or a matching Google trend with news coverage. OONI alerts require a rise to at least three flagged tests across two networks. Repeats are muted for six hours.</p></section>
 <aside><section><h2>Background scan</h2><p>{s.delivery||'Waiting for scan'} · {s.spikes||0} hourly signals · {s.blueskyPosts||0} Bluesky posts · {s.blueskyRising||0} rising · {s.topics||0} news signals · {s.measurements||0} OONI tests</p><p>Available · {s.available?.join(', ')||'None yet'}</p>{!!s.issues?.length&&<p className="notice">Unavailable · {s.issues.join(', ')}</p>}</section></aside></div>}
 </>}
