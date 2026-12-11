import {test} from 'node:test';
import assert from 'node:assert/strict';
const load=()=>import('../public/workspace/weather-attention.js');
const NOW=Date.parse('2026-10-25T02:00:00Z');
const record=(station='VVTS',raw=`SPECI ${station} 250155Z 23012KT 3000 +TSRA BKN020CB 25/24 Q1010=`)=>({station,metar:raw,taf:null,provider:'Test fixture only',fetchedAt:'2026-10-25T01:59:00Z',sources:{metar:`https://aviationweather.gov/api/data/metar?ids=${station}&format=raw`}});
const groups=[{id:'dom',name:'Quốc nội',airports:['VVTS','VVNB']},{id:'intl',name:'Quốc tế',airports:['WSSS','VVTS']}];
const unmark=html=>html.replace(/<mark\b[^>]*>|<\/mark>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
const marked=html=>[...html.matchAll(/<mark\b[^>]*>(.*?)<\/mark>/g)].map(m=>m[1]);
test('weather attention exports exist',async()=>{await assert.doesNotReject(load,'weather attention module must exist');const m=await load();for(const k of ['highlightWeatherReport','speciObservation','collectSpeciAlerts'])assert.equal(typeof m[k],'function');});
test('TSRA and CB qualify independently, preserving the exact raw text',async()=>{const{highlightWeatherReport:h}=await load();for(const raw of ['TSRA','CB','+TSRA','-TSRA','BKN020CB','FEW///CB']){const result=h(raw);assert.equal(marked(result).length,1,raw);assert.equal(unmark(result),raw);}assert.deepEqual(marked(h('RETSRA VCTSRA +TSRAGR SCT010CB OVC020CB CB')),['TSRA','TSRA','+TSRA','CB','CB','CB']);});
test('highlight both observation and forecast tokens without swallowing qualifiers',async()=>{const{highlightWeatherReport:h}=await load();const raw='TAF VVTS 250100Z 2502/2602\n TEMPO 2502/2505 2000 -TSRA FEW015CB\r\n PROB30 2506/2510 +TSRA BKN020CB=';assert.deepEqual(marked(h(raw)),['-TSRA','CB','+TSRA','CB']);assert.equal(unmark(h(raw)),raw);});
test('unrelated words/station identifiers and TS without RA are not marked',async()=>{const{highlightWeatherReport:h}=await load();for(const raw of ['KCBX CBTX XXTSRA ABCB BKN020TCU VCTS TS SHRA NSW CAVOK','TSRAX FEW020CBX',''])assert.deepEqual(marked(h(raw)),[]);});
test('all source HTML is escaped before trusted markup; no raw tags survive',async()=>{const{highlightWeatherReport:h}=await load();const raw='<img src=x onerror="alert(1)"> TSRA & CB \' </mark>';const html=h(raw);assert.equal(unmark(html),raw);assert(!html.includes('<img'));assert(!html.includes('<script'));assert.equal((html.match(/<mark /g)||[]).length,2);});
test('case and missing values remain safe',async()=>{const{highlightWeatherReport:h}=await load();assert.equal(h(null),'');assert.equal(h(undefined),'');assert.equal(unmark(h('tsra bkn020cb')),'tsra bkn020cb');});
test('SPECI is recognized only as an observation header matching its station',async()=>{const{speciObservation:s}=await load();for(const raw of ['SPECI VVTS 250155Z 9999 SCT020=','\n SPECI COR VVTS 250155Z 9999=','SPECI VVTS 250155Z COR 9999='])assert(s(record('VVTS',raw),'VVTS'));for(const raw of ['METAR VVTS 250155Z RMK SPECI','TAF VVTS 250100Z 2502/2602 TEMPO SPECI','SPECI VVNB 250155Z 9999=','SPECI VVTS 252560Z 9999=','SPECI VVTS 250155Z NIL='])assert.equal(s(record('VVTS',raw),'VVTS'),null,raw);});
test('all saved groups are scanned, airports deduplicate, unrelated cache records ignored',async()=>{const{collectSpeciAlerts:c}=await load();const reports={VVTS:record(),VVNB:record('VVNB','METAR VVNB 250150Z 9999='),WSSS:record('WSSS'),RJTT:record('RJTT')};const before=JSON.stringify({groups,reports});const result=c(groups,{reports},{now:NOW});assert.deepEqual(result.map(x=>x.station).sort(),['VVTS','WSSS']);assert.deepEqual(result.find(x=>x.station==='VVTS').groups,['Quốc nội','Quốc tế']);assert.equal(JSON.stringify({groups,reports}),before);});
test('removal and a regular METAR replacement clear the SPECI entry',async()=>{const{collectSpeciAlerts:c}=await load();assert.equal(c(groups,{reports:{VVTS:record()}},{now:NOW}).length,1);assert.equal(c(groups,{reports:{VVTS:record('VVTS','METAR VVTS 250200Z 9999=')}},{now:NOW}).length,0);assert.equal(c([],{reports:{VVTS:record()}},{now:NOW}).length,0);});
test('SPECI does not require TSRA/CB, and TSRA/CB alone do not imply SPECI',async()=>{const{collectSpeciAlerts:c}=await load();assert.equal(c(groups,{reports:{VVTS:record('VVTS','SPECI VVTS 250155Z 9999 CAVOK=')}},{now:NOW}).length,1);assert.equal(c(groups,{reports:{VVTS:record('VVTS','METAR VVTS 250155Z TSRA BKN020CB=')}},{now:NOW}).length,0);});
test('offline/errors/stale product keep the note but explicitly label it',async()=>{const{collectSpeciAlerts:c}=await load();let r=c(groups,{reports:{VVTS:record()}},{now:NOW,offline:true})[0];assert(r.flags.some(x=>x.includes('OFFLINE')));r=c(groups,{reports:{VVTS:record()},errors:{VVTS:'timeout'}},{now:NOW})[0];assert(r.flags.some(x=>x.includes('CHƯA CẬP NHẬT')));r=c(groups,{reports:{VVTS:{...record(),staleProducts:{metar:true}}}},{now:NOW})[0];assert(r.flags.some(x=>x.includes('CHƯA CẬP NHẬT')));});
test('observation time is anchored to its own fetch, not a newer TAF',async()=>{const{collectSpeciAlerts:c}=await load();const old={...record('VVTS','SPECI VVTS 242300Z TSRA='),fetchedAt:'2026-10-25T01:59:00Z',productFetchedAt:{metar:'2026-10-24T23:01:00Z',taf:'2026-10-25T01:59:00Z'}};const r=c(groups,{reports:{VVTS:old}},{now:NOW})[0];assert.equal(r.issuedAt,'2026-10-24T23:00:00.000Z');assert.equal(r.fetchedAt,'2026-10-24T23:01:00Z');assert(r.flags.some(x=>x.includes('BẢN TIN CŨ')));});
test('future or missing timestamps are never represented as freshly verified',async()=>{const{collectSpeciAlerts:c}=await load();let r=c(groups,{reports:{VVTS:record('VVTS','SPECI VVTS 250300Z TSRA=')}},{now:NOW})[0];assert(r.flags.some(x=>x.includes('GIỜ')));r=c(groups,{reports:{VVTS:{...record(),fetchedAt:null}}},{now:NOW})[0];assert(r.flags.some(x=>x.includes('GIỜ')));});

const yellow=html=>[...html.matchAll(/<mark class="weather-caution-word">(.*?)<\/mark>/g)].map(m=>m[1]);
test('yellow mist, drizzle and visibility at or below 1000 metres',async()=>{
 const{highlightWeatherReport:h}=await load();
 const raw='METAR VVNB 110500Z 04005KT 0800 -DZ BR BKN003 19/18 Q1015=';
 assert.deepEqual(yellow(h(raw)),['0800','-DZ','BR','BKN003']);assert.equal(unmark(h(raw)),raw);
 assert.deepEqual(yellow(h('METAR VVNB 110500Z 04005KT 1000 FZDZ BR=')),['1000','FZDZ','BR']);
 assert.deepEqual(yellow(h('TAF VVNB 110500Z 1106/1206 04005KT 9999 BECMG 1108/1110 0900 RADZ TEMPO 1110/1112 0000 BR=')),['0900','RADZ','0000','BR']);
 assert.deepEqual(yellow(h('METAR VVNB 110500Z 04005KT 030V090 0999 BR=')),['0999','BR']);
 assert.deepEqual(yellow(h('METAR VVNB 110500Z 04005KT 9999 0800NW BR=')),['0800NW','BR']);
});
test('yellow does not confuse RVR, cloud heights, pressure, station codes or remarks with prevailing visibility',async()=>{
 const{highlightWeatherReport:h}=await load();
 assert.deepEqual(yellow(h('METAR EBRD 110500Z 04005KT 1000 R11/0800 BKN008 Q0999 RMK 0800 BR DZ=')),['1000']);
 assert.deepEqual(yellow(h('METAR VVNB 110500Z 04005KT 1000 BRAVO ADZZ=')),['1000']);
 const raw='METAR VVNB 110500Z 04005KT 0500 +TSRADZ BKN020CB=';
 const html=h(raw);assert.deepEqual(yellow(html),['0500','DZ']);assert.deepEqual(marked(html),['0500','+TSRA','DZ','CB']);assert.equal(unmark(html),raw);
});

test('SCT BKN OVC below 600 ft highlighted, exact boundary and FEW excluded',async()=>{
 const{highlightWeatherReport:h}=await load();
 const raw='METAR VVNB 110500Z 04005KT 1000 FEW002 SCT005 BKN003 OVC000 SCT006 BKN006 OVC007 Q1010=';
 assert.deepEqual(yellow(h(raw)),['1000','SCT005','BKN003','OVC000']);
 assert.equal(unmark(h(raw)),raw);
 assert.deepEqual(yellow(h('TAF VVNB 110500Z 1106/1206 04005KT 9999 SCT006 TEMPO 1108/1110 1000 OVC005=')),['1000','OVC005']);
 assert.deepEqual(yellow(h('METAR VVNB 110500Z 04005KT 1100 FEW001 SCT/// BKN006 OVC006 VV002 RMK SCT001=')),[]);
});
test('low cloud and CB get independent colors without losing original report',async()=>{
 const{highlightWeatherReport:h}=await load();
 const raw='SPECI VVNB 110500Z 04005KT 1000 +TSRA BKN005CB SCT004TCU OVC006CB=';
 const html=h(raw);
 assert.deepEqual(yellow(html),['1000','BKN005','SCT004TCU']);
 assert.deepEqual([...html.matchAll(/<mark class="weather-attention-word">(.*?)<\/mark>/g)].map(m=>m[1]),['+TSRA','CB','CB']);
 assert.equal(unmark(html),raw);
});
