import assert from 'node:assert/strict'
import {analyzeMedia,mediaWatch,scanMedia,eligible,limit} from '../lib/mediaAI.mjs'
const now=Date.now(),x={key:'a',platform:'Bluesky',u:'https://bsky.app/example',rising:true,delta:10,minutes:32}
const v={rows:[x]},sent={}
const real=fetch
global.fetch=async(u,init)=>{
 assert.equal(init.headers['x-goog-api-key'],'mock')
 assert.equal(JSON.parse(init.body).contents[0].parts[0].inlineData.data,'AQID')
 return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({category:'threats',channel:'audio',second:6,summary:'Potential threat'})}]}}]})
}
const response=await analyzeMedia('mock','video/mp4',new Uint8Array([1,2,3]))
assert.equal(response.channel,'audio')
const get=async()=>({a:response})
const run=(v,h={})=>mediaWatch(v,h,sent,now,get,null,null,'https://example.org')
assert.equal((await run(v)).keys.length,1)
assert.equal((await run(v,{a:'hide'})).keys.length,0)
assert.equal((await run({rows:[{...x,rising:false}]})).keys.length,0)
sent['media:a']=now
assert.equal((await run(v)).keys.length,0)
assert.equal(eligible({...x,bytes:limit+1}),false)
global.fetch=async()=>new Response(null,{status:429})
assert.match((await scanMedia(new Request('https://example.org',{method:'POST',headers:{'content-type':'audio/mpeg'},body:new Uint8Array([1])}),'mock',x)).error,/quota/)
global.fetch=real
console.log('Mocked media, quota, rise, suppression and cooldown tests passed')
