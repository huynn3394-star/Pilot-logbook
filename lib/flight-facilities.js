// Passenger gate/terminal only. Never infer a parking stand from gate or ADS-B.
const source='Aviationstack';
const code=v=>{const m=/^(?:VN|HVN)0*(\d{1,5})$/.exec(String(v||'').toUpperCase());return m?'VN'+Number(m[1]):null;};
const field=v=>typeof v==='string'&&/^[A-Z0-9][A-Z0-9 .-]{0,11}$/i.test(v.trim())&&!/^(?:N\/A|UNKNOWN|NULL)$/i.test(v.trim())?v.trim().toUpperCase():null;
const iso=v=>typeof v==='string'&&/(?:Z|[+-]\d\d:\d\d)$/.test(v)?Date.parse(v):NaN;
export function matchFlightFacilities(rows,q){
 if(!Array.isArray(rows))return {status:'unavailable'};
 const matches=rows.filter(r=>code(r?.flight?.iata)===q.flight&&r.departure?.icao===q.dep&&r.arrival?.icao===q.dest&&Math.abs(iso(r.departure?.scheduled)-q.out)<=45*60000&&Math.abs(iso(r.arrival?.scheduled)-q.in)<=60*60000);
 if(matches.length!==1)return {status:matches.length?'ambiguous':'not_found'};
 const r=matches[0],side=x=>({gate:field(x.gate),terminal:field(x.terminal),stand:null});
 return {status:'matched',departure:side(r.departure),arrival:side(r.arrival)};
}
export function createFlightFacilities({apiKey=process.env.AVIATIONSTACK_API_KEY,fetchImpl=fetch,now=Date.now,limit=60}={}){
 const cache=new Map(),pending=new Map();let month='',used=0,blocked=false;
 const result=(status,extra={})=>({status,source,checkedAt:new Date(now()).toISOString(),...extra});
 async function get(body){
  const flight=code(body?.flight),dep=body?.dep,dest=body?.dest,out=iso(body?.out),inside=iso(body?.in),t=now();
  if(!flight||!(/^[A-Z]{4}$/.test(dep||'')&&/^[A-Z]{4}$/.test(dest||''))||dep===dest||!Number.isFinite(out)||!Number.isFinite(inside)||inside<out||inside-out>24*3600000)return result('invalid');
  if(t<out-8*3600000||t>inside+4*3600000)return result('outside_window');
  if(!apiKey)return result('not_configured');
  const m=new Date(t).toISOString().slice(0,7);if(m!==month){month=m;used=0;blocked=false;cache.clear();}
  const q={flight,dep,dest,out,in:inside},key=JSON.stringify(q),old=cache.get(key);
  if(old&&t-old.at<30*60000)return {...old.data,cached:true};
  if(pending.has(key))return pending.get(key);
  if(blocked||used>=limit||pending.size>=2)return result('limit');
  used++;
  const work=(async()=>{
   let data;
   try{
    const url=new URL('https://api.aviationstack.com/v1/flights');
    url.search=new URLSearchParams({access_key:apiKey,flight_iata:flight,dep_icao:dep,arr_icao:dest,limit:'20'});
    const response=await fetchImpl(url.href,{redirect:'error',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'}});
    if(response.status===429){blocked=true;data=result('limit');}
    else if(!response.ok)data=result('unavailable');
    else {const payload=await response.json();if(payload.error){if(/limit|usage/i.test(String(payload.error.code))){blocked=true;data=result('limit');}else data=result('unavailable');}
    else if(payload.pagination?.total>20)data=result('ambiguous');
    else {const matched=matchFlightFacilities(payload.data,q);data=result(matched.status,matched);}}
   }catch{data=result('unavailable');}
   if(cache.size>=200)cache.delete(cache.keys().next().value);cache.set(key,{at:now(),data});return data;
  })();
  pending.set(key,work);try{return await work;}finally{pending.delete(key);}
 }
 return {get};
}
