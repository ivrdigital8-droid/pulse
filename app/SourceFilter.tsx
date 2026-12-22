import {useState,useRef,useEffect} from 'react'
import {ChevronDown,SlidersHorizontal} from 'lucide-react'
const labels=['X posts','X videos','News','YouTube','YouTube comments','Bluesky','Mastodon','Dailymotion','Blogs','Forums','Podcasts','RSS','Threads','Instagram','Facebook','TikTok']
const colors=['#19242b','#19242b','#218a8d','#dc3535','#d14c4c','#1679e8','#6852cb','#5745b9','#238fa3','#2574ad','#8537c2','#e18926']
export default function SourceFilter({counts,value,apply}:any){
 const [draft,set]=useState<string[]|null>(null)
 const root=useRef<HTMLDivElement>(null)
 const options=[...new Set<string>([...counts.keys(),...labels])]
 useEffect(()=>{const close=(e:Event)=>{if(!root.current?.contains(e.target as Node))set(null)}
 document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close)},[])
 return <div className="sourcePick" ref={root} onKeyDown={e=>{if(e.key==='Escape')set(null)}}>
 <button className="outline" aria-expanded={!!draft} onClick={()=>set(draft?null:value||options)}><SlidersHorizontal size={15}/>{!value?'All sources':value.length===1?value[0]:value.length+' sources'}<ChevronDown size={14}/></button>
 {draft&&<div className="sourceMenu" role="group" aria-label="Select platforms">
 <div><strong>Selected ({draft.length})</strong><button onClick={()=>set(options)}>Select all</button><button onClick={()=>set([])}>Clear all</button></div>
 <section>{options.map(s=><label key={s}><input type="checkbox" checked={draft.includes(s)} onChange={()=>set(draft.includes(s)?draft.filter(t=>t!==s):[...draft,s])}/>
 <span style={{background:colors[labels.indexOf(s)]||'#627786'}}>{s.startsWith('YouTube')?'▶':s.slice(0,1)}</span>{s}<small>{(counts.get(s)||0).toLocaleString()}</small></label>)}</section>
 <div><small>Current time window</small><button onClick={()=>set(null)}>Cancel</button><button className="refresh" onClick={()=>{apply(options.every(s=>draft.includes(s))?null:draft);set(null)}}>Apply</button></div>
 </div>}</div>
}
