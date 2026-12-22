/** Read-only matching in the active user's workspace. No network calls or storage writes. */
import {icaoFor} from './parsers.js';

export function normalizeFlightCode(value){
 const code=String(value??'').trim().toUpperCase().replace(/\s/g,'');
 const match=/^([A-Z]{2,3})(\d{1,5})([A-Z]?)$/.exec(code);
 if(!match)return '';
 // Explicit airline alias only; other IATA/ICAO prefixes are never guessed.
 return (match[1]==='HVN'?'VN':match[1])+String(Number(match[2]))+match[3];
}
function validDay(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;}
const airport=value=>icaoFor(String(value||'').trim().toUpperCase());
// Historical schedule is a reference only. Rebase UTC clock and relative day,
 // including an overnight arrival, to the selected new flight date.
export function referenceSchedule(flight,date){
 const result={};
 if(!validDay(flight?.date)||!validDay(date))return result;
 const oldDay=Date.parse(flight.date+'T00:00:00Z'),newDay=Date.parse(date+'T00:00:00Z');
 for(const key of ['out','in']){
  const value=flight.scheduled?.[key];
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z$/.test(value)||!validDay(value.slice(0,10)))continue;
  const t=Date.parse(value),offset=(Date.parse(value.slice(0,10)+'T00:00:00Z')-oldDay)/86400000;
  if(!Number.isFinite(t)||Math.abs(offset)>1)continue;
  result[key]=new Date(newDay+offset*86400000).toISOString().slice(0,10)+'T'+value.slice(11,16)+':00.000Z';
 }
 if(result.out&&result.in&&(Date.parse(result.in)<Date.parse(result.out)||Date.parse(result.in)-Date.parse(result.out)>24*3600000))return {};
 return result;
}
export function lookupFlights(flights,{flightNo,date,excludeId}={}){
 const code=normalizeFlightCode(flightNo);
 if(!code||!validDay(date))return {kind:'none',matches:[],routes:[]};
 const candidates=(flights||[]).filter(f=>f.id!==excludeId&&normalizeFlightCode(f.flightNo)===code);
 const matches=candidates.filter(f=>f.date===date).map(f=>structuredClone(f));
 if(matches.length)return {kind:matches.length===1?'same-day':'ambiguous',matches,routes:[]};
 const routes=[],seen=new Set();
 for(const f of candidates.filter(f=>f.confirmed&&validDay(f.date)&&f.date<date&&/^[A-Z]{3,4}$/.test(f.dep)&&/^[A-Z]{3,4}$/.test(f.dest)).sort((a,b)=>b.date.localeCompare(a.date))){
  const key=airport(f.dep)+'>'+airport(f.dest);if(seen.has(key))continue;seen.add(key);
  routes.push({dep:f.dep,dest:f.dest,date:f.date,scheduled:referenceSchedule(f,date)});if(routes.length===12)break;
 }
 return {kind:routes.length?'history':'none',matches:[],routes};
}
const scanKeys=['dep','dest','actual.out','actual.off','actual.on','actual.in'];
const valueFor=(flight,key)=>key.startsWith('actual.')?flight?.actual?.[key.slice(7)]:flight?.[key];
export function scanComparison(previous,scan){
 return scanKeys.map(key=>{
  const before=valueFor(previous,key)||null,after=valueFor(scan,key)||null;
  const equal=before&&after&&(key.startsWith('actual.')?Date.parse(before)===Date.parse(after):airport(before)===airport(after));
  return {key,before,after,state:!after?'missing':!before?'new':equal?'same':'different'};
 });
}
export function prepareScanDraft(previous,scan){
 if(previous&&(!normalizeFlightCode(scan.flightNo)||normalizeFlightCode(previous.flightNo)!==normalizeFlightCode(scan.flightNo)||previous.date!==scan.date))throw Error('Ảnh và bản ghi không khớp chuyến/ngày UTC. Kiểm tra lại trước khi ghép.');
 const draft={...structuredClone(previous||{}),...structuredClone(scan),id:previous?.id||scan.id,confirmed:false};
 draft.flightNo=previous?.flightNo||scan.flightNo; // Keep the existing key/alias; do not re-key cloud records.
 draft.dep=scan.dep||previous?.dep||'';draft.dest=scan.dest||previous?.dest||'';
 draft.actual={...previous?.actual};for(const k of ['out','off','on','in'])if(scan.actual?.[k])draft.actual[k]=scan.actual[k];
 draft.scheduled=structuredClone(previous?.scheduled||{});
 // If a scan shows a different actual route, retain the original planned airports.
 if(previous)for(const key of ['dep','dest']){
  if(!draft.scheduled[key]&&previous[key]&&icaoFor(previous[key])!==icaoFor(draft[key]))draft.scheduled[key]=previous[key];
 }
 for(const k of ['role','captainId','foId','crewIds','picMinutes','nightMinutes','logbook','auditTrail'])if(previous?.[k]!==undefined)draft[k]=structuredClone(previous[k]);
 draft.aircraft=previous?.aircraft||scan.aircraft||'';draft.reg=previous?.reg||scan.reg||'';
 draft.note=previous?.note||scan.note||'';
 return draft;
}


// Optional entry defaults. Local to the current account and browser, never modify saved flights.
export function normalizeEntryPrefixes(value={}){
 const flight=String(value.flight??'').trim().toUpperCase();
 const registration=String(value.registration??'').trim().toUpperCase();
 if(flight&&!/^[A-Z]{2,3}$/.test(flight))throw Error('Flight number prefix: nhập 2–3 chữ cái, ví dụ HVN.');
 if(registration&&!/^[A-Z0-9]{1,3}-[A-Z0-9]{0,3}$/.test(registration))throw Error('Registration prefix: ví dụ VN-A hoặc VN-.');
 return {flight,registration};
}
const entryPrefixKey=scope=>'avilog_entry_prefixes_v1:'+scope;
export function readEntryPrefixes(storage,scope){
 try{return normalizeEntryPrefixes(JSON.parse(storage.getItem(entryPrefixKey(scope))||'{}'));}catch{return {flight:'',registration:''};}
}
export function writeEntryPrefixes(storage,scope,value){
 const normalized=normalizeEntryPrefixes(value);
 storage.setItem(entryPrefixKey(scope),JSON.stringify(normalized));return normalized;
}
export function completeEntryIdentifier(value,prefix,{optional=false}={}){
 const raw=String(value??'').toUpperCase().replace(/\s/g,'');
 if(!raw)return '';
 if(prefix&&raw===prefix)return optional?'':raw;
 return prefix&&/^\d+[A-Z]?$/.test(raw)?prefix+raw:raw;
}

// Identity checks precede any user-confirmed fallback; a known conflict cannot be overwritten.
export function scanTargetConflict(target,scan){
 if(!target)return '';
 if(scan.date&&target.date!==scan.date)return 'Ngày OUT UTC khác chuyến đang mở.';
 const code=normalizeFlightCode(scan.flightNo),targetCode=normalizeFlightCode(target.flightNo);
 if(code&&targetCode&&code!==targetCode)return 'Số hiệu trên ảnh khác chuyến đang mở.';
 for(const key of ['dep','dest']){
  if(scan[key]&&target[key]&&airport(scan[key])!==airport(target[key]))return 'Hành trình trên ảnh khác chuyến đang mở.';
 }
 return '';
}

// Every merge candidate must match identity; same number/day is not sufficient.
export function verifyScanMergeTarget(records,id,scan){
 const matches=(records||[]).filter(r=>r.id===id);
 if(matches.length!==1)throw Error('Không tìm thấy duy nhất bản ghi được chọn. Mở lại danh sách.');
 const record=matches[0];
 if(!normalizeFlightCode(scan?.flightNo)||!scan?.date)throw Error('Thiếu số hiệu hoặc ngày UTC đã đối chiếu.');
 const conflict=scanTargetConflict(record,scan);
 if(conflict)throw Error(conflict+' Không ghép ảnh vào chuyến này.');
 return structuredClone(record);
}
