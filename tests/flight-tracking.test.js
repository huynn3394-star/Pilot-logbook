import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFlightTracking} from '../lib/flight-tracking.js';
import {renderFlightTracking} from '../public/ui/wader-v5.js';
const aircraft={flight:'HVN133 ',r:'VN-A123',t:'A321',hex:'888123',seen:4,seen_pos:3,lat:16.1,lon:108.2,alt_baro:1000,gs:120,track:180};
test('keyless callsign lookup shares cache and quota across aliases',async()=>{
 let calls=0,now=Date.UTC(2026,11,14,0);
 const service=createFlightTracking({now:()=>now,limit:1,fetchImpl:async url=>{calls++;assert.equal(url,'https://api.adsb.lol/v2/callsign/HVN133');return Response.json({ac:[aircraft]});}});
 const a=await service.get('VN 133');assert.equal(a.status,'candidate');assert.equal(a.aircraft.lat,16.1);
 assert.equal((await service.get('HVN133')).cached,true);assert.equal(calls,1);
 assert.equal((await service.get('VN134')).status,'limit');assert.equal((await service.get('https://evil.test')).status,'unsupported');
});
test('old or ambiguous tracks cannot be represented as new confirmed positions',async()=>{
 const service=createFlightTracking({fetchImpl:async()=>Response.json({ac:[{...aircraft,seen_pos:400}]})});
 assert.equal((await service.get('VN133')).aircraft.lat,null);
 const ambiguous=createFlightTracking({fetchImpl:async()=>Response.json({ac:[aircraft,aircraft]})});
 assert.equal((await ambiguous.get('VN133')).status,'ambiguous');
 const old=createFlightTracking({fetchImpl:async()=>Response.json({ac:[{...aircraft,seen:900}]})});
 assert.equal((await old.get('VN133')).status,'not_found');
});
test('429 stops queries rather than switching to paid sources',async()=>{
 let calls=0;const service=createFlightTracking({fetchImpl:async()=>{calls++;return new Response('',{status:429,headers:{'Retry-After':'3600'}});}});
 assert.equal((await service.get('VN133')).status,'limit');assert.equal((await service.get('VN134')).status,'limit');assert.equal(calls,1);
});
test('tracking is opt-in and only links to known boards',()=>{
 const html=renderFlightTracking({flightNo:'VN133',dep:'DAD',dest:'SGN',reg:'<script>'});
 assert.match(html,/Flight Tracking/);assert.match(html,/danangairport\.vn/);assert.match(html,/tia\.vietnamairport\.vn/);assert.doesNotMatch(html,/<script>/);
 assert.equal(renderFlightTracking({flightNo:'XX12'}),'');
});
