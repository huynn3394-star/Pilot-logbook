import test from 'node:test';import assert from 'node:assert/strict';import {csvRows,buildAirportIndex,AirportReviewService} from '../lib/airport-review.js';
test('CSV quotes, escaped quotes and CRLF',()=>assert.deepEqual(csvRows('id,name\r\n1,"A, ""B"""\r\n'),[{id:'1',name:'A, "B"'}]));
test('airport matching, missing values and closed runways',()=>{const i=buildAirportIndex([{id:'1',icao_code:'TEST',name:'Example',elevation_ft:'0'}],[{airport_ref:'1',closed:'0',le_ident:'01',he_ident:'19',length_ft:'10000',width_ft:''},{airport_ref:'1',closed:'1'}],[{airport_ref:'1',type:'TWR',frequency_mhz:'118.1'}]);const a=i.get('TEST');assert.equal(a.elevationFt,0);assert.equal(a.runways.length,1);assert.equal(a.runways[0].widthFt,null);assert.equal(a.frequencies[0].mhz,118.1);});
test('invalid station rejected before fetch',async()=>{const s=new AirportReviewService({fetchImpl:()=>{throw Error('unexpected fetch')}});await assert.rejects(s.get('X'),{status:400});});

import {runwayGraphic} from '../public/workspace/airport-review.js';
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
test('runway schematic shows designators, converted dimensions, and escaped labels',()=>{
 const html=runwayGraphic({ends:'07L/25R',lengthFt:12467,widthFt:148,surface:'ASPH'},escape);
 assert.match(html,/<svg\b/);assert.match(html,/>07L<\/text>/);assert.match(html,/>25R<\/text>/);assert.match(html,/>3800 m<\/text>/);assert.match(html,/>45 m · ASPH<\/figcaption>/);
 const missing=runwayGraphic({leIdent:'',heIdent:'25',ends:'25',lengthFt:null,surface:'<script>'},escape);
 assert.match(missing,/>—<\/text>/);assert.match(missing,/>25<\/text>/);assert(!missing.includes('<script>'));
});

import {parseAirportWind,windComponents,airportWindContext,readAirportNotes,writeAirportNote,airportNotesHTML} from '../public/workspace/airport-review.js';
test('METAR true wind, gust, reciprocal directions and variable wind',()=>{
 const w=parseAirportWind('METAR VVTS 110500Z 22015G25KT 9999');
 const c=windComponents(w,250),r=windComponents(w,70);
 assert.equal(c.head.toFixed(1),'13.0');assert.equal(c.cross.toFixed(1),'-7.5');assert.equal(c.gust.cross.toFixed(1),'-12.5');
 assert.equal(r.head.toFixed(1),'-13.0');assert.equal(r.cross.toFixed(1),'7.5');
 assert.equal(windComponents(w,null),null);assert.equal(windComponents(parseAirportWind('VVTS 110500Z VRB05KT'),250),null);
 assert.equal(parseAirportWind('VVTS 110500Z 22005MPS').speed.toFixed(1),'9.7');
 assert.equal(parseAirportWind('VVTS 110500Z 22015KT 180V260').range,'180V260');
 assert.equal(parseAirportWind('VVTS 110500Z 9999 RMK 22015KT'),null);
});
test('notes persist separately per station and account, with escaped display',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 writeAirportNote(storage,'uid:a','VVTS','arrival','<b>note</b>');
 assert.equal(readAirportNotes(storage,'uid:a','VVTS').arrival,'<b>note</b>');
 assert.deepEqual(readAirportNotes(storage,'uid:b','VVTS'),{});assert.deepEqual(readAirportNotes(storage,'uid:a','VVNB'),{});
 assert(!airportNotesHTML(readAirportNotes(storage,'uid:a','VVTS'),escape).includes('<b>note</b>'));
 writeAirportNote(storage,'uid:a','VVTS','arrival','');assert.deepEqual(readAirportNotes(storage,'uid:a','VVTS'),{});
});

import {runwayWindGraphic} from '../public/workspace/airport-review.js';
test('wind flow arrows point downwind on horizontal runway; no fabricated variable/missing heading',()=>{
 const r={leIdent:'07',heIdent:'25',leHeadingTrue:70,heHeadingTrue:250};
 const ctx={wind:parseAirportWind('VVTS 110500Z 22015KT')};
 const html=runwayWindGraphic(r,ctx,escape);
 assert.match(html,/l32 0/);assert.match(html,/l0 -24/);assert.match(html,/>13\.0<\/text>/);assert.match(html,/>7\.5<\/text>/);
 assert.match(html,/tailwind 13\.0 kt, crosswind 7\.5 kt from right/);
 const fallback=runwayWindGraphic({...r,leHeadingTrue:null},ctx,escape);
 assert.match(fallback,/l32 0/);assert.match(fallback,/l0 -24/);
 assert.equal(runwayWindGraphic(r,{wind:parseAirportWind('VVTS 110500Z VRB05KT')},escape),'');
 assert.equal(runwayWindGraphic({...r,leHeadingTrue:null,heHeadingTrue:null},ctx,escape),'');
});

import {AIRPORT_REVIEW_TTL_MS,airportReviewCacheState,readAirportReviewCache,saveAirportReviewCache} from '../public/workspace/airport-review.js';
test('airport snapshot reused for ten days, independent of weather refresh',async()=>{
 let now=Date.parse('2026-12-01T00:00:00Z'),calls=0;
 const csv=['id,icao_code,name,elevation_ft\n1,TEST,Example,0\n','airport_ref,closed,le_ident,he_ident\n1,0,01,19\n','airport_ref,type,frequency_mhz\n1,TWR,118.1\n'];
 const service=new AirportReviewService({now:()=>now,fetchImpl:async url=>{calls++;return {ok:true,text:async()=>csv[url.endsWith('/airports.csv')?0:url.endsWith('/runways.csv')?1:2]};}});
 const first=await service.get('TEST');assert.equal(calls,3);
 now+=AIRPORT_REVIEW_TTL_MS-1;assert.equal((await service.get('TEST')).fetchedAt,first.fetchedAt);assert.equal(calls,3);
 now++;assert.notEqual((await service.get('TEST')).fetchedAt,first.fetchedAt);assert.equal(calls,6);
});
test('persistent static cache preserves source age and expires exactly after ten days',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const now=Date.parse('2026-12-01T00:00:00Z'),data={station:'TEST',source:'https://ourairports.com/data/',fetchedAt:new Date(now).toISOString(),runways:[],frequencies:[]};
 assert.equal(saveAirportReviewCache(storage,'TEST',data,now),true);
 assert.equal(readAirportReviewCache(storage,'TEST',now+AIRPORT_REVIEW_TTL_MS-1).data.stale,false);
 assert.equal(readAirportReviewCache(storage,'TEST',now+AIRPORT_REVIEW_TTL_MS).data.stale,true);
 assert.equal(readAirportReviewCache(storage,'ABCD',now),null);
 assert.equal(saveAirportReviewCache(storage,'TEST',{...data,stale:true},now),false);
 assert.equal(airportReviewCacheState(data,'TEST',now-1),null);
});

import {airportReviewHTML} from '../public/workspace/airport-review.js';
test('runway diagram precedes wind graphic and details in separate responsive columns',()=>{
 const r={leIdent:'07',heIdent:'25',leHeadingTrue:70,heHeadingTrue:250,lengthFt:10000,widthFt:148};
 const data={station:'TEST',name:'Test',runways:[r],frequencies:[],fetchedAt:'2026-12-11T00:00:00Z'};
 const html=airportReviewHTML('TEST',{data},escape,{wind:parseAirportWind('TEST 110500Z 22015KT')});
 const left=html.indexOf('class="airport-runway-diagram"'),right=html.indexOf('class="airport-runway-wind"');
 assert(left>=0&&right>left);
 assert(html.slice(left,right).includes('viewBox="0 0 420 74"'));
 assert(html.slice(right).includes('viewBox="0 0 200 88"'));
 assert(html.slice(right).includes('Wind component'));
});

test('airport batch shares snapshot, returns each available airport and isolates missing ones',async()=>{
 let calls=0;
 const csv=['id,icao_code,name\n1,TEST,Test\n2,ABCD,Other\n','airport_ref,closed,le_ident,he_ident\n1,0,01,19\n','airport_ref,type,frequency_mhz\n2,TWR,118.1\n'];
 const service=new AirportReviewService({fetchImpl:async url=>{calls++;return {ok:true,text:async()=>csv[url.endsWith('/airports.csv')?0:url.endsWith('/runways.csv')?1:2]};}});
 const data=await service.getMany(['TEST','ABCD','NONE','TEST']);
 assert.deepEqual(Object.keys(data.reports),['TEST','ABCD']);assert.deepEqual(data.missing,['NONE']);assert.equal(calls,3);
 assert.equal(data.reports.TEST.runways.length,1);assert.equal(data.reports.ABCD.frequencies.length,1);
 await service.getMany(['ABCD']);assert.equal(calls,3);
 await assert.rejects(service.getMany(['X']),{status:400});await assert.rejects(service.getMany(Array(41).fill('TEST')),{status:400});
});

test('frequencies render in a shared grid with complete escaped labels and values',()=>{
 const data={station:'TEST',name:'Test',runways:[],frequencies:[{type:'TWR',description:'Tower',mhz:118.1},{type:'APP',description:'Approach <test>',mhz:120.3},{type:'GND',description:'Ground',mhz:121.9}],fetchedAt:'2026-12-11T00:00:00Z'};
 const html=airportReviewHTML('TEST',{data},escape,null);
 assert.equal((html.match(/class="airport-frequency-grid"/g)||[]).length,1);
 assert.equal((html.match(/class="airport-frequency-item"/g)||[]).length,3);
 assert(html.includes('APP · Approach &lt;test&gt;'));
 for(const value of [118.1,120.3,121.9])assert(html.includes(value+' MHz'));
});

test('one METAR banner for multiple runways, no visible true heading jargon; reciprocal values retained',()=>{
 const r={leIdent:'07',heIdent:'25',leHeadingTrue:70,heHeadingTrue:250,lengthFt:10000,widthFt:148};
 const data={station:'TEST',name:'Test',runways:[r,r],frequencies:[],fetchedAt:'2026-12-11T00:00:00Z'};
 const html=airportReviewHTML('TEST',{data},escape,{wind:parseAirportWind('TEST 110500Z 22015G25KT'),issue:'05:00 UTC'});
 assert.equal((html.match(/22015G25KT/g)||[]).length,1);
 assert(html.includes('TW 13.0 kt'));assert(html.includes('HW 13.0 kt'));assert(html.includes('XW 7.5 kt R'));assert(html.includes('XW 7.5 kt L'));assert(html.includes('Gust:'));
 assert(!html.includes('True headings'));
 const vrb=airportReviewHTML('TEST',{data},escape,{wind:parseAirportWind('TEST 110500Z VRB05KT')});
 assert(vrb.includes('VRB05KT'));assert(!vrb.includes('airport-wind-values'));
});

test('airport wind context excludes old or wrong-station observations',()=>{const now=Date.parse('2026-12-11T05:15:00Z'),report={station:'VVTS',fetchedAt:'2026-12-11T05:01:00Z',metar:'VVTS 110500Z 22015KT'};assert.equal(airportWindContext(report,{now})?.wind.speed,15);assert.equal(airportWindContext({...report,station:'VVNB'},{now}),null);assert.equal(airportWindContext(report,{now:now+3*3600000}),null);});

test('wind components stay visible when observation is missing, variable or expired',()=>{
 const r={leIdent:'07',heIdent:'25',leHeadingTrue:70,heHeadingTrue:250,lengthFt:10000,widthFt:148};
 const data={station:'VVTS',name:'Test',runways:[r],frequencies:[],fetchedAt:'2026-12-15T00:00:00Z'};
 for(const context of [null,{wind:parseAirportWind('VVTS 150000Z VRB05KT')}]){
  const html=airportReviewHTML('VVTS',{data},escape,context,{error:true});
  assert(html.includes('Wind Component'));assert(html.includes('RWY 07'));assert(html.includes('RWY 25'));
  assert(html.includes('HW/TW —'));assert(html.includes('XW —'));assert(!html.includes('airport-wind-values'));
 }
 const html=airportReviewHTML('VVTS',{data},escape,{wind:parseAirportWind('VVTS 150000Z 22015G25KT')},{error:true});
 assert(html.includes('HW 13.0 kt'));assert(html.includes('TW 13.0 kt'));assert(html.includes('XW 7.5 kt R'));assert(html.includes('Gust:'));
});

import {resolveRunwayHeading,runwayCoordinateBearing,runwayWindHTML} from '../public/workspace/airport-review.js';
test('runway bearing uses true source first, coordinates second, then reciprocal only',()=>{
 const r={leIdent:'09',heIdent:'27',leLatitude:0,leLongitude:10,heLatitude:0,heLongitude:10.02,leHeadingTrue:91,heHeadingTrue:271};
 assert.deepEqual(resolveRunwayHeading(r,'le'),{heading:91,source:'published'});
 assert.deepEqual(resolveRunwayHeading({...r,leHeadingTrue:null},'le'),{heading:90,source:'coordinates'});
 assert.deepEqual(resolveRunwayHeading({...r,heHeadingTrue:null},'he'),{heading:270,source:'coordinates'});
 assert.deepEqual(resolveRunwayHeading({leHeadingTrue:null,heHeadingTrue:271},'le'),{heading:91,source:'reciprocal'});
 assert.equal(resolveRunwayHeading({leIdent:'09',heIdent:'27'},'le'),null);
 assert.equal(runwayCoordinateBearing(0,10,0,10),null);assert.equal(runwayCoordinateBearing(null,10,0,10.02),null);assert.equal(runwayCoordinateBearing(0,10,1,10),null);
 assert(Math.abs(runwayCoordinateBearing(0,179.99,0,-179.99)-90)<1e-6);
 const html=runwayWindHTML({...r,leHeadingTrue:null},{wind:parseAirportWind('VVTS 110500Z 09020G30KT')},escape);
 assert.match(html,/HW 20\.0 kt/);assert.match(html,/Calculated · tọa độ RWY/);
});
test('airport index preserves threshold coordinates without fabricating missing values',()=>{
 const r=buildAirportIndex([{id:'1',icao_code:'TEST'}],[{airport_ref:'1',closed:'0',le_ident:'09',he_ident:'27',le_latitude_deg:'0',le_longitude_deg:'10',he_latitude_deg:'0',he_longitude_deg:'10.02'}],[]).get('TEST').runways[0];
 assert.equal(r.leHeadingTrue,null);assert.equal(r.leLatitude,0);assert.equal(r.heLongitude,10.02);assert.equal(resolveRunwayHeading(r,'le').source,'coordinates');
});

import {windComponentRange} from '../public/workspace/airport-review.js';
test('variable wind direction range includes interior extrema and crosses north safely',()=>{
 const w=parseAirportWind('METAR VVTS 110500Z 36020G30KT 330V030');
 const range=windComponentRange(w,0);assert.equal(range.steady.headMax,20);
 assert(Math.abs(range.steady.headMin-20*Math.cos(Math.PI/6))<1e-8);
 assert(Math.abs(range.steady.crossMin+10)<1e-8);assert(Math.abs(range.steady.crossMax-10)<1e-8);
 assert.equal(range.gust.headMax,30);
 const perpendicular=windComponentRange(w,270);assert.equal(perpendicular.steady.crossMax,20);
 assert.equal(windComponentRange({...w,range:'330V330'},0),null);
 assert.equal(windComponentRange({...w,range:'999V030'},0),null);
 assert.equal(windComponentRange({...w,dir:null},0),null);
 assert.match(runwayWindHTML({leIdent:'36',leHeadingTrue:0},{wind:w},escape),/Dải hướng 330V030/);
});

import {normalizeAirportVariation,readAirportVariation,writeAirportVariation} from '../public/workspace/airport-review.js';
test('designator fallback needs explicit, recently checked variation and never outranks true bearing',()=>{
 const now=Date.parse('2026-12-22T00:00:00Z'),v={degrees:3,source:'Synthetic test AIP',checkedDate:'2026-12-01'},r={leIdent:'25R',heIdent:'07L'};
 assert.equal(resolveRunwayHeading(r,'le',null,now),null);
 assert.equal(resolveRunwayHeading(r,'le',v,now).heading,253);
 assert.equal(resolveRunwayHeading(r,'he',{...v,degrees:-3},now).heading,67);
 assert.equal(resolveRunwayHeading({...r,leHeadingTrue:249},'le',v,now).source,'published');
 assert.equal(resolveRunwayHeading({...r,heHeadingTrue:70},'le',v,now).source,'reciprocal');
 assert.equal(resolveRunwayHeading({leIdent:'37'},'le',v,now),null);
 assert.equal(normalizeAirportVariation({...v,checkedDate:'2025-12-01'},now),null);
 assert.equal(normalizeAirportVariation({...v,checkedDate:'2027-01-01'},now),null);
 assert.equal(normalizeAirportVariation({...v,source:''},now),null);
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 writeAirportVariation(storage,'uid:a','VVTS',v,now);assert.deepEqual(readAirportVariation(storage,'uid:a','VVTS',now),v);
 assert.equal(readAirportVariation(storage,'uid:b','VVTS',now),null);assert.equal(readAirportVariation(storage,'uid:a','VVNB',now),null);
 writeAirportVariation(storage,'uid:a','VVTS',null,now);assert.equal(readAirportVariation(storage,'uid:a','VVTS',now),null);
});

import {vietnamAirportVariation,airportVariationReference} from '../public/workspace/airport-review.js';
test('Vietnam fallback is regional, dated, signed west, and never outranks manual or model VAR and true runway data',()=>{const now=Date.parse('2026-12-22T12:00:00Z'),v=vietnamAirportVariation('VVTS',now);assert.equal(v.degrees,-0.6);assert.equal(v.kind,'vn-estimate');assert.equal(vietnamAirportVariation('VVNB',now).degrees,-1.7);assert.equal(vietnamAirportVariation('VVDN',now).degrees,-1.8);assert.equal(vietnamAirportVariation('VVCR',now).degrees,-1);assert.equal(vietnamAirportVariation('VTBS',now),null);assert.equal(vietnamAirportVariation('VVTS',Date.parse('2028-01-01T00:00Z')),null);assert.equal(airportVariationReference('VVTS',{degrees:2,source:'AIP',checkedDate:'2026-12-22'},null,now).degrees,2);assert.equal(airportVariationReference('VVTS',null,{degrees:-2,source:'NOAA WMM2025 (model estimate)',checkedDate:'2026-12-22',kind:'wmm',uncertainty:.5},now).degrees,-2);assert.ok(Math.abs(resolveRunwayHeading({leIdent:'25'},'le',v,now).heading-249.4)<1e-9);assert.equal(resolveRunwayHeading({leIdent:'25',leHeadingTrue:252},'le',v,now).heading,252);});

import {airportFrequencyReferenceHTML,tropopauseStatusLabel,VIETNAM_EAIP_INDEX} from '../public/workspace/airport-review.js';
test('missing frequencies explicitly identify community source gaps and link current official AIP index',()=>{const h=airportFrequencyReferenceHTML('VVDL',false,escape);assert.match(h,/OurAirports/);assert.match(h,/VVDL AD 2.18/);assert.match(h,/Currently Effective Issue/);assert.ok(h.includes(VIETNAM_EAIP_INDEX));assert.doesNotMatch(h,/\d+\.\d+ MHz/);assert.doesNotMatch(airportFrequencyReferenceHTML('VTBS',false,escape),/Vietnam eAIP/);assert.doesNotMatch(airportFrequencyReferenceHTML('VVTS',true,escape),/Chưa có dữ liệu tần số/);});
test('tropopause unavailable reasons are bounded, do not imply a model height',()=>{assert.match(tropopauseStatusLabel('offline'),/Offline/);assert.match(tropopauseStatusLabel('busy'),/đang bận/);assert.match(tropopauseStatusLabel('invalid'),/giờ\/vị trí/);assert.match(tropopauseStatusLabel('unavailable'),/GFS/);assert.equal(tropopauseStatusLabel('<script>'),'Chưa có dữ liệu');});


test('airport quick review hides extended runway ranges and VAR by default; critical indications stay outside',()=>{
 const r={leIdent:'07L',heIdent:'25R',leHeadingTrue:69,heHeadingTrue:249,lengthFt:10007,widthFt:148,surface:'CON'};
 const data={station:'VVTS',name:'Test',runways:[r],frequencies:[],fetchedAt:'2026-12-22T00:00:00Z'};
 const wind={wind:parseAirportWind('VVTS 220700Z 23003G06KT 150V300'),issue:'07:00 UTC',saved:true};
 const opts={enabled:true,value:{degrees:-.6,source:'Synthetic AIP',checkedDate:'2026-12-22'}};
 const html=airportReviewHTML('VVTS',{data},escape,wind,null,opts);
 const start=html.indexOf('<details class="airport-wind-details"');
 assert(start>0);
 const main=html.slice(0,start),detail=html.slice(start,html.indexOf('</details>',start));
 assert.match(detail,/data-airport-wind-details><summary>/);
 assert.match(detail,/More details/);assert.match(detail,/Hide details/);
 for(const value of ['23003G06KT','150V300','BẢN LƯU / CŨ','TW 2.8 kt','HW 2.8 kt','XW 1.0 kt R','XW 1.0 kt L','Gust:','Range max'])assert.ok(main.includes(value),value);
 for(const value of ['Magnetic variation','Dải hướng 150V300','True · nguồn runway','NOAA calculator']){assert.ok(detail.includes(value),value);assert.ok(!main.includes(value),value);}
 assert.match(airportReviewHTML('VVTS',{data},escape,wind,null,opts,{detailsOpen:true}),/data-airport-wind-details open>/);
 const estimated=airportReviewHTML('VVTS',{data:{...data,runways:[{...r,leHeadingTrue:null,heHeadingTrue:null}]}},escape,wind,null,opts);
 assert.match(estimated.split('<details class="airport-wind-details"')[0],/Estimated bearing/);
});
