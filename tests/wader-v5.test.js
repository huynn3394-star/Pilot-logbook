import {test} from 'node:test';
import assert from 'node:assert/strict';
import {routeMapModel,renderRouteMap,renderDashboardOverview,renderBriefingOverview,briefingDayModel,briefingSectorStatus} from '../public/ui/wader-v5.js';
const flight={id:'w5',date:'2026-11-06',dep:'SGN',dest:'BKK',aircraft:'A321',confirmed:true,role:'PF',picMinutes:0,nightMinutes:0,actual:{out:'2026-11-06T04:29:15.123Z',off:'2026-11-06T04:39:15.123Z',on:'2026-11-06T05:50:15.123Z',in:'2026-11-06T06:00:15.123Z'}};
test('route map deduplicates reciprocal routes, resolves supported aliases, and omits unknown coordinates',()=>{
 const source=[flight,{...flight,dep:'VVTS',dest:'VTBS'},{...flight,dep:'BKK',dest:'SGN'},{...flight,dep:'ZZZZ'}],before=structuredClone(source),r=routeMapModel(source);
 assert.equal(r.routes.length,1);assert.equal(r.omitted,1);assert(r.stations.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
 assert.deepEqual(source,before);assert.doesNotMatch(renderRouteMap([{...flight,dep:'<script>'}]),/<script>/);
});
test('dashboard only totals confirmed actuals and never interprets PF as PIC or regulatory recency',()=>{
 const source=[flight,{...flight,confirmed:false}],before=structuredClone(source),html=renderDashboardOverview(source,{name:'<img onerror=x>',base:'SGN'},source,new Date('2026-11-06T10:00:00Z'));
 assert.match(html,/01:31/);assert.doesNotMatch(html,/03:02|<img|CURRENT UNTIL|3\/3/);assert.match(html,/&lt;img onerror=x&gt;/);assert.deepEqual(source,before);
});
test('empty and dateline route views remain valid without manufacturing a flight',()=>{
 assert.match(renderRouteMap([]),/Chưa có tuyến bay/);
 const html=renderRouteMap([{...flight,dep:'RJTT',dest:'KSFO'}]);assert.doesNotMatch(html,/NaN|Infinity|undefined/);assert.match(html,/transform="translate/);
 assert.match(renderRouteMap([{...flight,dep:'ZZZZ'}]),/1 chuyến chưa có tọa độ/);
});

test('briefing shows all sectors in scheduled order, correct totals and next-day time, without mutating records',()=>{const a={...flight,id:'first',flightNo:'VN1',scheduled:{out:'2026-11-06T04:00:00Z',in:'2026-11-06T06:00:00Z'}},b={...flight,id:'second',flightNo:'VN2',confirmed:false,scheduled:{out:'2026-11-06T23:00:00Z',in:'2026-11-07T01:00:00Z'}},rows=[b,a],before=structuredClone(rows),html=renderBriefingOverview(rows,{day:flight.date});assert(html.indexOf('data-briefing-flight="first"')<html.indexOf('data-briefing-flight="second"'));assert.match(html,/04:00/);assert.match(html,/01:00 <small>11-07/);assert.equal((html.match(/data-action="weather"/g)||[]).length,2);assert.match(html,/1\/2/);assert.deepEqual(rows,before);assert.match(renderBriefingOverview([],{day:flight.date}),/Chưa có chuyến bay/);});

test('briefing sector links to its own scan and labels saved unconfirmed actual as draft',()=>{
 const html=renderBriefingOverview([{...flight,flightNo:'HVN112',confirmed:false}],{day:flight.date});
 assert.match(html,/data-action="image" data-id="w5">Scan ảnh/);
 assert.match(html,/Actual \(nháp\)/);
 assert.match(html,/OFF 04:39/);
});

test('briefing daily plan keeps roster times separate, next sector excludes started, preserves UTC dates',()=>{const now=new Date('2026-11-06T10:00:00Z'),a={...flight,id:'a',confirmed:false,actual:{out:'2026-11-06T08:00:00Z'},scheduled:{out:'2026-11-06T08:00:00Z',in:'2026-11-06T09:00:00Z'}},b={...flight,id:'b',confirmed:false,actual:{},dep:'BKK',dest:'SGN',flightNo:'VN2',scheduled:{out:'2026-11-06T23:00:00Z',in:'2026-11-07T01:00:00Z'}},rows=[b,a],duties=[{type:'FLIGHT',report:'2026-11-06T07:00:00Z',release:'2026-11-07T01:30:00Z'}],before=JSON.stringify({rows,duties});const m=briefingDayModel(rows,duties,now);assert.equal(m.next.id,'b');assert.equal(m.review,1);assert.equal(m.firstOut,'2026-11-06T08:00:00.000Z');assert.equal(m.lastIn,'2026-11-07T01:00:00.000Z');assert.equal(m.turnarounds[0].minutes,840);const html=renderBriefingOverview(rows,{day:flight.date,duties,now});assert.match(html,/REPORT \(ROSTER\)/);assert.match(html,/Tiếp theo: VN2/);assert.match(html,/1 log cần đối chiếu/);assert.match(html,/Không phải tính FDP/);assert.equal(JSON.stringify({rows,duties}),before);});
test('briefing does not invent duty times or turnaround across different airports',()=>{const a={...flight,scheduled:{out:'2026-11-06T01:00:00Z',in:'2026-11-06T02:00:00Z'}},b={...flight,id:'b',dep:'HAN',scheduled:{out:'2026-11-06T03:00:00Z',in:'2026-11-06T04:00:00Z'}};const m=briefingDayModel([a,b],[],new Date('2026-11-06T00:00:00Z'));assert.equal(m.report,null);assert.equal(m.release,null);assert.equal(m.turnarounds[0].minutes,null);assert.equal(m.next,null);});

test('sector status describes records, never infers airborne or arrival from elapsed schedule',()=>{const f={...flight,confirmed:false,actual:{},scheduled:{out:'2026-11-06T10:00:00Z',in:'2026-11-06T12:00:00Z'}},now=new Date('2026-11-06T11:00:00Z');assert.equal(briefingSectorStatus(f,now).kind,'elapsed');assert.match(briefingSectorStatus(f,now).label,/chưa có Actual/);assert.equal(briefingSectorStatus(f,new Date('2026-11-06T13:00:00Z')).kind,'review');assert.match(briefingSectorStatus({...f,actual:{in:'2026-11-06T12:10:00Z'}},now).label,/chờ xác nhận/);assert.equal(briefingSectorStatus({...f,confirmed:true},now).kind,'confirmed');assert.equal(briefingSectorStatus({...f,scheduled:{}},now).kind,'unknown');});
test('scheduled interval is separate from aircraft turnaround; aliases, overlapping and disconnected sectors',()=>{const a={...flight,id:'a',reg:'VN-A123',scheduled:{out:'2026-11-06T01:00:00Z',in:'2026-11-06T03:00:00Z'}},b={...flight,id:'b',dep:'VTBS',dest:'SGN',reg:'VN-A124',scheduled:{out:'2026-11-06T04:30:00Z',in:'2026-11-06T06:00:00Z'}},c={...flight,id:'c',dep:'HAN',scheduled:{out:'2026-11-06T05:00:00Z',in:'2026-11-06T07:00:00Z'}};const m=briefingDayModel([a,b,c]);assert.equal(m.turnarounds[0].minutes,90);assert.equal(m.turnarounds[0].sameAircraft,false);assert.equal(m.turnarounds[1].overlap,true);assert.equal(m.turnarounds[1].differentAirport,true);const h=renderBriefingOverview([a,b,c],{day:flight.date});assert.match(h,/01:30 ground interval theo lịch/);assert.match(h,/chưa xác nhận cùng tàu/);assert.match(h,/Trùng giờ Scheduled/);assert.equal((h.match(/data-briefing-gap=/g)||[]).length,2);});
