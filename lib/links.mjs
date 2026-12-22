export function identify(raw){
 try{
 const url=new URL(raw),h=url.hostname.replace(/^(www|m|mobile|music)\./,''),p=url.pathname
 if(!/^https?:$/.test(url.protocol))return
 const make=(platform,id,u)=>({platform,id,u,key:platform+':'+id})
 let m
 if(['youtube.com','youtube-nocookie.com','youtu.be'].includes(h)){
 const id=h==='youtu.be'?p.split('/')[1]:p==='/watch'?url.searchParams.get('v'):p.match(/^\/(?:embed|live|shorts)\/([\w-]+)/)?.[1]
 if(/^[\w-]{11}$/.test(id||''))return make('YouTube',id,'https://www.youtube.com/watch?v='+id)
 }
 if(['x.com','twitter.com'].includes(h)&&(m=p.match(/^\/(?:\w+|i\/web)\/status\/(\d{6,21})(?:\/|$)/)))return make('X',m[1],'https://x.com/i/status/'+m[1])
 if(h==='instagram.com'&&(m=p.match(/^\/(?:[\w.]+\/)?(p|reel|tv)\/([\w-]{5,24})(?:\/|$)/)))return make('Instagram',m[2],'https://www.instagram.com/'+m[1]+'/'+m[2]+'/')
 if(h==='tiktok.com'&&(m=p.match(/^\/@([\w.]+)\/video\/(\d{10,22})/)))return make('TikTok',m[2],'https://www.tiktok.com/@'+m[1]+'/video/'+m[2])
 if(['threads.net','threads.com'].includes(h)&&(m=p.match(/^\/@([\w.]+)\/post\/([\w-]{5,32})(?:\/|$)/)))return make('Threads',m[2],'https://www.threads.com/@'+m[1]+'/post/'+m[2])
 if(h==='bsky.app'&&(m=p.match(/^\/profile\/([a-zA-Z0-9.:-]+)\/post\/([a-z0-9]{8,32})$/)))return make('Bluesky',m[1]+'/'+m[2],'https://bsky.app'+p)
 if(h==='mastodon.social'&&(m=p.match(/^\/@[\w.]+\/(\d+)$/)))return make('Mastodon',m[1],'https://mastodon.social'+p)
 if(['dailymotion.com','dai.ly'].includes(h)&&(m=p.match(h==='dai.ly'?/^\/(x[a-z0-9]+)/:/^\/video\/(x[a-z0-9]+)/)))return make('Dailymotion',m[1],'https://www.dailymotion.com/video/'+m[1])
 if(h==='facebook.com'){
 if((m=p.match(/^\/share\/([rv])\/([\w-]{5,64})(?:\/|$)/)))return make('Facebook','share-'+m[2],'https://www.facebook.com/share/'+m[1]+'/'+m[2]+'/')
 const id=url.searchParams.get('v')
 if(p.startsWith('/watch')&&/^\d{5,25}$/.test(id||''))return make('Facebook',id,'https://www.facebook.com/watch/?v='+id)
 if((m=p.match(/^\/((?:[\w.]+\/(?:posts|videos)|reel)\/([\w-]{5,120}))(?:\/|$)/)))return make('Facebook',m[2],'https://www.facebook.com/'+m[1])
 }
 }catch{}
}
export function extractLinks(text){
 const out=new Map()
 for(const raw of text.replace(/&amp;/g,'&').replace(/&quot;|&lt;|&gt;|&#39;/g,' ').match(/https?:\/\/[^\s"'<>]+/gi)||[]){
 const x=identify(raw.replace(/[.,;!)\]]+$/,''))
 if(x)out.set(x.key,x)
 if(out.size===10)break
 }
 return [...out.values()]
}
