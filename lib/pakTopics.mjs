export const defaults=['pakistan','lahore','karachi','islamabad','pakistancricket','pakistanifood']
export function parseTags(raw){
 if(typeof raw!=='string'||raw.length>400)return
 const tags=[...new Set(raw.toLowerCase().split(/[\s,،]+/u).filter(Boolean).map(t=>t.replace(/^#/,'')))]
 if(tags.length&&tags.length<=6&&tags.every(t=>/^[\p{L}\p{N}_][\p{L}\p{M}\p{N}_]{1,44}$/u.test(t)))return tags
}
const subjects=[
 ['Lahore',/lahore|لاہور|لاھور/iu],
 ['Karachi',/karachi|کراچی|ڪراچي/iu],
 ['Islamabad',/islamabad|اسلام آباد|اسلاماباد/iu],
 ['Rawalpindi',/rawalpindi|راولپنڈی/iu],
 ['Peshawar',/peshawar|پشاور/iu],
 ['Quetta',/quetta|کوئٹہ/iu],
 ['Cricket',/cricket|\bpsl\d*\b|babarazam|کرکٹ|پی ایس ایل/iu],
 ['Food',/food|biryani|halwa|nihari|karahi|بریانی|کھانا|حلوہ/iu],
 ['Comedy',/comedy|#funny|#joke|مزاح/iu],
 ['Travel',/tourism|travel|kalash|hunza|skardu|سیاحت|سکردو/iu],
 ['Music',/music|concert|قوالی|موسیقی/iu],
 ['Weather',/weather|smog|rainfall|بارش|موسم/iu]
]
export function topicsFor(x,tags){
 if(x.pending)return []
 const text=x.title.replace(/https?:\/\/\S+/gu,'')
 const names=subjects.filter(([,re])=>re.test(text)).map(([name])=>name)
 for(const tag of tags)if(x.terms.includes('#'+tag)&&!names.some(n=>n.toLowerCase()===tag))names.push('#'+tag)
 return names
}
