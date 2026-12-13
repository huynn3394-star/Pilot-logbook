import {savedReportTiming,weatherSourceURL,weatherProductFreshness} from './weather-report.js';

const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Provider line wrapping is presentation only. Keep the report tokens intact.
export function formatMETARReport(value){
 return String(value??'').replace(/\s+/g,' ').trim();
}

export function formatTAFReport(value){
 return formatMETARReport(value).replace(/ (PROB(?:30|40)(?: TEMPO)?|FM\d{6}|BECMG|TEMPO)(?= |$)/g,'\n$1');
}

// Work on raw-text offsets, then escape every piece. Never regex-replace generated HTML.
// Visibility groups are identified by their position, not by any four-digit
// number in the bulletin (issue times, cloud heights, RVR and remarks differ).
const windGroup=/^(?:\d{3}|VRB|\/{3})(?:\d{2,3}|\/{2})(?:G\d{2,3})?(?:KT|MPS|KMH)$/i;
const visibilityGroup=/^\d{4}(?:NDV)?$/i;
const visibilityContext=token=>windGroup.test(token)||/^\d{3}V\d{3}$/i.test(token)||/^(?:\d{4}\/\d{4}|FM\d{6}|BECMG|TEMPO|PROB30|PROB40)$/i.test(token);
const drizzleGroup=token=>/^[+-]?(?:FZ|SH|TS)?(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP){1,3}$/i.test(token)&&/DZ/i.test(token);
export function highlightWeatherReport(value){
 const raw=String(value??'');let html='',cursor=0,previous='',previousWasVisibility=false,remarks=false;
 for(const match of raw.matchAll(/[A-Z0-9+/_-]+/gi)){
  const token=match[0],ranges=[];
  if(/^RMK$/i.test(token))remarks=true;
  const cloud=token.match(/^(?:SCT|BKN|OVC)(\d{3})(?:CB|TCU)?$/i);
  const lowCloud=!remarks&&cloud&&Number(cloud[1])<6;
  const isVisibility=!remarks&&visibilityGroup.test(token)&&visibilityContext(previous);
  const isDirectional=!remarks&&previousWasVisibility&&/^\d{4}(?:N|NE|E|SE|S|SW|W|NW)$/i.test(token);
  if(/^(?:RE|VC)?[+-]?TSRA(?:(?:DZ|SN|SG|IC|PL|GR|GS|UP)){0,3}$/i.test(token)){
   const part=token.match(/[+-]?TSRA/i);ranges.push([part.index,part[0].length,'weather-attention-word']);
   if(!remarks&&drizzleGroup(token)){const dz=token.match(/DZ/i);ranges.push([dz.index,dz[0].length,'weather-caution-word']);}
  }else if(/^CB$/i.test(token)){ranges.push([0,2,'weather-attention-word']);}
  else if(/^(?:FEW|SCT|BKN|OVC|VV|\/\/\/)(?:\d{3}|\/\/\/)CB$/i.test(token)){if(lowCloud)ranges.push([0,token.length-2,'weather-caution-word']);ranges.push([token.length-2,2,'weather-attention-word']);}
  else if(!remarks&&(/^BR$/i.test(token)||drizzleGroup(token)||lowCloud||((isVisibility||isDirectional)&&Number(token.slice(0,4))<=1000))){ranges.push([0,token.length,'weather-caution-word']);}
  for(const [start,length,cls] of ranges){
   const from=match.index+start;
   html+=escapeHTML(raw.slice(cursor,from))+'<mark class="'+cls+'">'+escapeHTML(raw.slice(from,from+length))+'</mark>';
   cursor=from+length;
  }
  previous=token;previousWasVisibility=isVisibility;
 }
 return html+escapeHTML(raw.slice(cursor));
}

// A remark mentioning SPECI or a TAF is not a special observation.
export function speciObservation(report,station){
 const raw=report?.metar;
 if(typeof raw!=='string'||raw.length>32768||report.station!==station)return null;
 const match=raw.match(/^\s*SPECI\s+(?:COR\s+)?([A-Z]{4})\s+(\d{2})(\d{2})(\d{2})Z\b/i);
 if(!match||match[1].toUpperCase()!==station||+match[2]<1||+match[2]>31||+match[3]>23||+match[4]>59||/\b(?:NIL|CNL)\b/.test(raw))return null;
 const timing=savedReportTiming(report,'metar'),anchor=report.productFetchedAt?.metar||report.fetchedAt;
 return {station,raw,issueCode:match[2]+match[3]+match[4]+'Z',issuedAt:timing?.station===station?timing.issuedAt:null,fetchedAt:anchor||null,source:weatherSourceURL(report.sources?.metar,station,'metar')?report.sources.metar:null};
}

export function collectSpeciAlerts(groups,snapshot,{now=Date.now(),offline=false}={}){
 const selected=new Map();
 for(const group of groups||[])for(const station of group.airports||[]){
  if(!/^[A-Z]{4}$/.test(station))continue;
  if(!selected.has(station))selected.set(station,[]);
  if(!selected.get(station).includes(group.name))selected.get(station).push(group.name);
 }
 const alerts=[];
 for(const [station,names] of selected){
  const report=snapshot?.reports?.[station],entry=speciObservation(report,station);if(!entry)continue;
  const flags=[],issued=Date.parse(entry.issuedAt),fetched=Date.parse(entry.fetchedAt);
  if(offline)flags.push('OFFLINE · BẢN ĐÃ LƯU');
  if(snapshot.errors?.[station]||report.stale||report.staleProducts?.metar)flags.push('CHƯA CẬP NHẬT ĐƯỢC · GIỮ BẢN CŨ');
  if(!Number.isFinite(issued)||!Number.isFinite(fetched)||issued>now+600000||fetched>now+600000)flags.push('GIỜ BẢN TIN CẦN KIỂM TRA');
  else if(now-issued>7200000)flags.push('BẢN TIN CŨ · TRÊN 2 GIỜ');
  else if(weatherProductFreshness(report,'metar',{now}).due&&!offline)flags.push('BẢN LƯU · ĐANG CHỜ KỲ MỚI');
  alerts.push({...entry,groups:names,flags});
 }
 return alerts.sort((a,b)=>(Date.parse(b.issuedAt)||0)-(Date.parse(a.issuedAt)||0)||a.station.localeCompare(b.station));
}
const utc=value=>{const time=Date.parse(value);return Number.isFinite(time)?new Date(time).toISOString().slice(0,16).replace('T',' ')+' UTC':'chưa xác định';};
export function renderSpeciAlerts(alerts,{label=station=>station}={}){
 if(!alerts.length)return '';
 return '<h2>SPECI · '+alerts.length+' sân bay</h2><p class="weather-speci-hint">Bản tin đặc biệt trong danh sách đã lưu · kiểm tra giờ và nguồn.</p>'+alerts.map(a=>'<article class="weather-speci-item"><div class="weather-speci-head"><strong>'+escapeHTML(label(a.station))+(label(a.station)!==a.station?' / '+escapeHTML(a.station):'')+' · SPECI</strong><button type="button" class="btn small" data-speci-open="'+escapeHTML(a.station)+'">Xem bản tin</button></div><p>Phát hành: '+escapeHTML(a.issuedAt?utc(a.issuedAt):a.issueCode+' · chưa xác định ngày đầy đủ')+'<br>Lấy dữ liệu: '+escapeHTML(utc(a.fetchedAt))+'</p><p class="weather-speci-groups">'+escapeHTML(a.groups.join(' · '))+'</p>'+(a.flags.length?'<p class="weather-speci-flags">'+escapeHTML(a.flags.join(' · '))+'</p>':'')+'</article>').join('');
}

// Keep status labels with the airport, not on an extra row below the report.
export function renderWeatherStationIdentity(station,{saved=false,hasSpeci=false,current=false,label=station}={}){
 return '<span class="weather-station-identity"><strong>'+escapeHTML(label)+'</strong>'+(label!==station?'<small class="weather-code-secondary">'+escapeHTML(station)+'</small>':'')+(hasSpeci?'<span class="weather-speci-badge">SPECI</span>':'')+(saved?'<span class="weather-row-saved">Bản lưu</span>':current?'<span class="weather-row-current">Current</span>':'')+'</span>';
}
