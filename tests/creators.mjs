import assert from 'node:assert/strict'
import {identify} from '../lib/links.mjs'
import {fromBlue,geo,networkEvidence,creatorDigest,discover,checkVideo} from '../lib/creators.mjs'
const now=Date.now(),H=3600000
for(const url of ['https://www.instagram.com/reel/abcDEF123/?igsh=aa','https://threads.net/@some.user/post/abcDEF','https://www.facebook.com/share/r/12345Abcd/','https://twitter.com/test/status/12345678/video/1','https://bsky.app/profile/did:plc:xyz/post/12345678','https://dai.ly/x123456'])assert.equal(identify(identify(url).u).key,identify(url).key)
assert(!identify('https://www.facebook.com.bad.example/reel/123456789'))
assert(!identify('https://www.instagram.com/test/'))
assert(!geo(['allow']).pk)
assert(geo(['allow','IN']).pk)
assert(geo(['deny','pk']).pk)
assert(!geo(['deny','us']).pk)
assert(!geo(null).checked)
const url='https://www.instagram.com/reel/abcDEF123/'
const row={measurement_start_time:new Date(now-1000).toISOString(),input:url,probe_cc:'PK',probe_asn:'AS12',test_name:'web_connectivity',measurement_uid:'a',confirmed:true}
assert(networkEvidence(row,url,now,H).confirmed)
for(const extra of [{probe_cc:'IN'},{failure:true},{input:url+'a'},{input:'https://www.instagram.com/'},{measurement_start_time:new Date(now-2*H).toISOString()}])assert(!networkEvidence({...row,...extra},url,now,H))
assert(!networkEvidence({...row,confirmed:false,anomaly:true},url,now,H).confirmed)
const p={uri:'at://did:plc:xyz/app.bsky.feed.post/12345678',author:{handle:'creator.bsky.social',did:'did:plc:xyz'},record:{text:'Karachi rain',createdAt:new Date(now-300000).toISOString()},embed:{$type:'app.bsky.embed.video#view',playlist:'test'},likeCount:14}
const clip=fromBlue({posts:[p]})[0]
assert.equal(clip.total,14)
for(const extra of [{author:{...p.author,handle:'dailynews.bsky.social'}},{embed:{}},{record:{...p.record,text:'Breaking News'}},{labels:[{val:'porn'}]}])assert.equal(fromBlue({posts:[{...p,...extra}]}).length,0)
const original=global.fetch
global.fetch=async u=>Response.json(u.includes('ooni')?{results:[row]}:u.includes('api.bsky')?{posts:[p]}:u.includes('mastodon')?[]:{list:[]})
const a=await discover({},now,{},[])
assert.equal(a.rows.length,1)
assert(a.rows[0].rising)
assert(!creatorDigest(a.rows,{},now).text)
const b=await discover({},now+H,a,[{input:clip.u,d:now,confirmed:true,network:'AS12'}])
assert(!b.rows[0].rising)
p.likeCount=21
const c=await discover({},now+H,a,[{input:clip.u,d:now,confirmed:true,network:'AS12'}])
assert(creatorDigest(c.rows,{},now+H).text)
assert(!creatorDigest(c.rows,{['item:'+clip.key]:now},now+H).text)
assert((await checkVideo(identify(url),{},now)).test.confirmed)
global.fetch=original
console.log('Video filtering, verification, deduplication, rising signals and alert tests passed.')
