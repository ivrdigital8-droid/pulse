import {useState} from 'react'
import {TrendingUp,ExternalLink,RefreshCw} from 'lucide-react'
const stamp=(t:number)=>new Date(t).toLocaleString('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' PKT'
function Card({name,v={}}:any){
 const [more,set]=useState(false)
 const topics=v.topics||[],rising=topics.filter((t:any)=>t.rising)
 return <section className={'pubCard '+(name==='Facebook'?'pubFb':'pubIg')}>
 <div className="row"><h2><span className={name}>{name==='Facebook'?'f':'IG'}</span>{name}</h2><b>{v.issue||!v.at?'—':rising.length+' rising'}</b></div>
 <small>{v.at?v.compared+' posts · '+v.pages+' pages':'Awaiting first publisher sample'}</small>
 {v.pending&&<p>Collection in progress…</p>}
 {v.issue&&<p role="status">{v.issue}</p>}
 {!v.issue&&v.at&&!rising.length&&<p>No topics met the rising criteria.</p>}
 {(more?topics:rising.slice(0,3)).map((t:any,i:number)=><details key={t.title+i}>
 <summary><strong dir="auto">{t.title}</strong><span>{t.rising&&<TrendingUp size={14}/>}{t.before} → {t.after} posts · {t.pages} pages</span></summary>
 {t.posts.map((x:any)=><a key={x.id} href={x.u} rel="noreferrer" target="_blank">
 {x.thumbnail&&<img src={x.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e=>e.currentTarget.hidden=true}/>}
 <div><small>{x.page} · {x.newer?'Newer':'Older'} · {stamp(x.d)}</small><span dir="auto">{x.text.slice(0,220)}</span></div><ExternalLink size={15}/></a>)}
 </details>)}
 <details><summary>How we compare posts</summary><p>{v.at&&<>Updated {stamp(v.at)}. </>}Each page’s posts from the past seven days are split into equal older and newer halves. An odd middle post is skipped. Gemini groups related English and Urdu captions. A topic rises when the newer half has more posts and at least two pages cover it across both halves. Only repeated stories are listed. Check the original posts to confirm a match.</p></details>
 {topics.length>Math.min(rising.length,3)&&<button onClick={()=>set(!more)}>{more?'Show rising only':'See all '+topics.length+' topics'}</button>}
 </section>
}
export default function Publishers({data={},refresh}:any){
 const [busy,set]=useState(false),[note,N]=useState('')
 async function run(mode:string){
 set(true);N('Checking publisher samples…')
 try{
 let scan=''
 for(let n=0;n<45;n++){
 const r=await fetch('/trends/briefing/run',{method:'POST',redirect:'error',headers:{'X-Radar':'briefing','Content-Type':'application/json'},body:JSON.stringify({mode})})
 if(!r.ok)throw Error()
 const d=await r.json()
 if(d.scan)scan=d.scan.error?'Other scan failed. ':d.scan.busy?'Other scan already running. ':''
 if(d.delivery==='Telegram delivery failed')scan+='Telegram delivery failed. '
 const done=!Object.values(d.jobs).includes('Pending')
 N(scan+Object.entries(d.jobs).map(([k,v])=>k+' · '+v).join(' / '))
 if(done)break
 mode='poll'
 await new Promise(resolve=>setTimeout(resolve,4000))
 }
 }catch{N('Connection interrupted. Check publisher results before starting another run.')}
 finally{await refresh();set(false)}
 }
 const pending=Object.values(data).some((v:any)=>v.pending)
 return <div className="pubDesk">
 <div className="row"><h2>Rising stories</h2>
 <button disabled={busy} onClick={()=>run(pending?'poll':'all')}><RefreshCw size={15}/>{busy?'Checking…':pending?'Check results':'Refresh all'}</button></div>
 {note&&<p role="status">{note}</p>}
 <div className="pubGrid">{['Facebook','Instagram'].map(n=><Card key={n} name={n} v={data[n]}/>)}</div>
 </div>
}
