import {useState} from 'react'
import {ArrowUpRight,RefreshCw,Play,Settings2} from 'lucide-react'
const date=(n:number)=>new Date(n).toLocaleString('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const fmt=(n:number)=>n.toLocaleString('en-US')
export function Preview({x,mini=false}:any){
 const [failed,fail]=useState(false),[mode,change]=useState('cover')
 if(!x||x.pending)return null
 const image=!failed&&x.poster
 if(mini)return image?<img className="metaMini" referrerPolicy="no-referrer" src={image} alt="" onError={()=>fail(true)}/>:null
 const embed=x.platform==='Instagram'?'https://www.instagram.com/p/'+encodeURIComponent(x.id)+'/embed/':'https://www.facebook.com/plugins/'+(x.video?'video':'post')+'.php?href='+encodeURIComponent(x.u)+'&show_text=false&width=350'
 return <div className="metaPreview">
 {mode==='player'?<video src={x.stream} controls autoPlay playsInline onError={()=>change('embed')}/>:
 mode==='embed'?<iframe title={x.platform+' post by '+x.author} src={embed} allow="fullscreen; picture-in-picture" referrerPolicy="no-referrer" allowFullScreen/>:
 <button type="button" aria-label={(x.video?'Play video by ':'View post by ')+x.author} onClick={()=>change(x.video&&x.stream?'player':'embed')}>
 {image&&<img loading="lazy" referrerPolicy="no-referrer" alt="" src={image} onError={()=>fail(true)}/>}
 {x.video&&<span><Play size={23} fill="currentColor"/></span>}
 {!image&&<strong>View on {x.platform} here</strong>}
 </button>}
 {mode!=='cover'&&<button type="button" className="closePlayer" onClick={()=>change('cover')}>Close preview</button>}
 </div>
}
export function TopicList({rows,selected,choose,limit=12}:any){
 const groups=new Map<string,any[]>()
 for(const x of rows)for(const name of x.topics||[]){
 if(!groups.has(name))groups.set(name,[])
 groups.get(name)!.push(x)
 }
 const day=Date.now()-86400000
 const list=[...groups].map(([name,a])=>({name,n:a.length,recent:a.filter(x=>x.d>=day).length,prior:a.filter(x=>x.d<day&&x.d>=day-86400000).length,authors:new Set(a.map(x=>x.author)).size})).sort((a,b)=>b.recent-a.recent||b.n-a.n||b.authors-a.authors)
 return <section className="pkTopics">
 <div className="row"><h2>Pakistan topics</h2><small>Apify · Instagram & Facebook · 14 days</small>
 {selected&&<button className="outline" onClick={()=>choose('')}>Clear {selected} ×</button>}</div>
 <div>{list.slice(0,limit).map(t=><button key={t.name} aria-pressed={selected===t.name} onClick={()=>choose(selected===t.name?'':t.name)}>
 <strong>{t.name}</strong><small>{t.n} {t.n===1?'post':'posts'} · {t.authors} {t.authors===1?'account':'accounts'}</small>
 <span>{t.recent} in 24h · {t.prior} prior day</span></button>)}</div>
 <small>{list.length?'Ranked by recent posts in the sample. Counts can overlap.':'No matching posts yet.'}</small></section>
}
export default function MetaFeed({data={},refresh,api,topic,choose}:any){
 const [filter,set]=useState('All'),[sort,order]=useState('Newest'),[busy,B]=useState(false),[note,N]=useState(''),[tag,T]=useState(''),[more,M]=useState(false)
 const all:any[]=data.rows||[]
 const list=all.filter(x=>filter==='All'||x.platform===filter)
 const tags=new Map<string,Set<string>>()
 for(const x of list)if(!x.pending)for(const t of x.terms||[])if(t.startsWith('#')&&!['#pakistan','#karachi','#lahore','#viral','#trending','#reels','#fyp'].includes(t)){
 if(!tags.has(t))tags.set(t,new Set());tags.get(t)!.add(x.author)
 }
 const top=[...tags].filter(([,a])=>a.size>=2).sort((a,b)=>b[1].size-a[1].size).slice(0,8)
 const rows=list.filter(x=>(!topic||x.topics?.includes(topic))&&(!tag||x.terms.includes(tag))).sort((a,b)=>sort==='Newest'?b.d-a.d:b.total-a.total)
 async function act(mode:string,args:any={}){
 B(true);N('')
 try{
 const r=await api('apify',{mode,...args})
 N(mode==='tags'?'Saved for the next Instagram collection.':r.pending?'Collection in progress. Check results shortly.':mode==='save'?'Saved. Use Refresh to start a collection.':mode==='disconnect'?'Disconnected.':'Collection checked.')
 await refresh()
 }catch(e:any){N(e.message)}finally{B(false)}
 }
 return <section className="metaFeed"><div className="row metaHead"><h2>Instagram & Facebook</h2><small>14 days · {data.at?'Checked '+date(data.at)+' PKT':'No collection yet'}</small>
 <select value={sort} onChange={e=>order(e.target.value)} aria-label="Post order"><option>Newest</option><option>Most interactions</option></select>
 {data.configured&&<button className="outline" disabled={busy} onClick={()=>act(data.pending?'poll':'refresh')}><RefreshCw size={15}/>{data.pending?'Check results':'Refresh · up to $0.20'}</button>}</div>
 <div className="metaSwitch">{['All','Instagram','Facebook'].map(s=><button key={s} aria-pressed={s===filter} onClick={()=>{set(s);choose("");T('');M(false)}}>{s} <b>{all.filter(x=>s==='All'||x.platform===s).length}</b></button>)}<small>{list.filter(x=>Date.now()-x.d<86400000).length} posted in 24h</small></div>
 <small>Pakistan hashtags and selected public creators · Global interactions · Sample only</small>
 <TopicList rows={list} limit={30} selected={topic} choose={(s:string)=>{choose(s);T('');M(false)}}/>
 <details><summary>Customize Pakistan hashtags</summary>
 <p>Choose up to six Instagram hashtags for the next collection. Facebook uses selected public creator pages.</p>
 <form className="row" onSubmit={e=>{e.preventDefault();act('tags',{tags:new FormData(e.currentTarget).get('tags')})}}>
 <input key={data.hashtags?.join()} aria-label="Instagram hashtags" name="tags" required maxLength={400} style={{flex:1,minWidth:180}} defaultValue={data.hashtags?.join(', ')}/><button disabled={busy}>Save hashtags</button></form></details>
 {note&&<p role="status">{note}</p>}
 {top.length>0&&<div className="cloud">{top.map(([t,n])=><button key={t} aria-pressed={tag===t} onClick={()=>{choose('');T(tag===t?'':t)}}>{t} · {n.size} accounts</button>)}</div>}
 <div className="metaGrid">{rows.slice(0,more?rows.length:6).map(x=><article className="metaItem" key={x.key}>
 <div className="row"><span className={x.platform}>{x.platform==='Instagram'?'IG':'f'}</span><div><strong>{x.author}</strong><small>{x.platform} · {date(x.d)} PKT</small></div><a href={x.u} target="_blank" rel="noreferrer">Original <ArrowUpRight size={15}/></a></div>
 <Preview x={x} key={x.apifyAt}/>
 <p dir="auto">{x.pending?'Content flagged for review':x.title}</p>
 <footer>{x.video&&<Play size={14}/>} {fmt(x.total)} interactions {x.rising&&<b>↑ {fmt(x.delta)} rising</b>}</footer></article>)}</div>
 {rows.length>6&&<button onClick={()=>M(!more)}>{more?'Show fewer':'See all '+rows.length+' posts'}</button>}
 {!rows.length&&<p>No matching public posts in this sample.</p>}
 {data.issues?.length>0&&<p role="status">{data.issues.join(' · ')}</p>}
 <details><summary><Settings2 size={15}/> Apify settings · {data.enabled?'Automatic refresh':'Manual'}</summary>
 <p>Instagram hashtags and Facebook creator pages. Keyword search on Facebook is excluded from recurring runs. Each collection can use up to $0.10 per platform. Use a dedicated token. Saved tokens are encrypted.</p>
 <form className="row" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);e.currentTarget.reset();act('save',{token:String(f.get('token')).trim(),enabled:f.has('auto')})}}>
 <input name="token" type="password" autoComplete="off" required placeholder="Apify API token"/><label><input name="auto" type="checkbox"/>Allow hourly collections · up to $4.80/day</label>
 <button disabled={busy} className="outline">Save token</button>
 {data.configured&&<button disabled={busy} type="button" onClick={()=>act('disconnect')}>Disconnect</button>}</form></details>
 </section>
}
