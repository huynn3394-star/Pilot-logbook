import {weatherICAO} from './weather-airport-codes.js';
import {connect} from '../lib/storage.js';
import {weatherSourceURL,mergeWeatherProducts,savedReportTiming,weatherRefreshAt,WEATHER_RETRY_MS} from './weather-report.js';
export function normalizeAirports(list){
 if(!Array.isArray(list))throw Error('Danh sách sân bay không hợp lệ.');
 if(list.some(value=>typeof value!=='string'))throw Error('Mã sân bay phải là chữ.');
 const values=[...new Set(list.map(value=>weatherICAO(value)))];
 if(values.length>40||values.some(v=>!/^[A-Z]{4}$/.test(v)))throw Error('Nhập ICAO 4 chữ cái hoặc IATA có hỗ trợ; tối đa 40 sân bay.');return values;
}
// Weather is public bulletin data in a workspace-scoped cache. Retry only
// transient storage failures; never clear or recreate user storage.
export async function retryWeatherStorage(operation,{delay=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 for(let attempt=0;;attempt++){
  try{return await operation();}
  catch(error){
   if(attempt>=2||!['UnknownError','AbortError','InvalidStateError','TransactionInactiveError'].includes(error?.name))throw error;
   await delay(250*(attempt+1));
  }
 }
}
async function readCache(key){const db=await connect();return new Promise((resolve,reject)=>{const tx=db.transaction('workspace'),r=tx.objectStore('workspace').get(key);let value;r.onsuccess=()=>{value=r.result;};tx.oncomplete=()=>resolve(value);tx.onabort=tx.onerror=()=>reject(tx.error||r.error||new DOMException('Weather cache read aborted','AbortError'));});}
// Read/merge/write in one transaction: another tab's newer bulletin wins even if
// this watch loaded its snapshot before that tab refreshed. Preserve other stations.
async function writeCache(key,value){
 const db=await connect();return new Promise((resolve,reject)=>{
  const tx=db.transaction('workspace','readwrite'),store=tx.objectStore('workspace'),request=store.get(key);let merged;
  request.onsuccess=()=>{try{merged=mergeWeatherCache(request.result,value);store.put(merged,key);}catch{tx.abort();}};
  tx.oncomplete=()=>resolve(merged);tx.onabort=tx.onerror=()=>reject(tx.error||Error('Không lưu được bản tin.'));
 });
}
export function mergeWeatherCache(previous,incoming){
 const reports={},attempts={};
 for(const envelope of [previous,incoming])for(const [station,value]of Object.entries(envelope?.attempts||{})){
  if(/^[A-Z]{4}$/.test(station)&&typeof value==='string'&&Number.isFinite(Date.parse(value))&&(!attempts[station]||Date.parse(value)>Date.parse(attempts[station])))attempts[station]=value;
 }
 for(const envelope of [previous,incoming])for(const [station,value]of Object.entries(envelope?.reports||{})){
  if(!/^[A-Z]{4}$/.test(station))continue;
  try{const valid=report(value,station);reports[station]=reports[station]?mergeWeatherProducts(reports[station],valid,{cacheSnapshot:true}):valid;}catch{}
 }
 return {reports,attempts};
}

function report(data,station){
 if(!data||data.station!==station||typeof data.provider!=='string'||data.provider.length>160||typeof data.fetchedAt!=='string'||!Number.isFinite(Date.parse(data.fetchedAt)))throw Error('Bản tin không khớp sân bay/thời điểm.');
 const value={station,provider:data.provider,fetchedAt:data.fetchedAt,metar:null,taf:null,sources:{},productFetchedAt:{},productIssuedAt:{},staleProducts:{}};
 for(const product of['metar','taf'])if(data[product]!==null&&data[product]!==undefined){
  if(typeof data[product]!=='string'||data[product].length>32768||/data:image\//i.test(data[product]))throw Error('Bản tin chữ không hợp lệ.');
  const source=data.sources?.[product];if(!weatherSourceURL(source,station,product))throw Error('Nguồn bản tin không hợp lệ.');value[product]=data[product];value.sources[product]=source;
  const anchor=data.productFetchedAt?.[product]||data.fetchedAt;if(typeof anchor!=='string'||!Number.isFinite(Date.parse(anchor)))throw Error('Thời điểm bản tin không hợp lệ.');value.productFetchedAt[product]=anchor;if(data.stale||data.staleProducts?.[product]===true)value.staleProducts[product]=true;
  const timing=savedReportTiming(data,product);if(!timing||timing.station!==station||Date.parse(timing.issuedAt)>Date.parse(anchor)+600000||/\bNIL\b/.test(data[product]))throw Error('Nội dung hoặc ngày bản tin không hợp lệ.');value.productIssuedAt[product]=timing.issuedAt;
 }
 if(!value.metar&&!value.taf)throw Error('Nguồn chưa có METAR/TAF hiện hành cho sân bay này.');if(data.stale)value.stale=true;return value;
}
export function createWeatherWatch({uid=null,airports=[],fetchImpl=fetch,now=()=>new Date(),isCurrent=()=>true,readCache:load=readCache,writeCache:save=writeCache,adaptive=false}={}){
 let selected=normalizeAirports(airports),reports={},attempts={},errors={},cacheError=null,active=true,pending=null,loading=[];const versions=new Map(),pollAttempts=new Map(),listeners=new Set(),controllers=new Set(),scope=uid?'account:'+uid:'guest',key='weather-watch:v2:'+scope,legacyKey='weather-watch:v1:'+scope;
 const current=()=>active&&isCurrent(),snapshot=()=>({airports:[...selected],reports:structuredClone(Object.fromEntries(Object.entries(reports).filter(([s])=>selected.includes(s)))),errors:{...errors},loading:loading.filter(station=>selected.includes(station)),cacheError});
 const emit=()=>{if(current())for(const fn of listeners)fn(snapshot());};
 // v2 is isolated from pre-upgrade tabs that still overwrite the entire v1 key.
 const ready=(async()=>{try{let cached=await retryWeatherStorage(()=>load(key)),migrate=false;if(!cached){cached=await retryWeatherStorage(()=>load(legacyKey));migrate=Boolean(cached);}if(!current())return;attempts=mergeWeatherCache(null,{attempts:cached?.attempts}).attempts;for(const [station,value]of Object.entries(cached?.reports||{})){if(!selected.includes(station))continue;try{reports[station]=report(value,station);}catch{}}if(migrate)await persist();}catch{cacheError='Không đọc được bản tin đã lưu.';}emit();})();
 async function persist(){
  if(!current())return;
  try{
   const saved=await retryWeatherStorage(()=>save(key,{reports:structuredClone(reports),attempts:{...attempts}}));
   if(!current())return;
   attempts=mergeWeatherCache({attempts},{attempts:saved?.attempts}).attempts;
   // The transaction may include newer bulletins saved by another tab.
   for(const [station,value]of Object.entries(saved?.reports||{})){
    if(!selected.includes(station))continue;
    const cached=report(value,station);
    reports[station]=reports[station]?mergeWeatherProducts(cached,reports[station],{cacheSnapshot:true}):cached;
   }
   cacheError=null;
  }catch{if(current())cacheError='Không lưu được bản tin offline. Kiểm tra dung lượng và thử cập nhật lại.';}
 }
 function stationRefreshAt(station){
  if(adaptive)return pollAttempts.has(station)?pollAttempts.get(station)+WEATHER_RETRY_MS:now().getTime();
  return weatherRefreshAt(reports[station],attempts[station],now().getTime());
 }
 async function refresh({force=false}={}){
  await ready;if(!current())return snapshot();
  if(pending){await pending;if(current()&&force)return refresh({force:true});if(current()&&selected.some(s=>!reports[s]&&!errors[s]))return refresh();return snapshot();}
  if(globalThis.navigator?.onLine===false){emit();return snapshot();}
  const work=selected.filter(s=>force||stationRefreshAt(s)<=now().getTime());let index=0;
  if(!work.length)return snapshot();
  // Fetch concurrently, but publish one complete batch. Keep the previous reports
  // visible while requests finish, and avoid a full list repaint/cache write per airport.
  pending=Promise.resolve().then(async()=>{
   const results=new Map(),failures=new Map();
   loading=work;
   emit();
   const worker=async(queue=work)=>{while(current()&&index<queue.length){
    const station=queue[index++];
    if(!selected.includes(station))continue;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),35000);
    controllers.add(controller);
    try{
     const response=await fetchImpl('/api/weather?station='+station+(force?'&refresh=1':''),{signal:controller.signal,cache:'no-store'});
     if(!response.ok)throw Error('Không kết nối được nguồn thời tiết.');
     const raw=await response.json();
     if(current()&&selected.includes(station)){results.set(station,report(raw,station));failures.delete(station);versions.delete(station);}
    }catch(error){
     if(current()&&selected.includes(station))failures.set(station,error.name==='AbortError'?'Nguồn phản hồi chậm; bấm cập nhật để thử lại.':error.message);
    }
    finally{attempts[station]=now().toISOString();clearTimeout(timer);controllers.delete(controller);}
   }};
   if(adaptive){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),35000);controllers.add(controller);
    try{
     const params=new URLSearchParams({stations:work.join(',')});
     if(force)params.set('refresh','1');
     const known=work.filter(s=>reports[s]&&versions.has(s)).map(s=>s+':'+versions.get(s)).join(',');if(known)params.set('known',known);
     const response=await fetchImpl('/api/weather?'+params,{signal:controller.signal,cache:'no-store'});
     if(!response.ok)throw Error('Không kết nối được nguồn thời tiết.');
     const raw=await response.json();
     for(const station of work){
      if(!current()||!selected.includes(station))continue;
      try{
       if(raw.reports?.[station]){
        results.set(station,report(raw.reports[station],station));
        if(/^[a-f0-9]{24}$/.test(raw.versions?.[station]||''))versions.set(station,raw.versions[station]);
       }else if(raw.unchanged?.includes(station)&&reports[station]&&versions.has(station)){delete errors[station];}
       else throw Error(raw.errors?.[station]||'Nguồn chưa có bản tin hiện hành.');
      }catch(error){failures.set(station,error.message);versions.delete(station);}
     }
    }catch(error){for(const station of work)if(current()&&selected.includes(station))failures.set(station,error.message||'Không cập nhật được nguồn thời tiết.');}
    finally{const time=now().getTime();for(const station of work){pollAttempts.set(station,time);attempts[station]=new Date(time).toISOString();}clearTimeout(timer);controllers.delete(controller);}
    // If the batch route fails or omits a station, try the existing single-station
    // route on an explicit refresh. Limit fallback to four airports per tap.
    if(force&&current()&&globalThis.navigator?.onLine!==false&&failures.size){
      const retry=[...failures.keys()].slice(0,4);index=0;
      await Promise.all(Array.from({length:Math.min(2,retry.length)},()=>worker(retry)));
    }
   }else await Promise.all(Array.from({length:Math.min(4,work.length)},()=>worker()));
   if(!current())return;
   let updated=false;
   for(const [station,value]of results){
    if(!selected.includes(station))continue;
    reports[station]=mergeWeatherProducts(reports[station],value);
    delete errors[station];
    updated=true;
   }
   for(const [station,error]of failures)if(selected.includes(station))errors[station]=error;
   if(updated||failures.size)await persist();
  }).finally(()=>{loading=[];pending=null;emit();});
  await pending;return snapshot();
 }
 return{ready,snapshot,refresh,nextRefreshAt:()=>selected.length?Math.min(...selected.map(stationRefreshAt)):Infinity,setAirports(list){selected=normalizeAirports(list);for(const s of pollAttempts.keys())if(!selected.includes(s)){pollAttempts.delete(s);versions.delete(s);}for(const s of Object.keys(reports))if(!selected.includes(s))delete reports[s];for(const s of Object.keys(errors))if(!selected.includes(s))delete errors[s];emit();},subscribe(fn){listeners.add(fn);fn(snapshot());return()=>listeners.delete(fn);},dispose(){active=false;for(const c of controllers)c.abort();listeners.clear();}};
}
