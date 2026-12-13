// Observation history, not forecasts. All times UTC.
export const TREND_WINDOW=7*86400000;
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
export function trendHourBuckets(rows,key,now=Date.now()){const start=new Date(now-6*86400000);start.setUTCHours(0,0,0,0);return Array.from({length:7},(_,d)=>({day:new Date(start.getTime()+d*86400000).toISOString().slice(0,10),cells:Array.from({length:24},(_,h)=>{const a=start.getTime()+d*86400000+h*3600000,subset=rows.filter(r=>r.time>=a&&r.time<a+3600000);return trendStats(subset,key);})}));}
