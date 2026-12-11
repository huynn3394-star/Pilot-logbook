import {MetOfficeProvider} from './met-office.js';
import {currentReport,reportTiming,mergeWeatherProducts,bulletinRevision,noaaSource,secureOfficeSources,weatherRefreshAt,WEATHER_RETRY_MS} from '../public/workspace/weather-report.js';
export {MetOfficeProvider};
export class AviationWeatherProvider {
  name = "NOAA Aviation Weather Center";
  constructor({fetchImpl=fetch,now=()=>new Date()}={}){this.fetchImpl=fetchImpl;this.now=now;this.queue=new Map();this.queueTimer=null;this.batchTimes=[];}
  async fetch(station,options={}) {
    if(options.poll)return this.enqueue(station);
    const get = async (product) => {
      const r = await this.fetchImpl(
        `https://aviationweather.gov/api/data/${product}?ids=${station}&format=raw`,
        {
          signal: AbortSignal.timeout(8000),
          headers: { "User-Agent": "AviLog-Preview/0.1" },
        },
      );
      if (!r.ok) throw Error("Weather provider HTTP " + r.status);
      return (await r.text()).trim() || null;
    };
    const results=await Promise.allSettled([get('metar'),get('taf')]);
    if(results.every(r=>r.status==='rejected'))throw Error('Weather provider unavailable');
    return {metar:results[0].status==='fulfilled'?results[0].value:null,taf:results[1].status==='fulfilled'?results[1].value:null,sources:{metar:noaaSource(station,'metar'),taf:noaaSource(station,'taf')}};
  }
  enqueue(station){
    return new Promise((resolve,reject)=>{
      const list=this.queue.get(station)||[];list.push({resolve,reject});this.queue.set(station,list);
      if(!this.queueTimer)this.queueTimer=setTimeout(()=>this.flush(),10);
    });
  }
  async flush(){
    this.queueTimer=null;const queued=this.queue;this.queue=new Map();
    const stations=[...queued.keys()];
    for(let i=0;i<stations.length;i+=40){
      const ids=stations.slice(i,i+40);
      try{
        const reports=await this.fetchBatch(ids);
        for(const id of ids)for(const job of queued.get(id))job.resolve(reports[id]);
      }catch(error){for(const id of ids)for(const job of queued.get(id))job.reject(error);}
    }
  }
  async fetchBatch(stations){
    const time=this.now().getTime();this.batchTimes=this.batchTimes.filter(t=>time-t<60000);
    // Leave headroom below NOAA's 100-request/minute limit.
    if(this.batchTimes.length>=40)throw Error('Weather provider rate limit');
    this.batchTimes.push(time);
    const result=Object.fromEntries(stations.map(s=>[s,{metar:null,taf:null,sources:{}}]));
    const get=async product=>{
      const response=await this.fetchImpl('https://aviationweather.gov/api/data/'+product+'?ids='+stations.join(',')+'&format=json',{signal:AbortSignal.timeout(8000),headers:{'User-Agent':'AviLog-Preview/0.1'}});
      if(response.status===204)return;
      if(!response.ok)throw Error('Weather provider unavailable');
      const rows=await response.json();if(!Array.isArray(rows))throw Error('Weather provider response invalid');
      const now=this.now();
      for(const row of rows){
        const id=row.icaoId||row.stationId,raw=product==='metar'?row.rawOb??row.rawText:row.rawTAF??row.rawTaf??row.rawText;
        if(!Object.hasOwn(result,id)||!currentReport(raw,id,product,now))continue;
        const prior=result[id][product],timing=reportTiming(raw,product,now),old=reportTiming(prior,product,now);
        if(old&&(Date.parse(old.issuedAt)>Date.parse(timing.issuedAt)||old.issuedAt===timing.issuedAt&&bulletinRevision(prior)>=bulletinRevision(raw)))continue;
        result[id][product]=raw;result[id].sources[product]=noaaSource(id,product);
      }
    };
    const settled=await Promise.allSettled([get('metar'),get('taf')]);if(settled.every(r=>r.status==='rejected'))throw Error('Weather provider unavailable');
    return result;
  }
}
export class PriorityWeatherProvider {
 name='Tan Son Nhat MET Office / NOAA Aviation Weather Center';
 constructor({primary=process.env.MET_OFFICE_USERNAME&&process.env.MET_OFFICE_PASSWORD?new MetOfficeProvider({username:process.env.MET_OFFICE_USERNAME,password:process.env.MET_OFFICE_PASSWORD,allowHttp:process.env.MET_OFFICE_ALLOW_HTTP==='true'}):null,fallback=new AviationWeatherProvider(),now=()=>new Date()}={}){this.primary=primary;this.fallback=fallback;this.now=now;}
 async fetch(station,options={}){
  const result={metar:null,taf:null,sources:{},provenance:{}},names=new Set(),now=this.now();
  const accept=(data,provider,product)=>{const raw=data?.[product];if(!currentReport(raw,station,product,now))return;const timing=reportTiming(raw,product,now),existing=result.provenance[product];if(existing&&(Date.parse(existing.issuedAt)>Date.parse(timing.issuedAt)||existing.issuedAt===timing.issuedAt&&bulletinRevision(result[product])>=bulletinRevision(raw)))return;result[product]=raw;result.sources[product]=data.sources?.[product]||(provider===this.primary?secureOfficeSources[product]:noaaSource(station,product));result.provenance[product]={...reportTiming(raw,product,now),provider:provider.name,source:result.sources[product]};names.add(provider.name);};
  const providers=[this.primary,this.fallback].filter(Boolean);
  const replies=await Promise.allSettled(providers.map(p=>Promise.resolve().then(()=>p.fetch(station,options))));
  // Preserve primary priority for equal issue/revision regardless of arrival order.
  replies.forEach((reply,i)=>{if(reply.status==='fulfilled')for(const product of ['metar','taf'])accept(reply.value,providers[i],product);});
  result.provider=[...names].join(' / ')||this.name;return result;
 }
}
export class WeatherService {
  constructor(provider = new PriorityWeatherProvider(), ttl = WEATHER_RETRY_MS, {now=()=>new Date()}={}) {
    this.provider = provider;
    this.ttl = ttl;
    this.now = now;
    this.cache = new Map();
    this.attempts = new Map();
    this.pending = new Map();
  }
  async get(station,{force=false,poll=false}={}) {
    if (!/^[A-Z]{4}$/.test(station))
      throw Object.assign(Error("Cần mã ICAO 4 chữ cái"), { status: 400 });
    const old = this.cache.get(station);
    const time=this.now().getTime();
    const last=Date.parse(this.attempts.get(station));
    if(poll&&this.ttl>0&&Number.isFinite(last)&&time-last<(force?15000:60000)){
      if(old)return {...old,cached:true};
      throw Object.assign(Error("Nguồn thời tiết chưa sẵn sàng. Thử lại sau."),{status:502});
    }
    if (!poll && !force && this.ttl>0 && old && weatherRefreshAt(old,this.attempts.get(station),time,this.ttl)>time)
      return { ...old, cached: true };
    if (this.pending.has(station)) return this.pending.get(station);
    const request = (async () => {
      try {
        const data = await this.provider.fetch(station,{force:force&&!poll,poll});
        if(!data?.metar&&!data?.taf)throw Error('No current weather available');
        const result = mergeWeatherProducts(old,{
          ...data,
          station,
          provider: data.provider || this.provider.name,
          fetchedAt: this.now().toISOString(),
          cached: false,
          awarenessOnly: true,
        });
        if (this.cache.size > 500){this.cache.clear();this.attempts.clear();}
        this.cache.set(station, result);
        return result;
      } catch (e) {
        if (old){
          const retained={...old,cached:true,stale:true,error:"Không cập nhật được. Bản cache đã cũ."};
          if(poll)this.cache.set(station,retained);
          return retained;
        }
        throw Object.assign(
          Error("Không kết nối được nguồn thời tiết. Thử lại sau."),
          { status: 502 },
        );
      } finally {
        if(this.attempts.size>=1000&&!this.attempts.has(station))this.attempts.delete(this.attempts.keys().next().value);
        this.attempts.set(station,this.now().toISOString());
        this.pending.delete(station);
      }
    })();
    this.pending.set(station, request);
    return request;
  }
}
