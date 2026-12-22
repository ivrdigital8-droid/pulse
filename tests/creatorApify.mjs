import assert from 'node:assert/strict'
import {normalize,refreshMeta} from '../lib/apify.mjs'
const now=Date.now(), H=3600000
const ig={shortCode:'AbCd345',ownerUsername:'test',url:'https://www.instagram.com/p/AbCd345/?tracking=1',timestamp:new Date(now-H).toISOString(),caption:'#Pakistan post',likesCount:11,commentsCount:1,type:'Video'}
const fb={postId:'1234567',pageName:'test',url:'https://www.facebook.com/reel/1234567/',timestamp:Math.floor((now-H)/1000),text:'Post',isVideo:true,likes:5}
assert.equal(normalize(ig,now).total,12)
assert.equal(normalize(fb,now).platform,'Facebook')
assert.equal(normalize({...fb,url:'https://evil.example/x'},now),undefined)
assert.equal(normalize({...fb,timestamp:1},now),undefined)
const d={}
global.fetch=async u=>Response.json(u.includes('/actor-runs/')?{data:{status:'SUCCEEDED',defaultDatasetId:'example'}}:[ig,ig,fb])
const run=now=>refreshMeta({get:async (k,v)=>d[k]??v,put:async(k,v)=>d[k]=v,token:'fake',ids:['fake'],now})
assert.equal((await run(now)).rows.length,2)
ig.likesCount+=20
assert.ok((await run(now+H)).rows.find(x=>x.platform==='Instagram').rising)
const img='https://scontent.example.fbcdn.net/thumbnail.jpg'
const stream='https://video.example.fbcdn.net/clip.mp4'
assert.equal(normalize({...ig,displayUrl:'https://i.cdninstagram.com/a.jpg'},now).poster,'https://i.cdninstagram.com/a.jpg')
assert.equal(normalize({...ig,videoUrl:'https://evil.example/clip.mp4'},now).stream,undefined)
const clip=normalize({...fb,media:[{thumbnail:img,videoDeliveryLegacyFields:{browser_native_sd_url:stream}}]},now)
assert.equal(clip.poster,img)
assert.equal(clip.stream,stream)
