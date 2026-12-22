import assert from 'node:assert/strict'
import {updateXTrends} from '../lib/xtrends.mjs'
let timestamp=0,cache={},calls=0
const db={prepare:()=>({bind:(now,slot)=>({run:()=>({meta:{changes:timestamp<slot?(timestamp=now,1):0}})})})}
global.fetch=async()=>{calls++;return calls===3?new Response('',{status:429}):Response.json({meta:{location:{country_code:'PK'}},data:[...(calls===1?[{trend_name:'#Lahore'}]:[]),{trend_name:'کراچی',tweet_count:1500},{trend_name:'#PSL'}]})}
const run=h=>updateXTrends(db,async()=>cache,async(_,v)=>cache=v,'mock',3600000*h)
assert.equal((await run(5)).rows[0].count,null)
await run(5.5);assert.equal(calls,1)
assert.equal((await run(6)).rows[0].move,1)
assert.equal((await run(7)).error,'HTTP 429')
assert.equal(cache.rows.length,2)
