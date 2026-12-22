import SourceFilter from './SourceFilter'
import XTrends from "./XTrends"
import MetaTrends from "./MetaTrends"
import {useEffect,useMemo,useRef,useState} from 'react'
import {Activity,Search,Download,RefreshCw,SlidersHorizontal,Bell,ChartNoAxesCombined,TrendingUp,MessageSquare,ShieldAlert,Hash,Users,Globe2,Video,Heart,ExternalLink,Radio,ChevronRight,Play,Bookmark,Eye,Newspaper,ChevronDown,Clock3,Check,Ellipsis,Settings2} from 'lucide-react'
import {combine,countBy,graph,H,matches,pulses,changes} from '../lib/board.mjs'
import {embed} from './Restricted'
import './board.css'
const fmt=(n:number)=>n.toLocaleString('en-US')
const stamp=(d:number,short=false)=>d?new Date(d).toLocaleString('en-GB',{timeZone:'Asia/Karachi',...short?{}:{day:'numeric',month:'short'},hour:'2-digit',minute:'2-digit'}):'Pending'
const colors:any={Social:'#049c99',Videos:'#a05cd1',News:'#ef9541',Negative:'#e65a6c',Positive:'#15ac8a',Neutral:'#cad8de',interactions:'#009c99'}
const sources=['All results','Social','Videos','News','Rising','Review','Restricted','Saved']
const short=(s:string)=>s.replace(/^@/,'').slice(0,2).toUpperCase()
function Plot({bins,lines}:{bins:any[],lines:string[]}){
 const [hover,set]=useState<number|null>(null)
 const max=Math.max(4,Math.ceil(Math.max(...bins.flatMap(b=>lines.map(l=>b[l])))/4)*4)
 const points=(l:string)=>bins.map((b,i)=>[34+i*40,164-b[l]/max*148].join(',')).join(' ')
 return <div className="plot"><svg viewBox="0 0 500 199" role="img" aria-label={lines.join(', ')+' by publication time in Pakistan'} onMouseLeave={()=>set(null)}>
 <defs><linearGradient id={'fill'+lines[0]} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={colors[lines[0]]} stopOpacity=".21"/><stop offset="100%" stopColor={colors[lines[0]]} stopOpacity=".01"/></linearGradient></defs>
 {[0,1,2,3,4].map(i=><g key={i}><text x="24" y={20+i*37} textAnchor="end">{max*(4-i)/4}</text><line x1="34" y1={16+i*37} x2="474" y2={16+i*37} stroke="#e4eaef" strokeDasharray="4 3"/></g>)}
 <polygon points={'34,164 '+points(lines[0])+' 474,164'} fill={'url(#fill'+lines[0]+')'}/>
 {lines.map(l=><polyline key={l} points={points(l)} stroke={colors[l]} fill="none" strokeWidth="2.8" strokeLinejoin="round"/>)}
 {bins.map((b,i)=><g key={i} onMouseEnter={()=>set(i)} onClick={()=>set(i)}>{[0,3,6,9,11].includes(i)&&<text x={34+i*40} y="188" textAnchor="middle">{stamp(b.at,true)}</text>}
 {hover===i&&<line x1={34+i*40} x2={34+i*40} y1="16" y2="164" stroke="#9caeb8"/>}
 {lines.map(l=><circle key={l} cx={34+i*40} cy={164-b[l]/max*148} r={hover===i?5:3} fill={colors[l]} stroke="white"/>)}
 <rect x={14+i*40} width="40" height="177" fill="transparent"/></g>)}</svg>
 {hover!==null&&<div className="plotTip">{stamp(bins[hover].at)} PKT · {lines.map(l=>l+' '+bins[hover][l]).join(' · ')}</div>}
 <div className="keys">{lines.map(l=><span key={l}><i style={{background:colors[l]}}/>{l} <b>{fmt(bins.reduce((n,b)=>n+b[l],0))}</b></span>)}</div></div>
}
function exportRows(rows:any[]){
 const cell=(s:any)=>{const v=String(s??'');return '"'+(/^\s*[=+@\-\t\r]/.test(v)?"'":'')+v.replaceAll('"','""')+'"'}
 const csv=[['Published PKT','Type','Platform','Author','Content','Tone estimate','Interactions','Review','URL'],...rows.map(x=>[stamp(x.d),x.kind,x.platform,x.author,x.pending?'Covered for review':x.title,x.tone,x.total,x.flag,x.u])].map(row=>row.map(cell).join(',')).join('\r\n')
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));link.download='Lafzh-Pulse.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
async function api(path:string,body?:any){
 const r=await fetch('/monitor/'+path,{method:body?'POST':'GET',cache:'no-store',redirect:'error',headers:body?{'X-Radar':path,'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined})
 const data=await r.json();if(!r.ok)throw Error(data.error||'Please retry.');return data
}
function Risk({connected,go,counts}:{connected:boolean,go:(s:string)=>void,counts:number[]}){
 const [result,set]=useState(''),[busy,B]=useState(false)
 return <details className="drisk"><summary>AI risk summary</summary>
 {connected?<><small>Only aggregate counts go to Gemini. Your project’s quota and billing apply.</small><button disabled={busy||!counts[1]} onClick={async()=>{B(true);try{set((await api('riskSummary',{counts,approved:true})).text)}catch(e:any){set(e.message)}finally{B(false)}}}>{busy?'Analyzing…':'Send counts to Gemini'}</button>{result&&<p>{result}</p>}</>:<button onClick={()=>go('Videos')}>Connect Gemini in video review</button>}</details>
}
export default function Dashboard({go}:{go:(s:string)=>void}){
 const [d,D]=useState<any>({}),[busy,B]=useState(true),[note,N]=useState(''),[q,Q]=useState(''),[period,P]=useState(24),[platform,setPlatform]=useState<string[]|null>(null),[tone,T]=useState('All tones'),[lang,L]=useState('All scripts'),[kind,K]=useState('All results'),[sort,S]=useState('Top results'),[saved,A]=useState<string[]>([]),[opened,O]=useState(''),[revealed,R]=useState(''),[chart,C]=useState('Mentions'),[terms,U]=useState(''),[limit,M]=useState(35),[extra,X]=useState(false),[author,G]=useState('')
 const feed=useRef<HTMLDivElement>(null)
 async function load(action='',body?:any){
 if(action!=='poll'){B(true);N('')}
 try{
 if(action&&action!=='poll'){
 const r=await api(action,body||{})
 N(r.cached?'The latest scan is less than four minutes old.':r.busy?'Scan in progress. Results will refresh automatically.':action==='scan'?'Scan complete.':'Saved.')
 }
 D(await api('board'))
 }catch{N('Could not update the dashboard. Check the connection and retry.')}finally{B(false)}
 }
 useEffect(()=>{
 try{A(JSON.parse(localStorage.getItem('pulsePins')||'[]'));U(localStorage.getItem('pulseCompare')||'')}catch{}
 load()
 const timer=setInterval(()=>load('poll'),60000);return()=>clearInterval(timer)
 },[])
 useEffect(()=>{M(35);if(feed.current)feed.current.scrollTop=0},[kind,platform,lang,tone,period,q,sort,author])
 function pin(u:string){const next=saved.includes(u)?saved.filter(x=>x!==u):[u,...saved];A(next);localStorage.setItem('pulsePins',JSON.stringify(next))}
 const all:any[]=useMemo(()=>combine(d),[d])
 const at=Math.max(d.social?.at||0,d.news?.at||0,d.status?.at||0)
 const source=(x:any)=>x.platform==='X'&&x.kind==='Videos'?'X videos':x.platform
 const F=(s:string)=>setPlatform(s==='All sources'?null:[s==='X'?'X videos':s])
 const sourceCounts=new Map<string,number>()
 for(const x of all)if(x.d>at-period*H&&x.d<=at)sourceCounts.set(source(x),(sourceCounts.get(source(x))||0)+1)
 const list=all.filter(x=>x.d>at-period*H&&x.d<=at&&(!author||author===x.author)&&(!platform||platform.includes(source(x)))&&(tone==='All tones'||x.tone===tone)&&(lang==='All scripts'||x.lang===lang)&&matches(x,q))
 const restriction=(x:any)=>x.pk||x.test?.confirmed||d.restricted?.some((v:any)=>v.key===x.key)
 const rows=list.filter(x=>kind==='All results'||x.kind===kind||kind==='Review'&&x.pending||kind==='Saved'&&saved.includes(x.u)||kind==='Rising'&&x.hot||kind==='Restricted'&&restriction(x))
 rows.sort((a,b)=>sort==='Newest'?b.d-a.d:sort==='Engagement'?(b.total||0)-(a.total||0)||b.d-a.d:Number(!!b.hot)-Number(!!a.hot)||Number(!!b.thumb)-Number(!!a.thumb)||(b.total||0)-(a.total||0)||b.d-a.d)
 const bins=graph(rows,at,period),signals=pulses(rows,at),tags=countBy(rows,'terms').filter(([s]:any)=>s.startsWith('#')),names=countBy(rows,'author'),channels=countBy(rows,'platform')
 const count=rows.length,eng=rows.filter(x=>x.total!=null),interactions=eng.reduce((n,x)=>n+x.total,0),flagged=rows.filter(x=>x.pending),rising=rows.filter(x=>x.hot)
 const tones=['Positive','Neutral','Negative'].map(l=>({l,n:rows.filter(x=>x.tone===l).length}))
 const pct=(n:number)=>count?Math.round(n*100/count):0
 const lead=period===3?signals.slice().sort((a:any,b:any)=>b.n-a.n)[0]:signals.find((g:any)=>g.rising)||signals[0],negative=changes(rows,at)
 const tracked=terms.split(/[,،]/).map(x=>x.trim()).filter(Boolean).slice(0,6).map(s=>({s,n:rows.filter(x=>matches(x,s)).length}))
 const totalTracked=tracked.reduce((n,x)=>n+x.n,0)
 function reset(){Q('');K('All results');P(24);L('All scripts');T('All tones');F('All sources');G('')}
 function lookup(s:string){Q(q===s?'':s);if(window.innerWidth<900)feed.current?.scrollIntoView({block:'center'})}
 function choose(k:string){K(kind===k?'All results':k)}
 const counts=[period,count,...['News','Social','Videos'].map(k=>rows.filter(x=>x.kind===k).length),tones[2].n,tones[0].n,flagged.length,rising.length,interactions,eng.length,negative.latest.n,negative.prior.n]
 const summary=lead?<><b dir="auto">{lead.term}</b> appeared in <b>{lead.n} posts</b> from {lead.authors} accounts in the last three hours{period>=6?' compared with '+lead.prev+' in the previous three hours':''}.</>:<>No recent social terms in this selection.</>
 return <div className="board">
 <header><div className="shell topbar"><strong><b><Activity size={24}/></b>Lafzh<span>Pulse</span></strong><span className="country">Pakistan</span>
 <div className="spacer"/><button onClick={()=>go('Alerts')}><Bell/> {d.social?.connected?'Alerts on':'Set up alerts'}</button>
 <button className="outline" onClick={()=>exportRows(rows)} disabled={!count}><Download/>Export</button>
 <button className="refresh" onClick={()=>load('scan')} disabled={busy}><RefreshCw className={busy?'spin':''}/>{busy?'Updating':'Scan now'}</button></div></header>
 <main className="shell">
 <div className="bt"><div><h1>Monitoring dashboard</h1><small><Clock3 size={14}/> Hourly scans · Last full scan {stamp(d.status?.at)} PKT</small></div>
 <div className="row"><button onClick={()=>X(!extra)} className="outline"><SlidersHorizontal/>Filters</button>
 <select aria-label="Time range" value={period} onChange={e=>P(+e.target.value)}>{[3,6,12,24].map(h=><option value={h} key={h}>Last {h} hours</option>)}</select></div></div>
 <Hourly d={d} refresh={()=>load()} alerts={()=>go("Alerts")}/>
 <ClipFetch done={name=>{P(24);F(name);K("Videos");G("");Q("");T("All tones");L("All scripts");load()}}/>
 <XTrends data={d.xTrends} enabled={!!d.videos?.configured?.includes("HourlyX")}/>
 <MetaTrends data={d.metaTrends} enabled={!!d.videos?.configured?.includes("Apify")} api={api} refresh={()=>load('poll')}/>
 <Charts chart={d.chart||[]} clips={all}/>
 <div className="finder"><label><Search/><input type="search" placeholder="Search keywords, hashtags or authors" value={q} onChange={e=>Q(e.target.value)} aria-label="Search results"/></label>
 <SourceFilter counts={sourceCounts} value={platform} apply={setPlatform}/>
 {[[kind,K,sources],[tone,T,['All tones',...tones.map(t=>t.l)]]].map(([value,fn,opts]:any)=><select aria-label={opts[0]} key={opts[0]} onChange={e=>fn(e.target.value)} value={value}>{opts.map((o:string)=><option key={o}>{o}</option>)}</select>)}
 <button onClick={reset}>Reset</button></div>
 {(extra||author||lang!=='All scripts')&&<div className="bf"><select aria-label="Writing system" value={lang} onChange={e=>L(e.target.value)}><option>All scripts</option><option>Urdu script</option><option>Other scripts</option></select><select aria-label="Author" value={author} onChange={e=>G(e.target.value)}><option value="">All authors</option>{countBy(all,'author').map(([s]:any)=><option key={s}>{s}</option>)}</select><span>Combine terms with AND or OR. Use AND -word to exclude.</span></div>}
 {note&&<p className="notice" role="status">{note}</p>}
 <section className="crossBox"><h2><TrendingUp/>Cross-platform trends · Pakistan</h2>
 <small>All sources · Last 3 hours vs previous 3 · 4+ mentions, 3 authors, 2 platforms and at least double the previous count. {d.social?.connected?'Telegram paired.':'Telegram needs pairing.'}</small>
 {d.cross?.map((x:any)=><button key={x.term} onClick={()=>{reset();Q(x.term)}}><strong dir="auto">{x.term}</strong><span>{x.prev} → {x.n}</span><small>{x.platforms.join(' · ')}</small></button>)}
 {!d.cross?.length&&<p>No topics currently meet the threshold.</p>}
 <details><summary>Latest source checks</summary>{d.extraHealth?.map((h:any)=><p key={h.name}>{h.name} · {h.error||h.n+' fetched before time filtering'}</p>)}</details></section>
 <div className="work">
 <section className="stream"><div className="row streamhead"><h2><Radio/>{fmt(count)} results</h2><select aria-label="Sort feed" value={sort} onChange={e=>S(e.target.value)}><option>Top results</option><option>Newest</option><option>Engagement</option></select></div>
 <div className="streamtabs">{['All results','Social','Videos','News','Review'].map(k=><button key={k} className={kind===k?'sel':''} onClick={()=>choose(k)}>{k==='All results'?'All':k}</button>)}</div>
 <div className="results" ref={feed}>
 {!count&&<p>{busy?'Reading the latest scan…':'No matches in this sample. Change your filters or reset the search.'}</p>}
 {rows.slice(0,limit).map(x=>{
 const masked=x.pending&&revealed!==x.u
 return <article key={x.u}><div className="row who"><span className={'av '+x.kind}>{short(x.platform)}</span><div><button onClick={()=>G(x.author)}>{x.shared?'Shared by ':''}{x.author}</button><small>{x.platform} · {stamp(x.d)}</small></div><button aria-label="Save result" onClick={()=>pin(x.u)}><Bookmark fill={saved.includes(x.u)?'#009e94':'none'}/></button></div>
 {x.fetched&&<small>{x.pk?"Restricted in Pakistan":"No Pakistan restriction flag"} · {stamp(x.fetched)} PKT</small>}
 {x.pending&&<span className="warning">{x.flag}</span>}
 {masked?<button className="reveal" onClick={()=>R(x.u)}><Eye/>Reveal for review</button>:<>
 <a href={x.u} target="_blank" rel="noreferrer" dir="auto">{x.title||'View original post'} <ExternalLink size={13}/></a>
 {opened===x.u&&embed(x)?<iframe title="Post preview" allowFullScreen src={embed(x)}/>:x.thumb?<button className="pic" aria-label="Preview media" onClick={()=>x.kind==='Videos'&&embed(x)?O(x.u):window.open(x.u,'_blank','noopener,noreferrer')}><img loading="lazy" referrerPolicy="no-referrer" alt="" src={x.thumb}/>{x.kind==='Videos'&&<Play fill="white"/>}</button>:null}
 {opened===x.u&&<button onClick={()=>O('')}>Close player</button>}</>}
 <div className="row stats"><span>{x.total!=null?fmt(x.total)+' interactions':x.views!=null?fmt(x.views)+' views':x.kind}</span>{x.hot&&<b>Rising</b>}<span className={x.tone}>{x.tone}</span></div>
 {x.terms&&<div className="row acts">{x.pending&&<button onClick={()=>load('review',{choice:'allow',key:x.key})}>Mark reviewed</button>}<button onClick={()=>load('review',{choice:'hide',key:x.key})}>Hide</button>{x.video&&<button onClick={()=>{sessionStorage.setItem('focusClip',x.key);go('Videos')}}>Check clip</button>}</div>}
 </article>})}
 {limit<count&&<button className="more" onClick={()=>M(limit+40)}>Load more results</button>}</div></section>
 <div className="analytics">
 <section className="brief"><h2><Activity/>Trend summary</h2><p>{busy&&!at?'Reading the latest sample…':summary} {period>=6&&negative.latest.n>0&&negative.prior.n>0&&<>Negative language {negative.delta===0?'held steady':(negative.delta>0?'rose':'fell')+' by '+Math.abs(negative.delta)+' percentage points'}.</>}</p><Risk key={counts.join()} counts={counts} go={go} connected={d.videos?.configured?.includes('Gemini')}/></section>
 <div className="tiles">{[['Mentions',count,MessageSquare,'All results'],['Interactions',eng.length?fmt(interactions):'—',Heart,'Social'],['Rising posts',rising.length,TrendingUp,'Rising'],['Needs review',flagged.length,ShieldAlert,'Review']].map(([name,n,Icon,k]:any,i)=><button key={k} onClick={()=>i===1?C('Interactions'):choose(k)}><span><Icon/>{name}</span><b>{n}</b><small>{[names.length+' authors & outlets',eng.length+' measured posts','Social signals','Awaiting a decision'][i]}</small></button>)}</div>
 <div className="duo"><section><div className="row"><h2><ChartNoAxesCombined/>{chart} trend</h2><select value={chart} aria-label="Trend metric" onChange={e=>C(e.target.value)}><option>Mentions</option><option>Interactions</option><option>Sentiment</option></select></div>
 <Plot bins={bins} lines={chart==='Mentions'?['Social','Videos','News']:chart==='Interactions'?['interactions']:['Positive','Negative','Neutral']}/><small>By publication time · PKT</small></section>
 <section><h2><Activity/>Sentiment</h2><div className="donut" style={{background:count?'conic-gradient(#15ac8a '+pct(tones[0].n)+'%,#cad8de 0 '+(100-pct(tones[2].n))+'%,#e65a6c 0)':'#e6ecef'}}><div><b>{count}</b><small>Mentions</small></div></div>
 {tones.map(t=><button className="legend" key={t.l} onClick={()=>T(tone===t.l?'All tones':t.l)}><i style={{background:colors[t.l]}}/>{t.l}<b>{pct(t.n)}%</b></button>)}</section></div>
 <div className="duo equal"><section><h2><TrendingUp/>Spike detection</h2><small>{period>=6?'Latest 3h vs previous 3h':'Latest 3h'} · social terms</small>
 {signals.slice(0,5).map((g:any)=><button className="rankline" key={g.term} onClick={()=>lookup(g.term)}><strong>{g.term}</strong><span>{period>=6?g.prev+' → ':''}{g.n}</span><b>{period<6?g.authors+' users':g.prev?((g.n>g.prev?'+':'')+Math.round(100*(g.n/g.prev-1))+'%'):'New'}</b></button>)}
 {!signals.length&&<p>No social terms in the last three hours.</p>}</section>
 <section><h2><Hash/>Trending hashtags</h2><div className="cloud">{tags.slice(0,12).map(([t,n]:any)=><button onClick={()=>lookup(t)} key={t}>{t} <b>{n}</b></button>)}</div>{!tags.length&&<p>No hashtags in these results.</p>}
 <button className="jump" onClick={()=>go('Trends')}>Review queue &amp; keywords <ChevronRight/></button></section></div>
 </div></div>
 <div className="below">
 {[[channels,'Source mix',Globe2,F],[names,'Top authors & outlets',Users,G],[countBy(rows,'terms').filter(([s]:any)=>!s.startsWith('#')),'Emerging phrases',MessageSquare,lookup]].map(([series,title,Icon,fn]:any)=><section key={title}><h2><Icon/>{title}</h2>
 {series.slice(0,5).map(([s,n]:any)=><button className="rankline" key={s} onClick={()=>fn(s)}><strong>{s}</strong><span className="btrack"><b style={{width:(100*n/series[0][1])+'%'}}/></span><b>{n}</b></button>)}
 {!series.length&&<p>No matching results.</p>}</section>)}
 <section><h2><Users/>Share of voice</h2><small>Compare up to six brands or terms across your filtered results.</small><input aria-label="Competitor terms" placeholder="Separate names with commas" value={terms} onChange={e=>{U(e.target.value);localStorage.setItem('pulseCompare',e.target.value)}}/>
 {tracked.map((x,i)=><button className="rankline" key={i} onClick={()=>lookup(x.s)}><strong>{x.s}</strong><span>{x.n} hits</span><b>{totalTracked?Math.round(x.n/totalTracked*100):0}%</b></button>)}
 <small>Share of all term matches. A post can match several terms.</small></section>
 <section><h2><Bell/>Alert rules</h2><small>{d.social?.connected?'Telegram paired':'Telegram not connected'} · {d.status?.delivery||'Waiting for scan'}</small>
 {d.rule&&<form key={JSON.stringify(d.rule)} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);load('shiftRule',{enabled:f.has('enabled'),min:Number(f.get('min')),points:Number(f.get('points'))})}}>
 <label><input type="checkbox" name="enabled" defaultChecked={d.rule.enabled}/>Negative sentiment alerts</label>
 <label>Increase in percentage points<input type="number" min="1" max="100" name="points" required defaultValue={d.rule.points}/></label>
 <label>Minimum posts per 3h period<input type="number" min="2" max="500" name="min" required defaultValue={d.rule.min}/></label>
 <button className="outline" disabled={busy}>Save rule</button></form>}
 <button className="jump" onClick={()=>go('Alerts')}>Telegram settings <ChevronRight/></button></section>
 <section><h2><ShieldAlert/>Safety &amp; access</h2>
 <small>Across the latest scans · {d.videos?.configured?.includes('Gemini')?'Gemini connected':'AI review off'}</small>
 {[[d.videos?.rows?.length,'Video links','Videos'],[d.restricted?.length,'Restriction records','Restricted'],[d.status?.measurements,'OONI measurements','Access']].map(([n,label,k])=><button key={k} className="rankline" onClick={()=>go(k)}><strong>{label}</strong><b>{n??'—'}</b><ChevronRight/></button>)}
 <small>Network evidence is specific to the URL, network and time of each test.</small></section>
 </div>
 <section className="reports"><button className="mobileexport" disabled={!count} onClick={()=>exportRows(rows)}>Export CSV</button><h2><Newspaper/>Latest news &amp; search signals</h2><div className="cloud">{d.news?.groups?.slice(0,8).map((x:any)=><button key={x.key} onClick={()=>{reset();Q(x.label);window.scrollTo(0,0)}}>{x.label} <b>{x.stage}</b></button>)}</div>
 <div className="row">{[['Insights','Topic history'],['Overview','News coverage'],['Radar','Google Trends & News'],['Social','Social feeds'],['YouTube','YouTube'],['Wikipedia','Wikipedia'],['Saved','Saved news'],['Sources','Source health']].map(([key,name])=><button onClick={()=>go(key)} key={key}>{name}</button>)}</div></section>
 <small className="foot">Pakistan-related public posts and sampled news. Engagement counts are global. Sentiment is a keyword estimate. Shared links show the sharing account. {d.social?.failed?.length||d.status?.issues?.length?'Some feeds are unavailable. Check source health.':''}</small>
 </main></div>
}

function ClipFetch({done}:{done:(s:string)=>void}){
 const [name,set]=useState('YouTube'),[note,n]=useState(''),[working,w]=useState(false)
 return <details style={{marginBottom:14}}><summary style={{cursor:'pointer',fontWeight:600}}>Fetch YouTube or X videos</summary>
 <p>Recent searches cover 24 hours · Chart includes older videos · Pakistan keywords · News accounts filtered where possible. Credentials are used once. X may charge for up to 10 posts.</p>
 <form className="row" style={{flexWrap:'wrap'}} onSubmit={async e=>{
 e.preventDefault()
 const f=new FormData(e.currentTarget)
 e.currentTarget.reset()
 w(true);n('Searching…')
 try{
 const a=await api('clips',{name,chart:f.has('chart'),value:String(f.get('credential')).trim(),paid:f.has('paid')})
 n(name+' · '+a.found+' found · '+a.shown+' after filtering · '+a.restricted+' marked restricted in Pakistan')
 if(a.shown||f.has('chart'))done(name)
 }catch(e:any){n(e.message)}finally{w(false)}
 }}>
 <select aria-label="Video provider" value={name} disabled={working} onChange={e=>{set(e.target.value);n('')}}><option>YouTube</option><option>X</option></select>
 <input key={name} name="credential" type="password" autoComplete="off" required placeholder={name==='X'?'X bearer token':'YouTube API key'}/>
 {name==='YouTube'&&<label><input type="checkbox" name="chart"/> Pakistan chart only</label>}
 {name==='X'&&<label><input type="checkbox" name="paid" required/> Allow one paid search</label>}
 <button className="outline" disabled={working}>Fetch once</button><span role="status">{note}</span></form></details>
}

function Charts({chart,clips}:{chart:any[],clips:any[]}){
 const [tab,set]=useState('Pakistan chart')
 const x=clips.filter(i=>i.platform==='X'&&i.fetched).sort((a,b)=>b.total-a.total)
 const yt=clips.filter(i=>i.platform==='YouTube'&&i.fetched).sort((a,b)=>b.views-a.views)
 const all=[...new Map([...chart,...x,...yt].map(i=>[i.key,i])).values()]
 const restricted=all.filter(i=>i.pk)
 const rows=tab==='Pakistan chart'?chart:tab==='X videos'?x:tab==='YouTube clips'?yt:restricted
 if(!all.length)return null
 return <section className="clipChart">
 <div className="row" style={{flexWrap:'wrap'}}><h2><TrendingUp/>Video highlights</h2>
 {['Pakistan chart','X videos','YouTube clips','PK restrictions'].map(t=><button key={t} aria-pressed={t===tab} onClick={()=>set(t)}>{t}</button>)}</div>
 <small>{tab==='Pakistan chart'?'YouTube most popular in Pakistan · Original ranks after filtering likely publishers':tab==='X videos'?'Pakistan keyword matches by global interactions · Sample only, no national rank':tab==='YouTube clips'?'Recent Pakistan keyword matches by global views':restricted.length+' of '+all.length+' videos marked restricted by the platform'}{rows.length?' · Fetched '+stamp(Math.max(...rows.map(i=>i.fetched)))+' PKT':''}</small>
 <div className="rail">{rows.map(i=><a key={i.key} href={i.u} target="_blank" rel="noreferrer">
 {i.thumb&&!i.pending?<img alt="" loading="lazy" src={i.thumb} referrerPolicy="no-referrer"/>:<div>Open on {i.platform} ↗</div>}
 <strong dir="auto">{i.rank?'#'+i.rank+' · ':''}{i.pending?'Covered for review':i.title||i.author}</strong>
 <small>{i.views!=null?fmt(i.views)+' views':fmt(i.total)+' interactions'}</small>
 <b style={{color:i.pk?'#af3048':'#356165'}}>{i.pk?'Restricted in Pakistan':'No PK flag'}</b></a>)}</div>
 {!rows.length&&<p>{tab==='PK restrictions'?'No platform restrictions found in this sample.':'No current results. Fetch this source above.'}</p>}
 <small>Platform flags only. Local network access and who imposed a restriction remain unverified.</small></section>
}

function Hourly({d,refresh,alerts}:any){
 const [busy,B]=useState(false),[note,N]=useState('')
 async function save(name:string,value:string){
 B(true)
 try{await api('platform',{name:'Hourly'+name,value,paid:true});N(name+(value?' enabled for the next hourly scan.':' paused and credential removed.'));refresh()}catch(e:any){N(e.message)}finally{B(false)}
 }
 return <details style={{marginBottom:14}}>
 <summary style={{cursor:'pointer',fontWeight:600}}>Hourly video monitoring · {['YouTube','X'].filter(n=>d.videos?.configured?.includes('Hourly'+n)).join(' + ')||'Off'} · {d.social?.connected?'Telegram paired':'Telegram setup needed'}</summary>
 <p>Each hour checks the Pakistan chart and recent matches. Rising signals include new chart entries, gains of 5 places, or 10 more global interactions with at least 25% growth. New clips can qualify with 10 interactions in their first hour. Pakistan restriction flags trigger independently.</p>
 {['YouTube','X'].map(name=>{
 const s=d.hourly?.[name],on=d.videos?.configured?.includes('Hourly'+name)
 return <div key={name} style={{marginBottom:14}}><strong>{name} · {on?'Enabled':'Off'}</strong>
 {s&&<p>Last check {stamp(s.at)} PKT · {s.checked} checked · {s.rising} rising · {s.restricted} restricted {s.issues?.length?' · Unavailable '+s.issues.join(', '):''}</p>}
 {on?<button className="outline" disabled={busy} onClick={()=>save(name,'')}>Pause and remove {name} credential</button>:<form className="row" style={{flexWrap:'wrap'}} onSubmit={e=>{e.preventDefault();const f=e.currentTarget;const value=String(new FormData(f).get('value')).trim();f.reset();save(name,value)}}>
 <input type="password" name="value" autoComplete="off" required placeholder={name==='X'?'Bearer token':'YouTube API key'}/>
 {name==='X'&&<label><input type="checkbox" required/> Allow paid hourly trends, text posts, video searches and rechecks</label>}<button disabled={busy} className="outline">Enable hourly {name}</button></form>}</div>
 })}
 <small>Credentials are encrypted on the server. X also requests Pakistan trends and up to 10 text posts once per hour and checks up to 10 search results and 10 previous posts per hour. Pending alerts expire after six hours.</small>
 <p>{d.pendingVideos||0} pending · <button onClick={alerts}>Telegram settings</button></p><p role="status">{note}</p></details>
}
