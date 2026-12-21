import test from 'node:test';import assert from 'node:assert/strict';import {AirportVariationService} from '../lib/airport-variation.js';import {normalizeAirportVariation,resolveRunwayHeading} from '../public/workspace/airport-review.js';
const now=Date.parse('2026-12-22T00:00:00Z'),airport={station:'TEST',latitude:10,longitude:106},response={model:'wmm2025',result:[{latitude:10,longitude:106,date:2026+355/365,declination:-1.2,declination_uncertainty:0.5}]};
test('optional NOAA adapter validates model/location/date, caches result, and keeps API key server-side',async()=>{
 let calls=0;const s=new AirportVariationService({key:'fixture-key',now:()=>now,fetchImpl:async url=>{calls++;assert.equal(url.host,'www.ngdc.noaa.gov');assert.equal(url.searchParams.get('model'),'WMM');assert.equal(url.searchParams.get('key'),'fixture-key');return {ok:true,json:async()=>response};}});
 const value=await s.get(airport);assert.equal(value.degrees,-1.2);assert.equal(value.kind,'wmm');assert(!JSON.stringify(value).includes('fixture-key'));assert.deepEqual(await s.get(airport),value);assert.equal(calls,1);
 assert(Math.abs(resolveRunwayHeading({leIdent:'25'},'le',value,now).heading-248.8)<1e-9);
 assert.equal(normalizeAirportVariation(value,now+31*86400000),null);
});
test('WMM disabled, out-of-epoch, polar, missing or mismatched results never guess',async()=>{
 const disabled=new AirportVariationService({key:'',now:()=>now,fetchImpl:()=>{throw Error('unexpected');}});assert.equal(await disabled.get(airport),null);
 let calls=0;const s=new AirportVariationService({key:'fixture',now:()=>now,fetchImpl:async()=>{calls++;return {ok:true,json:async()=>({...response,model:'WMM2020'})};}});assert.equal(await s.get({...airport,latitude:70}),null);assert.equal(calls,0);assert.equal(await s.get(airport),null);assert.equal(await s.get(airport),null);assert.equal(calls,1);
});