import {useEffect,useState} from 'react'
import {Play,Search,ShieldCheck,RefreshCw,ExternalLink,SlidersHorizontal,ScanSearch,Bookmark,ChevronDown,Film} from 'lucide-react'
import {embed} from './Restricted'

const stamp=(d:number)=>d?new Date(d).toLocaleString('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:true})+' PKT':''
const limited=(x:any)=>x.pk||x.test?.confirmed
const label=(x:any)=>x.pk?'Platform restricts in PK':x.test?.confirmed?'URL blocked on one network':x.test?.anomaly?'Network anomaly · unverified':x.checked?'No PK flag reported':'Unverified'
const options=['All platforms','Instagram','Facebook','X','Threads','TikTok','Bluesky','Mastodon','Dailymotion']
const connectors=[
 ['Threads','Threads','User token with keyword search permission'],
 ['Instagram','Instagram','Facebook Login token with Instagram hashtag access'],
 ['XSearch','X video search','X bearer token for recent search']
]
async function request(action:string,body?:any){
 const r=await fetch('/monitor/'+action,{cache:'no-store',method:body?'POST':'GET',headers:body?{'X-Radar':action,'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined})
 const a=await r.json()
 if(!r.ok)throw Error(a.error||'Unable to reach the monitor.')
 return a
}
function Evidence({x}:{x:any}){
 return <div className="vevidence">
 <strong>{label(x)}</strong>
 {x.checked&&<div>{x.platform} {x.pk?'lists a Pakistan restriction.':'does not report a Pakistan restriction.'} {x.rule}</div>}
 {x.test?<a href={'https://explorer.ooni.org/m/'+encodeURIComponent(x.test.id)} target="_blank" rel="noreferrer">OONI · {x.test.network} · {stamp(x.test.d)} · {x.test.confirmed?'Confirmed URL block':x.test.anomaly?'Anomaly only':'No block detected in this test'} <ExternalLink size={13}/></a>:x.sample===0?<div>No exact URL tests found in Pakistan in 30 days.</div>:null}
 {x.errors?.length>0&&<div>Could not check {x.errors.join(', ')}. Try again later.</div>}
 {!x.checked&&<div>No platform restriction data for this link.</div>}
 <small>These checks cannot establish who ordered a restriction or whether the video plays nationwide.</small>
 </div>
}
export default function Videos({alerts,restricted}:{alerts:()=>void,restricted:()=>void}){
 const [data,set]=useState<any>({}),[busy,B]=useState('loading'),[error,E]=useState(''),[platform,P]=useState(options[0]),[tab,T]=useState('All videos'),[q,Q]=useState(''),[open,O]=useState(''),[checks,C]=useState<Record<string,any>>({}),[manual,M]=useState<any>(null),[message,S]=useState(''),[count,L]=useState(18)
 async function run(id:string,f:()=>Promise<void>){
 B(id);E('');S('')
 try{await f()}catch(e:any){E(e.message||'Please try again.')}finally{B('')}
 }
 async function load(refresh=false){
 const a=await request('videos',refresh?{}:undefined)
 if(!a.at&&!refresh)return load(true)
 set(a)
 }
 useEffect(()=>{
 run('loading',()=>load())
 const timer=setInterval(()=>{request('videos').then(a=>{if(a.at)set(a)}).catch(()=>{})},60000)
 return()=>clearInterval(timer)
 },[])
 function check(url:string,id='manual'){
 if(id==='manual')M(null)
 run(id,async()=>{const a=await request('checkVideo',{url});C(c=>({...c,[a.key]:a}));if(id==='manual')M(a)})
 }
 function watch(url:string){run('watch',async()=>{await request('watch',{url});S('Saved to Restricted → Watchlist for scheduled checks.')})}
 function setup(name:string,value:string,user='',paid=false){
 run('setup',async()=>{await request('platform',{name,value,user,paid});await load();S(value?'Saved. The next scan will try this connection.':'Connection removed.')})
 }
 function connect(value:string){run('gemini',async()=>{await request('mediaKey',{value,consent:true});await load();S(value?'Gemini verified. Choose AI review on a clip.':'Gemini disconnected.')})}
 function media(x:any,mode:string,file?:File){
 run('ai'+x.key,async()=>{
 if(mode==='upload'&&(!file?.size||file.size>8388608))throw Error('Choose a matching file up to 8 MiB.')
 const r=await fetch('/monitor/media',{method:'POST',headers:{'X-Radar':'media','X-Clip':x.key,'X-Mode':mode,'X-Consent':'approved'},body:mode==='upload'?file:undefined})
 const a=await r.json()
 if(!r.ok)throw Error(a.error||'Review unavailable.')
 await load()
 S(mode==='queue'?'Queued for the next qualifying rise.':mode==='remove'?'Review cleared.':'Review saved on the clip.')
 })
 }
 const [focus,focusOn]=useState('')
 useEffect(()=>{const k=sessionStorage.getItem('focusClip');if(k){focusOn(k);sessionStorage.removeItem('focusClip')}},[])
 const all:any[]=(data.rows||[]).map((v:any)=>({...v,result:checks[v.key]?.at>=data.at?checks[v.key]:v}))
 const tabs:Record<string,any[]>={'All videos':all.filter(x=>!x.possible),'Rising':all.filter(x=>x.rising&&!x.possible),'PK restrictions':all.filter(x=>limited(x.result)&&!x.possible),'AI flagged':all.filter(x=>x.ai?.category&&x.ai.category!=='none'),'Possible videos':all.filter(x=>x.possible)}
 const current=tabs[tab]
 const rows=(focus&&all.some(x=>x.key===focus)?all.filter(x=>x.key===focus):current).filter(x=>(platform===options[0]||x.platform===platform)&&[x.title,x.author,x.platform].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 const reset=()=>{Q('');T('All videos');P(options[0]);L(18)}
 return <div className="creator">
 <div className="vtop"><span>{data.at?'Updated '+stamp(data.at)+' · Hourly scans':'Finding public clips…'}</span>
 <button onClick={alerts}>Telegram {data.connected?'connected':'setup'}</button>
 <button className="refresh" disabled={!!busy} onClick={()=>run('loading',async()=>{await load(true);S('Showing the latest scan. Results are cached for five minutes.')})}><RefreshCw className={busy==='loading'?'spin':''}/>Refresh videos</button></div>
 <section className="aitools"><details id="gemini"><summary>AI video &amp; audio review · {data.configured?.includes('Gemini')?'Connected':'Set up Gemini'}</summary>
 <p>Gemini 3.1 Flash-Lite samples footage and listens to sound. It can miss brief events or misunderstand speech. Verify every flag. Only share permitted, non-sensitive clips with no personal or confidential information. Google may use free-tier submissions for training and human review. IdeationPulse saves the finding, not the file.</p>
 {data.configured?.includes('Gemini')?<button disabled={!!busy} onClick={()=>connect('')}>Disconnect and cancel queued scans</button>:<form onSubmit={e=>{e.preventDefault();const f=e.currentTarget;connect(String(new FormData(f).get('token')).trim());f.reset()}}>
 <a target="_blank" rel="noreferrer" href="https://aistudio.google.com/apikey">Get a Gemini key</a>
 <input required type="password" name="token" autoComplete="off" placeholder="Gemini API key" aria-label="Gemini key"/>
 <label><input required type="checkbox"/>I understand Google’s data use. I will use an unbilled free-tier project. Paid keys can incur charges.</label>
 <button className="refresh" disabled={!!busy}>Verify &amp; connect</button></form>}
 <p>Choose AI review below a clip. One approved public MP4 can be processed per hourly scan when rising. Other platforms require an authorized file. Only clips with measured interaction growth qualify for automatic Telegram alerts. Counts are global for Pakistan-related posts.</p>
 </details></section>
 <section className="vtools">
 <form onSubmit={e=>{e.preventDefault();check(String(new FormData(e.currentTarget).get('link')).trim())}}>
 <label><ScanSearch/><input aria-label="Public video or post URL" name="link" type="url" maxLength={2048} required placeholder="Paste a Facebook, Instagram, X, Threads or other public video link"/></label>
 <button className="refresh" disabled={!!busy}><ShieldCheck/>{busy==='manual'?'Checking…':'Check Pakistan'}</button></form>
 {manual&&<div className="vmanual"><a href={manual.u} target="_blank" rel="noreferrer">{manual.title||manual.u} <ExternalLink size={16}/></a><Evidence x={manual}/><div className="vrow"><button disabled={!!busy} onClick={()=>watch(manual.u)}><Bookmark/>Watch link</button><button onClick={()=>M(null)}>Dismiss</button></div></div>}
 <details><summary><SlidersHorizontal size={16}/>Sources &amp; verification <ChevronDown size={16}/></summary>
 <p>We search public posts about Pakistan and its cities, including Urdu posts. Native clips cover seven days. Public video links shared on Bluesky cover 30 days and show the share date. Some personal accounts repost other people’s videos. Publisher and news filters are estimates.</p>
 <p>We look for video attachments and direct Reel or video links. Possible videos are posts mentioning a clip without a confirmed attachment. Facebook discovery uses shared links. Instagram, X and Threads can also use authorized searches below. No private feeds are accessed.</p>
 <p>Scans compare links with recent confirmed OONI tests in Pakistan. Check Pakistan looks up the displayed URL in OONI’s previous 30 days of public tests. It does not run a probe on your network. Dailymotion provides country rules. X and YouTube lookups require keys under <button onClick={restricted}>Restricted</button>. A failed player, login screen or missing result proves nothing about a block.</p>
 <p>Rising means at least 10 interactions in the first hour, or a gain of at least 5 and 25% over a sample 15–90 minutes earlier. Counts are global. Only videos with interaction data qualify.</p>
 {connectors.map(([name,title,placeholder])=><div key={name} className="vconnection"><strong>{title}</strong>
 {data.configured?.includes(name)?<button disabled={!!busy} onClick={()=>setup(name,'')}>Disconnect</button>:<form onSubmit={e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f);setup(name,String(d.get('token')).trim(),String(d.get('user')||'').trim(),d.has('consent'));f.reset()}}>
 {name==='Instagram'&&<input name="user" required placeholder="Instagram professional account ID" aria-label="Instagram account ID"/>}
 <input type="password" autoComplete="off" name="token" required aria-label={placeholder} placeholder={placeholder}/>
 {name==='XSearch'&&<label><input type="checkbox" name="consent" required/>I authorize paid X searches on scans and refreshes, up to 25 results per search.</label>}
 <button disabled={!!busy}>Connect</button></form>}</div>)}
 <p>Keys are encrypted on the private server. Instagram requires hashtag access for #Pakistan. Search access depends on your app permissions.</p>
 {!!data.failed?.length&&<p>Unavailable in this scan · {data.failed.join(', ')}</p>}</details></section>
 {(error||message)&&<p role="status" className="notice">{error||message}</p>}
 <div className="vfilters"><div className="cats">{Object.keys(tabs).map(t=><button key={t} className={tab===t?'active':''} onClick={()=>{T(t);L(18)}}>{t} · {tabs[t].length}</button>)}</div>
 <select value={platform} aria-label="Filter platforms" onChange={e=>{P(e.target.value);L(18)}}>{options.map((p)=><option key={p}>{p}</option>)}</select>
 <label><Search/><input type="search" aria-label="Search videos" value={q} onChange={e=>Q(e.target.value)} placeholder="Search clips or accounts"/></label></div>
 <div className="vguide">Pakistan-related clips · News accounts filtered automatically · Unverified means there isn’t enough evidence to tell.</div>
 {busy==='loading'&&!data.at?<section><p>Looking for public creator videos…</p></section>:!rows.length?<section><h2>{tab==='PK restrictions'?'No matching restriction evidence':'No matching videos'}</h2><p>{tab==='PK restrictions'?'An unknown result does not mean the video is available.':platform==='Threads'||platform==='X'||platform==='Instagram'?'Check source permissions above, or paste a direct link.':'Try another platform or check a public video link above.'}</p><button className="more" onClick={reset}>Show all videos</button></section>:null}
 {focus&&<button className="more" onClick={()=>focusOn('')}>Show all clips</button>}
 <div className="vgrid">{rows.slice(0,count).map(x=>{
 const player=embed(x),result=x.result
 const cover=<><span className="vbrand">{x.platform}</span>{x.thumb?<img loading="lazy" alt="" referrerPolicy="no-referrer" src={x.thumb}/>:<Film className="vfilm"/>}<span className="vplay">{player?<Play size={22} fill="currentColor"/>:<ExternalLink size={20}/>}</span></>
 return <section key={x.key} className="vcard">
 {open===x.key&&player?<><iframe src={player} title={x.title||x.platform} allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/><button className="vclose" onClick={()=>O('')}>Close player</button></>:player?<button aria-label={'Preview '+x.platform+' video by '+x.author} className="vcover" onClick={()=>O(x.key)}>{cover}</button>:<a href={x.u} target="_blank" className="vcover" rel="noreferrer">{cover}</a>}
 <div className="vbody">
 <div className="vrow"><span className={'vlabel '+(limited(result)?'vblocked':result.checked?'vchecked':'')}>{label(result)}</span>{x.rising&&<strong>Rising</strong>}<small>{stamp(x.d)}</small></div>
 <a href={x.u} target="_blank" rel="noreferrer" dir="auto" className="vtitle">{x.title||'Open original video'}</a>
 {x.shared?<a className="vauthor" href={x.shared} target="_blank" rel="noreferrer">Shared by {x.author}</a>:<span className="vauthor">{x.author}</span>}
 {typeof x.total==='number'&&<small>{x.total} interactions {x.rising?' · +'+x.delta+' in '+x.minutes+' min':''}</small>}
 {typeof x.views==='number'&&<small>{x.views.toLocaleString()} views</small>}
 {(checks[x.key]||limited(result))&&<Evidence x={result}/>}
 <details className="aicard"><summary>AI review · {x.ai?.queued?'Queued for rise':x.ai?.error?'Check manually':x.ai?.category==='none'?'No concern detected':x.ai?.category||'Unscanned'}</summary>
 {x.ai?.category&&<p>{x.ai.uploaded?'Uploaded file':'Public MP4'} · {x.ai.audioOnly?'Audio only':x.ai.channel} · {stamp(x.ai.at)}<br/>{x.ai.second>0?'Around '+x.ai.second+'s · ':''}{x.ai.summary}</p>}
 {x.ai?.error&&<p>{x.ai.error}</p>}
 {x.ai?<button disabled={!!busy} onClick={()=>media(x,'remove')}>{x.ai.queued?'Cancel queued scan':'Clear review'}</button>:!data.configured?.includes('Gemini')?<button onClick={()=>{const d=document.querySelector<HTMLDetailsElement>('#gemini');if(d){d.open=true;d.scrollIntoView()}}}>Set up Gemini</button>:<form onSubmit={e=>{e.preventDefault();const f=e.currentTarget;const file=new FormData(f).get('clip') as File;const mode=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')||'upload';media(x,mode,file)}}>
 <label><input required type="checkbox"/>I authorize sending this clip to Google. It contains no personal, sensitive or confidential information.</label>
 {x.eligible&&<><button value="scan" disabled={!!busy}>Scan public MP4 now</button><button value="queue" disabled={!!busy}>Scan when rising</button></>}
 <small>Matching MP4, WebM, MP3 or WAV · 8 MiB max</small>
 <input type="file" name="clip" aria-label="Matching permitted media file" accept="video/mp4,video/webm,audio/mpeg,audio/wav"/>
 <button value="upload" disabled={!!busy}>Scan my file</button></form>}
 {busy==='ai'+x.key&&<small>Working…</small>}
 </details>
 <div className="vrow vfoot"><button disabled={!!busy} onClick={()=>check(x.u,x.key)}><ShieldCheck/>{busy===x.key?'Checking…':'Check Pakistan'}</button><a href={x.u} target="_blank" rel="noreferrer">Original <ExternalLink size={14}/></a><button aria-label="Add link to watchlist" title="Watch link" disabled={!!busy} onClick={()=>watch(x.u)}><Bookmark/></button></div>
 </div></section>})}</div>
 {rows.length>count&&<button className="more" onClick={()=>L(count+18)}>Show more videos</button>}
 </div>
}
