/** Display-only summaries. Saved flight records and existing time arithmetic own all values. */
import {mapAirports} from './airport-map-data.js';
import {icaoFor} from '../lib/parsers.js';
import {statistics,duration,clock,minutes} from '../lib/domain.js';
import {timeTotals} from '../lib/flight-times.js';
import {escapeHTML as e} from './navy-v2.js';
import {weatherProductFreshness,weatherSourceURL,savedReportTiming} from '../workspace/weather-report.js';
import {formatMETARReport,formatTAFReport,highlightWeatherReport,speciObservation} from '../workspace/weather-attention.js';
import {airportReviewCacheState,readAirportReviewCache,saveAirportReviewCache,readAirportVariation,airportVariationReference,airportWindContext,airportWindBanner,runwayGraphic,runwayWindHTML,airportFrequencyReferenceHTML} from '../workspace/airport-review.js';
const point=code=>{const value=mapAirports[icaoFor(code)];return value?{x:(value[0]+180)/360*1000,y:(90-value[1])/180*500,code,name:value[3]}:null;};
export function routeMapModel(flights){
 const routes=[],stations=new Map(),seen=new Set();let omitted=0;
 for(const f of flights){const a=point(f.dep),b=point(f.dest);if(!a||!b){omitted++;continue;}stations.set(icaoFor(a.code),a);stations.set(icaoFor(b.code),b);const key=[icaoFor(f.dep),icaoFor(f.dest)].sort().join(':');if(seen.has(key))continue;seen.add(key);routes.push({a,b});}
 return {routes,stations:[...stations.values()],omitted};
}
export function renderRouteMap(flights,{full=false,world=false}={}){
 const {routes,stations,omitted}=routeMapModel(flights),xs=stations.map(p=>p.x),ys=stations.map(p=>p.y);
 let box=[0,0,1000,500];
 if(!world&&xs.length&&Math.max(...xs)-Math.min(...xs)<500){const w=Math.min(1000,Math.max(110,(Math.max(...xs)-Math.min(...xs))*1.65,(Math.max(...ys)-Math.min(...ys))*3)),h=w/2;box=[Math.max(0,Math.min(1000-w,(Math.min(...xs)+Math.max(...xs)-w)/2)),Math.max(0,Math.min(500-h,(Math.min(...ys)+Math.max(...ys)-h)/2)),w,h];}
 const scale=box[2]/1000,stroke=Math.max(.4,2*scale),radius=Math.max(.7,3*scale),font=Math.max(2,11*scale);
 const paths=routes.map(({a,b})=>{let end=b.x;if(Math.abs(end-a.x)>500)end+=end<a.x?1000:-1000;const d=`M${a.x},${a.y}Q${(a.x+end)/2},${(a.y+b.y)/2-Math.min(70,Math.abs(end-a.x)*.12)} ${end},${b.y}`;return `<path d="${d}"/>`+(end!==b.x?`<path transform="translate(${end<0?1000:-1000} 0)" d="${d}"/>`:'');}).join('');
 return `<section class="w5-route-map${full?' is-full':''}" aria-label="Sơ đồ tuyến bay đã ghi"><svg viewBox="${box.join(' ')}" role="img" aria-label="${routes.length} tuyến giữa ${stations.length} sân bay"><image href="/ui/world-land.svg" width="1000" height="500"/><g fill="none" stroke="#20b5a0" stroke-width="${stroke}" stroke-opacity=".8">${paths}</g><g>${stations.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="${radius*1.7}" fill="#20b5a033"/><circle cx="${p.x}" cy="${p.y}" r="${radius}" fill="#20b5a0" stroke="#125b59" stroke-width="${stroke/2}"/><text x="${p.x+radius*2}" y="${p.y-radius*2}" font-size="${font}" font-family="system-ui,sans-serif" fill="#274655" paint-order="stroke" stroke="#edf1f4" stroke-width="${font/6}">${e(p.code)}</text>`).join('')}</g></svg><span class="w5-map-label">${routes.length} tuyến · ${stations.length} sân bay${omitted?' · '+omitted+' chuyến chưa có tọa độ':''}</span>${!full?'<button type="button" class="w5-map-expand" data-action="w5-map" aria-label="Mở rộng sơ đồ tuyến bay">⤢</button>':''}<small class="w5-map-source">Sơ đồ tuyến · Natural Earth / OurAirports</small>${!stations.length?'<div class="w5-map-empty">Chưa có tuyến bay đủ tọa độ để hiển thị.</div>':''}</section>`;
}
const briefingTime=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))?Date.parse(value):null;
// Display-only planning summary. Do not infer duty limits, legal FDP, or aircraft readiness.
export function briefingDayModel(flights,duties=[],now=new Date()){
 const ordered=[...flights].sort((a,b)=>(briefingTime(a.scheduled?.out)??briefingTime(a.actual?.out)??Infinity)-(briefingTime(b.scheduled?.out)??briefingTime(b.actual?.out)??Infinity)||String(a.flightNo||'').localeCompare(String(b.flightNo||'')));
 const outs=ordered.map(f=>briefingTime(f.scheduled?.out)).filter(v=>v!==null),ins=ordered.map(f=>briefingTime(f.scheduled?.in)).filter(v=>v!==null);
 const reports=duties.map(d=>briefingTime(d.report)).filter(v=>v!==null),releases=duties.map(d=>briefingTime(d.release)).filter(v=>v!==null);
 const started=f=>['out','off','on','in'].some(k=>briefingTime(f.actual?.[k])!==null);
 const next=ordered.find(f=>!f.confirmed&&!started(f)&&briefingTime(f.scheduled?.out)!==null&&briefingTime(f.scheduled.out)>=+now)||null;
 const review=ordered.filter(f=>!f.confirmed&&(started(f)||briefingTime(f.scheduled?.in)!==null&&briefingTime(f.scheduled.in)<+now-1800000)).length;
 const iso=v=>v===null?null:new Date(v).toISOString();
 const turnarounds=ordered.slice(1).map((f,i)=>{
  const previous=ordered[i],end=briefingTime(previous.scheduled?.in),start=briefingTime(f.scheduled?.out);
  const sameAirport=Boolean(previous.dest&&f.dep&&icaoFor(previous.dest)===icaoFor(f.dep));
  return {id:f.id,station:sameAirport?f.dep:null,minutes:sameAirport&&end!==null&&start!==null&&start>=end?Math.round((start-end)/60000):null,overlap:end!==null&&start!==null&&start<end,differentAirport:Boolean(previous.dest&&f.dep&&!sameAirport),sameAircraft:Boolean(previous.reg&&f.reg&&String(previous.reg).toUpperCase()===String(f.reg).toUpperCase())};
 });
 return {ordered,next,review,firstOut:iso(outs.length?Math.min(...outs):null),lastIn:iso(ins.length?Math.max(...ins):null),report:iso(reports.length?Math.min(...reports):null),release:iso(releases.length?Math.max(...releases):null),turnarounds};
}
export function briefingSectorStatus(f,now=new Date()){
 const actual=f.actual||{},has=k=>briefingTime(actual[k])!==null,out=briefingTime(f.scheduled?.out),end=briefingTime(f.scheduled?.in);
 if(f.confirmed)return {kind:'confirmed',label:'Log đã xác nhận'};
 if(has('in'))return {kind:'review',label:'IN đã ghi · chờ xác nhận'};
 if(has('on')||has('off')||has('out'))return {kind:'review',label:'Actual đang ghi · nháp'};
 if(end!==null&&end<+now-1800000)return {kind:'review',label:'Quá giờ IN · chưa có Actual'};
 if(out===null)return {kind:'unknown',label:'Thiếu Scheduled OUT'};
 if(out<+now)return {kind:'elapsed',label:'Đã qua giờ OUT · chưa có Actual'};
 return {kind:'planned',label:'Theo lịch · chưa có Actual'};
}
function renderSectorGap(gap){
 if(!gap)return '';
 const note=gap.overlap?'Trùng giờ Scheduled · kiểm tra roster':gap.differentAirport?'Khác sân bay nối tiếp · kiểm tra roster':gap.minutes!==null?e(gap.station)+' · '+duration(gap.minutes)+' ground interval theo lịch':'Thiếu giờ để tính khoảng nối sector';
 return '<div class="briefing-sector-gap" data-briefing-gap="'+e(gap.id)+'" data-gap-kind="'+(gap.overlap||gap.differentAirport?'review':'normal')+'"><span aria-hidden="true">↕</span><span>'+note+(gap.minutes!==null&&!gap.overlap?(gap.sameAircraft?' · cùng đăng ký':' · chưa xác nhận cùng tàu'):'')+'</span></div>';
}
// Flight weather is a saved sector snapshot, not a live operational briefing.
// Legacy records have a station receipt only: do not invent per-product receipt times.
export function briefingWeatherModel(f,{now=new Date(),offline=false}={}){
 const day=f.date,history=day<now.toISOString().slice(0,10),future=day>now.toISOString().slice(0,10);
 return [['DEP',f.dep,f.scheduled?.out],['DEST',f.dest,f.scheduled?.in]].map(([role,code,scheduled])=>{
  const station=icaoFor(code),report=/^[A-Z]{4}$/.test(station||'')&&f.weather?.day===day?f.weather.reports?.find(r=>r.station===station):null;
  const products=['metar','taf'].map(product=>{
   const raw=report?.[product],source=report?.sources?.[product]||report?.source;
   if(typeof raw!=='string'||!raw.trim()||raw.length>32768)return {product,label:product.toUpperCase(),state:'missing',raw:null};
   const timing=savedReportTiming(report,product),valid=timing?.station===station&&Date.parse(timing.issuedAt)<=Date.parse(report.fetchedAt)+600000&&weatherSourceURL(source,station,product)&&!/\bNIL\b/.test(raw);
   const label=product==='metar'&&speciObservation(report,station)?'SPECI':product.toUpperCase();
   if(!valid)return {product,label,state:'invalid',raw:null};
   const fresh=weatherProductFreshness(report,product,{now:+now});
   const target=briefingTime(scheduled),from=Date.parse(timing.validFrom),to=Date.parse(timing.validTo);
   let coverage=null;
   if(product==='taf'&&!timing.cancelled&&Number.isFinite(from)&&Number.isFinite(to)&&target!==null)coverage=target>=from&&target<to?'inside':'outside';
   const state=timing.cancelled?'cancelled':fresh.invalid?'invalid':history?'historical':future?'future':fresh.expired?'expired':offline||report.stale||fresh.saved?'saved':'snapshot';
   return {product,label,state,raw:state==='invalid'?null:raw,timing,source,coverage,receipt:report.fetchedAt};
  });
  return {role,code,station,products};
 });
}
const briefingWXLabels={missing:'Chưa có',invalid:'Không xác minh được',cancelled:'CNL',historical:'Bản tin lịch sử',future:'Bản tin lưu',expired:'Hết hiệu lực',saved:'Bản lưu · cần cập nhật',snapshot:'Bản đã lấy · đối chiếu nguồn'};
const utcStamp=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))?new Date(value).toISOString().slice(0,16).replace('T',' ')+' UTC':'—';
export function renderBriefingWeather(f,{now=new Date(),offline=false}={}){
 const model=briefingWeatherModel(f,{now,offline});
 const cards=model.map(({role,code,station,products})=>'<section class="briefing-wx-station" aria-label="'+e(role+' '+(station||code||''))+'"><h4>'+e(role)+' · '+e(code||'—')+(station&&station!==code?' <small>'+e(station)+'</small>':'')+'</h4>'+products.map(p=>{
  const status='<span class="briefing-wx-state" data-wx-state="'+p.state+'">'+e(briefingWXLabels[p.state])+'</span>';
  if(!p.raw)return '<div class="briefing-wx-product"><div><strong>'+e(p.label)+'</strong>'+status+'</div></div>';
  const format=p.product==='metar'?formatMETARReport:formatTAFReport;
  const coverage=p.coverage==='inside'?'Giờ Scheduled nằm trong kỳ hiệu lực TAF (không xác nhận điều kiện khai thác).':p.coverage==='outside'?'Giờ Scheduled ngoài kỳ hiệu lực TAF.':'';
  return '<div class="briefing-wx-product"><div><strong>'+e(p.label)+'</strong>'+status+'</div><small>Issued '+e(utcStamp(p.timing.issuedAt))+'</small>'+(p.timing.validFrom?'<small>Valid '+e(utcStamp(p.timing.validFrom))+' → '+e(utcStamp(p.timing.validTo))+'</small>':'')+(coverage?'<small class="briefing-wx-coverage" data-wx-coverage="'+p.coverage+'">'+e(coverage)+'</small>':'')+'<pre class="briefing-wx-raw">'+highlightWeatherReport(format(p.raw))+'</pre><small>Snapshot sân bay: '+e(utcStamp(p.receipt))+' · <a href="'+e(p.source)+'" target="_blank" rel="noopener noreferrer">Nguồn bản tin</a></small></div>';
 }).join('')+'</section>').join('');
 const available=model.flatMap(m=>m.products).filter(p=>p.raw).length;
 return '<details class="briefing-wx" data-layout-key="'+e('briefing-wx:'+f.id+':'+f.date+':'+f.dep+':'+f.dest)+'" data-briefing-weather="'+e(f.id)+'"><summary><span>Departure / Arrival Weather</span><small>'+available+'/4 bản tin'+(offline?' · Offline':'')+'</small></summary><div class="briefing-wx-grid">'+cards+'</div><p>Bản tin gắn ngày chuyến bay · không phải nguồn thời tiết khai thác trực tiếp. Đối chiếu nguồn chính thức.</p></details>';
}
// Static airport reference is shared with Weather. Never substitute a current
// observation for a historical flight, or presume magnetic runway numbers are true.
export function renderBriefingAirport(f,station,reference,{now=new Date(),offline=false,variation=null}={}){
 const a=reference?.data;
 if(!a||a.station!==station)return '<p class="briefing-airport-empty">Chưa có dữ liệu sân bay lưu trên máy. Đối chiếu AIP / mLido.</p>';
 const current=f.date===now.toISOString().slice(0,10),r=current&&f.weather?.day===f.date?f.weather.reports?.find(x=>x.station===station):null;
 const valid=r&&briefingWeatherModel(f,{now,offline}).some(s=>s.station===station&&s.products[0].raw&&s.products[0].state!=='cancelled');
 const wind=valid?airportWindContext(r,{now:+now,offline}):null;
 variation=airportVariationReference(station,variation,null,+now);
 const ctx=wind?{...wind,variation}:null;
 const runways=a.runways.filter(x=>x&&typeof x==='object').slice(0,40).map(r=>'<div class="briefing-airport-runway">'+runwayGraphic(r,e)+runwayWindHTML(r,ctx,e)+'</div>').join('');
 const freqs=a.frequencies.filter(x=>x&&typeof x==='object').slice(0,80).map(x=>'<div><span>'+e([x.type,x.description].filter(Boolean).join(' · ')||'—')+'</span><strong>'+e(x.mhz??'—')+' MHz</strong></div>').join('');
 return '<div class="briefing-airport-ref"><h4>'+e(a.name||station)+'</h4><small>'+e(station)+' · Elevation '+e(a.elevationFt==null?'—':a.elevationFt+' ft')+'</small><small>OurAirports · '+e(utcStamp(a.fetchedAt))+(a.stale?' · STALE SNAPSHOT':'')+'</small><h4>Runways</h4>'+(current?airportWindBanner(wind,e):'<p>Không tính thành phần gió cho chuyến khác ngày UTC.</p>')+(variation&&wind?'<small>VAR tham khảo: '+e(variation.degrees)+'° · '+e(variation.source)+' · '+e(variation.checkedDate)+'</small>':'')+(runways||'<p>Chưa có dữ liệu runway.</p>')+'<h4>Frequencies · Reference</h4>'+(freqs?'<div class="briefing-airport-frequencies">'+freqs+'</div>':'')+airportFrequencyReferenceHTML(station,Boolean(freqs),e)+'<p>Minh họa, không dùng để chọn runway, tính performance hoặc liên lạc khai thác. Xác nhận AIP / mLido, ATIS và tài liệu được phê duyệt. <a href="https://ourairports.com/data/" target="_blank" rel="noopener noreferrer">Nguồn dữ liệu</a></p></div>';
}
export async function loadBriefingAirportReference(station,{storage,fetchImpl=globalThis.fetch,now=()=>Date.now(),offline=false,isCurrent=()=>true}={}){
 if(!/^[A-Z]{4}$/.test(station))return null;
 const cached=readAirportReviewCache(storage,station,now());
 if(offline||cached&&!cached.data.stale||!isCurrent())return cached;
 try{
  const response=await fetchImpl('/api/airport-review?stations='+encodeURIComponent(station),{signal:AbortSignal.timeout(30000),cache:'no-store'});
  if(!response.ok)throw Error('Airport unavailable');
  const data=await response.json(),next=airportReviewCacheState(data?.reports?.[station],station,now());
  if(!isCurrent())return null;
  if(!next)throw Error('Airport missing');
  if(!next.data.stale)saveAirportReviewCache(storage,station,next.data,now());
  return next;
 }catch{return cached?{...cached,data:{...cached.data,stale:true}}:null;}
}
function renderBriefingAirports(f){
 return '<div class="briefing-airport-links">'+[['DEP',f.dep],['DEST',f.dest]].map(([role,code])=>{
  const station=icaoFor(code);if(!/^[A-Z]{4}$/.test(station||''))return '<small>'+e(role)+' · Chưa có ICAO</small>';
  return '<details class="briefing-airport-detail" data-layout-key="'+e('briefing-airport:'+f.id+':'+role+':'+station)+'" data-briefing-airport="'+e(station)+'"><summary>'+e(role)+' · '+e(code||station)+' · Airport / RWY</summary><div data-briefing-airport-body><small>Mở để xem dữ liệu tham khảo sân bay.</small></div></details>';
 }).join('')+'</div>';
}
// Official source entry points only. No NOTAM feed, coverage claim, or
// operational clearance is inferred from a route, a link, or offline status.
export const BRIEFING_NOTAM_SOURCES=Object.freeze({
 vietnamPIB:'https://aim.vatm.vn/index.php?id=55&lang=en&option=com_content&view=category',
 vietnamNOTAM:'https://aim.vatm.vn/index.php?id=56%3Anotam-ais-vietnam&lang=en&layout=blog&option=com_content&view=category',
 faa:'https://notams.aim.faa.gov/notamSearch/'
});
export function briefingNotamScope(f){
 return [['DEP',f.dep],['DEST',f.dest]].map(([role,code])=>{const station=icaoFor(code);return {role,code:typeof code==='string'?code:'',station:/^[A-Z]{4}$/.test(station||'')?station:null};});
}
export function renderBriefingNotam(f,{offline=false}={}){
 const scope=briefingNotamScope(f),stations=scope.map(s=>'<div><small>'+s.role+'</small><strong>'+e(s.station||'Chưa có ICAO')+'</strong></div>').join('');
 const link=(url,label)=>'<a class="btn ghost" href="'+e(url)+'" target="_blank" rel="noopener noreferrer">'+e(label)+' ↗</a>';
 return '<details class="briefing-notam" data-briefing-notam="'+e(f.id)+'" data-layout-key="'+e('briefing-notam:'+f.id)+'"><summary><span>NOTAM / PIB</span><small>Chưa kết nối nguồn</small></summary><section class="briefing-notam-body"><div class="briefing-notam-scope">'+stations+'</div><p>Ngày chuyến bay: '+e(f.date||'—')+' · Scheduled OUT / IN: '+e(utcStamp(f.scheduled?.out))+' → '+e(utcStamp(f.scheduled?.in))+'</p><p data-notam-status="unavailable">'+(offline?'Offline · Không có bản tin NOTAM để xác minh.':'Chưa có nguồn NOTAM trực tiếp. Không xác định được danh sách đang hiệu lực.')+'</p><h4>Nguồn tra cứu</h4><div class="briefing-notam-sources">'+link(BRIEFING_NOTAM_SOURCES.vietnamPIB,'AIS Việt Nam · PIB')+link(BRIEFING_NOTAM_SOURCES.vietnamNOTAM,'AIS Việt Nam · NOTAM')+link(BRIEFING_NOTAM_SOURCES.faa,'FAA NOTAM Search · bổ sung')+'</div><small>AIS Việt Nam: tạo PIB qua CADAS-ATS cần tài khoản. FAA Search không phải nguồn briefing duy nhất; có thể có độ trễ.</small><h4>Phạm vi cần đối chiếu</h4><ul><li>Sân bay đi / đến, runway, taxiway, apron, lighting.</li><li>Alternate, route / FIR, airspace và navigation aids theo OFP thực tế.</li><li>Hiệu lực UTC, NOTAM thay thế / hủy, AIP SUP và PIB chính thức.</li></ul><p>Không suy ra alternate hoặc FIR từ hai mã sân bay. Đối chiếu briefing do hãng / AIS cung cấp. Mở liên kết không xác nhận đã hoàn thành briefing.</p></section></details>';
}
export function renderBriefingOverview(flights,{day=flights[0]?.date||new Date().toISOString().slice(0,10),duties=[],facilityScope='guest',now=new Date(),offline=globalThis.navigator?.onLine===false}={}){
 const time=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
 const model=briefingDayModel(flights,duties,now),ordered=model.ordered;
 const adjacent=offset=>new Date(Date.parse(day+'T12:00:00Z')+offset*86400000).toISOString().slice(0,10);
 const stamp=(v,date)=>time(v)===null?'—':clock(v)+(v.slice(0,10)!==date?' <small>'+e(v.slice(5,10))+'</small>':'');
 const planned=ordered.map(f=>{const a=time(f.scheduled?.out),b=time(f.scheduled?.in);return a!==null&&b!==null&&b>=a?minutes(f.scheduled.out,f.scheduled.in):null;});
 const total=planned.every(x=>x!==null)&&planned.length?duration(planned.reduce((a,b)=>a+b,0)):'—';
 const confirmed=ordered.filter(f=>f.confirmed).length;
 const dateControls='<div class="briefing-date-bar"><button type="button" class="btn ghost" data-action="day" data-day="'+adjacent(-1)+'" aria-label="Ngày trước">‹</button><div><strong>'+e(day.slice(8,10)+'/'+day.slice(5,7)+'/'+day.slice(0,4))+'</strong><small>Ngày lịch bay · UTC</small></div><button type="button" class="btn ghost" data-action="day" data-day="'+adjacent(1)+'" aria-label="Ngày sau">›</button><button type="button" class="btn ghost" data-action="today">Hôm nay</button></div>';
 const dutyRows=duties.map(d=>'<div class="briefing-duty-row"><strong>'+e(d.type||'Duty')+'</strong><span>Report '+stamp(d.report,day)+' · Release '+stamp(d.release,day)+'</span><button type="button" class="btn small ghost" data-action="duty" data-id="'+e(d.id||'')+'">Sửa</button></div>').join('');
 const overview=ordered.length||duties.length?'<section class="briefing-day-plan" aria-label="Kế hoạch ngày bay"><div class="briefing-plan-grid"><div><small>REPORT (ROSTER)</small><strong>'+stamp(model.report,day)+'</strong></div><div><small>FIRST OUT</small><strong>'+stamp(model.firstOut,day)+'</strong></div><div><small>LAST IN</small><strong>'+stamp(model.lastIn,day)+'</strong></div><div><small>RELEASE (ROSTER)</small><strong>'+stamp(model.release,day)+'</strong></div></div><div class="briefing-plan-foot">'+(model.next?'<button type="button" class="btn ghost" data-action="edit" data-id="'+e(model.next.id)+'">Tiếp theo: '+e(model.next.flightNo||'—')+' · '+stamp(model.next.scheduled.out,day)+'</button>':'<span>Không có sector tương lai chưa bắt đầu.</span>')+'<span>'+model.review+' log cần đối chiếu</span></div><small>Scheduled / roster · UTC · Không phải tính FDP hoặc giới hạn khai thác.</small></section>':'';
 const sectors=ordered.map((f,i)=>{const status=briefingSectorStatus(f,now);return renderSectorGap(i?model.turnarounds[i-1]:null)+'<article class="briefing-sector" data-briefing-flight="'+e(f.id)+'"><div class="briefing-sector-head"><span class="briefing-sector-number">'+String(i+1).padStart(2,'0')+'</span><strong>'+e(f.flightNo||'—')+'</strong><span class="briefing-sector-status'+(f.confirmed?' is-confirmed':'')+'" data-sector-status="'+status.kind+'">'+e(status.label)+'</span></div><div class="briefing-sector-main"><div class="briefing-airport"><small>DEP</small><strong>'+e(f.dep||'—')+'</strong><span>'+stamp(f.scheduled?.out,f.date)+'</span></div><div class="briefing-sector-middle"><small>Scheduled · UTC</small><span class="briefing-route-line" aria-hidden="true">────────→</span><strong>'+ (planned[i]===null?'—':duration(planned[i]))+'</strong></div><div class="briefing-airport briefing-dest"><small>DEST</small><strong>'+e(f.dest||'—')+'</strong><span>'+stamp(f.scheduled?.in,f.date)+'</span></div></div><div class="briefing-sector-meta"><span>'+e(f.aircraft||'Aircraft —')+' · '+e(f.reg||'Reg —')+'</span>'+(f.actual?.out||f.actual?.off||f.actual?.on||f.actual?.in?'<span>Actual '+(f.confirmed?'':'(nháp) · ')+'OUT '+stamp(f.actual?.out,f.date)+' · OFF '+stamp(f.actual?.off,f.date)+' · ON '+stamp(f.actual?.on,f.date)+' · IN '+stamp(f.actual?.in,f.date)+'</span>':'')+'</div>'+renderFlightFacilities(f,facilityScope)+renderBriefingWeather(f,{now,offline})+renderBriefingAirports(f)+renderBriefingNotam(f,{offline})+'<div class="briefing-sector-actions"><button class="btn" type="button" data-action="weather" data-id="'+e(f.id)+'">METAR / TAF</button><button class="btn primary" type="button" data-action="edit" data-id="'+e(f.id)+'">'+(f.confirmed?'Flight log':'Ghi Actual')+'</button><button class="btn briefing-scan" type="button" data-action="image" data-id="'+e(f.id)+'">Scan ảnh</button></div>'+renderFlightTracking(f)+'</article>';}).join('');
 return '<section class="w5-briefing">'+dateControls+'<p class="briefing-reference" data-briefing-connection role="status">'+(offline?'Offline · Chỉ hiển thị dữ liệu đã lưu. NOTAM / PIB chưa xác minh.':'Dữ liệu roster đã lưu · kiểm tra nguồn thời tiết và NOTAM chính thức.')+'</p>'+'<div class="briefing-day-summary"><div><small>SECTORS</small><strong>'+ordered.length+'</strong></div><div><small>SCHEDULED BLOCK</small><strong>'+total+'</strong></div><div><small>LOG ĐÃ XÁC NHẬN</small><strong>'+confirmed+'/'+ordered.length+'</strong></div></div>'+overview+(dutyRows?'<section class="briefing-duty">'+dutyRows+'</section>':'')+'<div class="briefing-section-heading"><h2>Chuyến bay trong ngày</h2><button class="btn small ghost" type="button" data-action="add">＋ Thêm</button></div>'+(sectors?'<div class="briefing-sectors">'+sectors+'</div>':'<div class="w5-briefing-empty">Chưa có chuyến bay trong ngày đang chọn.</div>')+(ordered.length?'<div class="briefing-map-link"><button type="button" class="btn ghost" data-action="w5-map">Xem sơ đồ tuyến bay ↗</button><small>Minh họa tuyến, không dùng để dẫn đường</small></div>':'')+'<p class="briefing-reference">Quick briefing · Xác nhận giờ, bản tin và tài liệu khai thác chính thức trước chuyến bay.</p></section>';
}
// Display explicit allocation coverage without changing stored records or legacy exports.
export function dashboardAllocationModel(flights){
 const confirmed=flights.filter(f=>f.confirmed),n=confirmed.length;
 const keys=['block','airborne','pic','sic','day','night','picus','ifr','vfr','instrument','crossCountry','takeoffDay','takeoffNight','landingDay','landingNight'];
 const values=Object.fromEntries(keys.map(k=>[k,{sum:0,known:0}]));
 const add=(key,value)=>{if(Number.isInteger(value)&&value>=0){values[key].sum+=value;values[key].known++;}};
 let legacySIC=0,legacySICRecords=0;
 for(const f of confirmed){
  const t=timeTotals(f),l=f.logbook||{};
  add('block',t.block);add('airborne',t.airborne);
  if(Number.isInteger(f.picMinutes))add('pic',t.pic);
  if(Number.isInteger(f.nightMinutes)){add('night',t.night);add('day',t.day);}
  if(t.legacySIC){if(t.sic!==null){legacySIC+=t.sic;legacySICRecords++;}}
  else add('sic',t.sic);
  for(const k of ['picus','ifr','vfr','instrument','crossCountry'])add(k,t[k]);
  for(const k of ['takeoffDay','takeoffNight','landingDay','landingNight'])add(k,l[k]);
 }
 return {confirmed:n,pending:flights.length-n,values,legacySIC,legacySICRecords};
}
function renderDashboardAllocations(model){
 const metric=(key,label,count=false)=>{const v=model.values[key];return '<div class="w5-allocation-metric" data-allocation="'+key+'"><small>'+label+'</small><strong>'+(!v.known?'—':count?String(v.sum):duration(v.sum))+'</strong>'+(v.known<model.confirmed?'<small data-allocation-coverage>'+v.known+'/'+model.confirmed+' chuyến có dữ liệu</small>':'')+'</div>';};
 return '<section class="w5-allocation-panel" data-dashboard-allocations><div class="w5-card-eyebrow">TIME &amp; LANDINGS <span>'+model.confirmed+' FINAL · '+model.pending+' chưa xác nhận</span></div><div class="w5-allocation-grid">'+[['block','BLOCK'],['airborne','FLIGHT'],['pic','PIC'],['sic','SIC đã ghi'],['day','DAY'],['night','NIGHT']].map(([k,l])=>metric(k,l)).join('')+'</div>'+(model.legacySICRecords?'<p class="w5-legacy-allocation">SIC tính theo cách cũ: '+duration(model.legacySIC)+' · '+model.legacySICRecords+' chuyến, không gộp vào SIC đã ghi ở trên.</p>':'')+'<details class="w5-allocation-extra"><summary>Takeoff / Landing &amp; phân bổ khác</summary><div class="w5-allocation-grid">'+[['takeoffDay','T/O DAY'],['takeoffNight','T/O NIGHT'],['landingDay','LDG DAY'],['landingNight','LDG NIGHT']].map(([k,l])=>metric(k,l,true)).join('')+[['picus','PICUS'],['ifr','IFR'],['vfr','VFR'],['instrument','ACT INSTR'],['crossCountry','CROSS COUNTRY']].map(([k,l])=>metric(k,l)).join('')+'</div></details><p>Chỉ Actual FINAL. Dấu —: chưa ghi dữ liệu. Các nhóm giờ có thể chồng lấn, không cộng chung. Không xác định đủ điều kiện bay.</p></section>';
}
export function renderDashboardOverview(flights,settings,allFlights=flights,now=new Date()){
 const totals=statistics(flights),allocations=dashboardAllocationModel(flights),cutoff=new Date(now.getTime()-27*86400000).toISOString().slice(0,10),today=now.toISOString().slice(0,10),recent=statistics(allFlights.filter(f=>f.date>=cutoff&&f.date<=today)),types=Object.entries(totals.aircraft).sort((a,b)=>b[1]-a[1]);
 const months=Array.from({length:12},(_,i)=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-11+i,1)).toISOString().slice(0,7)),values=months.map(m=>statistics(allFlights.filter(f=>f.date.startsWith(m))).block),max=Math.max(1,...values);
 return `<section class="w5-dashboard"><div class="w5-pilot-card"><span class="w5-pilot-avatar">${e((settings.name||'P').slice(0,2).toUpperCase())}</span><div><h2>${e(settings.name||'Pilot')}</h2><p>${e(settings.base||'Home base chưa ghi')} · Personal logbook</p></div><button type="button" class="iconbtn" data-action="tab" data-tab="settings" aria-label="Sửa hồ sơ">↗</button></div><div class="w5-dashboard-top"><section class="w5-total-card"><div class="w5-card-eyebrow">TOTALS <span>Actual đã xác nhận</span></div><div class="w5-total-main"><strong>${duration(totals.block)}<small>h</small></strong><div class="w5-spark" aria-label="Block time 12 tháng">${values.map((v,i)=>`<i title="${months[i]} · ${duration(v)}" style="height:${Math.max(5,v/max*100)}%"></i>`).join('')}</div></div><div class="w5-total-foot"><div><small>28 UTC DAYS · ALL</small><strong>${duration(recent.block)}</strong></div><div><small>FLIGHTS</small><strong>${totals.sectors}</strong></div><div><small>AIRPORTS</small><strong>${Object.keys(totals.airports).length}</strong></div></div></section>${renderDashboardAllocations(allocations)}</div>${renderRouteMap(flights.filter(f=>f.confirmed))}<section class="w5-fleet"><div class="w5-card-eyebrow">FLEET <span>Aircraft types</span></div>${types.map(([name,value])=>`<div class="w5-fleet-row"><span>${e(name)}</span><i style="--fleet-width:${Math.round(value/Math.max(1,totals.block)*100)}%"></i><strong>${duration(value)} <small>h</small></strong></div>`).join('')||'<p>Chưa có Actual đã xác nhận.</p>'}</section></section>`;
}

const flightBoards={
 VVTS:{label:'SGN',url:'https://tia.vietnamairport.vn/DepDom'},
 VVNB:{label:'HAN',url:'https://noibaiairport.vn/en/flights/information'},
 VVDN:{label:'DAD',url:'https://danangairport.vn/en/'}
};

export function renderFlightFacilities(f,scope='guest'){
 const flight=String(f.flightNo||'').toUpperCase().replace(/\s/g,'');
 if(!/^(VN|HVN)\d{1,5}$/.test(flight))return '';
 const side=(label,prefix)=>'<div class="facility-side"><small>'+label+'</small>'+['gate','stand','terminal'].map(k=>'<div class="facility-line"><span>'+k[0].toUpperCase()+k.slice(1)+'</span><strong data-facility="'+prefix+'-'+k+'">—</strong></div>').join('')+'</div>';
 const inputs=['departure','arrival'].map((side,i)=>'<fieldset><legend>'+(i?'Arrival':'Departure')+'</legend>'+['gate','stand','terminal'].map(k=>'<label>'+k[0].toUpperCase()+k.slice(1)+'<input name="'+side+'-'+k+'" maxlength="12" autocomplete="off" autocapitalize="characters" placeholder="—"></label>').join('')+'</fieldset>').join('');
 const boards=[...new Set([icaoFor(f.dep),icaoFor(f.dest)])].map(a=>flightBoards[a]).filter(Boolean);
 return '<avilog-flight-facilities class="briefing-facilities" data-id="'+e(f.id)+'" data-scope="'+e(scope)+'" data-code="'+e(flight)+'" data-dep="'+e(icaoFor(f.dep))+'" data-dest="'+e(icaoFor(f.dest))+'" data-out="'+e(f.scheduled?.out||'')+'" data-in="'+e(f.scheduled?.in||'')+'"><div class="facility-head"><strong>Gate / Stand</strong><button type="button" class="btn small ghost facility-fetch">↻ Tra cứu</button></div><div class="facility-grid">'+side('Departure','departure')+side('Arrival','arrival')+'</div><small class="facility-status" role="status">Stand: nhập từ OCC/FIDS · chỉ tham khảo</small><details class="facility-edit"><summary>Nhập / sửa thủ công</summary><div class="facility-inputs">'+inputs+'</div><button class="btn small facility-save" type="button">Lưu thông tin</button><small>Ghi chú riêng trên thiết bị, không thay đổi Logbook.</small></details><div class="facility-links">'+boards.map(b=>'<a href="'+b.url+'" target="_blank" rel="noopener noreferrer">'+b.label+' FIDS ↗</a>').join('')+'</div></avilog-flight-facilities>';
}
const facilityLive=new Map();
if(globalThis.customElements&&!customElements.get('avilog-flight-facilities')){
 customElements.define('avilog-flight-facilities',class extends HTMLElement{
  connectedCallback(){
   const button=this.querySelector('.facility-fetch'),status=this.querySelector('.facility-status'),save=this.querySelector('.facility-save');
   if(!button||button.dataset.bound)return;button.dataset.bound='1';
   const key='avilog-facilities-v1:'+JSON.stringify([this.dataset.scope,this.dataset.id,this.dataset.code,this.dataset.dep,this.dataset.dest,this.dataset.out,this.dataset.in]);
   const clean=v=>typeof v==='string'&&/^[A-Z0-9][A-Z0-9 .-]{0,11}$/i.test(v.trim())?v.trim().toUpperCase():'';
   const inputs=[...this.querySelectorAll('.facility-inputs input')];let manual={};
   try{manual=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}
   for(const input of inputs)input.value=clean(manual[input.name]);
   const paint=()=>{
    const live=facilityLive.get(key),fresh=live?.status==='matched'&&Date.now()-Date.parse(live.checkedAt)<30*60000;
    for(const side of ['departure','arrival'])for(const field of ['gate','stand','terminal']){
     const k=side+'-'+field,node=this.querySelector('[data-facility="'+k+'"]'),m=clean(manual[k]),auto=fresh&&field!=='stand'?clean(live[side]?.[field]):'';
     node.textContent=m||auto||'—';node.title=m?'Nhập thủ công; cần đối chiếu':auto?'Aviationstack; cần đối chiếu':'Chưa có dữ liệu';
     node.dataset.origin=m?'manual':auto?'auto':'none';
    }
    status.textContent=(fresh?'Aviationstack · '+live.checkedAt.slice(11,16)+' UTC · ':'')+(inputs.some(i=>clean(manual[i.name]))?'Có dữ liệu nhập tay (*) · ':'')+'Stand: nhập từ OCC/FIDS · chỉ tham khảo';
   };
   paint();
   save.addEventListener('click',()=>{
    const next={};
    for(const input of inputs){if(input.value.trim()&&!clean(input.value)){status.textContent='Chỉ nhập mã chữ/số, tối đa 12 ký tự.';return;}if(clean(input.value))next[input.name]=clean(input.value);}
    try{if(Object.keys(next).length)localStorage.setItem(key,JSON.stringify(next));else localStorage.removeItem(key);}catch{status.textContent='Không lưu được trên thiết bị.';return;}
    manual=next;this.querySelector('.facility-edit').open=false;paint();
   });
   button.addEventListener('click',async()=>{
    button.disabled=true;status.textContent='Đang tra cứu Gate / Terminal…';
    try{
     const {getAccountClient}=await import('../account/client.js'),account=await getAccountClient(),user=account.currentUser();
     if(!user||this.dataset.scope!=='uid:'+user.uid)throw Error('Đăng nhập tài khoản được cấp quyền để tra cứu.');
     const token=await user.getIdToken();
     if(!this.isConnected)return;
     const response=await fetch('/api/admin/flight-facilities',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({flight:this.dataset.code,dep:this.dataset.dep,dest:this.dataset.dest,out:this.dataset.out,in:this.dataset.in}),cache:'no-store',signal:AbortSignal.timeout(20000)});
     const data=await response.json();if(!this.isConnected)return;
     if(!response.ok)throw Error(data.error||'Không tra cứu được.');
     if(facilityLive.size>=100)facilityLive.delete(facilityLive.keys().next().value);
     facilityLive.set(key,data);paint();
     const messages={not_configured:'Chưa có API key Aviationstack. Mở FIDS hoặc nhập tay.',outside_window:'Tra cứu từ 8 giờ trước đến 4 giờ sau chuyến.',invalid:'Cần đủ sân bay và giờ Scheduled OUT/IN.',not_found:'Nguồn chưa có chuyến khớp lịch.',ambiguous:'Nhiều bản ghi, không tự chọn.',limit:'Đã đạt giới hạn truy vấn miễn phí.',unavailable:'Nguồn chưa phản hồi.'};
     if(data.status!=='matched')status.textContent=messages[data.status]||'Chưa có dữ liệu.';
     else if(!['departure','arrival'].some(k=>data[k]?.gate||data[k]?.terminal))status.textContent='Đã khớp chuyến nhưng nguồn chưa công bố Gate / Terminal.';
    }catch(err){if(this.isConnected)status.textContent=err.message||'Không kết nối được.';}
    finally{button.disabled=false;}
   });
  }
 });
}

export function renderFlightTracking(f){
 const code=String(f.flightNo||'').toUpperCase().replace(/\s/g,'');
 if(!/^(VN|HVN)\d{1,5}$/.test(code))return '';
 const boards=[...new Set([icaoFor(f.dep),icaoFor(f.dest)])].map(a=>flightBoards[a]).filter(Boolean);
 return '<details class="briefing-tracking"><summary>Flight Tracking · thử nghiệm</summary><avilog-flight-tracking data-code="'+e(code)+'" data-out="'+e(f.scheduled?.out||'')+'" data-in="'+e(f.scheduled?.in||'')+'" data-reg="'+e(f.reg||'')+'"><p>Tra cứu ADS-B theo callsign, không xác nhận phân công tàu bay.</p><button type="button" class="btn ghost tracking-fetch">Cập nhật vị trí</button><div class="tracking-result" role="status" aria-live="polite"></div></avilog-flight-tracking><div class="tracking-boards"><small>Gate / Terminal / Stand: chưa có dữ liệu tự động. Tra cứu FIDS chính thức:</small>'+boards.map(b=>'<a class="btn ghost" href="'+b.url+'" target="_blank" rel="noopener noreferrer">'+b.label+' FIDS ↗</a>').join('')+'</div><small>ADSB.lol · ODbL 1.0 · Chỉ tham khảo, không dùng cho khai thác. Đối chiếu OCC/FIDS chính thức.</small></details>';
}
if(globalThis.customElements&&!customElements.get('avilog-flight-tracking')){
 customElements.define('avilog-flight-tracking',class extends HTMLElement{
  connectedCallback(){
   const button=this.querySelector('button.tracking-fetch'),out=this.querySelector('.tracking-result');
   if(!button||!out||button.dataset.bound)return;
   button.dataset.bound='1';
   button.addEventListener('click',async()=>{
    const start=Date.parse(this.dataset.out),end=Date.parse(this.dataset.in),now=Date.now();
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<start||now<start-4*3600000||now>end+4*3600000){out.textContent='Chỉ tra cứu trong khoảng 4 giờ trước/sau giờ bay dự kiến. Cần có đủ giờ OUT/IN.';return;}
    button.disabled=true;out.textContent='Đang tra cứu…';
    try{
     const res=await fetch('/api/flight-tracking?'+new URLSearchParams({flight:this.dataset.code}),{cache:'no-store',signal:AbortSignal.timeout(15000)});
     if(!res.ok)throw Error('HTTP');
     const data=await res.json();
     if(!this.isConnected)return;
     const messages={not_found:'Không tìm thấy tín hiệu ADS-B mới cho callsign này.',ambiguous:'Nhiều tín hiệu trùng callsign; không chọn tàu bay.',limit:'Đã chạm giới hạn miễn phí. Tạm dừng truy vấn.',unsupported:'Chưa hỗ trợ callsign này.',unavailable:'Nguồn ADS-B chưa phản hồi. Thử lại sau 5 phút.'};
     out.replaceChildren();
     if(data.status!=='candidate'||!data.aircraft){out.textContent=messages[data.status]||'Chưa có dữ liệu.';return;}
     const a=data.aircraft,add=(label,value)=>{const line=document.createElement('div');line.textContent=label+': '+value;out.append(line);},fmt=(value,suffix)=>typeof value==='number'&&Number.isFinite(value)?value+suffix:'—';
     add('Callsign (khớp dự kiến)',a.callsign||'—');add('Registration quan sát',a.registration||'—');add('Aircraft type',a.type||'—');
     if(this.dataset.reg&&a.registration&&this.dataset.reg.toUpperCase().replace(/[^A-Z0-9]/g,'')!==a.registration.toUpperCase().replace(/[^A-Z0-9]/g,''))add('Lưu ý','Registration khác lịch bay; không tự động thay đổi bản ghi.');
     add('Altitude',a.altitude==='ground'?'Ground':fmt(a.altitude,' ft'));add('Ground speed',fmt(a.speed,' kt'));add('Track',fmt(a.track,'° true'));
     const checked=Date.parse(data.checkedAt),age=(Date.now()-checked)/1000+(a.positionAgeSeconds??Infinity);
     add('Lần truy vấn',Number.isFinite(checked)?new Date(checked).toISOString().replace('T',' ').slice(0,19)+' UTC':'—');
     if(Number.isFinite(a.lat)&&Number.isFinite(a.lon)){
      add('Vị trí quan sát',a.lat.toFixed(5)+', '+a.lon.toFixed(5)+(age>120?' · dữ liệu cũ':''));
      const link=document.createElement('a');link.className='btn ghost';link.target='_blank';link.rel='noopener noreferrer';link.href='https://www.openstreetmap.org/?mlat='+a.lat+'&mlon='+a.lon+'#map=12/'+a.lat+'/'+a.lon;link.textContent='Xem vị trí quan sát trên bản đồ ↗';out.append(link);
     }else add('Vị trí','Không có tọa độ mới');
     add('Trạng thái','Ứng viên theo callsign, chưa xác minh đúng chặng/ngày hoặc tàu được phân công.');
    }catch{out.textContent='Không kết nối được nguồn dữ liệu. Có thể đang offline.';}
    finally{button.disabled=false;}
   });
  }
 });
}
