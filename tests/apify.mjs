import assert from 'node:assert/strict'
import {updateApifyTrends,shape,gap} from '../lib/apifyTrends.mjs'
const now=Date.UTC(2026,11,22),day=86400000
const ig=[
 {inputUrl:'https://www.instagram.com/explore/tags/lahore',url:'https://www.instagram.com/p/AAA/',caption:'Old  city\nfood',hashtags:['Lahore','Food','viral'],likesCount:50,commentsCount:5,videoPlayCount:900,timestamp:new Date(now-2*day).toISOString(),ownerUsername:'a'},
 {inputUrl:'https://www.instagram.com/explore/tags/karachi',url:'https://www.instagram.com/p/BBB/',caption:'Sea view',hashtags:['food','viral'],likesCount:9000,commentsCount:10,timestamp:new Date(now-90*day).toISOString(),ownerUsername:'b'},
 {inputUrl:'https://www.instagram.com/explore/tags/karachi',url:'https://www.instagram.com/p/BBB/',timestamp:new Date(now-90*day).toISOString()},
 {url:'https://example.org/p/CCC/',timestamp:new Date(now).toISOString()},
 {url:'https://www.instagram.com/p/DDD/',timestamp:new Date(now+day).toISOString()}
]
const fb=[
 {hashtag:'lahore',permalink_url:'https://www.facebook.com/reel/1/',play_count:10,video_owner:{name:'Small',is_verified:false}},
 {hashtag:'lahore',permalink_url:'https://www.facebook.com/C42.lahore/videos/2/',play_count:500,video_owner:{name:'City42',is_verified:true}},
 {hashtag:'lahore',permalink_url:'javascript:alert(1)',play_count:900}
]
const made=shape(ig,fb,now)
assert.deepEqual(made.rows.map(x=>x.u.split('/').at(-2)),['AAA','BBB','2','1'])
assert.equal(made.rows[0].title,'Old city food')
assert.equal(made.rows[0].recent,true)
assert.equal(made.rows[2].verified,true)
assert.deepEqual(made.tags.map(g=>g.term),['#food','#viral'])
assert.equal(shape(null,undefined,now).rows.length,0)

let slot=-Infinity,calls=[],status='RUNNING',fail=0
const store={}
const db={prepare:sql=>({bind:(at,before)=>({run:()=>({meta:{changes:slot<before?(slot=at,1):0}})}),run:()=>{if(sql.startsWith('UPDATE'))slot=0}})}
const get=async(k,def=null)=>store[k]??def,put=async(k,v)=>{store[k]=v}
global.fetch=async(url,init)=>{
 calls.push((init.method||'GET')+' '+url.split('/v2/')[1].split('?')[0])
 assert.equal(init.headers.Authorization,'Bearer mock')
 if(fail)return new Response('',{status:fail})
 if(url.includes('/acts/')){const n=url.includes('instagram')?'i':'f';return Response.json({data:{id:'run'+n,defaultDatasetId:'set'+n}})}
 if(url.includes('/actor-runs/'))return Response.json({data:{status:url.endsWith('runf')&&status==='SUCCEEDED'?'FAILED':status}})
 return Response.json(url.includes('seti')?ig:fb)
}
assert.deepEqual(await updateApifyTrends(db,get,put,'',now),{})
assert.equal(calls.length,0)
fail=401
assert.equal((await updateApifyTrends(db,get,put,'mock',now)).error,'Apify rejected the token')
fail=0;calls=[]
assert.equal((await updateApifyTrends(db,get,put,'mock',now)).pending,true)
assert.equal(calls.filter(c=>c.startsWith('POST acts/')).length,2)
assert.equal((await updateApifyTrends(db,get,put,'mock',now+60000)).pending,true)
status='SUCCEEDED'
const done=await updateApifyTrends(db,get,put,'mock',now+120000)
assert.equal(done.pending,undefined)
assert.deepEqual(done.failed,['Facebook'])
assert.equal(done.rows.length,2)
assert.equal(store.apifyRuns,null)
calls=[]
assert.equal((await updateApifyTrends(db,get,put,'mock',now+gap-1)).wait,true)
assert.equal(calls.length,0)
status='RUNNING'
assert.equal((await updateApifyTrends(db,get,put,'mock',now+gap+1)).pending,true)
const late=await updateApifyTrends(db,get,put,'mock',now+gap+16*60000)
assert.equal(late.error,'Apify runs timed out')
assert.equal(late.rows.length,2)
console.log('Apify trend checks passed')
