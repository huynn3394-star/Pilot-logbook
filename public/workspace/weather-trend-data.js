// Observation history, not forecasts. Stored timestamps are UTC; grouping may use airport local time.
export const TREND_DAYS=10;
export const TREND_WINDOW=TREND_DAYS*86400000;
export function trendStations(values){if(!Array.isArray(values))throw Error('Danh sách không hợp lệ.');const stations=[...new Set(values.map(v=>String(v).trim().toUpperCase()))];if(stations.length>3||stations.some(s=>!/^[A-Z]{4}$/.test(s)))throw Error('Tối đa 3 mã ICAO (4 chữ cái).');return stations;}
const num=x=>typeof x==='number'&&Number.isFinite(x)?x:null;
export function normalizeTrendObservation(r,station,now=Date.now()){
 if(!r||r.icaoId!==station||typeof r.rawOb!=='string'||r.rawOb.length>4096)return null;
 const time=typeof r.obsTime==='number'?r.obsTime*1000:Date.parse(r.reportTime||r.obsTime||'');
 if(!Number.isFinite(time)||time<now-TREND_WINDOW||time>now+300000)return null;
 const raw=r.rawOb.trim(),body=raw.split(/\s+RMK\b/)[0];
 if(!new RegExp('^(?:(?:METAR|SPECI)\\s+)?(?:COR\\s+)?'+station+'\\s+\\d{6}Z\\b').test(body)||/\bNIL\b/.test(body))return null;
 // Use provider decoded values; distinguish lower-bounded observations and no ceiling.
 const rawVis=r.visib;let visibility=null,visibilityBound=false;
 if(typeof rawVis==='number'&&rawVis>=0)visibility=rawVis*1609.344;
 else if(typeof rawVis==='string'&&/^\d+(?:\.\d+)?\+$/.test(rawVis)){visibility=Number(rawVis.slice(0,-1))*1609.344;visibilityBound=true;}
 // ICAO 9999 / CAVOK means at least 10 km; not exactly 10 km.
 if(/\b(?:9999|CAVOK)\b/.test(body)){visibility=10000;visibilityBound=true;}
 if(/\bM1\/4SM\b/.test(body))visibility=null;
 const clouds=Array.isArray(r.clouds)?r.clouds:[],ceilings=clouds.filter(c=>['BKN','OVC','VV'].includes(c.cover)).map(c=>num(c.base));
 const ceiling=ceilings.length&&ceilings.every(x=>x!==null&&x>=0)&&!/(?:BKN|OVC|VV)\/\/\//.test(body)?Math.min(...ceilings):null;
 const qGroup=body.match(/\bQ(\d{4})\b/),aGroup=body.match(/\bA(\d{4})\b/);const temp=num(r.temp),dew=num(r.dewp),qnh=qGroup?Number(qGroup[1]):aGroup?Number(aGroup[1])/100*33.8638866667:num(r.altim),wind=num(r.wspd),gust=num(r.wgst),dir=num(r.wdir);
 const weather=typeof r.wxString==='string'?r.wxString.slice(0,100):'';
 return {time,raw,visibility,visibilityBound,ceiling,qnh:qnh>=800&&qnh<=1100?qnh:null,temp,dew,spread:temp!==null&&dew!==null?temp-dew:null,wind:wind!==null&&wind>=0?wind:null,gust:gust!==null&&gust>=0?gust:null,dir:dir!==null&&dir>=0&&dir<=360?dir:null,weather,cb:/(?:\d{3}CB\b|\bCB\b)/.test(body),speci:r.metarType==='SPECI'||/^SPECI\b/.test(raw)};
}
export function mergeTrendObservations(old,added,now=Date.now()){const map=new Map();for(const r of [...old,...added])if(r&&Number.isFinite(r.time)&&r.time>=now-TREND_WINDOW&&r.time<=now+300000&&typeof r.raw==='string'){const key=r.time;const previous=map.get(key),corrected=/\bCOR\b/.test(r.raw);if(!previous||corrected||!(/\bCOR\b/.test(previous.raw)))map.set(key,r);}return [...map.values()].sort((a,b)=>a.time-b.time).slice(-1500);}
export const TREND_METRICS={visibility:['Visibility','m'],ceiling:['Ceiling','ft'],wind:['Wind speed','kt'],gust:['Gust','kt'],qnh:['QNH','hPa'],temp:['Temperature','°C'],dew:['Dew point','°C'],spread:['T – Td','°C']};
export function trendStats(rows,key){const values=rows.map(r=>r[key]).filter(v=>typeof v==='number'&&Number.isFinite(v));return values.length?{count:values.length,min:Math.min(...values),max:Math.max(...values),avg:values.reduce((a,b)=>a+b,0)/values.length}:null;}
const localClocks=new Map();
export function trendLocalParts(time,timeZone='UTC'){
 if(!localClocks.has(timeZone))localClocks.set(timeZone,new Intl.DateTimeFormat('en-GB',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));
 const p=Object.fromEntries(localClocks.get(timeZone).formatToParts(new Date(time)).map(({type,value})=>[type,value]));
 return {day:p.year+'-'+p.month+'-'+p.day,hour:Number(p.hour),minute:p.minute,clock:p.hour+':'+p.minute};
}
// Only observations at or before the view clock enter charts and summaries.
// Keep the existing tolerance for storage, but not for displayed history.
export function trendVisibleObservations(rows,now=Date.now()){
 return mergeTrendObservations([],rows,now).filter(r=>r.time<=now&&!/\b(?:NIL|CNL)\b/.test(r.raw.split(/\s+RMK\b/)[0]));
}
export function trendCoverage(rows,now=Date.now(),timeZone='UTC'){
 const today=trendLocalParts(now,timeZone).day,start=Date.parse(today+'T00:00:00Z')-(TREND_DAYS-1)*86400000;
 const days=Array.from({length:TREND_DAYS},(_,i)=>({day:new Date(start+i*86400000).toISOString().slice(0,10),reports:0,hours:new Set()})),byDay=new Map(days.map(d=>[d.day,d]));
 for(const row of trendVisibleObservations(rows,now)){
  const p=trendLocalParts(row.time,timeZone),d=byDay.get(p.day);
  if(d){d.reports++;d.hours.add(p.hour);}
 }
 return {observedDays:days.filter(d=>d.reports>0).length,days:days.map(d=>({day:d.day,reports:d.reports,observedHours:d.hours.size})),reports:days.reduce((n,d)=>n+d.reports,0)};
}
export function trendHourBuckets(rows,key,now=Date.now(),timeZone='UTC'){
 const today=trendLocalParts(now,timeZone).day,start=Date.parse(today+'T00:00:00Z')-(TREND_DAYS-1)*86400000;
 const days=Array.from({length:TREND_DAYS},(_,d)=>({day:new Date(start+d*86400000).toISOString().slice(0,10),cells:Array.from({length:24},()=>[])})),byDay=new Map(days.map(d=>[d.day,d.cells]));
 for(const row of rows){if(!Number.isFinite(row.time)||row.time>now||row.time<now-TREND_WINDOW)continue;const p=trendLocalParts(row.time,timeZone);byDay.get(p.day)?.[p.hour].push(row);}
 // Repeated local hours during DST fall-back are combined; skipped hours stay empty.
 return days.map(d=>({day:d.day,cells:d.cells.map(cell=>{const stats=trendStats(cell,key);return stats&&key==='wind'?{...stats,direction:trendWindDirection(cell)}:stats;})}));
}

export function normalizeTrendMetrics(values){const selected=new Set(Array.isArray(values)?values:[]);const valid=Object.keys(TREND_METRICS).filter(k=>selected.has(k));return valid.length?valid:['visibility'];}

// Mean of unit direction vectors (not arithmetic degrees or speed-weighted wind).
// METAR direction is TRUE and denotes the origin of the wind.
export function trendWindDirection(rows){
 const observed=rows.filter(r=>Number.isFinite(r.wind)&&r.wind>=0);
 if(!observed.length)return {kind:'missing',dir:null};
 const moving=observed.filter(r=>r.wind>0);
 if(!moving.length)return {kind:'calm',dir:null};
 if(moving.some(r=>/\bVRB\d{2,3}(?:G\d{2,3})?(?:KT|MPS|KMH)\b/.test(String(r.raw??'').split(/\s+RMK\b/)[0])))return {kind:'variable',dir:null};
 if(moving.some(r=>!Number.isFinite(r.dir)||r.dir<0||r.dir>360))return {kind:'missing',dir:null};
 const x=moving.reduce((s,r)=>s+Math.sin(r.dir*Math.PI/180),0),y=moving.reduce((s,r)=>s+Math.cos(r.dir*Math.PI/180),0);
 if(Math.hypot(x,y)/moving.length<0.5)return {kind:'mixed',dir:null};
 const angle=(Math.round(Math.atan2(x,y)*180/Math.PI)+360)%360;
 return {kind:'direction',dir:angle||360};
}
export function trendWindIntervals(rows,now=Date.now()){
 const size=12*3600000,start=now-TREND_WINDOW;
 return Array.from({length:TREND_DAYS*2},(_,i)=>{const from=start+i*size,to=from+size;return {from,to,...trendWindDirection(rows.filter(r=>r.time>=from&&(i===TREND_DAYS*2-1?r.time<=to:r.time<to)))};});
}

// Count distinct local dates and date/hour pairs, not number of reports:
// frequent SPECI observations must not inflate the apparent daily frequency.
const observedBody=raw=>String(raw??'').toUpperCase().split(/\s+(?:RMK|NOSIG|BECMG|TEMPO|PROB30|PROB40|FM\d{4,6})(?=\s|=|$)/)[0];
const sigDefinitions=[
 ['tsra','TSRA','Thunderstorm with rain'],
 ['cb','CB','Cumulonimbus'],
 ['br','BR','Mist'],
 ['fg','FG','Fog (including FZFG, MIFG, BCFG, PRFG)'],
 ['lowvis','Visibility < 1,000 m','Reported prevailing visibility'],
 ['lowceil','Ceiling < 500 ft','Reported BKN / OVC / VV']
];
function significantFlags(row){
 const body=observedBody(row.raw),tokens=body.replace(/=$/,'').split(/\s+/),weather=tokens.filter(t=>/^[+-]?(?:(?:MI|PR|BC|DR|BL|SH|TS|FZ))?(?:(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS)){1,3}$/.test(t));
 // Keep vicinity, recent weather, remarks and trend forecasts out of current-event counts.
 // Use strictly recognized weather codes, not substring matches on station names.
 const hasFog=weather.some(t=>/^(?:MI|PR|BC|FZ)?FG$/.test(t));
 const tsra=weather.some(t=>/^[+-]?TS(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP){1,3}$/.test(t)&&t.includes('RA'));
 const cb=tokens.some(t=>/^(?:FEW|SCT|BKN|OVC)(?:\d{3}|\/{3})CB$/.test(t));
 // Decoded visibility is a lower bound for CAVOK/9999/plus values; don't call it low.
 return {tsra,cb,br:weather.includes('BR'),fg:hasFog,lowvis:Number.isFinite(row.visibility)&&row.visibility>=0&&!row.visibilityBound&&row.visibility<1000,lowceil:Number.isFinite(row.ceiling)&&row.ceiling>=0&&row.ceiling<500};
}
export function trendSignificantWeather(rows,now=Date.now(),timeZone='UTC'){
 const today=trendLocalParts(now,timeZone).day,start=Date.parse(today+'T00:00:00Z')-(TREND_DAYS-1)*86400000;
 const days=Array.from({length:TREND_DAYS},(_,i)=>new Date(start+i*86400000).toISOString().slice(0,10)),allowed=new Set(days),coverage=new Set(),hours=Array.from({length:24},()=>new Set());
 const items=sigDefinitions.map(([key,label,description])=>({key,label,description,dates:new Set(),hourDates:Array.from({length:24},()=>new Set()),reports:0}));
 for(const r of mergeTrendObservations([],rows,now)){
  if(r.time>now||/\b(?:NIL|CNL)\b/.test(observedBody(r.raw)))continue;
  const p=trendLocalParts(r.time,timeZone);if(!allowed.has(p.day))continue;
  coverage.add(p.day);hours[p.hour].add(p.day);
  const flags=significantFlags(r);
  for(const item of items)if(flags[item.key]){item.dates.add(p.day);item.hourDates[p.hour].add(p.day);item.reports++;}
 }
 return {days:days.length,observedDays:coverage.size,items:items.map(({key,label,description,dates,hourDates,reports})=>{
  const counts=hourDates.map((d,h)=>({hour:h,days:d.size,observed:hours[h].size})),max=Math.max(...counts.map(h=>h.days));
  return {key,label,description,days:dates.size,reports,hours:counts,peakHours:max?counts.filter(h=>h.days===max):[]};
 })};
}
