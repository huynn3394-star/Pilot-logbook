import test from 'node:test';
import assert from 'node:assert/strict';
import {homeSummary,renderHome} from '../public/ui/home.js';
const now=new Date('2026-12-21T08:00:00Z');
test('Home uses UTC, separates planned from confirmed and never changes records',()=>{
 const state={settings:{name:'<Pilot>'},duties:[],flights:[{id:'a',date:'2026-12-21',flightNo:'VN1',scheduled:{out:'2026-12-21T06:00:00Z',in:'2026-12-21T07:00:00Z'}},{id:'b',date:'2026-12-21',flightNo:'VN2',scheduled:{out:'2026-12-21T10:00:00Z',in:'2026-12-21T12:00:00Z'}},{id:'c',date:'2026-12-22',flightNo:'VN3',scheduled:{out:'2026-12-22T01:00:00Z'}}]};
 const before=JSON.stringify(state),m=homeSummary(state,now);
 assert.equal(m.day,'2026-12-21');assert.equal(m.today.length,2);assert.equal(m.next.id,'b');assert.deepEqual(m.pending.map(x=>x.id),['a']);assert.equal(m.month.block,0);const h=renderHome(state,{now,online:false});assert(h.includes('&lt;Pilot&gt;'));assert(h.includes('Ngoại tuyến'));assert(h.includes('data-id="b"'));assert.equal(JSON.stringify(state),before);
});
test('Empty Home does not manufacture a flight or weather report',()=>{
 const h=renderHome({settings:{},flights:[],duties:[]},{now});assert(h.includes('Chưa có chuyến bay'));assert(!h.includes('data-id='));assert(h.includes('data-tab="weather"'));
});
