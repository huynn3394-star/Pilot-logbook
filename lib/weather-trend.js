import {trendStations,normalizeTrendObservation,mergeTrendObservations} from '../public/workspace/weather-trend-data.js';
const fail=(status,message)=>Object.assign(Error(message),{status});
export class WeatherTrendService{
 constructor({fetchImpl=fetch,now=Date.now}={}){this.fetchImpl=fetchImpl;this.now=now;this.cache=new Map();this.pending=new Map();this.requests=[];}
 async get(station){
  const now=this.now(),old=this.cache.get(station);
  if(old&&now-old.checkedAt<300000)return old;
  if(this.pending.has(station))return this.pending.get(station);
  if(this.pending.size>=8)throw fail(429,'Nguồn lịch sử đang bận.');
  this.requests=this.requests.filter(t=>now-t<60000);if(this.requests.length>=12)throw fail(429,'Tạm giới hạn truy vấn lịch sử.');
  this.requests.push(now);
  const work=(async()=>{try{
   // AWC Data API supports historical data; split the initial week into 4d + 3d
   // so each request stays narrow, then only retrieve the recent overlap.
   const slices=old&&now-old.checkedAt<3*86400000?[{hours:Math.min(96,Math.max(3,Math.ceil((now-old.checkedAt)/3600000)+2))}]:[{hours:96},{hours:72,date:new Date(now-96*3600000).toISOString().slice(0,19)+'Z'}];
   let rows=[],failed=0;
   for(const args of slices){
    try{const u=new URL('https://aviationweather.gov/api/data/metar');u.searchParams.set('ids',station);u.searchParams.set('format','json');u.searchParams.set('hours',String(args.hours));if(args.date)u.searchParams.set('date',args.date);
     const r=await this.fetchImpl(u.href,{headers:{'User-Agent':'AviLog-Preview/0.1'},signal:AbortSignal.timeout(10000),redirect:'error'});
     if(r.status===204)continue;if(!r.ok)throw Error('upstream');const data=await r.json();if(!Array.isArray(data)||data.length>3000)throw Error('upstream');rows.push(...data.map(x=>normalizeTrendObservation(x,station,now)).filter(Boolean));
    }catch{failed++;}
   }
   const result={station,checkedAt:now,rows:mergeTrendObservations(old?.rows||[],rows,now),partial:failed>0,source:'NOAA Aviation Weather Center'};
   if(failed===slices.length&&!result.rows.length)throw fail(503,'Chưa tải được lịch sử METAR.');
   if(this.cache.size>=100&&!this.cache.has(station))this.cache.delete(this.cache.keys().next().value);
   this.cache.set(station,result);return result;
  }finally{this.pending.delete(station);}})();
  this.pending.set(station,work);return work;
 }
 async response(params){let stations;try{stations=trendStations((params.get('stations')||'').split(',').filter(Boolean));}catch(e){throw fail(400,e.message);}if(!stations.length)throw fail(400,'Chọn ít nhất một sân bay.');
  const reports={},errors={};await Promise.all(stations.map(async s=>{try{reports[s]=await this.get(s);}catch(e){errors[s]=e.status===429?e.message:'Chưa tải được lịch sử METAR.';}}));return {reports,errors};
 }
}
