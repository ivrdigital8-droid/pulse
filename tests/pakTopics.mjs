import {parseTags,topicsFor,defaults} from '../lib/pakTopics.mjs'
import assert from 'node:assert/strict'
assert.deepEqual(parseTags('#Lahore,lahore، #پاکستان'),['lahore','پاکستان'])
assert.equal(parseTags('a1 a2 a3 a4 a5 a6 a7'),undefined)
assert.equal(parseTags('https://example.com'),undefined)
assert.deepEqual(topicsFor({title:'لاہور حلوہ',terms:[]},defaults),['Lahore','Food'])
assert.deepEqual(topicsFor({title:'#islamabad',terms:['#islamabad']},defaults),['Islamabad'])
assert.deepEqual(topicsFor({title:'#multan',terms:['#multan']},['multan']),['#multan'])
assert.deepEqual(topicsFor({title:'Lahore',pending:true},defaults),[])
