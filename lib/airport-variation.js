// Optional NOAA WMM lookup. Fixed host, server-only key, serial calls and bounded cache.
// Approximate geomagnetic declination at airport coordinates, not surveyed runway orientation.
const URL_BASE='https://www.ngdc.noaa.gov/geomag-web/calculators/calculateDeclination';
const good=(v,limit)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=limit;
export class AirportVariationService{
 constructor({key=process.env.NOAA_GEOMAG_KEY,fetchImpl=fetch,now=()=>Date.now()}={}){this.key=key;this.fetchImpl=fetchImpl;this.now=now;this.cache=new Map();this.pending=null;this.retryAt=0;}
 get enabled(){return typeof this.key==='string'&&this.key.trim().length>0;}
 async get(airport){
  const now=this.now(),date=new Date(now),year=date.getUTCFullYear(),lat=airport?.latitude,lon=airport?.longitude,station=airport?.station;
  if(!this.enabled||year<2025||year>=2030||!good(lat,55)||!good(lon,180)||!(/^[A-Z]{4}$/.test(station||'')))return null;
  // Conservative latitude guard; no model-based runway fallback in polar regions.
  const k=[station,lat,lon].join(':'),old=this.cache.get(k);
  if(old&&now-old.at<30*86400000)return old.value;
  if(now<this.retryAt)return null;
  // Do not queue unbounded requests from watchlists; client may retry later.
  if(this.pending){if(this.pending.k===k)return this.pending.promise;return null;}
  const promise=(async()=>{try{
   const u=new URL(URL_BASE);
   for(const [name,value] of Object.entries({key:this.key,lat1:lat,lon1:lon,model:'WMM',startYear:year,startMonth:date.getUTCMonth()+1,startDay:date.getUTCDate(),resultFormat:'json'}))u.searchParams.set(name,String(value));
   const response=await this.fetchImpl(u,{redirect:'error',signal:AbortSignal.timeout(8000),headers:{Accept:'application/json'}});
   if(!response.ok)throw Error('WMM unavailable');
   const data=await response.json(),r=Array.isArray(data.result)&&data.result.length===1?data.result[0]:null;
   const expected=year+(Date.UTC(year,date.getUTCMonth(),date.getUTCDate())-Date.UTC(year,0,1))/(Date.UTC(year+1,0,1)-Date.UTC(year,0,1));
   if(!/^wmm[-_ ]?2025$/i.test(String(data.model))||!r||!good(r.declination,180)||!good(r.latitude,90)||!good(r.longitude,180)||Math.abs(r.latitude-lat)>.001||Math.abs(r.longitude-lon)>.001||typeof r.date!=='number'||Math.abs(r.date-expected)>.004||typeof r.declination_uncertainty!=='number'||!Number.isFinite(r.declination_uncertainty)||r.declination_uncertainty<0||r.declination_uncertainty>2)throw Error('WMM response not verified');
   const value={degrees:r.declination,source:'NOAA WMM2025 (model estimate)',checkedDate:date.toISOString().slice(0,10),kind:'wmm',uncertainty:r.declination_uncertainty};
   if(this.cache.size>=256)this.cache.delete(this.cache.keys().next().value);this.cache.set(k,{at:now,value});return value;
  }catch{this.retryAt=this.now()+10*60000;return null;}finally{this.pending=null;}})();
  this.pending={k,promise};return promise;
 }
}
