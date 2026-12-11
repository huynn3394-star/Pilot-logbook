import test from 'node:test';import assert from 'node:assert/strict';
import {AviationWeatherProvider,PriorityWeatherProvider,WeatherService} from '../lib/weather.js';
import {weatherBatchResponse} from '../lib/weather-batch.js';
import {createWeatherWatch} from '../public/workspace/weather-watch.js';
const now=()=>new Date('2026-12-11T05:15:00Z'),metar=s=>'METAR '+s+' 110500Z 22015KT 9999=',taf=s=>'TAF '+s+' 110400Z 1106/1206 22010KT 9999=';
test('NOAA coalesces stations into two requests and preserves raw text',async()=>{
 const calls=[],p=new AviationWeatherProvider({now,fetchImpl:async url=>{calls.push(url);const u=new URL(url),ids=u.searchParams.get('ids').split(','),m=u.pathname.endsWith('/metar');return new Response(JSON.stringify(ids.map(icaoId=>({icaoId,[m?'rawOb':'rawTAF']:m?metar(icaoId):taf(icaoId)}))));}});
 const [a,b]=await Promise.all(['VVTS','VVNB'].map(s=>p.fetch(s,{poll:true})));
 assert.equal(calls.length,2);assert.equal(a.metar,metar('VVTS'));assert.equal(b.taf,taf('VVNB'));
});
test('both sources run concurrently with primary winning equal issue',async()=>{
 let release;const gate=new Promise(r=>release=r);let started=false;
 const p=new PriorityWeatherProvider({now,primary:{name:'P',fetch:async()=>{await gate;return {metar:metar('VVTS')};}},fallback:{name:'F',fetch:async()=>{started=true;return {metar:metar('VVTS').replace('22015','22020')};}}});
 const task=p.fetch('VVTS');await Promise.resolve();assert.equal(started,true);release();assert.equal((await task).metar,metar('VVTS'));
});
test('delta polls share server cache and still check fresh reports each minute',async()=>{
 let time=now().getTime(),calls=0,raw=metar('VVTS');const service=new WeatherService({name:'fixture',fetch:async()=>{calls++;return {metar:raw,taf:null,sources:{metar:'https://aviationweather.gov/api/data/metar?ids=VVTS&format=raw'}};}},60000,{now:()=>new Date(time)});
 const query=new URLSearchParams({stations:'VVTS'}),a=await weatherBatchResponse(service,query);
 query.set('known','VVTS:'+a.versions.VVTS);const b=await weatherBatchResponse(service,query);assert.equal(calls,1);assert.deepEqual(b.unchanged,['VVTS']);assert.deepEqual(b.reports,{});
 time+=60000;raw='SPECI VVTS 110516Z 22025KT 9999=';const c=await weatherBatchResponse(service,query);assert.equal(calls,2);assert.equal(c.reports.VVTS.metar,raw);
});
test('adaptive watch uses one request, retains unchanged data and schedules next minute',async()=>{
 let time=now().getTime(),calls=0,writes=0;const service=new WeatherService({name:'fixture',fetch:async s=>({metar:metar(s),taf:taf(s),sources:{metar:'https://aviationweather.gov/api/data/metar?ids='+s+'&format=raw',taf:'https://aviationweather.gov/api/data/taf?ids='+s+'&format=raw'}})},60000,{now:()=>new Date(time)});
 const watch=createWeatherWatch({adaptive:true,airports:['VVTS','VVNB'],now:()=>new Date(time),readCache:async()=>null,writeCache:async()=>{writes++;},fetchImpl:async url=>{calls++;return {ok:true,json:()=>weatherBatchResponse(service,new URL(url,'https://qa.test').searchParams)};}});
 await watch.refresh();assert.equal(calls,1);assert.equal(watch.nextRefreshAt(),time+60000);assert.equal(writes,1);time+=60000;await watch.refresh();assert.equal(calls,2);assert.equal(writes,1);assert.equal(watch.snapshot().reports.VVNB.metar,metar('VVNB'));watch.dispose();
});

test('failed provider refresh stays stale for subsequent devices within the polling interval',async()=>{
 let time=now().getTime(),fail=false;
 const service=new WeatherService({name:'fixture',fetch:async()=>{if(fail)throw Error('unavailable');return {metar:metar('VVTS'),taf:null,sources:{metar:'https://aviationweather.gov/api/data/metar?ids=VVTS&format=raw'}};}},60000,{now:()=>new Date(time)});
 await service.get('VVTS',{poll:true});time+=60000;fail=true;
 assert.equal((await service.get('VVTS',{poll:true})).stale,true);
 assert.equal((await service.get('VVTS',{poll:true})).stale,true);
});
