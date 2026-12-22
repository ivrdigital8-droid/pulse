import assert from 'node:assert/strict'
import {cleanPosts,halves,compare,publishers} from '../lib/publishers.mjs'
const now=Date.now(),day=86400000
const post={timestamp:now,postId:'12345',text:'Example',url:'https://www.facebook.com/reel/12345',pageName:'GeoEnglish'}
const rows=cleanPosts('Facebook',[post,post,{...post,postId:'12346',text:''},{...post,postId:'12347',timestamp:now-8*day},{...post,postId:'23456',url:'https://www.instagram.com/p/23456/'}],now)
assert.equal(rows.length,1)
const sample=halves(['a','b'].flatMap(page=>[5,4,3,2,1].map(d=>({page,d}))))
assert.equal(sample.length,8)
assert.ok(!sample.some(x=>x.d===3))
assert.equal(compare(sample,[{title:'story',ids:[0,1,4,2]}])[0].rising,true)
assert.equal(compare(sample,[{title:'story',ids:[0,1,1]}])[0].rising,false)
assert.equal(compare(sample,[{title:'story',ids:[0,6]}])[0].rising,false)
assert.deepEqual(await publishers({get:async()=>({at:now})}),{Instagram:'Cached',Facebook:'Cached'})
import {publisherDigest} from '../lib/publishers.mjs'
const cards={Facebook:{topics:[{rising:true,title:'A story',after:2,before:0,pages:2,posts:[{newer:true,id:'1',u:'https://www.facebook.com/reel/12345'}]}]}}
const msg=publisherDigest(cards,{Facebook:'Ready'},{},now)
assert.ok(msg.text.includes('A story'))
assert.equal(publisherDigest(cards,{Facebook:'Ready'},msg.sent,now+5000).text,'')
assert.equal(publisherDigest(cards,{Facebook:'Cached'},{},now).text,'')
