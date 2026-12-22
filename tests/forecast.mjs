import assert from 'node:assert/strict'
import {forecast} from '../lib/forecast.mjs'
const now=Date.now(),H=3600000
const row=(i,h=0.5)=>({title:'Cricket #LahoreCup '+i,d:now-h*H,u:'https://example.org/'+i,platform:i%2?'News':'Instagram',author:'writer'+i})
const rows=[row(1),row(2),row(3)]
assert.equal(forecast(rows,{},now)[0].n,3)
assert.equal(forecast(rows.map(x=>({...x,author:'single'})),{},now).length,0)
assert.equal(forecast([...rows,row(5,4),row(6,5),row(7,4)],{},now).length,0)
assert.equal(forecast([row(1),row(2),{...row(3),pending:true},row(4,7),row(5,-1),{...row(6),title:row(1).title}],{},now).length,0)
assert.equal(forecast([row(1,2),row(2,2),row(3,2)],{},now).length,0)
assert.equal(forecast(rows,{news:{groups:[{label:'Cricket',google:true}]}},now)[0].badges.includes('Google Trends'),true)
assert.deepEqual(forecast(rows.map((x,i)=>({...x,platform:i?'X posts':'X'})),{},now)[0].platforms,['X'])
