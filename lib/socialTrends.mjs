const H=3600000
const rules=[
 ['Threat or violence',/\b(?:kill (?:you|them|him|her|all)|death threat|behead|lynch|shoot (?:them|him|her)|murder|massacre|graphic footage|gore|khoon kharaba|jaan se maar)\b|قتل|قتل عام|مار ڈالو|جان سے مار|خونریزی/iu],
 ['Explicit content',/\b(?:porn|nudes?|nsfw|explicit video|sex tape|leaked (?:video|clip)|revenge porn)\b|فحش|نازیبا|غیر اخلاقی|لیک ویڈیو/iu],
 ['Abuse or harassment',/\b(?:doxx?ing|go die|harass(?:ment)?|rape|blackmail|kill yourself|hate speech|gaali)\b|ہراسانی|گالی|زیادتی|دھمکی|بلیک میل/iu],
 ['Possible scam',/\b(?:guaranteed profit|double your money|send (?:me )?your otp|free cash|claim your prize)\b|رقم دگنی|انعام حاصل کریں/iu]
]
const omit=/^(?:the|for|and|its|are|our|can|but|you|has|was|bsky|not|all|had|out|how|her|his|who|now|one|this|that|with|from|have|they|your|will|about|their|there|what|which|would|were|been|just|into|when|more|like|than|because|only|also|where|these|them|some|really|today|pakistan|karachi|lahore|islamabad|پاکستان|کراچی|لاہور|اسلام|آباد|میں|سے|کے|اور|کو|کی|کا|ہیں|ہے|پر|یہ|ایک|نے|نہیں|کر|بھی|جو|تو|تھا|لیے|کیا|رہے|اس|ہو|تک|ساتھ|اپنے|کرنے|لئے|تھی|ان|گیا|رہا)$/u
export function trends(v={},decisions={},custom=[]){
 const now=v.at||Date.now(),groups=new Map()
 const rows=(v.posts||[]).map(x=>{
 const t=x.title.toLowerCase().replace(/https?:\/\/\S+|www\.\S+/gu,'')
 const tags=[...new Set(t.match(/#[\p{L}\p{M}\p{N}_]+/gu)||[])].filter(a=>a.length<65)
 const words=t.replace(/[#@][\p{L}\p{M}\p{N}_]+/gu,'').match(/[\p{L}\p{M}]+/gu)||[]
 const phrases=[]
 for(let i=1;i<words.length;i++){
 const a=words.slice(i-1,i+1)
 if(a.every(w=>w.length>=3&&w.length<25&&!omit.test(w)))phrases.push(a.join(' '))
 }
 const flag=rules.find(([,re])=>re.test(t))?.[0]||(custom.some(k=>t.includes(k.toLowerCase()))?'Your watch terms':'')
 const decision=decisions[x.key]||''
 const terms=[...new Set([...tags,...phrases.slice(0,12)])]
 if(decision!=='hide')for(const term of terms){
 const g=groups.get(term)||{term,n:0,prev:0,total:0,authors:new Set(),bins:Array(12).fill(0)}
 const age=(now-x.d)/H
 g.total++;g.bins[Math.max(0,11-Math.floor(age/2))]++
 if(age<3){g.n++;g.authors.add(x.author)}else if(age<6)g.prev++
 groups.set(term,g)
 }
 return {...x,terms,flag,decision}
 })
 const sorted=[...groups.values()].map(g=>({...g,authors:g.authors.size,rising:g.n>=3&&g.authors.size>=2&&g.n>=g.prev*1.5})).sort((a,b)=>Number(b.rising)-Number(a.rising)||(b.n-b.prev)-(a.n-a.prev)||b.n-a.n||b.total-a.total)
 const tags=sorted.filter(g=>g.term.startsWith('#')).slice(0,24),phrases=sorted.filter(g=>!g.term.startsWith('#')&&g.total>=2).slice(0,12)
 const hot=new Set([...tags,...phrases].filter(g=>g.rising).map(g=>g.term))
 for(const x of rows)x.hot=x.rising||x.terms.some(t=>hot.has(t))
 rows.sort((a,b)=>Number(!!b.hot)-Number(!!a.hot)||(b.total||0)-(a.total||0)||b.d-a.d)
 return {at:v.at,rows,tags,phrases,failed:v.failed||[]}
}
export function socialAlert(data,sent,now,url){
 const items=[]
 for(const x of data.rows)if(x.flag&&!x.decision&&now-x.d<3*H)items.push(['review:'+x.key,'Review requested · '+x.flag+(x.hot?' · Rising':'')+'\n'+x.platform+' · '+x.author+' · Check context before acting'])
 for(const g of data.tags)if(g.rising)items.push(['hashtag:'+g.term,g.term+' · '+g.prev+' → '+g.n+' posts in 3h · '+g.authors+' accounts'])
 const chosen=items.filter(([k])=>!(sent[k]>now-6*H)).slice(0,4)
 return {keys:chosen.map(([k])=>k),text:chosen.length?'IdeationPulse · Social monitor\n'+chosen.map(([,t])=>t).join('\n')+'\n'+url+'\n\n':''}
}
