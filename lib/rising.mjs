const stop=new Set('about after ahead amid against along also back before being between could down first from have into just latest last more news over pakistan pakistani reports says said some than that their these this through today under updates what when where while will with year years amid were would which during claims urges takes calls following fresh three four next over high statement seeks after'.split(' '))
const norm=t=>t.toLowerCase().replace(/[’']s\b/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const match=(t,k)=>(' '+norm(t)+' ').includes(' '+k+' ')
export function rising(items,trends,now,hours){
 const span=hours*3600000,groups=new Map(),seen=new Set()
 const terms=trends.map(x=>norm(x.t)).filter(k=>k.length>2&&!stop.has(k))
 const stories=items.filter(x=>{
 const k=norm(x.t)
 if(x.d>now||x.d<=now-span*2||seen.has(k)||seen.has(x.u))return false
 seen.add(k);seen.add(x.u);return true})
 for(const x of stories){
 const w=norm(x.t).split(' ')
 const keys=new Set(terms.filter(k=>match(x.t,k)))
 w.forEach((a,i)=>{
 if(a.length<3||stop.has(a)||/^\d+$/.test(a))return
 if(w[i+1]?.length>=3&&!stop.has(w[i+1]))keys.add(a+' '+w[i+1])
 if(/^[A-Z]{3,}$/.test(x.t.split(/[^A-Za-z]+/).find(t=>t.toLowerCase()===a)||''))keys.add(a)
 })
 for(const k of keys){if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)}
 }
 const publisher=x=>({'dawn.com':'dawn','geo.tv':'geo news','tribune.com.pk':'express tribune','brecorder.com':'business recorder'}[x.s.toLowerCase().replace(/^www\./,'')]||x.s.toLowerCase())
 const result=[]
 for(const [k,a] of groups){
 const recent=a.filter(x=>x.d>now-span).sort((x,y)=>y.d-x.d),previous=a.length-recent.length
 const publishers=new Set(recent.map(publisher)).size,google=terms.includes(k)
 if(recent.length<=previous||!(publishers>=2||google))continue
 const score=publishers*3+recent.length-previous+(google?4:0)
 result.push({k,recent,previous,publishers,google,score})
 }
 const out=[]
 for(const x of result.sort((a,b)=>b.score-a.score||b.k.length-a.k.length)){
 if(out.some(y=>x.recent.some(z=>y.recent.includes(z))))continue
 out.push(x)
 }
 return out.slice(0,20)
}
