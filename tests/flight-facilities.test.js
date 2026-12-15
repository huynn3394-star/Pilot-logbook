import test from 'node:test';
import assert from 'node:assert/strict';
import {matchFlightFacilities,createFlightFacilities} from '../lib/flight-facilities.js';
import {renderFlightFacilities} from '../public/ui/wader-v5.js';
const out='2026-12-16T01:00:00Z',inside='2026-12-16T02:15:00Z',q={flight:'VN112',dep:'VVTS',dest:'VVDN',out:Date.parse(out),in:Date.parse(inside)};
const row={flight:{iata:'VN0112'},departure:{icao:'VVTS',scheduled:out,gate:'12',terminal:'3',stand:'99'},arrival:{icao:'VVDN',scheduled:inside,gate:'4',terminal:'1'}};
test('matches correct flight, time and route; never infers stand',()=>{
 const result=matchFlightFacilities([row],q);assert.equal(result.status,'matched');assert.equal(result.departure.gate,'12');assert.equal(result.departure.stand,null);assert.equal(result.arrival.terminal,'1');
 assert.equal(matchFlightFacilities([row,row],q).status,'ambiguous');
 assert.equal(matchFlightFacilities([{...row,arrival:{...row.arrival,icao:'VVNB'}}],q).status,'not_found');
 assert.equal(matchFlightFacilities([{...row,departure:{...row.departure,scheduled:'2026-12-15T01:00:00Z'}}],q).status,'not_found');
});
test('missing key never calls provider',async()=>{
 const service=createFlightFacilities({apiKey:'',now:()=>q.out,fetchImpl:()=>{throw Error('unexpected')}});
 assert.equal((await service.get({flight:'HVN112',dep:q.dep,dest:q.dest,out,in:inside})).status,'not_configured');
});
test('both ends rendered even before data is available',()=>{
 const html=renderFlightFacilities({id:'x',flightNo:'HVN112',dep:'SGN',dest:'DAD',scheduled:{out,in:inside}},'uid:x');
 assert.match(html,/data-facility="departure-stand"/);assert.match(html,/data-facility="arrival-gate"/);assert.match(html,/Nhập \/ sửa thủ công/);
});
