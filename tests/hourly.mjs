import assert from 'node:assert/strict'
import {evaluate,hourly} from '../lib/hourly.mjs'
const H=3600000,now=H*100
const old={key:'X:12345678',id:'12345678',u:'https://x.com/i/status/12345678',platform:'X',title:'sample',pk:false,total:40,d:now-2*H,fetched:now-H}
assert.equal(evaluate({...old,total:50},old,now).event,'Rising interactions')
assert.equal(evaluate({...old,total:49},old,now).event,null)
assert.equal(evaluate({...old,pk:true},old,now).event,'New Pakistan restriction')
assert.equal(evaluate({...old,pk:true},{...old,pk:true},now).event,null)
assert.equal(evaluate({...old,rank:2},{...old,rank:7},now,true).event,'Pakistan chart rise')
const db={snapshotX:[old]}
let hits=0
global.fetch=async u=>{hits++;return Response.json(u.includes('search')?{data:[]}:{data:[{id:old.id,withheld:{country_codes:['PK']},public_metrics:{like_count:43}}]})}
const run=()=>hourly(async(k,v)=>db[k]??v,async(k,v)=>db[k]=v,{HourlyX:'mock'},now,{})
assert.equal((await run()).pending.length,1)
assert.equal((await run()).pending.length,1)
assert.equal(hits,2)
assert.equal(db.snapshotX[0].pk,true)
console.log('Hourly checks passed')
