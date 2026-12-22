import test from 'node:test';
import assert from 'node:assert/strict';
import {weatherProductState,weatherProductMetadata} from '../public/workspace/weather-watch-ui.js';
const now=Date.parse('2026-10-25T10:15:00Z');
const report={station:'VVTS',provider:'fixture',fetchedAt:'2026-10-25T10:01:00Z',metar:'METAR VVTS 251000Z 00000KT CAVOK=',taf:'TAF VVTS 250800Z 2509/2609 00000KT CAVOK=',sources:{metar:'https://aviationweather.gov/api/data/metar?ids=VVTS&format=raw',taf:'https://aviationweather.gov/api/data/taf?ids=VVTS&format=raw'},productFetchedAt:{metar:'2026-10-25T10:01:00Z',taf:'2026-10-25T08:05:00Z'}};
test('Weather presentation distinguishes publication freshness from failed retrieval and offline',()=>{
 assert.equal(weatherProductState(report,'metar',{now}).saved,false);
 for(const options of [{offline:true},{error:'Timeout' }]){const state=weatherProductState(report,'metar',{now,...options});assert.equal(state.due,false);assert.equal(state.saved,true);}
 assert.equal(weatherProductState({...report,staleProducts:{taf:true}},'metar',{now}).saved,false);
 assert.equal(weatherProductState({...report,staleProducts:{taf:true}},'taf',{now}).saved,true);
 assert.equal(weatherProductState({},'metar',{now,offline:true}).saved,false);
});
test('Each bulletin shows its own original receipt, issue and TAF validity, without guessing dates',()=>{
 const before=JSON.stringify(report),metar=weatherProductMetadata(report,'metar',{now}),taf=weatherProductMetadata(report,'taf',{now});
 assert.equal(metar.issued,'2026-10-25 10:00 UTC');assert.equal(metar.received,'2026-10-25 10:01 UTC');assert.equal(taf.received,'2026-10-25 08:05 UTC');assert.equal(taf.validFrom,'2026-10-25 09:00 UTC');assert.equal(taf.validTo,'2026-10-26 09:00 UTC');assert.equal(metar.source,report.sources.metar);assert.equal(JSON.stringify(report),before);
 assert.equal(weatherProductMetadata({...report,sources:{metar:'javascript:alert(1)'}},'metar',{now}).source,null);
 assert(weatherProductMetadata(report,'taf',{now:Date.parse('2026-10-26T09:00:00Z')}).flags.includes('HẾT HIỆU LỰC'));
});

import {weatherCompactStatus,weatherRelativeAge} from '../public/workspace/weather-report.js';
test('relative age per product, green/orange driven by issue and validity, not retrieval time',()=>{const t=Date.parse('2026-10-25T10:31:00Z');assert.equal(weatherRelativeAge('2026-10-25T08:05:00Z',t),'2g 26p');assert.equal(weatherRelativeAge('2026-10-25T10:32:00Z',t),'—');const recent={...report,productFetchedAt:{...report.productFetchedAt,metar:'2026-10-25T10:30:00Z'}};assert.deepEqual(weatherCompactStatus(recent,'metar',{now:t}),{tone:'orange',age:'1p',label:'Chờ kỳ mới'});assert.equal(weatherCompactStatus(report,'metar',{now}).tone,'green');assert.deepEqual(weatherCompactStatus(report,'taf',{now:t}),{tone:'green',age:'2g 26p',label:'Còn hiệu lực'});assert.equal(weatherCompactStatus(report,'taf',{now:Date.parse('2026-10-25T08:59:00Z')}).tone,'orange');assert.equal(weatherCompactStatus(report,'taf',{now:Date.parse('2026-10-26T09:00:00Z')}).label,'Hết hiệu lực');assert.equal(weatherCompactStatus(report,'taf',{now:t,offline:true}).tone,'orange');assert.equal(weatherCompactStatus(report,'taf',{now:Date.parse('2026-10-25T15:00:00Z')}).tone,'green');});
