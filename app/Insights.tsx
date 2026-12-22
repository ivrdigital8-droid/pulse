import {useState,useEffect} from 'react'
import {TrendingUp,Search,Radio,Bell,ArrowUpRight} from 'lucide-react'
const stamp=(d:number)=>new Date(d).toLocaleString('en-GB',{timeZone:'Asia/Karachi',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+' PKT'
function Chart({v,at}:{v:number[],at:number}){
 return <div className="hist" aria-label={'Hourly mentions '+v.join(', ')}>{v.map((n,i)=><div key={i} title={stamp(at-(24-i)*3600000)+' · '+n+' mentions'} style={{height:Math.max(4,n*100/Math.max(...v,1))+'%'}}/>)}</div>
}
export default function Insights({alerts}:{alerts:()=>void}){
 const [a,A]=useState<any>({}),[tab,T]=useState('Topics'),[q,Q]=useState(''),[note,M]=useState(''),[busy,B]=useState(false),[selected,S]=useState(''),[draft,D]=useState<string|null>(null),[lang,L]=useState('All languages'),[tone,V]=useState('All tones')
 async function read(){
 try{const r=await fetch('/monitor/analytics',{cache:'no-store'});if(!r.ok)throw Error();A(await r.json())}catch{M('Could not retrieve the latest analysis.')}
 }
 useEffect(()=>{read();const id=setInterval(read,60000);return()=>clearInterval(id)},[])
 async function post(action:string){
 B(true);M('')
 try{const terms=(draft||'').split('\n').map(x=>x.trim()).filter(Boolean)
 const r=await fetch('/monitor/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-Radar':action},body:JSON.stringify({terms})})
 const v=await r.json();if(!r.ok)throw Error(v.error||'Try again later.')
 M(action==='tracking'?'Saved. Changes apply on the next scan.':v.cached?'A scan ran within the last four minutes. Showing its results.':v.busy?'Scan in progress. Results refresh automatically.':'Scan complete.')
 await read()
 }catch(e:any){M(e.message)}finally{B(false)}
 }
 const records:any[]=a.records||[],groups:any[]=a.groups||[],term=q.trim().toLowerCase()
 const hits=(x:any)=>(x.t+' '+x.s).toLowerCase().includes(term)
 const docs=records.filter(x=>hits(x)&&(lang==='All languages'||x.lang===lang)&&(tone==='All tones'||x.tone===tone))
 const publisher=Array.from(new Set(records.filter(x=>!x.post).map(x=>x.s))).map(s=>{
 const ids=records.flatMap((x,i)=>x.s===s?[i]:[])
 const bins=Array(24).fill(0);ids.forEach(i=>bins[23-Math.floor((a.at-records[i].d)/3600000)]++)
 return {key:s,label:s,ids,bins,n:bins[23],stage:ids.length+' reports',past:bins.slice(11,23).reduce((x,y)=>x+y,0)}
 }).sort((x,y)=>y.ids.length-x.ids.length)
 const list:any[]=(tab==='Publishers'?publisher:groups.filter(x=>tab==='Spikes'?x.alert:tab==='People'?x.kind==='Person':tab==='Hashtags'?x.kind==='Hashtag':tab==='Tracked'?x.kind==='Tracked':true)).filter(x=>x.label.toLowerCase().includes(term)||x.ids.some((i:number)=>hits(records[i])))
 const current=list.find(x=>x.key===selected)||list[0]
 const evidence:any[]=current?.ids.map((i:number)=>records[i])||[]
 function change(t:string){T(t);Q('');S('')}
 function article(x:any){return <article key={x.u}><div><div className="by"><strong>{x.s}</strong>{x.u.startsWith('https://bsky.app/')?'Bluesky · ':''}{stamp(x.d)} · {x.lang} · {x.tone}</div><a dir="auto" href={x.u} target="_blank" rel="noreferrer">{x.t} <ArrowUpRight size={14}/></a></div></article>}
 return <div className="insights">
 <div className="scanbar"><span>{a.at?'Last scan · '+stamp(a.at):'Waiting for the first scan'}{a.at&&Date.now()-a.at>5400000?' · Stale':''}</span><button className="refresh" disabled={busy} onClick={()=>post('scan')}>{busy?'Updating…':'Scan now'}</button></div>
 {note&&<p role="status" className="notice">{note}</p>}
 {a.connected===false&&<button className="pair" onClick={alerts}><Bell/>Connect Telegram for background alerts <ArrowUpRight/></button>}
 <div className="kpis">{[['Mentions · 24h',records.length,'Sentiment'],['Active signals',groups.filter(x=>x.alert).length,'Spikes'],['Publishers',publisher.length,'Publishers'],['Hashtags',groups.filter(x=>x.kind==='Hashtag').length,'Hashtags']].map(([label,n,t])=><button key={label} onClick={()=>change(String(t))}><small>{label}</small><b>{n}</b></button>)}</div>
 <div className="filters"><div className="cats">{['Topics','Spikes','Hashtags','People','Publishers','Sentiment','Tracked','History'].map(t=><button key={t} onClick={()=>change(t)} className={tab===t?'active':''}>{t}</button>)}</div><label><Search/><input aria-label="Search analytics" placeholder="Search this view" value={q} onChange={e=>Q(e.target.value)}/></label></div>
 {tab==='Tracked'&&<section><h2>Track names and keywords</h2><p>Enter one per line, up to 30. Combine English and Urdu spellings with | to count them together.</p><textarea aria-label="Tracked terms" placeholder="Islamabad | اسلام آباد" value={draft??a.settings?.join('\n')??''} onChange={e=>D(e.target.value)}/><button className="more" disabled={busy||draft===null} onClick={()=>post('tracking')}>Save tracking list</button></section>}
 {tab==='History'?<section><h2>New signals · past 24 hours</h2>{!a.history?.length&&<p>No signals logged yet.</p>}{a.history?.filter((x:any)=>x.label.toLowerCase().includes(term)).map((x:any)=><button className="source" key={x.at+x.key} onClick={()=>{change('Topics');S(x.key);Q(x.label)}}>{x.label} · {x.stage} · {x.score}/100 <small>{stamp(x.at)}</small></button>)}</section>:tab==='Sentiment'?<section><h2>Headline and post tone</h2><p>Word-based estimates in English and Urdu. Mixed wording, sarcasm and attribution can change the meaning. These labels describe text, not audience opinion.</p><div className="tonefilter"><select aria-label="Language" value={lang} onChange={e=>L(e.target.value)}>{['All languages','English','Urdu'].map(x=><option key={x}>{x}</option>)}</select>{['All tones','Positive','Neutral','Negative'].map(x=><button className={tone===x?'sel':''} key={x} onClick={()=>V(x)}>{x} · {records.filter(y=>hits(y)&&(lang==='All languages'||lang===y.lang)&&(x==='All tones'||x===y.tone)).length}</button>)}</div>{docs.slice(0,100).map(article)}<p>Showing {Math.min(100,docs.length)} of {docs.length} matches.</p></section>:
 <div className="split"><section><h2><TrendingUp/>{tab} <sub>{list.length}</sub></h2>
 <div className="ranking labels"><span>{tab==='Publishers'?'Outlet':'Name'}</span><span>Last 24h</span><span>1h</span><span>{tab==='Publishers'?'Share':'Score'}</span></div>
 {!list.length&&<p>{tab==='Hashtags'?'No matching hashtags in sampled posts. The collection tag #Pakistan is excluded.':'No matching data in this window.'}</p>}
 {list.map(x=><button key={x.key} className={'ranking '+(x===current?'sel':'')} onClick={()=>{S(x.key);if(innerWidth<850)document.getElementById('inspect')?.scrollIntoView()}}><div><em dir="auto">{x.label}</em><small>{x.stage}</small></div><Chart v={x.bins} at={a.at}/><span>{x.n}</span><b>{tab==='Publishers'?Math.round(100*x.ids.length/records.filter(x=>!x.post).length)+'%':x.score}</b></button>)}</section>
 <section id="inspect"><h2><Radio/>{current?.label||'Coverage details'}</h2>
 {current&&<><div className="detail"><Chart v={current.bins} at={a.at}/><small>24 hours ago → latest hour · peak {Math.max(...current.bins)} mentions/hour</small><p>{current.n} in the last hour · {(current.past/12).toFixed(1)}/h over the prior 12h{current.google?' · Google Trends match':''}</p>
 {tab==='Publishers'?<p>Top subjects · {groups.filter(x=>x.ids.some((i:number)=>records[i].s===current.key)).slice(0,4).map(x=>x.label).join(' · ')||'No repeated subjects'}</p>:<p>First observed in sample · {stamp(evidence[evidence.length-1].d)}<br/>First source · {evidence[evidence.length-1].s}<br/>Latest · {stamp(evidence[0].d)}</p>}
 <div className="tonefilter">{['Positive','Neutral','Negative'].map(t=><small key={t}>{t} {evidence.filter(x=>x.tone===t).length}</small>)}</div></div>{evidence.slice(0,40).map(article)}</>}</section></div>}
 <section className="method"><details><summary>Sources, scoring and limits</summary>
 <p>Available · {a.available?.join(', ')||'Waiting'}<br/>Unavailable · {a.issues?.join(', ')||'None reported'}</p>
 <p>Up to 1,500 recent headlines, selected Bluesky posts and public #Pakistan posts from mastodon.social. Publisher share uses captured news volume. People are matched against a bilingual list. Add more under Tracked. Coverage is a sample and can include foreign stories.</p>
 <p>Spikes require at least two distinct texts and sources, more mentions than the preceding hour and at least twice the previous 12-hour average. Google Trends matches can qualify earlier with rising coverage. Momentum out of 100 allocates 30 points for volume, 30 for source diversity, 25 for acceleration and 15 for search interest. It is a ranking, not a probability.</p></details></section>
 {a.start&&a.at-a.start<43200000&&<p className="notice">The first 12 hours use partial feed history. Missing hours count as zero and may exaggerate spikes.</p>}
 </div>
}
