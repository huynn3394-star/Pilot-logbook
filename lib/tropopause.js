import {mapAirports} from '../public/ui/airport-map-data.js';
const SOURCES=[
 {base:'https://tds.scigw.unidata.ucar.edu/thredds/ncss/grid/grib/NCEP/GFS/Global_0p25deg/Best',name:'NOAA GFS 0.25° / UCAR Unidata'},
 {base:'https://thredds.aos.wisc.edu/thredds/ncss/grid/grib/NCEP/GFS/Global_0p25deg/Best',name:'NOAA GFS 0.25° / UW THREDDS'}
];
const fail=(status,message)=>Object.assign(Error(message),{status});
const field='Geopotential_height_tropopause';
export function parseTropopauseCSV(text,point,now){
 if(typeof text!=='string'||text.length>16384)return null;
 const lines=text.trim().split(/\r?\n/).filter(Boolean),split=l=>l.split(',').map(s=>s.trim().replace(/^"|"$/g,''));
 if(lines.length<2)return null;
 const header=split(lines[0]),idx=pattern=>header.findIndex(x=>pattern.test(x)),t=idx(/^(?:time|date)(?:\s|\[|\(|$)/i),lat=idx(/^lat(?:itude)?(?:\s|\[|\(|$)/i),lon=idx(/^lon(?:gitude)?(?:\s|\[|\(|$)/i),h=idx(/^Geopotential_height_tropopause(?:\s|\[|\(|$)/);
 if([t,lat,lon,h].some(i=>i<0))return null;
 // This exact GFS field is in geopotential metres; reject unexpected explicit units.
 const units=header[h].match(/\[([^\]]+)\]|\(([^)]+)\)/);if(units&&!/^(?:gpm|m)$/.test((units[1]||units[2]).trim()))return null;
 const choices=[];
 for(const line of lines.slice(1)){const a=split(line);if([t,lat,lon,h].some(i=>!a[i]))continue;
 const time=Date.parse(a[t]),y=Number(a[lat]),x=Number(a[lon]),height=Number(a[h]);
 if(!Number.isFinite(time)||Math.abs(time-now)>3*3600000||!Number.isFinite(y)||!Number.isFinite(x)||Math.abs(y-point[1])>.3||Math.abs(((x-point[0]+540)%360)-180)>.3||!Number.isFinite(height)||height<4000||height>24000)continue;
 choices.push({validAt:new Date(time).toISOString(),heightGpm:height,gridLat:y,gridLon:x});}
 return choices.sort((a,b)=>Math.abs(Date.parse(a.validAt)-now)-Math.abs(Date.parse(b.validAt)-now))[0]||null;
}
export class TropopauseService{
 constructor({fetchImpl=fetch,now=Date.now}={}){this.fetchImpl=fetchImpl;this.now=now;this.cache=new Map();this.pending=new Map();this.calls=[];this.failures=new Map();}
 async get(station){
  const p=mapAirports[station];if(!/^[A-Z]{4}$/.test(station)||!p)throw fail(404,'Chưa có tọa độ sân bay.');
  const now=this.now(),cached=this.cache.get(station);if(cached&&now-cached.checkedAt<30*60000&&Math.abs(Date.parse(cached.validAt)-now)<=3*3600000)return cached;
  if(this.pending.has(station))return this.pending.get(station);
  this.calls=this.calls.filter(t=>now-t<60000);if(this.calls.length>=8||this.pending.size>=4)throw fail(429,'Nguồn tropopause đang bận.');
  this.calls.push(now);
  const work=(async()=>{try{
   let value=null;
   for(const source of SOURCES){
    if((this.failures.get(source.base)||0)>this.now())continue;
    try{
     const url=new URL(source.base);
     // Use an explicit UTC range to avoid server-side "present" selection quirks.
     url.search=new URLSearchParams({var:field,latitude:String(p[1]),longitude:String(p[0]),time_start:new Date(now-3*3600000).toISOString(),time_end:new Date(now+3*3600000).toISOString(),accept:'csv',point:'true'});
     const response=await this.fetchImpl(url.href,{headers:{'User-Agent':'AviLog/0.1','Accept':'text/csv'},signal:AbortSignal.timeout(8000)});
     if(!response.ok){if(response.status===429||response.status>=500)this.failures.set(source.base,this.now()+60000);throw Error('upstream HTTP '+response.status);}
     const data=parseTropopauseCSV(await response.text(),p,now);
     if(!data)continue;
     this.failures.delete(source.base);
     value={station,...data,checkedAt:now,source:source.name};break;
    }catch(error){if(error.name==='TimeoutError'||error.name==='AbortError')this.failures.set(source.base,this.now()+60000);}
   }
   if(!value){
    // A previously verified model value remains usable as reference only while
    // within the same three-hour validity window; label its refresh failure.
    if(cached&&Math.abs(Date.parse(cached.validAt)-now)<=3*3600000)return {...cached,stale:true,checkedAt:now};
    throw fail(503,'Chưa lấy được độ cao tropopause từ hai nguồn GFS.');
   }
   if(this.cache.size>=100&&!this.cache.has(station))this.cache.delete(this.cache.keys().next().value);
   this.cache.set(station,value);return value;
  }finally{this.pending.delete(station);}})();
  this.pending.set(station,work);return work;
 }
}
