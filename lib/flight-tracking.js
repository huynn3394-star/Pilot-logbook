// Personal-use, keyless ADSB.lol. ODbL 1.0. No paid fallback.
const FIVE_MINUTES=300000, DAY=86400000;
export function createFlightTracking({fetchImpl=fetch,now=Date.now,limit=400}={}){
 const cache=new Map(),pending=new Map();let bucket=-1,used=0,blockedUntil=0;
 const source='ADSB.lol · ODbL 1.0';
 const result=(status,extra={})=>({status,source,checkedAt:new Date(now()).toISOString(),...extra});
 const clean=(v,max=32)=>typeof v==='string'?v.trim().slice(0,max):null;
 const number=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
 function normalize(a){
  const lat=number(a.lat),lon=number(a.lon),age=number(a.seen),posAge=number(a.seen_pos);
  const validPosition=lat!==null&&lon!==null&&Math.abs(lat)<=90&&Math.abs(lon)<=180&&posAge!==null&&posAge>=0&&posAge<=120;
  return {callsign:clean(a.flight),registration:clean(a.r),type:clean(a.t),hex:clean(a.hex,12),
   lat:validPosition?lat:null,lon:validPosition?lon:null,positionAgeSeconds:validPosition?posAge:null,
   seenSeconds:age,altitude:a.alt_baro==='ground'?'ground':number(a.alt_baro),speed:number(a.gs),track:number(a.track)};
 }
 async function get(raw){
  const code=String(raw||'').toUpperCase().replace(/\s/g,'');
  const match=/^(?:VN|HVN)([0-9]{1,5})$/.exec(code);
  if(!match)return result('unsupported');
  const callsign='HVN'+String(Number(match[1]));
  const t=now(),b=Math.floor(t/DAY);
  if(bucket!==b){bucket=b;used=0;cache.clear();}
  const cached=cache.get(callsign);
  if(cached&&t-cached.at<FIVE_MINUTES)return {...cached.data,cached:true};
  if(pending.has(callsign))return pending.get(callsign);
  if(t<blockedUntil||used>=limit)return result('limit');
  used++;
  const work=(async()=>{
   let data;
   try{
    const response=await fetchImpl('https://api.adsb.lol/v2/callsign/'+callsign,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000),redirect:'error'});
    if(response.status===429){
     const h=response.headers.get('retry-after'),seconds=Number(h);
     const retry=h&&Number.isFinite(seconds)?t+seconds*1000:Date.parse(h||'');
     blockedUntil=Number.isFinite(retry)&&retry>t?retry:(b+1)*DAY;
     data=result('limit');
    }else if(!response.ok){data=result('unavailable');}
    else{
     const body=await response.json();
     const rows=Array.isArray(body.ac)?body.ac.filter(a=>a&&String(a.flight||'').trim().toUpperCase()===callsign&&typeof a.seen==='number'&&a.seen>=0&&a.seen<=120):null;
     data=!rows?result('unavailable'):rows.length===1?result('candidate',{aircraft:normalize(rows[0])}):result(rows.length?'ambiguous':'not_found');
    }
   }catch{data=result('unavailable');}
   cache.set(callsign,{at:now(),data});
   return data;
  })();
  pending.set(callsign,work);
  try{return await work;}finally{pending.delete(callsign);}
 }
 return {get};
}
