import {createHash} from 'node:crypto';
import {trendStations,normalizeTrendObservation,mergeTrendObservations,TREND_WINDOW} from '../public/workspace/weather-trend-data.js';
const fail=(status,message)=>Object.assign(Error(message),{status});
export class WeatherTrendService{
 constructor({fetchImpl=fetch,now=Date.now}={}){this.fetchImpl=fetchImpl;this.now=now;this.cache=new Map();this.pending=new Map();this.requests=[];}
 async get(station){
  const now=this.now(),old=this.cache.get(station);
  if(old&&now-old.checkedAt<300000)return old;
  if(this.pending.has(station))return this.pending.get(station);
  if(this.pending.size>=8)throw fail(429,'Nguồn lịch sử đang bận.');
  this.requests=this.requests.filter(t=>now-t<60000);if(this.requests.length>=8)throw fail(429,'Tạm giới hạn truy vấn lịch sử.');
  this.requests.push(now);
  const work=(async()=>{try{
   // Split the ten-day initial history into narrow chunks, then fetch recent overlap.
   const totalHours=TREND_WINDOW/3600000,history=Array.from({length:Math.ceil(totalHours/96)},(_,i)=>({hours:Math.min(96,totalHours-i*96),...(i?{date:new Date(now-i*96*3600000).toISOString().slice(0,19)+'Z'}:{})}));
   const slices=old&&!old.partial&&now-old.checkedAt<3*86400000?[{hours:Math.min(96,Math.max(3,Math.ceil((now-old.checkedAt)/3600000)+2))}]:history;
   let rows=[],failed=0;
   for(const args of slices){
    try{const u=new URL('https://aviationweather.gov/api/data/metar');u.searchParams.set('ids',station);u.searchParams.set('format','json');u.searchParams.set('hours',String(args.hours));if(args.date)u.searchParams.set('date',args.date);
     const r=await this.fetchImpl(u.href,{headers:{'User-Agent':'AviLog-Preview/0.1'},signal:AbortSignal.timeout(10000),redirect:'error'});
     if(r.status===204)continue;if(!r.ok)throw Error('upstream');const data=await r.json();if(!Array.isArray(data)||data.length>3000)throw Error('upstream');rows.push(...data.map(x=>normalizeTrendObservation(x,station,now)).filter(Boolean));
    }catch{failed++;}
   }
   const merged=mergeTrendObservations(old?.rows||[],rows,now),partial=failed>0;const version=createHash('sha256').update(JSON.stringify([merged,partial])).digest('hex').slice(0,24);const result={station,checkedAt:now,rows:merged,partial,version,source:'NOAA Aviation Weather Center'};
   if(failed===slices.length&&!result.rows.length)throw fail(503,'Chưa tải được lịch sử METAR.');
   if(this.cache.size>=48&&!this.cache.has(station))this.cache.delete(this.cache.keys().next().value);
   this.cache.set(station,result);return result;
  }finally{this.pending.delete(station);}})();
  this.pending.set(station,work);return work;
 }
 async response(params){let stations;try{stations=trendStations((params.get('stations')||'').split(',').filter(Boolean));}catch(e){throw fail(400,e.message);}if(!stations.length)throw fail(400,'Chọn ít nhất một sân bay.');
  const reports={},errors={},unchanged={};await Promise.all(stations.map(async s=>{try{const result=await this.get(s);if(params.get('v_'+s)===result.version)unchanged[s]={checkedAt:result.checkedAt,partial:result.partial};else reports[s]=result;}catch(e){errors[s]=e.status===429?e.message:'Chưa tải được lịch sử METAR.';}}));return {reports,errors,unchanged};
 }
}
