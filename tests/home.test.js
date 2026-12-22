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

test('Home excludes started flights from next flight and marks partial Actual for review',()=>{
 const state={settings:{},duties:[],flights:[{id:'started',date:'2026-12-21',scheduled:{out:'2026-12-21T09:00:00Z'},actual:{off:'2026-12-21T07:55:00Z'}},{id:'next',date:'2026-12-21',scheduled:{out:'2026-12-21T23:00:00Z',in:'2026-12-22T01:00:00Z'}}]};
 const m=homeSummary(state,now);assert.equal(m.next.id,'next');assert.deepEqual(m.pending.map(f=>f.id),['started']);assert.match(renderHome(state,{now}),/01:00 · 12-22/);
});

test('Home explicitly marks sample workspace and links to pending section',()=>{
 const h=renderHome({demo:true,settings:{},flights:[],duties:[]},{now});assert.match(h,/Kho khách đang có dữ liệu mẫu/);assert.match(h,/data-action="fresh"/);assert.match(h,/aria-controls="home-pending-list"/);assert.match(h,/id="home-pending-list"/);
 assert(!renderHome({settings:{},flights:[],duties:[]},{now}).includes('Kho khách đang có dữ liệu mẫu'));
});

test('Home UTC day rollover and tomorrow label update with the clock without changing data',()=>{
 const state={settings:{},flights:[{id:'next',date:'2026-12-22',scheduled:{out:'2026-12-22T01:00:00Z',in:'2026-12-22T03:00:00Z'}}],duties:[]},before=JSON.stringify(state);
 assert.match(renderHome(state,{now:new Date('2026-12-21T23:59:00Z')}),/Ngày mai/);
 const next=renderHome(state,{now:new Date('2026-12-22T00:01:00Z')});assert.match(next,/data-home-day="2026-12-22"/);assert.match(next,/Hôm nay/);
 const overdue=homeSummary(state,new Date('2026-12-22T04:00:00Z'));assert.equal(overdue.next,null);assert.equal(overdue.pending[0].id,'next');assert.equal(JSON.stringify(state),before);
});
