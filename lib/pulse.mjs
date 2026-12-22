const H=3600000
const norm=x=>x.toLowerCase().normalize('NFKC').replace(/[\u064b-\u065f\u200c\u200d]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[’']s\b/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const words=s=>new Set(s.split(' '))
const positive=words('win wins won gains gain rises surge recovery improves improvement restored relief peace success successful victory agreement approved boost record growth breakthrough rescued safe secure aid progress welcome جیت فتح کامیاب کامیابی بہتری بحالی ریلیف امن معاہدہ منظور خوشخبری اضافہ خوشحالی بچایا ترقی')
const negative=words('attack attacked attacks killed kills crashed crash injured death deaths dead dies murder violence conflict war bomb blast fraud scandal crisis losses loss defeat ban banned threat risk danger threats disaster protest protests arrests arrested declines drops falls سقوط حملہ حملے ہلاکت ہلاک جاںبحق انتقال موت قتل تشدد دھماکہ زخمی نقصان شکست پابندی خطرہ جنگ بحران احتجاج تباہی حادثہ گرفتار کمی مہنگائی')
const negate=words('no not never without نہیں نہ')
export function tone(t){
 const w=norm(t).split(' ')
 const n=w.reduce((v,k,i)=>v+(positive.has(k)?1:negative.has(k)?-1:0)*(negate.has(w[i-1])||negate.has(w[i+1])?-1:1),0)
 return n>0?'Positive':n<0?'Negative':'Neutral'
}
const people=['Imran Khan|عمران خان','Shehbaz Sharif|PM Shehbaz|شہباز شریف','Nawaz Sharif|نواز شریف','Asim Munir|عاصم منیر','Maryam Nawaz|مریم نواز','Bilawal Bhutto|بلاول بھٹو','Asif Ali Zardari|آصف علی زرداری','Mohsin Naqvi|محسن نقوی','Ishaq Dar|اسحاق ڈار','Bushra Bibi|بشری بی بی','Khawaja Asif|خواجہ آصف','Donald Trump|Trump|ٹرمپ','Narendra Modi|Modi|مودی','Babar Azam|بابر اعظم','Shaheen Afridi|شاہین آفریدی','Mohammad Rizwan|محمد رضوان','Mohammad Hafeez|محمد حفیظ','Shahid Afridi|شاہد آفریدی','Virat Kohli|ویرات کوہلی','Sahibzada Farhan|صاحبزادہ فرحان','Elon Musk|ایلون مسک']
const themes=['Reko Diq|ریکوڈک|ریکو ڈک','Fuel prices|petrol prices|petrol price|پٹرول کی قیمت|پیٹرول کی قیمت','Gold prices|gold price|سونے کی قیمت','Electricity tariffs|electricity tariff|بجلی کی قیمت','IMF|آئی ایم ایف','PSL|پی ایس ایل','PTI|پی ٹی آئی|تحریک انصاف','Supreme Court|سپریم کورٹ','Inflation|مہنگائی','Elections|انتخابات','Afghanistan|افغانستان','Gaza|غزہ','Pakistan cricket|پاکستان کرکٹ','Pakistan India|India Pakistan|پاک بھارت','Artificial intelligence|مصنوعی ذہانت','Stock market|stock exchange|سٹاک مارکیٹ','Pakistani rupee|روپے کی قدر']
const stops=words('about across after ahead amid against along also another back before being between could down his her she him its our their first from have into just latest last more news over pakistan pakistani reports says said some than that their these this through today under updates what when where while will with year years were would which during claims urges takes calls following fresh three four next high statement seeks after announces been people breaking much other here they need time most watch video media public government country world makes made against receives former میں کی کا کو کے سے ہے ہیں اور پر ایک نے لیے دیا کرنے بعد نہیں ساتھ کریں کیا گئے گئی ہوئی چکا والا دوران جبکہ پاکستان حوالے بھی بڑا بڑی مزید اہم فیصلہ اعلان خبر نیا نئی تھا ہوتی اپنے والا طور متعلق درمیان')
const outlets={'dawn.com':'Dawn','geo.tv':'Geo News','tribune.com.pk':'Express Tribune','brecorder.com':'Business Recorder','aaj.tv':'Aaj Urdu','express.pk':'Express Urdu'}
export function merge(rows,now){
 const out=[],seen=new Set()
 for(const r of rows.filter(x=>x.d>now-24*H&&x.d<=now&&x.t&&x.u).sort((a,b)=>b.d-a.d)){
 const u=r.u.split('#')[0],s=outlets[r.s.toLowerCase().replace(/^www\./,'')]||r.s
 const text=r.t.slice(0,450),key=s.replace(/\.web\.brid\.gy$/i,'.brid.gy')+'|'+norm(text)
 if(seen.has(u)||seen.has(key)||u.length>800)continue
 seen.add(u);seen.add(key)
 out.push({u,s,t:text,d:r.d,tags:r.tags,post:!!r.post})
 if(out.length>=1500)break
 }
 return out
}
const tones=a=>{const r={Positive:0,Neutral:0,Negative:0};for(const x of a)r[x.tone]++;return r}
export function analyze(rows,trends,now,custom=[]){
 const aliases=new Map(),groups=new Map(),dict=new Map()
 const add=(k,kind)=>{const a=k.split('|').map(norm).filter(Boolean);if(!a.length)return
 for(const name of a)dict.set(name,{key:a[0],label:k.split('|')[0],kind})}
 themes.forEach(k=>add(k,'Topic'));people.forEach(k=>add(k,'Person'));custom.forEach(k=>add(k,'Tracked'))
 const searches=new Set()
 for(const x of trends){
 const k=norm(x.t);if(k.length<3||stops.has(k))continue
 if(!dict.has(k))add(x.t,'Topic')
 searches.add(dict.get(k).key)
 }
 for(const [k,v] of dict){const head=k.split(' ')[0];if(!aliases.has(head))aliases.set(head,[]);aliases.get(head).push([k,v])}
 const records=rows.map(r=>({...r,tone:tone(r.t),lang:/[\u0600-\u06ff]/.test(r.t)?'Urdu':'English'}))
 for(const [i,r] of records.entries()){
 const ix=new Map(),line=norm(r.t),w=line.split(' ')
 for(const m of (r.t+' '+(r.tags||[]).map(v=>'#'+v).join(' ')).matchAll(/#([\p{L}\p{N}_]{2,55})/gu)){
 const key='#'+m[1].toLowerCase()
 if(!['#pakistan','#پاکستان'].includes(key))ix.set(key,{key,label:'#'+m[1],kind:'Hashtag'})
 }
 w.forEach((a,j)=>{
 for(const [k,v] of aliases.get(a)||[])if((' '+line+' ').includes(' '+k+' '))ix.set(v.key,v)
 const b=w[j+1]
 if(!b||a.length<3||b.length<3||stops.has(a)||stops.has(b)||/^\d+$/.test(a+b)||(r.post&&!r.u.startsWith('https://bsky.app/')))return
 const key=a+' '+b
 if(!dict.has(key))ix.set(key,{key,label:key,kind:'Topic'})
 })
 for(const [k,v] of ix){
 if(!groups.has(k))groups.set(k,{...v,ids:[]})
 groups.get(k).ids.push(i)
 }
 }
 const data=[]
 for(const x of groups.values()){
 if(x.ids.length<2&&x.kind==='Topic'&&!searches.has(x.key))continue
 const articles=x.ids.map(i=>records[i]),bins=Array(24).fill(0)
 for(const a of articles)bins[23-Math.floor((now-a.d)/H)]++
 const recent=articles.filter(a=>now-a.d<H)
 const n=bins[23],past=bins.slice(11,23).reduce((a,b)=>a+b,0),avg=past/12,prior=bins[22]
 const sources=new Set(recent.map(x=>x.s.replace(/\.web\.brid\.gy$/i,'.brid.gy'))).size
 const distinct=new Set(recent.map(x=>norm(x.t))).size
 const google=searches.has(x.key)
 const spike=n>=2&&n>=avg*2&&n>prior&&distinct>=2&&sources>=2
 const early=n>=1&&google&&n>prior&&n>avg
 const stage=spike?'Spike':early?'Search match':n&&!past?'Emerging':n>prior?'Rising':n&&n===Math.max(...bins)?'Peak':n<prior?'Cooling':n?'Steady':'Quiet'
 const score=n?Math.min(100,Math.round(Math.min(30,n*6)+Math.min(30,sources*10)+Math.max(0,Math.min(25,(n-avg)*10))+Number(google)*15)):0
 data.push({...x,bins,n,past,prior,sources,google,stage,score,alert:spike||early,tones:tones(articles)})
 }
 data.sort((a,b)=>b.score-a.score||b.ids.length-a.ids.length||b.key.length-a.key.length)
 const groupsOut=[]
 for(const x of data){
 if(x.kind==='Topic'&&groupsOut.some(y=>y.kind==='Topic'&&x.ids.filter(i=>y.ids.includes(i)).length>=.8*x.ids.length))continue
 if(groupsOut.length<160||x.kind!=='Topic')groupsOut.push(x)
 }
 return {at:now,records,groups:groupsOut.slice(0,300),tones:tones(records)}
}
export function spikeDigest(report,sent,now){
 const keys=[],lines=[]
 for(const g of report.groups){
 if(!g.alert)continue
 const docs=g.ids.map(i=>report.records[i]).filter(a=>a.d>now-H)
 const tags=['topic:'+g.key,...docs.map(x=>x.u)]
 if(tags.some(k=>keys.includes(k)||sent[k]>now-6*H))continue
 const x=docs[0]
 if(!x)continue
 const url=x.u.length<280?x.u:''
 lines.push('📈 '+g.label+(g.ids.some(i=>report.records[i].u.startsWith('https://bsky.app/')&&report.records[i].d>now-H)?' · incl. Bluesky':'')+' · '+g.stage+' · '+g.score+'/100\n'+g.n+' mentions in 1h · '+(g.past/12).toFixed(1)+'/h prior 12h · '+g.sources+' sources'+(g.google?' · Google Trends':'')+'\n'+x.t.slice(0,135)+'\n'+url)
 keys.push(...tags)
 if(lines.length===3)break
 }
 return {keys,text:lines.length?'IdeationPulse · Pakistan early signals\n'+lines.join('\n\n')+'\n\n':''}
}
