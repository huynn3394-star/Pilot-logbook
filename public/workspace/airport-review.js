import {weatherProductFreshness} from './weather-report.js';
// METAR directions and supplied runway headings are both TRUE. Never infer
// heading from a magnetic runway designator or from a missing data field.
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
export function runwayWindHTML(r,context,esc){
 const w=context?.wind;
 if(!w)return '<small style="display:block;text-align:center">Wind component: chưa có METAR/SPECI hợp lệ.</small>';
 if(w.dir===null)return '<small style="display:block;text-align:center">Wind '+esc(w.code)+' · VRB: không xác định component theo hướng.</small>';
 const fmt=v=>Math.abs(v).toFixed(1)+' kt';
 const signed=(value,kind)=>kind==='head'?(value<0?'TW ':'HW ')+fmt(value):'XW '+fmt(value)+(Math.abs(value)<0.05?'':value>0?' R':' L');
 const end=(ident,heading)=>{if(!ident)return '';const c=windComponents(w,heading);return '<div style="padding:5px 0"><strong>'+esc(ident)+'</strong> · '+(c?esc(signed(c.head,'head')+' · '+signed(c.cross,'cross'))+(c.gust?'<small style="display:block">Gust: '+esc(signed(c.gust.head,'head')+' · '+signed(c.gust.cross,'cross'))+'</small>':''):'<small>Thiếu true heading</small>')+'</div>';};
 const left=end(r.leIdent??String(r.ends||'').split('/')[0],r.leHeadingTrue),right=end(r.heIdent??String(r.ends||'').split('/')[1],r.heHeadingTrue);
 return '<div style="font-size:12px;margin:3px 0 8px"><strong>Wind component</strong><small style="display:block">'+esc(w.code)+' · METAR/SPECI '+esc(context.issue||'')+(context.saved?' · BẢN LƯU / CŨ':'')+(w.range?' · '+esc(w.range)+' · nominal only, not worst case':'')+'</small><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">'+left+right+'</div><small>True headings · estimated only; verify actual wind and runway data.</small></div>';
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
 const thresholds=Array.from({length:8},(_,i)=>'<rect x="14" y="'+(12+i*6.5)+'" width="15" height="3.5" fill="#fff"/><rect x="311" y="'+(12+i*6.5)+'" width="15" height="3.5" fill="#fff"/>').join('');
 const dashes=[80,100,120,208,228,248].map(x=>'<rect x="'+x+'" y="36" width="12" height="2" fill="#fff"/>').join('');
 const aim=[74,255].map(x=>'<rect x="'+x+'" y="17" width="11" height="5" fill="#fff"/><rect x="'+x+'" y="52" width="11" height="5" fill="#fff"/>').join('');
 const text=(x,size,value)=>'<text x="'+x+'" y="44" font-family="system-ui,sans-serif" font-size="'+size+'" font-weight="700" text-anchor="middle" fill="#fff">'+value+'</text>';
 return '<figure style="margin:8px 0 12px"><svg role="img" aria-label="'+label+'" viewBox="0 0 340 74" style="display:block;width:100%;max-width:560px;height:auto;margin:auto" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="4" width="332" height="66" rx="3" fill="#30343b"/><rect x="8" y="8" width="324" height="58" rx="1" fill="none" stroke="#e5e7eb" stroke-width="1"/>'+thresholds+dashes+aim+text(51,18,a)+text(170,16,length)+text(289,18,b)+'</svg><figcaption style="text-align:center;font-size:12px;margin-top:3px">'+esc(meters(r.widthFt))+(r.surface?' · '+esc(r.surface):'')+'</figcaption></figure>';
}
export function airportReviewHTML(station,state,esc,windContext){
 const wrap=html=>'<section class="weather-product" style="margin-top:12px;padding-top:12px"><h3>Airport Quick Review</h3><small style="display:block;margin-bottom:8px">Reference only · Verify with current mLido / AIP. Not for navigation or performance.</small>'+html+'</section>';
 if(!state)return wrap('<small>Đang tải thông tin sân bay…</small>');
 if(state.error)return wrap('<small>'+esc(state.error)+'</small>');
 const a=state.data,show=v=>v==null||v===''?'—':esc(v);
 const row=(k,v)=>'<div style="display:flex;justify-content:space-between;gap:12px;padding:3px 0;overflow-wrap:anywhere"><span>'+esc(k)+'</span><strong style="text-align:right">'+v+'</strong></div>';
 const runway=a.runways.map(r=>runwayGraphic(r,esc)+runwayWindHTML(r,windContext,esc)).join('');
 const freqs=a.frequencies.map(f=>row([f.type,f.description].filter(Boolean).join(' · '),show(f.mhz)+' MHz')).join('');
 return wrap('<strong>'+show(a.name)+'</strong><small style="display:block">'+esc(station)+(a.iata?' / '+esc(a.iata):'')+(a.country?' · '+esc(a.country):'')+'</small>'+row('Elevation',a.elevationFt==null?'—':show(a.elevationFt)+' ft')+'<h4 style="margin:10px 0 4px">Runways</h4>'+(runway?runway+'<small style="display:block;text-align:center">Illustrative · Not to scale</small>':'<small>Chưa có dữ liệu</small>')+'<h4 style="margin:10px 0 4px">Frequencies</h4>'+(freqs||'<small>Chưa có dữ liệu</small>')+'<small style="display:block;margin-top:8px"><a href="https://ourairports.com/data/" target="_blank" rel="noopener noreferrer">OurAirports</a> · Retrieved '+esc(a.fetchedAt.slice(0,16).replace('T',' '))+' UTC'+(a.stale?' · STALE SNAPSHOT':'')+'</small>');
}
