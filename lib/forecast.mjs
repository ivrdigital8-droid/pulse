import {analyze} from './pulse.mjs'
import {H} from './board.mjs'
const clean=s=>s.toLowerCase().normalize('NFKC').replace(/https?:\/\/\S+/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
export function forecast(rows,d,now){
 const seen=new Set(),texts=new Set(),items=[]
 for(const x of [...rows].sort((a,b)=>a.d-b.d)){
 if(!x.title||x.pending||x.decision==='hide'||!x.author||!x.d||x.d>now||now-x.d>=6*H||!/^https:\/\//.test(x.u))continue
 const t=clean(x.title),key=x.u.split('#')[0]
 if(!t||seen.has(key)||texts.has(t))continue
 seen.add(key);texts.add(t)
 items.push({...x,t:x.title,s:String(x.author),post:false})
 }
 const goog=(d.news?.groups||[]).filter(g=>g.google).map(g=>({t:g.label}))
 const xt=now-d.xTrends?.at<2*H?(d.xTrends.rows||[]).filter(x=>x.entered||x.move>0):[]
 const youtube=(d.chart||[]).filter(x=>x.rising&&now-x.fetched<2*H&&x.title&&!x.flag)
 const {groups}=analyze(items,goog,now,xt.map(x=>x.name.replace(/^#/,'')))
 const picks=[]
 for(const g of groups){
 const posts=g.ids.map(i=>items[i]).filter(x=>now-x.d<3*H).reverse()
 const n=posts.length,prev=g.ids.length-n,authors=new Set(posts.map(x=>clean(x.s))).size
 if(n<3||authors<2||n<prev*1.5||!posts.some(x=>now-x.d<H))continue
 const key=clean(g.label)
 if(!key||/^(pakistan|پاکستان|breaking news|latest news|viral|trending|viral video|social media|instagram video|facebook video|read more|live updates|pti official|watch video|new video|youtube shorts)$/.test(key))continue
 const platforms=[...new Set(posts.map(x=>({'X posts':'X','YouTube comments':'YouTube'}[x.platform]||x.platform)))]
 const badges=[]
 if(g.google)badges.push('Google Trends')
 if(xt.some(x=>clean(x.name)===key))badges.push('Rising on X')
 if(youtube.some(x=>(' '+clean(x.title)+' ').includes(' '+key+' ')))badges.push('YouTube chart rise')
 const score=(n-prev)*2+Math.min(authors,6)+4*(platforms.length-1)+badges.length*3+Math.min(posts.filter(x=>x.hot).length,3)
 picks.push({label:g.label,posts,n,prev,authors,platforms,badges,score})
 }
 const best=[]
 for(const p of picks.sort((a,b)=>b.score-a.score)){
 if(best.some(b=>p.posts.filter(x=>b.posts.includes(x)).length>=0.7*Math.min(p.n,b.n)))continue
 best.push(p)
 if(best.length===3)break
 }
 return best
}
