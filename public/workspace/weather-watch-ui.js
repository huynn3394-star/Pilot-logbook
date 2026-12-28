import {normalizeAirportVariation,resolveRunwayHeading,readAirportVariation,writeAirportVariation,airportReviewHTML,airportWindContext,airportNoteCategories,readAirportNotes,writeAirportNote,airportNotesHTML,AIRPORT_REVIEW_TTL_MS,airportReviewCacheState,readAirportReviewCache,saveAirportReviewCache} from './airport-review.js';
import {normalizeAirports} from './weather-watch.js';
import {validateWeatherGroups} from './weather-groups.js';
import {mountWeatherTrend} from './weather-trend-ui.js';
import {weatherICAO,weatherIATA,weatherAirportLabel,readWeatherCodeMode,saveWeatherCodeMode} from './weather-airport-codes.js';
import {weatherProductFreshness,weatherSourceURL,weatherCompactStatus} from './weather-report.js';
import {isViewVisible} from '../ui/companion-navigation.js';
import {formatMETARReport,formatTAFReport,highlightWeatherReport,collectSpeciAlerts,renderSpeciAlerts,renderWeatherStationIdentity} from './weather-attention.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// View-only helpers. Never query a provider or change saved airport membership.
export function matchesWeatherStation(station,query){
 const code=String(station??'').trim().toUpperCase(),term=String(query??'').trim().toUpperCase();
 return !term||code.includes(term)||(/^[A-Z]{1,3}$/.test(term)&&Boolean(weatherIATA(code)?.includes(term)))||(/^[A-Z]{3}$/.test(term)&&weatherICAO(term)===code);
}
export function weatherGroupProduct(viewState,groupId){
 const products=viewState?.products;
 return products&&Object.hasOwn(products,groupId)&&products[groupId]==='taf'?'taf':'metar';
}
export function weatherProductState(report,product,{now=Date.now(),offline=false,error=false}={}){
 const freshness=weatherProductFreshness(report,product,{now}),hasReport=Boolean(report?.[product]);
 const retained=hasReport&&Boolean(error||report?.stale||report?.staleProducts?.[product]);
 const unavailable=hasReport&&Boolean(offline||retained);
 return {...freshness,retained,offline:hasReport&&offline,saved:hasReport&&(freshness.saved||unavailable||freshness.timing?.cancelled)};
}
const utcLabel=value=>Number.isFinite(Date.parse(value))?new Date(value).toISOString().slice(0,16).replace('T',' ')+' UTC':'Chưa xác định';
export function weatherProductMetadata(report,product,options={}){
 if(!report?.[product])return null;
 const state=weatherProductState(report,product,options),t=state.timing,station=report.station,source=report.sources?.[product];
 const flags=[state.offline?'OFFLINE · BẢN ĐÃ LƯU':'',state.retained?'CHƯA CẬP NHẬT ĐƯỢC · GIỮ BẢN CŨ':'',state.invalid?'GIỜ BẢN TIN CẦN KIỂM TRA':'',t?.cancelled?'BẢN TIN HỦY':'',state.expired?'HẾT HIỆU LỰC':state.old?'BẢN TIN CŨ':'',state.due&&!state.expired&&!state.old&&!t?.cancelled?'ĐANG CHỜ KỲ MỚI':''].filter(Boolean);
 return {issued:utcLabel(t?.issuedAt),received:utcLabel(report.productFetchedAt?.[product]||report.fetchedAt),validFrom:t?.validFrom?utcLabel(t.validFrom):null,validTo:t?.validTo?utcLabel(t.validTo):null,source:weatherSourceURL(source,station,product)?source:null,flags};
}
export function mountWeatherWatch({element,watch,getGroups,onGroups,viewState={},notesScope=null,isCurrent=()=>true,onError=()=>{}}){
 let disposed=false,optionsKey='',managerKey='',cardsHTML='',searchActive=false,timer,ageTimer;
 const airportReviews=new Map(),airportPending=new Set(),tropopauseCache=new Map(),tropopausePending=new Set(),modelVariations=new Map(),modelPending=new Set();let modelDisabled=false;
 function requestModelVariation(station,state,manual){
  if(manual||modelDisabled||disposed||!isCurrent()||!isViewVisible()||navigator.onLine===false||modelPending.size||!state?.data?.runways?.some(r=>!resolveRunwayHeading(r,'le')||!resolveRunwayHeading(r,'he')))return;
  const previous=modelVariations.get(station);if(previous&&Date.now()<previous.retryAt)return;
  modelPending.add(station);
  fetch('/api/airport-variation?station='+encodeURIComponent(station),{cache:'no-store',signal:AbortSignal.timeout(12000)}).then(async r=>{
   if(!r.ok)throw Error('WMM unavailable');const data=await r.json();if(data.station!==station)throw Error('Invalid station');if(data.enabled===false)modelDisabled=true;
   const value=data.variation?.kind==='wmm'?normalizeAirportVariation(data.variation):null;
   modelVariations.set(station,{value,retryAt:Date.now()+(value?30*86400000:10*60000)});
  }).catch(()=>modelVariations.set(station,{value:null,retryAt:Date.now()+10*60000})).finally(()=>{modelPending.delete(station);if(!disposed&&isCurrent())renderAirportReviews();});
 }
 function requestTropopause(station){if(disposed||!isCurrent()||navigator.onLine===false||!isViewVisible()||tropopausePending.has(station))return;const old=tropopauseCache.get(station);if(old&&Date.now()<old.retryAt)return;tropopausePending.add(station);fetch('/api/tropopause?station='+station,{signal:AbortSignal.timeout(22000),cache:'no-store'}).then(async r=>{if(!r.ok)throw Error(r.status===404?'missing':r.status===429?'busy':'unavailable');const data=await r.json();if(data.station!==station||!Number.isFinite(data.heightGpm)||data.heightGpm<4000||data.heightGpm>24000||!Number.isFinite(Date.parse(data.validAt))||Math.abs(Date.parse(data.validAt)-Date.now())>3*3600000)throw Error('invalid');tropopauseCache.set(station,{data,retryAt:Date.now()+(data.stale?2:30)*60000});}).catch(error=>tropopauseCache.set(station,{...(old?.data?{data:{...old.data,stale:true}}:{}),error:true,reason:error.name==='TimeoutError'||error.name==='AbortError'?'timeout':['missing','busy','invalid','unavailable'].includes(error.message)?error.message:'unavailable',retryAt:Date.now()+2*60000})).finally(()=>{tropopausePending.delete(station);if(!disposed&&isCurrent())renderAirportReviews();});}
 function preloadAirportReviews(){
  if(disposed||!isCurrent())return;
  const stations=[...new Set(getGroups().flatMap(g=>g.airports||[]))].filter(s=>/^[A-Z]{4}$/.test(s)),now=Date.now();
  const due=[];
  for(const station of stations){
   if(!airportReviews.has(station)){let cached=null;try{cached=readAirportReviewCache(window.localStorage,station,now);}catch{}if(cached)airportReviews.set(station,cached);}
   const state=airportReviews.get(station);
   if(airportPending.has(station)||navigator.onLine===false||now<(state?.retryAt||0))continue;
   if(state?.data&&!state.data.stale&&now-Date.parse(state.data.fetchedAt)<AIRPORT_REVIEW_TTL_MS)continue;
   due.push(station);
  }
  // One request per batch of saved ICAO codes, independent of open rows or search.
  for(let offset=0;offset<due.length;offset+=40){
   const batch=due.slice(offset,offset+40);batch.forEach(s=>airportPending.add(s));
   const fail=(station,missing=false)=>{const old=airportReviews.get(station);airportReviews.set(station,old?.data?{data:{...old.data,stale:true},at:0,retryAt:Date.now()+(missing?AIRPORT_REVIEW_TTL_MS:60000)}:{error:missing?'Nguồn chưa có dữ liệu sân bay. Xem mLido/AIP.':'Chưa có dữ liệu sân bay hoặc đang offline. Xem mLido/AIP.',at:0,retryAt:Date.now()+(missing?AIRPORT_REVIEW_TTL_MS:60000)});};
   fetch('/api/airport-review?stations='+encodeURIComponent(batch.join(',')),{signal:AbortSignal.timeout(30000)})
    .then(async r=>{if(!r.ok)throw Error('Airport batch unavailable');const data=await r.json();if(!data.reports||!Array.isArray(data.missing))throw Error('Invalid airport batch');return data;})
    .then(({reports,missing})=>{for(const station of batch){
     const next=airportReviewCacheState(reports[station],station);
     if(!next){fail(station,missing.includes(station));continue;}
     if(next.data.stale)next.retryAt=Date.now()+60000;else try{saveAirportReviewCache(window.localStorage,station,next.data);}catch{}
     airportReviews.set(station,next);
    }})
    .catch(()=>batch.forEach(station=>fail(station)))
    .finally(()=>{batch.forEach(s=>airportPending.delete(s));if(!disposed&&isCurrent())renderAirportReviews();});
  }
 }
 function renderAirportReviews(){
  if(disposed||!isCurrent()||element.querySelector('[data-wx-view=watchlist]')?.hidden)return;
  preloadAirportReviews();
  const snapshot=watch.snapshot(),now=Date.now();
  for(const node of cards.querySelectorAll('[data-airport-review]')){
   const row=node.closest('[data-weather-station]'),station=row?.dataset.weatherStation;
   if(!station||!row.open||row.hidden||row.closest('[data-weather-group]')?.hidden||!row.closest('[data-weather-group]')?.querySelector(':scope>details')?.open)continue;
   const detailKey='airport-wind:'+row.closest('[data-weather-group]')?.dataset.weatherGroup+':'+station;
   const detail=node.querySelector('[data-airport-wind-details]');
   if(detail)viewState.open[detailKey]=detail.open;
   requestTropopause(station);const trop=tropopauseCache.get(station);const state=airportReviews.get(station),manual=notesScope?readAirportVariation(window.localStorage,notesScope,station):null;requestModelVariation(station,state,manual);const context=airportWindContext(snapshot.reports[station],{offline:navigator.onLine===false,error:snapshot.errors[station]}),display=state?.data?{...state,data:{...state.data,stale:state.data.stale||now-Date.parse(state.data.fetchedAt)>=AIRPORT_REVIEW_TTL_MS}}:state,html=airportReviewHTML(station,display||(navigator.onLine===false?{error:'Chưa có dữ liệu sân bay lưu trên thiết bị. Xem mLido/AIP.'}:null),esc,context,trop?.data&&Math.abs(Date.parse(trop.data.validAt)-now)<=3*3600000?{data:trop.data}:navigator.onLine===false?{error:true,reason:'offline'}:trop?.error?{error:true,reason:trop.reason}:null,{enabled:Boolean(notesScope),value:manual,model:modelVariations.get(station)?.value,modelState:modelDisabled?'disabled':modelPending.has(station)?'pending':modelVariations.has(station)&&!modelVariations.get(station).value?'unavailable':null});
   const noteHost=row.querySelector('[data-airport-notes]');if(noteHost&&notesScope){let notes={};try{notes=readAirportNotes(window.localStorage,notesScope,station);}catch{}const noteHTML=airportNotesHTML(notes,esc);if(noteHost.innerHTML!==noteHTML)noteHost.innerHTML=noteHTML;}
   // Compare the generated closed markup, not the DOM's serialized open attribute.
   if(node.airportReviewHTML!==html){const focused=detail?.querySelector('summary')===document.activeElement;node.innerHTML=html;node.airportReviewHTML=html;const next=node.querySelector('[data-airport-wind-details]');if(next){next.dataset.openKey=detailKey;next.open=viewState.open[detailKey]===true;if(focused)next.querySelector('summary')?.focus({preventScroll:true});}}
  }
 }

 viewState.open??={};viewState.products??={};const codeScope=notesScope||'guest';viewState.codeMode??=readWeatherCodeMode(codeScope);const label=station=>weatherAirportLabel(station,viewState.codeMode);
 viewState.search=typeof viewState.search==='string'?viewState.search:'';
 element.innerHTML='<section class="weather-speci-panel" data-weather-speci hidden aria-label="Bản tin SPECI cần chú ý"></section><div class="weather-watch-toolbar"><div class="weather-quick-search" role="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="6"></circle><path d="m15 15 6 6"></path></svg><input type="search" data-weather-search aria-label="Tìm nhanh sân bay đã lưu" placeholder="ICAO / IATA" maxlength="32" autocomplete="off" autocapitalize="characters" spellcheck="false"><button type="button" class="weather-search-clear" data-weather-search-clear aria-label="Xóa tìm kiếm sân bay" hidden>×</button></div><button class="btn small" type="button" data-watch-refresh>Cập nhật tất cả</button><details data-weather-manage'+(viewState.manageOpen?' open':'')+'><summary>＋ Quản lý</summary><section class="panel weather-watch-tools weather-manager" aria-label="Quản lý sân bay"><header class="weather-manager-header"><div><strong>Quản lý sân bay</strong><small data-manager-count></small></div><button class="btn small ghost" type="button" data-watch-edit>Xong</button></header><label class="weather-code-mode">Hiển thị mã sân bay <select data-weather-code-mode aria-label="Hiển thị mã sân bay"><option value="icao">ICAO · 4 chữ</option><option value="iata">IATA · 3 chữ</option></select></label><div class="weather-manager-forms"><form data-weather-airport-form><label>Nhóm sân bay<select name="group" aria-label="Nhóm sân bay"></select></label><label>Thêm sân bay (ICAO hoặc IATA)<input name="airport" maxlength="4" autocomplete="off" placeholder="VVTS / SGN" required></label><button class="btn primary" type="submit">Thêm sân bay</button></form><form data-weather-group-form><label>Tên nhóm mới<input name="group" maxlength="60" autocomplete="off" placeholder="Quốc nội, Quốc tế…" required></label><button class="btn" type="submit">Tạo nhóm</button></form></div><p class="weather-manager-status" data-manager-status role="status"></p><div class="weather-manager-list" data-manager-list></div></section></details></div><p class="weather-search-status" data-weather-search-status role="status" aria-live="polite" hidden></p><div data-weather-cards></div><p class="weather-watch-status" data-weather-watch-status role="status"></p>';
 const watchSection=document.createElement('section');watchSection.dataset.wxView='watchlist';watchSection.append(...element.childNodes);
 const nav=document.createElement('nav');nav.className='wx-view-nav';nav.setAttribute('aria-label','Chế độ Weather');nav.innerHTML='<button type="button" data-wx-tab="watchlist" aria-pressed="true" aria-controls="wx-watchlist">Watchlist</button><button type="button" data-wx-tab="trend" aria-pressed="false" aria-controls="wx-trend">WX Trend <small>10 ngày</small></button>';
 watchSection.id='wx-watchlist';const trendSection=document.createElement('section');trendSection.id='wx-trend';trendSection.dataset.wxView='trend';trendSection.className='panel weather-trend';trendSection.hidden=true;trendSection.innerHTML='<div data-trend-root></div>';
 element.append(nav,watchSection,trendSection);
 let trendUI=null;
 const chooseWXView=(value)=>{if(disposed||!isCurrent())return;const showTrend=value==='trend';viewState.wxView=showTrend?'trend':'watchlist';viewState.trendOpen=showTrend;
  watchSection.hidden=showTrend;trendSection.hidden=!showTrend;
  for(const b of nav.querySelectorAll('[data-wx-tab]'))b.setAttribute('aria-pressed',String(b.dataset.wxTab===viewState.wxView));
  if(showTrend){const manager=element.querySelector('[data-weather-manage]')||document.querySelector('[data-weather-manage]');if(manager)manager.open=false;if(!trendUI)trendUI=mountWeatherTrend({element:trendSection.querySelector('[data-trend-root]'),scope:notesScope||'guest',isCurrent,viewState});}
  else {if(trendUI){trendUI.dispose();trendUI=null;}renderAirportReviews();}
 };
 const selectWXView=event=>{const button=event.target.closest('[data-wx-tab]');if(button)chooseWXView(button.dataset.wxTab);};
 nav.addEventListener('click',selectWXView);
 const manage=element.querySelector('[data-weather-manage]'),managerList=manage.querySelector('[data-manager-list]'),managerStatus=manage.querySelector('[data-manager-status]'),managerPanel=manage.querySelector('.weather-manager'),speciHost=element.querySelector('[data-weather-speci]');
 const groupForm=element.querySelector('[data-weather-group-form]'),airportForm=element.querySelector('[data-weather-airport-form]'),input=airportForm.elements.airport,groupInput=groupForm.elements.group,select=airportForm.elements.group,cards=element.querySelector('[data-weather-cards]'),status=element.querySelector('[data-weather-watch-status]'),refreshButton=element.querySelector('[data-watch-refresh]'),editButton=element.querySelector('[data-watch-edit]');
 const searchInput=element.querySelector('[data-weather-search]'),clearSearchButton=element.querySelector('[data-weather-search-clear]'),searchStatus=element.querySelector('[data-weather-search-status]');
 groupInput.value=viewState.groupDraft||'';input.value=viewState.airportDraft||'';searchInput.value=viewState.search;
 const managerMessage=message=>{managerStatus.textContent=message;};
 const codeSelect=manage.querySelector('[data-weather-code-mode]');codeSelect.value=viewState.codeMode;
 const changeCodeMode=()=>{if(disposed||!isCurrent())return;viewState.codeMode=codeSelect.value==='iata'?'iata':'icao';if(!saveWeatherCodeMode(codeScope,viewState.codeMode))managerMessage('Chưa lưu được kiểu hiển thị trên thiết bị.');paint(watch.snapshot());trendUI?.redraw?.();};
 codeSelect.addEventListener('change',changeCodeMode);
 function renderManager(groups){
  const count=new Set(groups.flatMap(g=>g.airports)).size;manage.querySelector('[data-manager-count]').textContent=groups.length+'/8 nhóm · '+count+'/40 sân bay';
  const key=JSON.stringify([groups,viewState.codeMode]);if(managerKey===key)return;managerKey=key;
  const button=(action,group,label,text,station='',disabled=false)=>'<button type="button" class="btn small ghost" data-weather-action="'+action+'" data-group-id="'+esc(group.id)+'" data-station="'+esc(station)+'" aria-label="'+esc(label)+'"'+(disabled?' disabled':'')+'>'+text+'</button>';
  managerList.innerHTML=groups.map((g,i)=>'<section class="weather-manager-group"><header><div class="weather-manager-name"><strong>'+esc(g.name)+'</strong><small>'+g.airports.length+' sân bay</small></div><div class="weather-manager-actions">'+button('group-up',g,'Đưa nhóm '+g.name+' lên','↑','',i===0)+button('group-down',g,'Đưa nhóm '+g.name+' xuống','↓','',i===groups.length-1)+button('group-rename',g,'Đổi tên nhóm '+g.name,'Đổi tên')+button('group-delete',g,'Xóa nhóm '+g.name,'Xóa')+'</div></header>'+(g.airports.length?g.airports.map((s,j)=>'<div class="weather-manager-station"><strong title="'+s+'">'+esc(label(s))+(label(s)!==s?'<small class="weather-code-secondary">'+s+'</small>':'')+'</strong><div class="weather-manager-actions">'+button('station-up',g,'Đưa '+s+' lên','↑',s,j===0)+button('station-down',g,'Đưa '+s+' xuống','↓',s,j===g.airports.length-1)+(groups.length>1?'<select aria-label="Chuyển '+s+' tới nhóm" data-weather-transfer data-group-id="'+esc(g.id)+'" data-station="'+s+'"><option value="">Chuyển nhóm</option>'+groups.filter(x=>x.id!==g.id).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('')+'</select>':'')+button('station-remove',g,'Bỏ theo dõi '+s,'×',s)+'</div></div>').join(''):'<p class="weather-manager-empty">Chưa có sân bay</p>')+'</section>').join('')||'<p class="weather-manager-empty">Chưa có nhóm. Thêm sân bay hoặc tạo nhóm mới ở trên.</p>';
  groupForm.querySelector('button').disabled=groups.length>=8;
 }
 const outside=e=>{if(manage.open&&!manage.contains(e.target))manage.open=false;};
 const escapeManage=e=>{if(e.key==='Escape'&&manage.open){e.preventDefault();manage.open=false;manage.querySelector('summary').focus();}};
 document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escapeManage);
 managerPanel.scrollTop=viewState.managerScroll||0;
 const open=(key,defaultValue=false)=>Object.hasOwn(viewState.open,key)?viewState.open[key]:defaultValue;
 function rememberOpen(){
  for(const node of cards.querySelectorAll('details[data-open-key]')){
   // Search may reveal a collapsed folder temporarily. Do not persist that forced state.
   if(searchActive&&node.dataset.openKey.startsWith('group:'))continue;
   viewState.open[node.dataset.openKey]=node.open;
  }
 }
 function applySearch(){
  if(disposed||!isCurrent())return;
  const term=searchInput.value.trim(),wasActive=searchActive;
  if(term&&!searchActive)rememberOpen();
  searchActive=Boolean(term);viewState.search=searchInput.value;
  const matched=new Set();
  for(const group of cards.querySelectorAll('[data-weather-group]')){
   let count=0;
   for(const row of group.querySelectorAll('[data-weather-station]')){
    const matches=matchesWeatherStation(row.dataset.weatherStation,term);
    row.hidden=!matches;if(matches){count++;matched.add(row.dataset.weatherStation);}
   }
   group.hidden=searchActive&&!count;
   const folder=group.querySelector(':scope>details');
   if(searchActive)folder.open=count>0;
   else if(wasActive)folder.open=open(folder.dataset.openKey,true);
  }
  clearSearchButton.hidden=!searchInput.value;
  searchStatus.hidden=!searchActive;
  renderAirportReviews();
  searchStatus.textContent=!searchActive?'':matched.size?matched.size+' sân bay phù hợp trong danh sách đã lưu.':'Không tìm thấy sân bay trong danh sách đã lưu. Tìm bằng ICAO hoặc IATA có hỗ trợ.';
 }
 function paint(data){if(disposed||!isCurrent()||!isViewVisible())return;
  rememberOpen();
  const groups=getGroups(),offline=navigator.onLine===false;
  // Alerts always inspect every saved airport, independently of search/product selection.
  const speciAlerts=collectSpeciAlerts(groups,data,{offline}),speciStations=new Set(speciAlerts.map(a=>a.station)),speciHTML=renderSpeciAlerts(speciAlerts,{label});
  speciHost.hidden=!speciAlerts.length;if(speciHost.innerHTML!==speciHTML)speciHost.innerHTML=speciHTML;
  if(!groups.some(g=>g.id===viewState.selectedGroup))viewState.selectedGroup=groups[0]?.id||'legacy';
  const options=groups.length?groups:[{id:'legacy',name:'Danh sách hiện tại'}],key=JSON.stringify(options.map(g=>[g.id,g.name]));if(key!==optionsKey){optionsKey=key;select.innerHTML=options.map(g=>'<option value="'+esc(g.id)+'"'+(g.id===viewState.selectedGroup?' selected':'')+'>'+esc(g.name)+'</option>').join('');}select.value=viewState.selectedGroup;renderManager(groups);
  status.textContent=(offline?'Offline · xem bản tin trên máy. ':data.loading.length?'Đang cập nhật '+data.loading.length+' sân bay… ':'Tự kiểm tra theo kỳ phát hành khi mở Weather. ')+(data.cacheError||'Xanh: trong kỳ METAR / hiệu lực TAF · Cam: ngoài kỳ hoặc chưa xác minh.');refreshButton.disabled=offline||data.loading.length>0;
  const stationRow=(group,station,index)=>{
   const r=data.reports[station],key=group.id+':'+station,preview=weatherGroupProduct(viewState,group.id),hasSpeci=speciStations.has(station);
   const compactPreview=weatherCompactStatus(r,preview,{offline,error:data.errors[station]}),saved=compactPreview.tone==='orange';
   const product=name=>{const raw=r?.[name],compact=weatherCompactStatus(r,name,{offline,error:data.errors[station]});
    const display=raw?(name==='taf'?formatTAFReport(raw):formatMETARReport(raw)):'Chưa có bản tin hiện hành.';
    return '<section class="weather-product"><div class="weather-compact-head"><h3>'+(name==='metar'&&hasSpeci?'SPECI':name.toUpperCase())+'</h3><span class="weather-compact-status" data-wx-compact="'+name+'" data-wx-tone="'+compact.tone+'">'+(raw&&compact.age!=='—'?'Lấy '+esc(compact.age)+' trước · ':'')+esc(compact.label)+'</span></div><pre class="weather-report">'+highlightWeatherReport(display)+'</pre></section>';};
   const previewRaw=r?.[preview],previewText=previewRaw?(preview==='taf'?formatTAFReport(previewRaw):formatMETARReport(previewRaw)):'Chưa có '+preview.toUpperCase()+' đã lưu';
   return '<details class="weather-station-row'+(hasSpeci?' weather-has-speci':'')+'" data-weather-station="'+station+'" data-open-key="'+esc(key)+'"><summary>'+renderWeatherStationIdentity(station,{saved,hasSpeci,current:compactPreview.tone==='green',label:label(station)})+'<span class="weather-row-brief" data-weather-preview="'+preview+'">'+highlightWeatherReport(previewText)+'</span></summary><div class="weather-station-detail">'+(data.errors[station]?'<p class="weather-error" role="status">'+esc(data.errors[station])+' Bản đã lưu được giữ lại.</p>':'')+product('metar')+product('taf')+'<div data-airport-review></div><div data-airport-notes></div></div></details>';
  };
  const groupSources=group=>{const links=new Map();for(const station of group.airports){const report=data.reports[station];for(const product of ['metar','taf']){const url=report?.[product]&&(report.sources?.[product]||report.source);if(!url)continue;if(!links.has(url))links.set(url,[]);links.get(url).push(station+' '+product.toUpperCase());}}return links.size?'<details class="weather-group-sources" data-weather-sources data-open-key="sources:'+esc(group.id)+'"><summary>Nguồn dữ liệu</summary><ul>'+[...links].map(([url,labels])=>'<li><a target="_blank" rel="noopener" href="'+esc(url)+'">'+esc(new URL(url).host+' · '+labels.join(' · '))+'</a></li>').join('')+'</ul></details>':'';};
  const productSwitch=group=>'<span class="weather-group-products" role="group" aria-label="Bản tin xem nhanh của '+esc(group.name)+'">'+['metar','taf'].map(product=>'<button type="button" data-weather-product="'+product+'" data-group-id="'+esc(group.id)+'" aria-pressed="'+(weatherGroupProduct(viewState,group.id)===product)+'">'+product.toUpperCase()+'</button>').join('')+'</span>';
  const html=groups.length?groups.map((group,index)=>'<section class="panel weather-group" data-weather-group="'+esc(group.id)+'"><details data-open-key="group:'+esc(group.id)+'"><summary class="weather-group-heading"><span>'+esc(group.name)+'</span><small>'+group.airports.length+' sân bay</small>'+productSwitch(group)+'</summary>'+group.airports.map((s,i)=>stationRow(group,s,i)).join('')+groupSources(group)+(!group.airports.length?'<p class="weather-empty">Nhóm chưa có sân bay. Mở ＋ Quản lý để thêm sân bay vào nhóm.</p>':'')+'</details></section>').join(''):'<section class="panel weather-watch-card"><p>Mở ＋ Quản lý để tạo nhóm và thêm sân bay bạn muốn theo dõi.</p></section>';
  if(html!==cardsHTML){
   cards.innerHTML=html;
   cardsHTML=html;
   for(const node of cards.querySelectorAll('details[data-open-key]')){
    const key=node.dataset.openKey;
    node.open=open(key,key.startsWith('group:'));
   }
  }
  applySearch();
 }
 async function change(groups,{clearGroup=false,clearAirport=false}={}){if(viewState.busy||disposed||!isCurrent())return;try{validateWeatherGroups(groups);}catch(e){managerMessage(e.message);return;}if(JSON.stringify(groups)===JSON.stringify(getGroups())){managerMessage('Không có thay đổi.');return;}viewState.busy=true;managerMessage('Đang lưu…');const oldGroup=viewState.groupDraft,oldAirport=viewState.airportDraft;if(clearGroup)viewState.groupDraft='';if(clearAirport)viewState.airportDraft='';try{await onGroups(groups);if(disposed||!isCurrent())return;if(clearAirport)input.value='';if(clearGroup)groupInput.value='';await watch.refresh();}catch(error){if(isCurrent()){if(clearGroup)viewState.groupDraft=oldGroup;if(clearAirport)viewState.airportDraft=oldAirport;managerMessage(error.message);onError(error.message);}}finally{viewState.busy=false;}}
 const clearSearch=()=>{searchInput.value='';applySearch();searchInput.focus();};
 const searchKey=event=>{if(event.key==='Escape'&&searchInput.value){event.preventDefault();event.stopPropagation();clearSearch();}};
 const openSpeci=event=>{const button=event.target.closest('[data-speci-open]');if(!button||disposed||!isCurrent())return;searchInput.value='';applySearch();const row=[...cards.querySelectorAll('[data-weather-station]')].find(n=>n.dataset.weatherStation===button.dataset.speciOpen);if(!row)return;for(let n=row;n&&n!==cards;n=n.parentElement)if(n.tagName==='DETAILS'){n.open=true;if(n.dataset.openKey)viewState.open[n.dataset.openKey]=true;}row.scrollIntoView({block:'start'});row.querySelector('summary').focus({preventScroll:true});};
 speciHost.addEventListener('click',openSpeci);
 const create=event=>{event.preventDefault();const name=groupInput.value.trim(),id=crypto.randomUUID(),groups=[...getGroups(),{id,name,airports:[]}];try{validateWeatherGroups(groups);}catch(e){managerMessage(e.message);return;}viewState.selectedGroup=id;change(groups,{clearGroup:true});};
 const add=event=>{event.preventDefault();try{const groups=getGroups(),id=select.value;let group=groups.find(g=>g.id===id);if(!group){group={id:'legacy',name:'Danh sách hiện tại',airports:[]};groups.push(group);}const station=normalizeAirports([input.value])[0];if(group.airports.includes(station)){managerMessage(station+' đã có trong nhóm này.');input.select();return;}group.airports=normalizeAirports([...group.airports,station]);viewState.open['group:'+group.id]=true;change(groups,{clearAirport:true});}catch(error){managerMessage(error.message);}};
 const edit=()=>{manage.open=false;manage.querySelector('summary').focus();};
 const click=event=>{
  const variationButton=event.target.closest('[data-airport-variation]');
  if(variationButton){
   if(disposed||!isCurrent()||!notesScope)return;
   const station=variationButton.closest('[data-weather-station]')?.dataset.weatherStation;
   if(!station)return;
   try{
    const old=readAirportVariation(window.localStorage,notesScope,station);
    const value=prompt(station+' · Magnetic variation (độ Đông dương, Tây âm; 0 nếu nguồn ghi 0; để trống để xóa)',old?String(old.degrees):'');
    if(value===null||!isCurrent())return;
    if(!value.trim()){if(old&&confirm('Xóa VAR tham khảo của '+station+'?'))writeAirportVariation(window.localStorage,notesScope,station,null);renderAirportReviews();return;}
    if(!/^[+-]?\d+(?:[.,]\d+)?$/.test(value.trim()))throw Error('Nhập số độ có dấu, ví dụ +2.5 hoặc -4.');
    const source=prompt('Nguồn đã đối chiếu (ví dụ AIP / mLido, ghi rõ bản hoặc ngày hiệu lực)',old?.source||'');
    if(source===null||!isCurrent())return;
    const checkedDate=prompt('Ngày thực tế đã đối chiếu nguồn (YYYY-MM-DD)',old?.checkedDate||'');
    if(checkedDate===null||!isCurrent())return;
    writeAirportVariation(window.localStorage,notesScope,station,{degrees:Number(value.trim().replace(',','.')),source,checkedDate:checkedDate.trim()});
    renderAirportReviews();
   }catch(err){onError(err.message||'Không lưu được VAR.');}return;
  }
  const noteButton=event.target.closest('[data-airport-note]');
  if(noteButton){
   if(disposed||!isCurrent()||!notesScope)return;
   const station=noteButton.closest('[data-weather-station]')?.dataset.weatherStation,category=noteButton.dataset.airportNote,title=airportNoteCategories.find(([k])=>k===category)?.[1];
   if(!station||!title)return;
   try{
    const notes=readAirportNotes(window.localStorage,notesScope,station);
    const value=prompt(station+' · '+title+' (tối đa 4000 ký tự; để trống để xóa)',notes[category]||'');
    if(value===null||!isCurrent())return;
    if(value.length>4000)throw Error('Ghi chú tối đa 4000 ký tự.');
    if(!value.trim()&&notes[category]&&!confirm('Xóa ghi chú '+title+' của '+station+'?'))return;
    writeAirportNote(window.localStorage,notesScope,station,category,value);
    renderAirportReviews();
   }catch(err){onError(err.message||'Không lưu được ghi chú trên thiết bị.');}return;
  }
  const productButton=event.target.closest('[data-weather-product]');
  if(productButton){
   event.preventDefault();event.stopPropagation();if(disposed||!isCurrent())return;
   const id=productButton.dataset.groupId,product=productButton.dataset.weatherProduct;
   if(!getGroups().some(g=>g.id===id)||!['metar','taf'].includes(product))return;
   viewState.products={...viewState.products,[id]:product};paint(watch.snapshot());
   [...cards.querySelectorAll('[data-weather-product]')].find(n=>n.dataset.groupId===id&&n.dataset.weatherProduct===product)?.focus({preventScroll:true});return;
  }
  const button=event.target.closest('[data-weather-action]');if(!button||!managerList.contains(button)||viewState.busy||!isCurrent())return;const groups=getGroups(),index=groups.findIndex(g=>g.id===button.dataset.groupId),group=groups[index];if(!group)return;const station=button.dataset.station,at=group.airports.indexOf(station),action=button.dataset.weatherAction;
  if(action==='group-rename'){const name=prompt('Tên nhóm mới',group.name);if(name===null)return;group.name=name.trim();}
  else if(action==='group-delete'){if(!confirm('Xóa nhóm “'+group.name+'” và bỏ các sân bay khỏi nhóm này?'))return;groups.splice(index,1);}
  else if(action==='group-up'||action==='group-down'){const target=index+(action==='group-up'?-1:1);if(target<0||target>=groups.length)return;[groups[index],groups[target]]=[groups[target],groups[index]];}
  else if(action==='station-remove'){if(at<0)return;group.airports=group.airports.filter(s=>s!==station);}
  else if(action==='station-up'||action==='station-down'){const target=at+(action==='station-up'?-1:1);if(at<0||target<0||target>=group.airports.length)return;[group.airports[at],group.airports[target]]=[group.airports[target],group.airports[at]];}
  else return;change(groups);
 };
 const transfer=event=>{const select=event.target.closest('[data-weather-transfer]');if(!select?.value||viewState.busy||!isCurrent())return;const groups=getGroups(),source=groups.find(g=>g.id===select.dataset.groupId),target=groups.find(g=>g.id===select.value);if(!source||!target)return;source.airports=source.airports.filter(s=>s!==select.dataset.station);if(!target.airports.includes(select.dataset.station))target.airports.push(select.dataset.station);viewState.open['group:'+target.id]=true;viewState.open[target.id+':'+select.dataset.station]=true;change(groups);};
 const drafts=()=>{viewState.groupDraft=groupInput.value;viewState.airportDraft=input.value;};groupForm.addEventListener('input',drafts);airportForm.addEventListener('input',drafts);
 const schedule=()=>{
  clearTimeout(timer);if(disposed||!isViewVisible()||watch.snapshot().loading.length)return;
  const at=watch.nextRefreshAt();if(!Number.isFinite(at))return;
  const remaining=at-Date.now();
  const delay=navigator.onLine===false?Math.min(60000,remaining>0?remaining:60000):remaining;
  timer=setTimeout(autoRefresh,Math.max(100,Math.min(2147483647,delay)));
 };
 const autoRefresh=()=>{if(disposed||!isCurrent())return;if(!isViewVisible()){schedule();return;}paint(watch.snapshot());if(navigator.onLine===false){schedule();return;}return watch.refresh().finally(schedule);};
 const refresh=()=>watch.refresh({force:true}).finally(schedule),visibility=()=>{if(isViewVisible())autoRefresh();else schedule();};
 const selectGroup=()=>{viewState.selectedGroup=select.value;};groupForm.addEventListener('submit',create);airportForm.addEventListener('submit',add);select.addEventListener('change',selectGroup);cards.addEventListener('click',click);cards.addEventListener('toggle',renderAirportReviews,true);managerList.addEventListener('click',click);managerList.addEventListener('change',transfer);editButton.addEventListener('click',edit);refreshButton.addEventListener('click',refresh);window.addEventListener('online',autoRefresh);window.addEventListener('offline',autoRefresh);document.addEventListener('visibilitychange',visibility);window.addEventListener('avilog-view-visibility',visibility);
 searchInput.addEventListener('input',applySearch);searchInput.addEventListener('search',applySearch);searchInput.addEventListener('keydown',searchKey);clearSearchButton.addEventListener('click',clearSearch);
 // Update elapsed labels in place, without fetching, rebuilding panels or losing focus.
 const updateAges=()=>{if(disposed||!isCurrent()||!isViewVisible())return;const data=watch.snapshot(),offline=navigator.onLine===false;for(const row of cards.querySelectorAll('[data-weather-station]')){const station=row.dataset.weatherStation,preview=row.querySelector('[data-weather-preview]')?.dataset.weatherPreview,identity=row.querySelector('.weather-station-identity');if(!identity||!preview)continue;const tone=weatherCompactStatus(data.reports[station],preview,{offline,error:data.errors[station]}).tone;let status=identity.querySelector('.weather-row-saved,.weather-row-current');if(tone==='neutral'){status?.remove();continue;}if(!status){status=document.createElement('span');identity.append(status);}status.className=tone==='green'?'weather-row-current':'weather-row-saved';status.textContent=tone==='green'?'Current':'Bản lưu';}for(const node of cards.querySelectorAll('[data-wx-compact]')){const station=node.closest('[data-weather-station]')?.dataset.weatherStation,product=node.dataset.wxCompact,r=data.reports[station],v=weatherCompactStatus(r,product,{offline,error:data.errors[station]});node.dataset.wxTone=v.tone;node.textContent=(r?.[product]&&v.age!=='—'?'Lấy '+v.age+' trước · ':'')+v.label;}for(const node of speciHost.querySelectorAll('[data-speci-age]')){const r=data.reports[node.dataset.speciAge],v=weatherCompactStatus(r,'metar',{offline,error:data.errors[node.dataset.speciAge]});node.dataset.wxTone=v.tone;node.textContent=(v.age!=='—'?'Lấy '+v.age+' trước · ':'')+v.label;}};
 ageTimer=setInterval(updateAges,15000);
 preloadAirportReviews();const unsubscribe=watch.subscribe(data=>{paint(data);schedule();});chooseWXView(viewState.wxView||(viewState.trendOpen?'trend':'watchlist'));watch.ready.then(autoRefresh);
 return{dispose(){rememberOpen();disposed=true;trendUI?.dispose();nav.removeEventListener('click',selectWXView);speciHost.removeEventListener('click',openSpeci);viewState.manageOpen=manage.open;viewState.managerScroll=managerPanel.scrollTop;codeSelect.removeEventListener('change',changeCodeMode);document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escapeManage);searchInput.removeEventListener('input',applySearch);searchInput.removeEventListener('search',applySearch);searchInput.removeEventListener('keydown',searchKey);clearSearchButton.removeEventListener('click',clearSearch);groupForm.removeEventListener('input',drafts);airportForm.removeEventListener('input',drafts);clearTimeout(timer);clearInterval(ageTimer);unsubscribe();groupForm.removeEventListener('submit',create);airportForm.removeEventListener('submit',add);select.removeEventListener('change',selectGroup);cards.removeEventListener('click',click);cards.removeEventListener('toggle',renderAirportReviews,true);managerList.removeEventListener('click',click);managerList.removeEventListener('change',transfer);editButton.removeEventListener('click',edit);refreshButton.removeEventListener('click',refresh);window.removeEventListener('online',autoRefresh);window.removeEventListener('offline',autoRefresh);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('avilog-view-visibility',visibility);}};
}
