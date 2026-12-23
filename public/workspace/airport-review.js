import {weatherProductFreshness} from './weather-report.js';
// Static airport reference cache; weather and personal notes are independent.
export const AIRPORT_REVIEW_TTL_MS=10*24*60*60*1000;
export function airportReviewCacheState(data,station,now=Date.now()){
 const fetched=Date.parse(data?.fetchedAt);
 if(!/^[A-Z]{4}$/.test(station)||data?.station!==station||data.source!=='https://ourairports.com/data/'||!Array.isArray(data.runways)||!Array.isArray(data.frequencies)||!Number.isFinite(fetched)||fetched>now)return null;
 const stale=Boolean(data.stale)||now-fetched>=AIRPORT_REVIEW_TTL_MS;
 return {data:{...data,stale},at:stale?0:fetched,retryAt:0};
}
const airportReviewKey=station=>'avilog-airport-reference-v2:'+station;
export function readAirportReviewCache(storage,station,now=Date.now()){
 try{return airportReviewCacheState(JSON.parse(storage.getItem(airportReviewKey(station))||'null'),station,now);}catch{return null;}
}
export function saveAirportReviewCache(storage,station,data,now=Date.now()){
 const state=airportReviewCacheState(data,station,now);
 if(!state||state.data.stale)return false;
 try{storage.setItem(airportReviewKey(station),JSON.stringify(state.data));return true;}catch{return false;}
}

// METAR directions and runway axes must share TRUE north.
const validHeading=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=360;
const wrapHeading=v=>(v%360+360)%360;
export function runwayCoordinateBearing(lat1,lon1,lat2,lon2){
 const vals=[lat1,lon1,lat2,lon2];if(vals.some(v=>typeof v!=='number'||!Number.isFinite(v))||Math.abs(lat1)>=90||Math.abs(lat2)>=90||Math.abs(lon1)>180||Math.abs(lon2)>180)return null;
 const rad=Math.PI/180,a=lat1*rad,b=lat2*rad,d=(lon2-lon1)*rad;
 const h=Math.sin((b-a)/2)**2+Math.cos(a)*Math.cos(b)*Math.sin(d/2)**2;
 const distance=2*6371008.8*Math.asin(Math.min(1,Math.sqrt(Math.max(0,h))));
 if(distance<50||distance>10000)return null;
 const x=Math.sin(d)*Math.cos(b),y=Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(d);
 return wrapHeading(Math.atan2(x,y)/rad);
}
// Coarse regional fallback explicitly approved for indicative wind components.
// Rounded city estimates, not aerodrome AIP values; other Vietnamese airports use -1°.
const vnVariationDegrees=Object.freeze({VVNB:-1.7,VVDN:-1.8,VVTS:-0.6,VVCT:-0.5,VVCM:-0.4});
const vnVariationSource='Vietnam regional estimate 2026 (not AIP)';
export function vietnamAirportVariation(station,now=Date.now()){
 if(typeof station!=='string'||!/^VV[A-Z]{2}$/.test(station))return null;
 return normalizeAirportVariation({degrees:vnVariationDegrees[station]??-1,source:vnVariationSource,checkedDate:'2026-12-22',kind:'vn-estimate'},now);
}
export function airportVariationReference(station,manual,model,now=Date.now()){
 return normalizeAirportVariation(manual,now)||normalizeAirportVariation(model,now)||vietnamAirportVariation(station,now);
}
// User-provided source labels are not independently verified.
export function normalizeAirportVariation(value,now=Date.now()){
 if(!value||typeof value.degrees!=='number'||!Number.isFinite(value.degrees)||Math.abs(value.degrees)>180||typeof value.source!=='string'||!value.source.trim()||value.source.length>160||typeof value.checkedDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.checkedDate))return null;
 const date=Date.parse(value.checkedDate+'T00:00:00Z');
 if(!Number.isFinite(date)||new Date(date).toISOString().slice(0,10)!==value.checkedDate||date>now||now-date>365*86400000)return null;
 if(value.kind==='vn-estimate'){
  if(value.source!==vnVariationSource||value.checkedDate!=='2026-12-22'||![-1.7,-1.8,-0.6,-0.5,-0.4,-1].includes(value.degrees))return null;
  return {degrees:value.degrees,source:value.source,checkedDate:value.checkedDate,kind:'vn-estimate'};
 }
 if(value.kind==='wmm'){
  if(value.source!=='NOAA WMM2025 (model estimate)'||now-date>30*86400000||now>=Date.UTC(2030,0,1)||!Number.isFinite(value.uncertainty)||value.uncertainty<0||value.uncertainty>2)return null;
  return {degrees:value.degrees,source:value.source,checkedDate:value.checkedDate,kind:'wmm',uncertainty:value.uncertainty};
 }
 return {degrees:value.degrees,source:value.source.trim(),checkedDate:value.checkedDate};
}
const variationKey=(scope,station)=>scope&&/^[A-Z]{4}$/.test(station)?'avilog-airport-variation-v1:'+encodeURIComponent(scope)+':'+station:null;
export function readAirportVariation(storage,scope,station,now=Date.now()){
 try{const key=variationKey(scope,station);return key?normalizeAirportVariation(JSON.parse(storage.getItem(key)||'null'),now):null;}catch{return null;}
}
export function writeAirportVariation(storage,scope,station,value,now=Date.now()){
 const key=variationKey(scope,station);if(!key)throw Error('Airport variation không hợp lệ.');
 if(value===null){storage.removeItem(key);return null;}
 const valid=normalizeAirportVariation(value,now);if(!valid)throw Error('Cần độ lệch từ hợp lệ, nguồn đối chiếu và ngày kiểm tra trong 365 ngày qua.');
 storage.setItem(key,JSON.stringify(valid));return valid;
}
export function resolveRunwayHeading(r,end,variation=null,now=Date.now()){
 if(end!=='le'&&end!=='he')return null;
 const other=end==='le'?'he':'le',h=r?.[end+'HeadingTrue'];
 if(validHeading(h))return {heading:wrapHeading(h),source:'published'};
 const calculated=runwayCoordinateBearing(r?.[end+'Latitude'],r?.[end+'Longitude'],r?.[other+'Latitude'],r?.[other+'Longitude']);
 if(calculated!==null)return {heading:calculated,source:'coordinates'};
 const opposite=r?.[other+'HeadingTrue'];
 if(validHeading(opposite))return {heading:wrapHeading(opposite+180),source:'reciprocal'};
 const v=normalizeAirportVariation(variation,now),ident=r?.[end+'Ident']??String(r?.ends||'').split('/')[end==='le'?0:1];
 const designator=typeof ident==='string'&&ident.match(/^(0[1-9]|[12][0-9]|3[0-6])[LCR]?$/i);
 if(v&&designator)return {heading:wrapHeading(Number(designator[1])*10+v.degrees),source:'designator-variation',variation:v};
 return null;
}
const headingLabel=source=>source==='coordinates'?'Calculated · tọa độ RWY':source==='reciprocal'?'Estimated · đầu RWY đối diện':source==='designator-variation'?'Approximate · RWY + VAR (số hiệu làm tròn)':'True · nguồn runway';

export function parseAirportWind(raw){
 if(typeof raw!=='string'||/\b(?:NIL|CNL)\b/.test(raw))return null;
 const body=raw.split(/\bRMK\b/i)[0];
 const m=body.match(/(?:^|\s)(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS|KMH)(?=\s|=|$)/i);
 if(!m)return null;
 const dir=m[1].toUpperCase()==='VRB'?null:Number(m[1]),factor={KT:1,MPS:1.94384449,KMH:1/1.852}[m[4].toUpperCase()];
 if(dir!==null&&dir>360||dir===0&&Number(m[2])!==0)return null;
 const range=body.slice(m.index+m[0].length).match(/^\s+(\d{3}V\d{3})\b/i)?.[1]||null;
 return {dir,speed:Number(m[2])*factor,gust:m[3]==null?null:Number(m[3])*factor,range,code:m[0].trim()};
}
export function windComponents(wind,heading){
 if(!wind||typeof heading!=='number'||!Number.isFinite(heading)||heading<0||heading>360)return null;
 if(wind.dir===null)return null;
 const rad=(wind.dir-heading)*Math.PI/180;
 const clean=x=>Math.abs(x)<1e-9?0:x;
 const parts=s=>({head:clean(s*Math.cos(rad)),cross:clean(s*Math.sin(rad))});
 return {...parts(wind.speed),gust:wind.gust===null?null:parts(wind.gust)};
}
// Range of mathematical components for the reported clockwise direction arc.
// It is not a prediction of simultaneous peak gust and direction, nor a limit.
export function windComponentRange(wind,heading){
 if(!wind||wind.dir===null||!validHeading(heading)||!Number.isFinite(wind.speed)||wind.speed<0)return null;
 const match=typeof wind.range==='string'&&wind.range.match(/^(\d{3})V(\d{3})$/);
 if(!match)return null;
 const a=+match[1],b=+match[2];if(a<1||a>360||b<1||b>360)return null;
 const span=wrapHeading(b-a);if(span===0||span>=180)return null;
 const start=wrapHeading(a),angles=[start,start+span];
 for(const delta of [0,90,180,270]){
  const candidate=start+wrapHeading(heading+delta-start);
  if(candidate<=start+span)angles.push(candidate);
 }
 const bounds=speed=>{
  const parts=angles.map(dir=>windComponents({dir,speed,gust:null},heading));
  return {headMin:Math.min(...parts.map(p=>p.head)),headMax:Math.max(...parts.map(p=>p.head)),crossMin:Math.min(...parts.map(p=>p.cross)),crossMax:Math.max(...parts.map(p=>p.cross))};
 };
 return {steady:bounds(wind.speed),gust:Number.isFinite(wind.gust)&&wind.gust>=0?bounds(wind.gust):null};
}
// One physical wind-flow diagram per horizontal runway. The left threshold
// faces screen-right; the right threshold faces screen-left. Arrows point TO,
// whereas the METAR wind direction is FROM. Numbers are nominal, not limits.
export function runwayWindGraphic(r,context,esc){
 const w=context?.wind;if(!w||w.dir===null)return '';
 const left=r.leIdent??String(r.ends||'').split('/')[0],right=r.heIdent??String(r.ends||'').split('/')[1];
 let selected=left?resolveRunwayHeading(r,'le',context?.variation):null,c=selected?windComponents(w,selected.heading):null,reference=left,sign=-1;
 if(!c&&right){selected=resolveRunwayHeading(r,'he',context?.variation);c=selected?windComponents(w,selected.heading):null;reference=right;sign=1;}
 if(!c)return '';
 const x=sign*c.head,y=sign*c.cross,ox=124,oy=44;
 const fmt=v=>Math.abs(v).toFixed(1),present=v=>Math.abs(v)>=0.05;
 const angle=Math.atan2(y,x)*180/Math.PI;
 const line=(dx,dy)=>'<path d="M'+ox+' '+oy+' l'+dx+' '+dy+'" stroke="#16a34a" stroke-width="3" fill="none" stroke-linecap="round"/>';
 const tip=(ex,ey,dx,dy)=>'<path d="M'+(ex-dx*7-dy*4)+' '+(ey-dy*7+dx*4)+' L'+ex+' '+ey+' L'+(ex-dx*7+dy*4)+' '+(ey-dy*7-dx*4)+'" stroke="#16a34a" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
 const label=(lx,ly,v)=>'<text x="'+lx+'" y="'+ly+'" text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" font-weight="800" fill="#16a34a" stroke="var(--ui-bg,#fff)" stroke-width="2" paint-order="stroke">'+esc(v)+'</text>';
 const sx=Math.sign(x),sy=Math.sign(y),dx=32*sx,dy=24*sy;
 const horizontal=present(x)?line(dx,0)+tip(ox+dx,oy,sx,0)+label(ox+dx+15*sx,oy+4,fmt(x)):'';
 const vertical=present(y)?line(0,dy)+tip(ox,oy+dy,0,sy)+label(ox,oy+dy+(sy<0?-6:13),fmt(y)):'';
 const sock=w.speed>0?'<g transform="translate(46 44) rotate('+angle+') scale(.75)"><path d="M0 -10 L48 -4 L48 4 L0 10 Z" fill="#f97316" stroke="#78350f" stroke-width=".6"/><path d="M10 -8.75 L20 -7.5 L20 7.5 L10 8.75 Z M30 -6.25 L40 -5 L40 5 L30 6.25 Z" fill="#fff"/></g><circle cx="46" cy="44" r="3" fill="#64748b"/>':'<circle cx="46" cy="44" r="3" fill="#64748b"/>';
 const title='Wind flow relative to runway '+reference+': '+(c.head<0?'tailwind ':'headwind ')+fmt(c.head)+' kt, crosswind '+fmt(c.cross)+' kt'+(present(c.cross)?(c.cross>0?' from right':' from left'):'');
 return '<div class="airport-wind-vector"><svg role="img" aria-label="'+esc(title)+'" viewBox="0 0 200 88" style="display:block;width:100%;max-width:200px;height:auto;margin:auto" xmlns="http://www.w3.org/2000/svg">'+sock+horizontal+vertical+'<circle cx="'+ox+'" cy="'+oy+'" r="3" fill="#16a34a"/>'+(!present(x)&&!present(y)?label(158,48,'0.0'):'')+'</svg><small>Wind flow · kt</small></div>';
}
export function runwayWindHTML(r,context,esc,{mode='full'}={}){
 const w=context?.wind;
 const fmt=v=>Math.abs(v).toFixed(1)+' kt';
 const signed=(value,kind)=>kind==='head'?(value<0?'TW ':'HW ')+fmt(value):'XW '+fmt(value)+(Math.abs(value)<0.05?'':value>0?' R':' L');
 const end=(ident,resolved)=>{if(!ident)return '';const c=resolved?windComponents(w,resolved.heading):null,range=c?windComponentRange(w,resolved.heading):null;
 const interval=(b)=>signed(b.headMin,'head')+' → '+signed(b.headMax,'head')+' · '+signed(b.crossMin,'cross')+' → '+signed(b.crossMax,'cross');
 const rangeHTML=range?'<small class="airport-wind-range">Dải hướng '+esc(w.range)+': '+esc(interval(range.steady))+'</small>'+(range.gust?'<small class="airport-wind-range">Gust giả định trong dải: '+esc(interval(range.gust))+'</small>':''):'';
 const sourceHTML=c?'<small class="airport-heading-source">'+esc(Math.round(resolved.heading)%360+'°T · '+headingLabel(resolved.source))+'</small>':'';
 if(mode==='details')return '<div class="airport-wind-end"><strong>RWY '+esc(ident)+'</strong>'+ (c?sourceHTML+rangeHTML:'<small>Không có thành phần gió hợp lệ.</small>')+'</div>';
 const maxRange=range&&(range.gust||range.steady);
 const rangeSummary=maxRange?'<small class="airport-wind-range-max">Range max'+(range.gust?' (gust)':'')+': '+esc('TW '+fmt(Math.max(0,-maxRange.headMin))+' · XW '+fmt(Math.max(Math.abs(maxRange.crossMin),Math.abs(maxRange.crossMax))))+'</small>':'';
 const estimated=c&&resolved.source!=='published'?'<small class="airport-wind-estimated">≈ '+(resolved.source==='coordinates'?'Calculated bearing':'Estimated bearing')+'</small>':'';
 return '<div class="airport-wind-end"><strong>RWY '+esc(ident)+'</strong>'+(c?'<div class="airport-wind-values"><span class="'+(c.head<0?'airport-wind-tail':'airport-wind-head')+'">'+esc(signed(c.head,'head'))+'</span><span>'+esc(signed(c.cross,'cross'))+'</span></div>'+(c.gust?'<small>Gust: '+esc(signed(c.gust.head,'head')+' · '+signed(c.gust.cross,'cross'))+'</small>':'')+(mode==='compact'?rangeSummary+estimated:rangeHTML+sourceHTML):'<div class="airport-wind-unavailable"><span>HW/TW —</span><span>XW —</span></div><small>'+esc(!w?'METAR chưa hợp lệ hoặc quá hạn':w.dir===null?'VRB · Không xác định hướng':'Thiếu True Bearing / VAR đã đối chiếu')+'</small>')+'</div>';};
 const left=end(r.leIdent??String(r.ends||'').split('/')[0],resolveRunwayHeading(r,'le',context?.variation)),right=end(r.heIdent??String(r.ends||'').split('/')[1],resolveRunwayHeading(r,'he',context?.variation));
 return '<div class="airport-wind-ends" aria-label="'+(mode==='details'?'Wind component details':'Wind component')+'">'+(mode==='full'?'<small class="airport-wind-heading">Wind Component · kt</small>':'')+left+right+'</div>';
}
export function airportWindBanner(context,esc,{compact=false}={}){
 const w=context?.wind;
 if(!w)return '<div class="airport-wind-banner"><small>Chưa có METAR/SPECI hợp lệ trong 2 giờ gần nhất. Cập nhật thời tiết để tính gió.</small></div>';
 return '<div class="airport-wind-banner"><span>METAR / SPECI</span><strong>'+esc(w.code)+'</strong><small>'+esc(context.issue||'')+(context.saved?' · BẢN LƯU / CŨ':'')+'</small>'+(w.dir===null?'<small>VRB · Không xác định thành phần theo hướng</small>':w.range?'<small>'+esc(w.range)+(compact?' · Variable direction':' · Hướng trung bình và khoảng tính toán nếu dải hợp lệ; không phải giới hạn khai thác')+'</small>':'')+'</div>';
}
export function airportWindContext(report,{now=Date.now(),offline=false,error=false}={}){
 const f=weatherProductFreshness(report,'metar',{now});
 if(f.invalid||f.old||!f.timing||f.timing.station!==report?.station)return null;
 const wind=parseAirportWind(report.metar);if(!wind)return null;
 return {wind,issue:f.timing.issuedAt.slice(11,16)+' UTC',saved:Boolean(f.saved||offline||error||report.stale||report.staleProducts?.metar)};
}
export const airportNoteCategories=[['arrival','Arrival Notes'],['departure','Departure Notes'],['taxi','Taxi & Parking']];
export function airportNotesKey(scope,station){
 if(!scope||!/^[A-Z]{4}$/.test(station))return null;
 return 'avilog-airport-notes-v1:'+encodeURIComponent(scope)+':'+station;
}
export function readAirportNotes(storage,scope,station){
 const key=airportNotesKey(scope,station);if(!key)return {};
 try{const raw=JSON.parse(storage.getItem(key)||'{}');return Object.fromEntries(airportNoteCategories.filter(([k])=>typeof raw?.[k]==='string').map(([k])=>[k,raw[k].slice(0,4000)]));}catch{return {};}
}
export function writeAirportNote(storage,scope,station,category,value){
 const key=airportNotesKey(scope,station);
 if(!key||!airportNoteCategories.some(([k])=>k===category))throw Error('Airport note không hợp lệ');
 const notes=readAirportNotes(storage,scope,station);
 if(value.trim())notes[category]=value.slice(0,4000);else delete notes[category];
 if(Object.keys(notes).length)storage.setItem(key,JSON.stringify(notes));else storage.removeItem(key);
 return notes;
}
export function airportNotesHTML(notes,esc){
 return '<section class="weather-product"><h3>Airport Notes</h3><small>Ghi chú cá nhân · lưu trên thiết bị này</small>'+airportNoteCategories.map(([k,title])=>'<div style="padding:8px 0;border-bottom:1px solid var(--ui-line,var(--line))"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><strong>'+title+'</strong><button type="button" class="btn small ghost" data-airport-note="'+k+'" aria-label="'+(notes[k]?'Sửa ':'Thêm ')+title+'">'+(notes[k]?'Edit':'＋ Add')+'</button></div><div style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px">'+esc(notes[k]||'Chưa có ghi chú')+'</div></div>').join('')+'</section>';
}
// Horizontal schematic only. Markings do not describe the actual runway layout.
export function runwayGraphic(r,esc){
 const meters=v=>typeof v==='number'&&Number.isFinite(v)&&v>0?Math.round(v*0.3048)+' m':'—';
 const parts=String(r.ends||'').split('/');
 const left=r.leIdent??parts[0]??'',right=r.heIdent??parts[1]??'';
 const a=esc(left||'—'),b=esc(right||'—'),length=esc(meters(r.lengthFt));
 const label=esc('Runway '+(left||'unknown')+' / '+(right||'unknown')+', length '+meters(r.lengthFt)+', width '+meters(r.widthFt)+(r.surface?', '+r.surface:'')+'; illustrative, not to scale');
 const thresholds=Array.from({length:8},(_,i)=>'<rect x="14" y="'+(12+i*6.5)+'" width="15" height="3.5" fill="#fff"/><rect x="391" y="'+(12+i*6.5)+'" width="15" height="3.5" fill="#fff"/>').join('');
 const dashes=[80,101,122,143,264,285,306,327].map(x=>'<rect x="'+x+'" y="36" width="12" height="2" fill="#fff"/>').join('');
 const aim=[74,335].map(x=>'<rect x="'+x+'" y="17" width="11" height="5" fill="#fff"/><rect x="'+x+'" y="52" width="11" height="5" fill="#fff"/>').join('');
 const text=(x,size,value)=>'<text x="'+x+'" y="44" font-family="system-ui,sans-serif" font-size="'+size+'" font-weight="700" text-anchor="middle" fill="#fff">'+value+'</text>';
 return '<figure class="airport-runway-figure"><svg role="img" aria-label="'+label+'" viewBox="0 0 420 74" style="display:block;width:100%;max-width:380px;height:auto;margin:auto" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="4" width="412" height="66" rx="3" fill="#30343b"/><rect x="8" y="8" width="404" height="58" rx="1" fill="none" stroke="#e5e7eb" stroke-width="1"/>'+thresholds+dashes+aim+text(51,23,a)+text(210,22,length)+text(369,23,b)+'</svg><figcaption>'+esc(meters(r.widthFt))+(r.surface?' · '+esc(r.surface):'')+'</figcaption></figure>';
}
// Link to the AIS publication index, not a pinned (soon outdated) AIRAC issue.
export const VIETNAM_EAIP_INDEX='https://aim.vatm.vn/images/stories/vnaic.vn/SanPhamDichVu/AIPVietNam/AIP/history-en-GB.html';
export function airportFrequencyReferenceHTML(station,hasFrequencies,esc){
 const missing=hasFrequencies?'':'<small>Chưa có dữ liệu tần số trong OurAirports; không có nghĩa sân bay không có dịch vụ ATS.</small>';
 const source=/^VV[A-Z]{2}$/.test(station)?'<small><a href="'+esc(VIETNAM_EAIP_INDEX)+'" target="_blank" rel="noopener noreferrer">Vietnam eAIP · Currently Effective Issue</a> · '+esc(station)+' AD 2.18 · đối chiếu NOTAM / tài liệu hãng.</small>':'<small>Đối chiếu AIP AD 2.18, NOTAM và tài liệu khai thác hiện hành.</small>';
 return missing+source;
}
export function tropopauseStatusLabel(reason){
 return ({offline:'Offline · chưa có bản lưu hợp lệ',missing:'Chưa có tọa độ mô hình',busy:'Nguồn mô hình đang bận',invalid:'Chưa có dữ liệu hợp lệ theo giờ/vị trí',timeout:'Nguồn mô hình phản hồi chậm',unavailable:'Chưa lấy được dữ liệu GFS'})[reason]||'Chưa có dữ liệu';
}
export function airportReviewHTML(station,state,esc,windContext,tropopause=null,variationOptions=null,{detailsOpen=false}={}){
 const wrap=html=>'<section class="weather-product airport-quick-review"><header class="airport-review-heading"><h3>Airport Quick Review</h3><small title="Verify with current mLido / AIP. Not for navigation or performance.">Reference only</small></header>'+html+'</section>';
 if(!state)return wrap('<small>Đang tải thông tin sân bay…</small>');
 if(state.error)return wrap('<small>'+esc(state.error)+'</small>');
 const a=state.data,show=v=>v==null||v===''?'—':esc(v);
 const row=(k,v)=>'<div class="airport-review-data-row"><span>'+esc(k)+'</span><strong class="airport-review-data-value">'+v+'</strong></div>';
 const trop=tropopause?.data,validTrop=trop&&Number.isFinite(trop.heightGpm)&&trop.heightGpm>=4000&&trop.heightGpm<=24000&&Number.isFinite(Date.parse(trop.validAt));
 const tropHTML=row('Tropopause (model)',validTrop?'≈ '+esc(Math.round(trop.heightGpm/0.3048/100)*100).replace(/\B(?=(\d{3})+(?!\d))/g,',')+' ft MSL':tropopause?.error?esc(tropopauseStatusLabel(tropopause.reason)):'Loading…')+(validTrop?'<small class="airport-trop-meta" title="Geopotential height, not flight level">'+esc(trop.source||'NOAA GFS 0.25°')+' · '+esc(trop.validAt.slice(0,16).replace('T',' '))+'Z'+(trop.stale?' · STALE':'')+'</small>':'');
 const manual=normalizeAirportVariation(variationOptions?.value),variation=airportVariationReference(station,manual,variationOptions?.model),missingHeading=a.runways.some(r=>!resolveRunwayHeading(r,'le')||!resolveRunwayHeading(r,'he'));
 const variationHTML=variationOptions?.enabled&&(missingHeading||variation)?'<div class="airport-review-data-row"><span>Magnetic variation</span><div><small>'+esc(variation?((variation.degrees>0?'+':'')+variation.degrees+'° · '+variation.source+' · '+(variation.kind==='vn-estimate'?'mốc ước tính ':'checked ')+variation.checkedDate):(variationOptions?.modelState==='disabled'?'WMM chưa được cấu hình · nhập VAR từ nguồn đã đối chiếu':variationOptions?.modelState==='pending'?'Đang kiểm tra WMM…':variationOptions?.modelState==='unavailable'?'WMM chưa có kết quả hợp lệ · nhập VAR từ nguồn đã đối chiếu':'Chưa có VAR đã đối chiếu'))+'</small><button type="button" class="btn small ghost" data-airport-variation>'+ (manual?'Edit':'＋ VAR')+'</button></div></div><small>'+(variation?.kind==='wmm'?'WMM · ước tính từ tọa độ sân bay, độ không đảm bảo mô hình '+esc(variation.uncertainty.toFixed(2))+'°. Không thay cho VAR công bố trong AIP.':variation?.kind==='vn-estimate'?'VAR ước tính khu vực Việt Nam, không phải VAR công bố; có thể nhập VAR riêng để thay thế.':'Dữ liệu người dùng nhập, chưa được app xác minh. Kiểm tra lại sau tối đa 365 ngày.')+' Chỉ dùng tham khảo khi thiếu hướng thực; số hiệu RWY làm tròn. <a href="https://www.ngdc.noaa.gov/geomag/calculators/magcalc.shtml" target="_blank" rel="noopener noreferrer">NOAA calculator</a></small>':'';
 const runway=a.runways.map(r=>{
 const ctx=windContext?{...windContext,variation}:null,graphic=runwayWindGraphic(r,ctx,esc),components=runwayWindHTML(r,ctx,esc,{mode:'compact'});
 return '<div class="airport-runway-row"><div class="airport-runway-diagram">'+runwayGraphic(r,esc)+'</div>'+(graphic?'<div class="airport-runway-wind">'+graphic+'</div>':'')+components+'</div>';
 }).join('');
 const detailRows=a.runways.map(r=>'<div class="airport-detail-runway">'+runwayWindHTML(r,windContext?{...windContext,variation}:null,esc,{mode:'details'})+'</div>').join('');
 const moreDetails='<details class="airport-wind-details" data-airport-wind-details'+(detailsOpen?' open':'')+'><summary><span class="airport-details-more">More details</span><span class="airport-details-hide">Hide details</span></summary><div class="airport-wind-details-content">'+variationHTML+(windContext?.wind?.range?'<small>Hướng trung bình và khoảng tính toán nếu dải hợp lệ; không phải giới hạn khai thác.</small>':'')+detailRows+'</div></details>';
 const freqs=a.frequencies.map(f=>'<div class="airport-frequency-item"><span class="airport-frequency-label">'+esc([f.type,f.description].filter(Boolean).join(' · ')||'—')+'</span><strong class="airport-frequency-value">'+show(f.mhz)+' MHz</strong></div>').join('');
 return wrap('<strong>'+show(a.name)+'</strong><small style="display:block">'+esc(station)+(a.iata?' / '+esc(a.iata):'')+(a.country?' · '+esc(a.country):'')+'</small>'+row('Elevation',a.elevationFt==null?'—':show(a.elevationFt)+' ft')+tropHTML+'<h4 class="airport-review-subhead">Runways</h4>'+(runway?airportWindBanner(windContext,esc,{compact:true})+'<small class="airport-wind-heading">Wind Component · kt</small>'+runway+moreDetails+'<small class="airport-runway-reference">Illustrative · Wind estimates · Đối chiếu AIP / mLido, ATIS và dữ liệu hiệu suất được phê duyệt.</small>':'<small>Chưa có dữ liệu</small>')+'<h4 class="airport-review-subhead">Frequencies</h4>'+ (freqs?'<div class="airport-frequency-grid">'+freqs+'</div>':'')+airportFrequencyReferenceHTML(station,Boolean(freqs),esc)+'<small class="airport-review-source"><a href="https://ourairports.com/data/" target="_blank" rel="noopener noreferrer">OurAirports</a> · Retrieved '+esc(a.fetchedAt.slice(0,16).replace('T',' '))+' UTC'+(a.stale?' · STALE SNAPSHOT':'')+'</small>');
}
