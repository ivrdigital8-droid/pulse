import {useState} from 'react'
const time=(at:number)=>new Date(at).toLocaleString('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
export default function XTrends({data,enabled}:{data:any,enabled:boolean}){
 const [tab,set]=useState('All'),[more,expand]=useState(false)
 const rows=(data?.rows||[]).filter((x:any)=>tab==='All'||(tab==='Hashtags'?x.name.startsWith('#'):x.entered||x.move>0))
 const stale=data?.at&&Date.now()-data.at>7200000
 return <section className="clipChart xt">
 <div className="row" style={{flexWrap:'wrap'}}><h2>𝕏 &nbsp; Pakistan trends</h2>
 {['All','Hashtags','Rising & new'].map(t=><button key={t} aria-pressed={t===tab} onClick={()=>{set(t);expand(false)}}>{t}</button>)}
 <small style={{marginLeft:'auto'}}>{data?.at?(stale||data.error?'Last successful update ':'Updated ')+time(data.at)+' PKT':''}</small></div>
 {!enabled&&<p>Enable hourly X monitoring to refresh this list.</p>}
 {data?.error&&<p role="status">X trends · {data.error} · Last attempt {time(data.checked)} PKT</p>}
 {!rows.length&&!data?.error&&enabled&&<p>{!data?.at?'Waiting for the next hourly X scan.':tab==='Rising & new'&&!data.previous?'Rank changes appear after the next successful scan.':'No matching trends in this update.'}</p>}
 <div className="xtGrid">{rows.slice(0,more?rows.length:6).map((x:any)=><a key={x.name} href={'https://x.com/search?f=live&q='+encodeURIComponent(x.name)} target="_blank" rel="noreferrer">
 <span>{x.rank}</span><div><strong dir="auto">{x.name}</strong><small>{x.count==null?'Count unavailable':x.count.toLocaleString('en-US')+' posts · 24h'}</small></div>
 <b>{x.entered?'New':x.move>0?'↑ '+x.move:x.move<0?'↓ '+Math.abs(x.move):''}</b> ↗</a>)}</div>
 {rows.length>6&&<button onClick={()=>expand(!more)}>{more?'Show less':'View all '+rows.length}</button>}
 {!!data?.at&&<small> Select a trend for the latest posts on X. Counts include reposts and may include activity outside Pakistan.{data.previous?' Changes since '+time(data.previous)+' PKT.':''}</small>}
 </section>
}
