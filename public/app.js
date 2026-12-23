import {watchWorkerActivation,requestWaitingWorkerActivation} from './ui/worker-update.js';
import {renderHome} from './ui/home.js';
import {navigationItems,renderSidebar,renderBottomNavigation} from './ui/navigation.js';
import {normalizeCrewContact,readCrewContact,writeCrewContact,crewContactHTML,crewCodeHTML,resolveCrewContact,hasCrewContactOverride,crewMatchesSearch,crewQuickActionsHTML,indexCrewFlights,makeCrewSearchIndex,matchesCrewSearchIndex,compileCrewQuery,crewSearchScore,exportCrewDirectory,parseCrewDirectory,previewCrewDirectory} from './lib/crew-contacts.js';
import {setupCompanionNavigation,companionReady} from './ui/companion-navigation.js';
import {lookupFlights,normalizeFlightCode,prepareScanDraft,scanComparison,normalizeEntryPrefixes,readEntryPrefixes,writeEntryPrefixes,completeEntryIdentifier,scanTargetConflict,verifyScanMergeTarget} from './lib/flight-assist.js';
import {mountFlightAssist} from './lib/flight-v14-ui.js';
import {readLogbookFields,timeTotals} from './lib/flight-times.js';
import {requiresFinalPermission,recordFlightRevision,evidenceFingerprint} from './lib/flight-audit.js';
import {renderFlightEditor,mountFlightEditor,updateFlightEditor} from './lib/flight-editor.js';
import {todayInputDate,flightTimeInput,readUTCInput,bindUTCInputs} from './lib/utc-input.js';
import {applyAppearance} from './lib/appearance.js';
import {mountCrewEntry,resolveFlightPeople} from './lib/crew-entry.js';
import {defaultFilters,selectFlights,renderLogbook,renderFilters,mountSheet} from './ui/navy-v2.js';
import {renderBriefingOverview,renderDashboardOverview,renderRouteMap,renderBriefingAirport,loadBriefingAirportReference,renderBriefingWeather,renderBriefingNotam} from './ui/wader-v5.js';
import {readAirportReviewCache,readAirportVariation} from './workspace/airport-review.js';
import {readWeatherGroups,saveWeatherGroups} from './workspace/weather-groups.js';
import {
  uid,
  minutes,
  duration,
  clock,
  flightKey,
  validateFlight,
  mergeRoster,
  statistics,
  dutySummary,
  restoreBackup,
  archiveRecord,
  restoreRecord,
  csvCell,
  reminders,
  validDate,
  normalizeEvents,
  isWaderCsvFlight,
} from "./lib/domain.js";
// CSV parsing is only needed after the user chooses a CSV file.
import {
  parseRoster,
  parseAircraft,
  families,
  icaoFor,
} from "./lib/parsers.js";
import { sampleState, sampleRoster, sampleAOC } from "./lib/sample.js";
import { getCoordinator } from './account/coordinator.js';
import { getAccountClient } from './account/client.js';
import {renderWelcome,shouldShowWelcome} from './ui/welcome.js';
import { openWorkspaceSession } from './workspace/session.js';
import { createWorkspaceController } from './workspace/controller.js';
import { createTransfers } from './workspace/transfers.js';
import { mountWorkspaceUI } from './workspace/ui.js';
import { mountBackupUI } from './workspace/backup-ui.js';
import { createWeatherCollector,createWeatherWatch } from './workspace/weather.js';
import {mountWeatherWatch} from './workspace/weather-watch-ui.js';
import { evaluateRules } from "./lib/rules.js";
// Keep the large import path out of the startup module graph. The service
// worker still precaches the same files for offline imports.
import { extractPDF, extractImage, asDataURL, loadWaderCsv } from "./lib/lazy-imports.js";
import { readA320Scan } from "./lib/a320-scan.js";
const paths = {
  plane: "m22 2-7 20-4-9-9-4Z M22 2 11 13",
  calendar:
    "M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
  book: "M4 3h7a3 3 0 0 1 3 3v15a4 4 0 0 0-4-2H3V3Z M14 6a3 3 0 0 1 3-3h4v16h-4a4 4 0 0 0-3 2",
  people:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  stats: "M3 3v18h18 M7 14v3 M12 9v8 M17 5v12",
  settings:
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2",
  plus: "M12 5v14 M5 12h14",
  upload: "M12 16V3 M7 8l5-5 5 5 M4 14v6h16v-6",
  camera: "M4 6h4l2-3h4l2 3h4v15H4Z M12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8",
  chevron: "m9 5 7 7-7 7",
  left: "m15 5-7 7 7 7",
  search: "M21 21l-5-5 M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14",
  check: "m5 12 4 4L19 6",
  close: "m6 6 12 12 M6 18 18 6",
  shield: "m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6Z M8 12l3 3 5-6",
  cloud: "M5 17a5 5 0 0 1 0-10 7 7 0 0 1 13-1 5 5 0 0 1 1 11H5",
  moon: "M20 14A9 9 0 0 1 10 4a9 9 0 1 0 10 10",
  download: "M12 3v13 M7 11l5 5 5-5 M4 17v4h16v-4",
  info: "M12 11v6 M12 7v.1 M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20",
  arrow: "M4 12h16 M14 6l6 6-6 6",
  pin: "M12 22s8-7 8-13a8 8 0 0 0-16 0c0 6 8 13 8 13Z M12 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
  edit: "m16 3 5 5-12 12-6 1 1-6Z M14 5l5 5",
  file: "M14 2H4v20h16V8Z M14 2v6h6 M8 13h8 M8 17h5",
  filter: "M3 4h18l-7 8v7l-4 2v-9Z",
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.plane}"/></svg>`;
const e = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const app = document.querySelector("#app"),
  modal = document.querySelector("#modal");
let state,
  tab = navigationItems.some(([id])=>id!=="atpl"&&id===new URLSearchParams(location.search).get("tab"))?new URLSearchParams(location.search).get("tab"):"home",
  day = todayInputDate(),
  month = day.slice(0, 7),
  logbookMonthOverride = null,
  view = "calendar",
  query = "",
  logFilter = "all",
  saving = false,
  importPreview = null,
  imageAttachment = null,
  imageIsSample = false,
  imageReadByAI = false,
  imageFile = null,
  imageCropRect = null,
  imageScanGeneration = 0,
  redrawImageCrop = () => {},
  notificationShown = new Set();
const coordinator=getCoordinator();
let welcomeGuest=coordinator.isExplicitGuest(),welcomeBusy=false,welcomeError='';
const welcomeRequired=()=>shouldShowWelcome({uid:workspaceSession?.uid,guestChosen:welcomeGuest});
// Preserve a requested new-flight entry until the workspace is selected and ready.
function resumeWelcomeEntry(){
 if(welcomeRequired()||!workspaceSession?.isCurrent()||!state||modal.open)return;
 if(new URLSearchParams(location.search).get('compose')!=='flight')return;
 tab='logbook';history.replaceState(history.state,'','/?tab=logbook');render();editFlight();
}
function showWelcome(){
 renderWelcome({element:app,account,online:navigator.onLine,busy:welcomeBusy,error:welcomeError,onLogin:async()=>{
  if(welcomeBusy)return;welcomeBusy=true;welcomeError='';showWelcome();
  try{if(!account)throw Error('Đang chuẩn bị đăng nhập.');if(await beforeAccountSwitch())await account.login();}
  catch(err){welcomeError=err.message;}finally{welcomeBusy=false;if(welcomeRequired()&&workspaceSession?.isCurrent())showWelcome();}
 },onGuest:()=>{welcomeGuest=true;welcomeError='';try{coordinator.selectGuest();}catch(err){welcomeGuest=false;welcomeError=err.message;showWelcome();return;}if(workspaceSession?.isCurrent()){render();resumeWelcomeEntry();}else transitionAccount();}});
}
for(const event of ['online','offline'])window.addEventListener(event,()=>{if(welcomeRequired()&&app.querySelector('[data-avilog-welcome]'))showWelcome();});
let navyFilters=defaultFilters(),navyLimit=80;
let workspaceSession=null,account=null,workspaceController=null,evidenceTransfers=null,accountUI=null,backupUI=null,renderCapture=null,formDirty=false,pendingRemote=false,transitioning=false,draftPrepared=false,bootVersion=0,weatherCollector=null,weatherWatch=null,weatherWatchUI=null,weatherViewState={},accountViewState={},pageViewState={};
const companion=setupCompanionNavigation({area:'app',onNavigate:async path=>{
 const url=new URL(path,location.origin),nextTab=url.searchParams.get('tab')||'home',same=tab===nextTab;
 if(!url.searchParams.has('compose'))modal.close();
 if(!same){tab=nextTab;modal.close();render();window.scrollTo(0,0);}
 if(url.searchParams.get('compose')==='flight'&&welcomeRequired()){history.replaceState(history.state,'',url.pathname+url.search);return {preserveScroll:false,path:url.pathname+url.search};}
 if(url.searchParams.get('compose')==='flight'){if(tab!=='logbook'){tab='logbook';render();}editFlight();history.replaceState(history.state,'','/?tab=logbook');return {preserveScroll:false,path:'/?tab=logbook'};}
 applyAppearance();return {preserveScroll:same};
},onLogin:async()=>{if(await beforeAccountSwitch())await(await getAccountClient()).login({redirect:true});}});
const busyForm=()=>modal.open||formDirty;
function asyncCapture(){return{session:workspaceSession,token:workspaceSession.token,context:modal.dataset.context};}
function asyncCurrent(capture){return capture.session===workspaceSession&&coordinator.isCurrent(capture.token)&&capture.context===modal.dataset.context&&modal.open;}
function assertAsync(capture){if(capture.session!==workspaceSession||!coordinator.isCurrent(capture.token)||capture.context!==modal.dataset.context||!modal.open)throw Error('Phiên hoặc cửa sổ đã đổi; kết quả cũ không được áp dụng.');}
async function draftContent(){if(!formDirty)return null;const forms=[...document.querySelectorAll('#modal input,#modal textarea,#modal select,#settings-form input,#settings-form select')];const fields=[];for(const input of forms){if(input.type==='file'){for(const file of input.files||[])fields.push({name:input.name||input.id,fileName:file.name,type:file.type,bytes:file.size,...(/^image\/(png|jpeg|webp)$/.test(file.type)&&file.size<=6*1024*1024?{dataURL:await asDataURL(file)}:{fileNotEmbedded:true})});}else fields.push({name:input.name||input.id,value:input.value,checked:input.checked});}return{sourceUID:workspaceSession?.uid,form:fields,base:modal._formCapture?.base||renderCapture?.base,view:structuredClone(state),at:new Date().toISOString()};}
function exportDraft(draft){download('avilog-unsaved-draft.json',JSON.stringify({format:'avilog-workspace-recovery',version:1,draft}),'application/json');return true;}
async function beforeAccountSwitch(){const current=workspaceSession,draft=await draftContent();const ok=await current.prepareSwitch({draft,exportDraft:async value=>exportDraft(value),confirmDiscard:async()=>confirm('Không lưu được bản nháp. Bỏ bản nháp và đổi tài khoản?')});if(ok)draftPrepared=true;return ok;}
async function transitionAccount(){if(transitioning||!workspaceSession)return;transitioning=true;try{if(formDirty&&!draftPrepared){const draft=await draftContent();openModal('Tài khoản đã thay đổi','<div class="modal-body"><p>Bản nháp thuộc tài khoản cũ. Hãy xuất bản nháp hoặc chủ động bỏ trước khi mở dữ liệu tài khoản mới.</p><button class="btn primary" data-workspace-draft="export">Xuất bản nháp rồi tiếp tục</button><button class="btn ghost" data-workspace-draft="discard">Bỏ bản nháp rồi tiếp tục</button></div>');modal.querySelector('.modal-head button').hidden=true;await new Promise(resolve=>{const cancel=event=>event.preventDefault();modal.addEventListener('cancel',cancel);const click=event=>{const button=event.target.closest('[data-workspace-draft]');if(!button)return;if(button.dataset.workspaceDraft==='export')exportDraft(draft);modal.removeEventListener('click',click);modal.removeEventListener('cancel',cancel);resolve();};modal.addEventListener('click',click);});}formDirty=false;draftPrepared=false;modal.close();await bootWorkspace();resumeWelcomeEntry();}catch(err){error(err.message);}finally{transitioning=false;}}
function connectWorkspaceServices({mount=true}={}){if(!workspaceSession?.isCurrent())return;workspaceController?.stop();evidenceTransfers?.stop();workspaceController=null;evidenceTransfers=null;if(account&&workspaceSession.uid){const current=workspaceSession;const update=area=>status=>{if(workspaceSession===current&&current.isCurrent()){coordinator.publishAreaStatus({uid:current.uid,area,status});accountUI?.render();}};workspaceController=createWorkspaceController({account,repository:current.repository,coordinator,onStatus:update('workspace')});evidenceTransfers=createTransfers({account,repository:current.repository,coordinator,onStatus:update('evidence')});account.ready.then(()=>{if(workspaceSession===current&&current.isCurrent()){workspaceController.schedule();evidenceTransfers.pump();}});}if(mount)mountWorkspaceControls();}
function mountWorkspaceControls(){accountUI?.dispose();backupUI?.dispose();if(!workspaceSession||!state)return;const host=document.querySelector('[data-workspace-account]');if(host)accountUI=mountWorkspaceUI({element:host,viewState:accountViewState,session:workspaceSession,account,coordinator,controller:workspaceController,transfers:evidenceTransfers,beforeSwitch:beforeAccountSwitch,openDialog:(title,body)=>{openModal(title,body);return modal;},onError:error,onChanged:()=>{},onBackup:navyBackup,onLegacyImport:()=>{tab="settings";render();document.querySelector('[data-workspace-backup="import"]')?.click();}});const backups=document.querySelector('[data-workspace-backups]');if(backups)backupUI=mountBackupUI({element:backups,session:workspaceSession,v14Enabled:()=>account?.config?.logbookV14Enabled===true,transfers:evidenceTransfers,openDialog:(title,body)=>{openModal(title,body);return modal;},onChanged:()=>{workspaceController?.schedule();evidenceTransfers?.pump();}});}
// Auth can advance again while a new session opens; discard that stale opening and use the latest generation.
async function bootWorkspace(){const previousUID=workspaceSession?.uid,version=++bootVersion;workspaceController?.stop();evidenceTransfers?.stop();workspaceSession?.release();weatherCollector?.clear();weatherWatchUI?.dispose();weatherWatch?.dispose();let candidate;const openingToken=coordinator.capture();try{candidate=await openWorkspaceSession({coordinator,v14Enabled:()=>account?.config?.logbookV14Enabled===true,onLocalChange:()=>{if(workspaceSession===candidate&&candidate.isCurrent()){workspaceController?.schedule();evidenceTransfers?.pump();}},onView:next=>{if(workspaceSession!==candidate)return;if(busyForm()){pendingRemote=true;accountUI?.render();}else{state=next;render();}},onTransition:()=>{transitionAccount();}});}catch(err){if(version===bootVersion&&!coordinator.isCurrent(openingToken))return bootWorkspace();throw err;}if(version!==bootVersion){candidate.release();return;}workspaceSession=candidate;state=candidate.view();if(previousUID!==candidate.uid){weatherViewState={};accountViewState={};pageViewState={};navyFilters=defaultFilters();navyLimit=80;query='';logFilter='all';}weatherWatch=createWeatherWatch({adaptive:true,uid:candidate.uid,airports:state.settings.weatherAirports||[],isCurrent:()=>workspaceSession===candidate&&candidate.isCurrent()});formDirty=false;pendingRemote=false;connectWorkspaceServices({mount:false});render();weatherCollector=createWeatherCollector({isCurrent:token=>candidate.isCurrent()&&coordinator.isCurrent(token)});collectTodayWeather().catch(()=>{});}
let foregroundWeatherPending=false,lastForegroundWeather=0;
async function refreshBriefingWeather(force=false){
 if(tab!=='schedule'||busyForm()||saving||document.hidden||!navigator.onLine||foregroundWeatherPending)return;
 if(!force&&Date.now()-lastForegroundWeather<60000)return;
 foregroundWeatherPending=true;lastForegroundWeather=Date.now();
 try{await collectTodayWeather({refresh:force});}catch(err){if(force)toast('Chưa cập nhật được thời tiết: '+err.message);}
 finally{foregroundWeatherPending=false;}
}
async function collectTodayWeather({id,refresh=false}={}){const current=workspaceSession,outcomes=[];if(!current?.writable||!weatherCollector||!navigator.onLine)return outcomes;for(const flight of current.view().flights.filter(f=>f.date===new Date().toISOString().slice(0,10)&&(!id||f.id===id))){const token=current.token,result=await weatherCollector.collect(flight,{token,refresh});outcomes.push(result);if(current!==workspaceSession||!current.isCurrent())return outcomes;if(result.weather&&JSON.stringify(result.weather)!==JSON.stringify(flight.weather)){const form=current.captureForm(),next=current.view(),latest=next.flights.find(f=>f.id===flight.id);if(!latest||latest.date!==flight.date||latest.dep!==flight.dep||latest.dest!==flight.dest)continue;latest.weather=result.weather;await current.saveView({...form,next});}}return outcomes;}
// Refresh only Home's read-only content; never replace the workspace, active form,
 // or keyboard-focused action merely because the clock ticked.
 function refreshHomeOverview(){
   if(tab!=='home'||document.hidden||!state||!workspaceSession?.isCurrent()||busyForm())return;
   const current=app.querySelector('.home-overview');
   if(!current||current.contains(document.activeElement))return;
   const template=document.createElement('template');
   template.innerHTML=renderHome(state,{now:new Date(),online:navigator.onLine});
   const next=template.content.firstElementChild;
   if(next&&next.outerHTML!==current.outerHTML)current.replaceWith(next);
 }
 function refreshBriefingConnection(){
 if(tab!=='schedule'||!state||!workspaceSession?.isCurrent()||document.hidden||busyForm())return;
 const offline=navigator.onLine===false,now=new Date();
 const banner=app.querySelector('[data-briefing-connection]');
 if(banner)banner.textContent=offline?'Offline · Chỉ hiển thị dữ liệu đã lưu. NOTAM / PIB chưa xác minh.':'Dữ liệu roster đã lưu · kiểm tra nguồn thời tiết và NOTAM chính thức.';
 for(const article of app.querySelectorAll('[data-briefing-flight]')){
  const flight=state.flights.find(f=>f.id===article.dataset.briefingFlight);
  if(!flight)continue;
  for(const [selector,html] of [['[data-briefing-weather]',renderBriefingWeather(flight,{now,offline})],['[data-briefing-notam]',renderBriefingNotam(flight,{offline})]]){
   const current=article.querySelector(selector);
   if(!current||current.contains(document.activeElement))continue;
   const template=document.createElement('template');template.innerHTML=html;
   const next=template.content.firstElementChild;next.open=current.open;
   if(next.outerHTML!==current.outerHTML)current.replaceWith(next);
  }
  for(const node of article.querySelectorAll('[data-briefing-airport][open]')){
   const station=node.dataset.briefingAirport,body=node.querySelector('[data-briefing-airport-body]');
   if(!body||node.dataset.loading||node.contains(document.activeElement))continue;
   const scope=workspaceSession.uid?'uid:'+workspaceSession.uid:'guest';let storage;try{storage=window.localStorage;}catch{}
   const cached=readAirportReviewCache(storage,station);
   if(cached)body.innerHTML=renderBriefingAirport(flight,station,cached,{now,offline,variation:readAirportVariation(storage,scope,station)});
  }
 }
}
function refreshHomeConnection(){const node=app.querySelector('.home-connection');if(node)node.textContent=navigator.onLine?'Có kết nối mạng':'Ngoại tuyến';}
window.addEventListener('offline',()=>{workspaceController?.syncNow();accountUI?.render();refreshHomeConnection();refreshBriefingConnection();});
window.addEventListener('online',()=>{workspaceController?.schedule();evidenceTransfers?.pump();collectTodayWeather().catch(()=>{});refreshHomeConnection();refreshBriefingConnection();});window.addEventListener('focus',()=>workspaceController?.schedule());
modal.addEventListener('close',()=>{if(modal.open)return;modal._flightEditor?.dispose();modal._flightEditor=null;if(transitioning)return;const presentationOnly=modal.classList.contains('nv-sheet')||modal.classList.contains('nv-filter-modal'),refresh=pendingRemote;formDirty=false;pendingRemote=false;if(workspaceSession?.isCurrent()&&(!presentationOnly||refresh)){state=workspaceSession.view();render();}});
document.addEventListener('click',event=>{for(const menu of app.querySelectorAll('[data-page-manage][open],[data-weather-manage][open]'))if(!event.composedPath().includes(menu))menu.open=false;});
document.addEventListener('keydown',event=>{if(event.key==='Escape')for(const menu of app.querySelectorAll('[data-page-manage][open],[data-weather-manage][open]')){menu.open=false;menu.querySelector('summary').focus();}});
document.addEventListener('input',event=>{if(event.target.closest('#modal:not(.nv-filter-modal):not(.nv-sheet)')||event.target.closest('#settings-form')){formDirty=true;draftPrepared=false;}});
window.addEventListener('pagehide',()=>{workspaceController?.stop();evidenceTransfers?.stop();workspaceSession?.release();weatherCollector?.clear();weatherWatchUI?.dispose();weatherWatch?.dispose();});window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
window.addEventListener('avilog-workspace-update',()=>{if(workspaceSession?.isCurrent())workspaceSession.refresh().catch(err=>error(err.message));});
const titles = {
  home: "Home",
  schedule: "Briefing",
  logbook: "Logbook",
  crew: "Crew / People",
  statistics: "Dashboard",
  settings: "Account / Settings",
  weather: "Thời tiết",
};
const tabs = navigationItems;
const find = (id) => state.flights.find((f) => f.id === id);
const shortDate = (d) =>
  new Date(d + "T12:00:00Z").toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "UTC",
  });
const fullDate = (d) =>
  new Date(d + "T12:00:00Z").toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    timeZone: "UTC",
  });
const getLogbookMonth = () => logbookMonthOverride ?? todayInputDate().slice(0, 7);
const getFlights = () => state.flights.filter((f) => f.date.startsWith(month));

function selectFlightDate(date) {
  day = date;
  month = date.slice(0, 7);
  if (tab === "logbook" && month !== getLogbookMonth()) logbookMonthOverride = month;
}
const statusPill = (f) =>
  `<span class="pill ${f.confirmed ? "green" : Object.keys(f.actual || {}).length ? "amber" : "gray"}"><i class="dot"></i>${f.confirmed ? "Actual đã xác nhận" : Object.keys(f.actual || {}).length ? "Actual nháp" : "Scheduled"}</span>`;
const btn = (action, text, ico, cls = "", extra = "") =>
  `<button class="btn ${cls}" data-action="${action}" ${extra}>${ico ? icon(ico) : ""}${text}</button>`;
function toast(text) {
  const t = document.querySelector("#toast");
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toast.timeout);
  toast.timeout = setTimeout(() => t.classList.remove("show"), 3800);
}
function error(text) {
  const target = modal.open ? modal.querySelector("[data-error]") : null;
  if (target) {
    target.textContent = text;
    target.hidden = false;
    if(modal.classList.contains("flight-editor-modal")){target.scrollIntoView({block:"nearest"});target.focus({preventScroll:true});}
  } else toast(text);
}
async function commit(next, message, options={}) {
  if (saving) throw Error("Đang lưu, vui lòng chờ");
  saving = true;
  try {
    const captured=modal.open?modal._formCapture:renderCapture;
    if(!captured)throw Error('Không còn phiên ghi hợp lệ; mở lại biểu mẫu.');
    state = await workspaceSession.saveView({...captured,next,...options});
    formDirty=false;pendingRemote=false;workspaceController?.schedule();evidenceTransfers?.pump();
    collectTodayWeather().catch(()=>{});
    if (message) toast(message);
  } finally {
    saving = false;
  }
}
function openModal(title, body, footer = "") {
  modal._navySheet?.dispose();modal._navySheet=null;
  modal._imageTarget=null;
  modal._flightEditor?.dispose();modal._flightEditor=null;
  try{modal._formCapture=workspaceSession?.captureForm();}catch{modal._formCapture=null;}
  modal.dataset.context=crypto.randomUUID();formDirty=false;
  modal.innerHTML = `<div class="modal-head"><h2>${title}</h2><button class="iconbtn" data-action="close" aria-label="Đóng">${icon("close")}</button></div>${body}<div class="modal-footer">${footer || btn("close", "Đóng", null, "ghost")}</div>`;
  if (!modal.open) modal.showModal();
}
const input = (name, label, value = "", type = "text", extra = "") =>
  `<label>${label}<input name="${name}" type="${type}" value="${e(value)}" ${extra}></label>`;
const select = (name, label, value, options) =>
  `<label>${label}<select name="${name}">${options.map(([v, t]) => `<option value="${e(v)}" ${value === v ? "selected" : ""}>${e(t)}</option>`).join("")}</select></label>`;
const toUTC = (value) =>
  value ? new Date(value + "Z").toISOString() : undefined;
const timeInput = (name, label, t) =>
  input(name, label, t?.slice(0, 16) || "", "datetime-local");
function render() {
  if(!workspaceSession||!state||!workspaceSession.isCurrent())return;
  if(welcomeRequired()){accountUI?.dispose();backupUI?.dispose();weatherWatchUI?.dispose();showWelcome();return;}
  crewDirectoryObserver?.disconnect();crewDirectoryObserver=null;
  if(tab!=='crew'){crewDirectoryIndex.clear();crewFlightIndex.clear();}
  if(app.dataset.layoutUid===(workspaceSession.uid||'guest'))for(const node of app.querySelectorAll('[data-layout-key]'))pageViewState[node.dataset.layoutKey]=node.open;
  accountUI?.dispose();backupUI?.dispose();weatherWatchUI?.dispose();renderCapture=workspaceSession.captureForm();
  applyAppearance();
  const fs = ['schedule','statistics'].includes(tab)?getFlights():[],
    s = ['schedule','statistics'].includes(tab)?statistics(fs):null;
  app.innerHTML = `<div data-screen="${tab}" class="app-shell w5-shell${tab==='logbook'?' nv-logbook-shell':''}">${renderSidebar({active:tab})}<section class="workspace"><header class="topbar"><div class="topbar-main"><button type="button" class="iconbtn nv-avatar" data-action="navy-account" aria-label="Mở tài khoản và đồng bộ">${e((state.settings.name||"P").slice(0,2).toUpperCase())}</button><div class="breadcrumbs">Workspace <span>/</span> <strong>${titles[tab]}</strong></div><button type="button" class="mobile-brand home-brand" data-action="tab" data-tab="home" aria-label="AviLog · Home"><span class="brandmark"><img src="/icon.svg" alt="" width="24" height="24" class="avilog-brand-icon" aria-hidden="true"></span>AviLog</button><div class="top-actions"><button type="button" class="iconbtn w5-theme-button" data-action="appearance-theme" aria-label="Chuyển sang ban đêm">☾</button><button type="button" class="iconbtn w5-refresh" data-action="w5-refresh" aria-label="Cập nhật dữ liệu">↻</button><span class="utc-clock mono" id="utc-clock">${new Date().toISOString().slice(11, 16)} <b>UTC</b></span><button class="iconbtn notification-btn" data-action="reminders" aria-label="Thông báo">${icon("bell")}</button><div data-page-tools></div><section class="workspace-account" data-workspace-account aria-label="Tài khoản AviLog"></section></div></div></header><main class="main${tab === "weather" ? " weather-main" : ""}"><div class="page-heading"><div><div style="display:flex;gap:10px;align-items:center"><h1>${titles[tab]}</h1><span class="badge-preview">PREVIEW</span></div><p>${{ home: "Tổng quan công việc hằng ngày", schedule: "Mỗi hành trình, một câu chuyện. Sẵn sàng cho chuyến bay tiếp theo.", logbook: "Ghi lại hành trình. Giữ trọn từng phút bay.", crew: "Những người đồng hành trên mỗi chuyến bay.", statistics: "Một góc nhìn rõ hơn về hành trình của bạn.", weather: "Theo dõi METAR / SPECI và TAF nguyên văn của các sân bay bạn chọn.", settings: "Thiết lập không gian bay của riêng bạn." }[tab]}</p></div><div class="actions">${["schedule", "logbook"].includes(tab) ? `${btn("import", "Import roster", "upload")}${btn("add", "Thêm chuyến bay", "plus", "primary")}` : tab === "crew" ? `${btn("add-person", "Thêm người", "plus", "primary")}${btn("shared-crew", "Danh bạ dùng chung", "people")}${btn("publish-shared-crew", "Xuất bản Crew Code (Admin)", "upload")}${btn("crew-export", "Xuất danh bạ Crew", "download")}${btn("crew-import", "Nhập danh bạ Crew", "upload")}` : tab === "statistics" ? btn("csv", "Xuất CSV", "download") : ""}</div></div>${tab === "home" ? renderHome(state,{now:new Date(),online:navigator.onLine}) : tab === "schedule" ? schedule(fs, s) : tab === "logbook" ? logbook() : tab === "crew" ? crew() : tab === "statistics" ? statsPage(fs, s) : tab === "weather" ? '<div data-weather-watch></div>' : settingsPage()}<footer class="footer"><span>${icon("shield")} Lưu offline theo không gian đang chọn · All times in UTC · AviLog</span><span>Made for the journey, logged for you.</span></footer></main></section>${renderBottomNavigation({active:tab,icon})}</div>`;
  mountPageLayout();applyAppearance();mountWorkspaceControls();
  if(tab==='schedule')for(const node of app.querySelectorAll('[data-briefing-airport][open]'))populateBriefingAirport(node);
  // Navy V2.1.5 mobile header: reuse existing management action and real account controls.
  if(tab==='logbook'){
    const management=app.querySelector('.nv-collection-actions [data-action="navy-management"]');
    const tools=app.querySelector('.topbar .top-actions');
    if(management&&tools){management.classList.add('nv-top-management');management.setAttribute('aria-label','Quản lý Logbook');management.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M5 7h14 M5 12h14 M5 17h14"/></svg>';tools.insertBefore(management,tools.querySelector('[data-workspace-account]'));}
  }
  if(tab==='weather'&&weatherWatch){
    const current=workspaceSession;weatherWatch.setAirports(state.settings.weatherAirports||[]);
    weatherWatchUI=mountWeatherWatch({element:app.querySelector('[data-weather-watch]'),watch:weatherWatch,getGroups:()=>readWeatherGroups(current.view().settings),viewState:weatherViewState,notesScope:current.uid?'uid:'+current.uid:'guest',isCurrent:()=>workspaceSession===current&&current.isCurrent(),onError:error,onGroups:async groups=>{
      const captured=current.captureForm(),next=current.view();next.settings=saveWeatherGroups(next.settings,groups);await current.saveView({...captured,next});if(workspaceSession!==current||!current.isCurrent())return;state=current.view();workspaceController?.schedule();render();
    }});
    const manage=app.querySelector('[data-weather-manage]');
    app.querySelector('[data-page-tools]').append(manage);
  }
}
async function populateBriefingAirport(node){
 if(tab!=='schedule'||!node.open||node.dataset.loading||!node.isConnected||!workspaceSession?.isCurrent())return;
 const current=workspaceSession,station=node.dataset.briefingAirport,id=node.closest('[data-briefing-flight]')?.dataset.briefingFlight,flight=state.flights.find(f=>f.id===id),body=node.querySelector('[data-briefing-airport-body]');
 if(!flight||!body||!['dep','dest'].some(k=>icaoFor(flight[k])===station))return;
 const alive=()=>node.isConnected&&node.open&&tab==='schedule'&&current===workspaceSession&&current.isCurrent();
 const options=()=>({now:new Date(),offline:navigator.onLine===false,variation:readAirportVariation(window.localStorage,current.uid?'uid:'+current.uid:'guest',station)});
 let storage;try{storage=window.localStorage;}catch{}
 node.dataset.loading='1';
 try{
  const cached=readAirportReviewCache(storage,station);
  if(cached)body.innerHTML=renderBriefingAirport(flight,station,cached,options());
  else body.textContent=navigator.onLine?'Đang tải dữ liệu sân bay…':'Chưa có dữ liệu sân bay lưu trên máy.';
  const reference=await loadBriefingAirportReference(station,{storage,offline:!navigator.onLine,isCurrent:alive});
  if(alive())body.innerHTML=renderBriefingAirport(flight,station,reference,options());
 }catch{if(alive())body.textContent='Chưa mở được dữ liệu sân bay. Xem AIP / mLido.';}
 finally{delete node.dataset.loading;}
}
app.addEventListener('toggle',event=>{const node=event.target;if(node.matches?.('[data-briefing-airport]')&&node.open)populateBriefingAirport(node);},true);
function mountPageLayout(){
 app.dataset.layoutUid=workspaceSession.uid||'guest';
 const topbar=app.querySelector('.topbar');
 topbar.addEventListener('toggle',event=>{const menu=event.target;if(menu.open&&menu.matches('[data-page-manage],[data-weather-manage],[data-account-menu]'))for(const other of topbar.querySelectorAll('[data-page-manage],[data-weather-manage],[data-account-menu]'))if(other!==menu)other.open=false;},true);
 const actions=app.querySelector('.page-heading>.actions');
 if(actions?.children.length){const menu=document.createElement('details');menu.className='page-management';menu.dataset.pageManage='';menu.dataset.layoutKey='page:'+tab;menu.innerHTML='<summary>＋ Quản lý</summary><div class="page-management-content"></div>';const content=menu.lastElementChild;content.append(...actions.childNodes);app.querySelector('[data-page-tools]').append(menu);
  for(const card of app.querySelectorAll('.below-grid .import-card')){content.append(...card.querySelectorAll('button'));card.closest('.below-grid').remove();}
  if(tab==='logbook'){const filter=app.querySelector('[data-filter=status]');if(filter)content.append(filter);}
  applyAppearance();
  if(tab==='crew'){const note=app.querySelector('.crew-grid')?.previousElementSibling;if(note?.classList.contains('wide-note'))content.append(note);}
 }
 if(tab==='settings')app.querySelectorAll('.settings-card').forEach((card,index)=>{const section=document.createElement('details');section.className=card.className+' settings-section';section.setAttribute('style',card.getAttribute('style')||'');section.dataset.settingsSection='';section.dataset.layoutKey='settings:'+index;const summary=document.createElement('summary');summary.textContent=['Hồ sơ và nhắc lịch','Dữ liệu, backup và offline','Duty / Rest & FTL','Thông tin ứng dụng'][index];const body=document.createElement('div');body.className='settings-section-content';body.append(...card.childNodes);section.append(summary,body);card.replaceWith(section);});
 for(const node of app.querySelectorAll('[data-layout-key]'))node.open=Boolean(pageViewState[node.dataset.layoutKey]);
 if(tab==='crew')mountCrewDirectory();
}

function metrics(s) {
  return `<div class="metrics"><div class="metric featured"><div class="metric-top">Block time ${icon("clock")}</div><div class="metric-value mono">${duration(s.block)}<small>hrs</small></div><div class="metric-foot">${icon("check")} Actual đã xác nhận</div></div><div class="metric"><div class="metric-top">Airborne time ${icon("plane")}</div><div class="metric-value mono">${duration(s.airborne)}<small>hrs</small></div><div class="metric-foot">OFF → ON · UTC</div></div><div class="metric"><div class="metric-top">Sectors ${icon("pin")}</div><div class="metric-value">${String(s.sectors).padStart(2, "0")}<small>flights</small></div><div class="metric-foot">${s.pf} PF <span>·</span> ${s.pm} PM</div></div><div class="metric"><div class="metric-top">Night time ${icon("moon")}</div><div class="metric-value mono">${duration(s.night)}<small>hrs</small></div><div class="metric-foot">Night time nhập thủ công</div></div></div>`;
}
function monthControls() {
  return `<div class="month-controls"><h2>${new Date(month + "-01T12:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}</h2><button class="iconbtn" data-action="month-prev" aria-label="Tháng trước">${icon("left")}</button><button class="iconbtn" data-action="month-next" aria-label="Tháng sau">${icon("chevron")}</button><button class="btn small ghost" data-action="today">Hôm nay</button></div>`;
}
function schedule(fs, s) {
  return `${renderBriefingOverview(state.flights.filter(f=>f.date===day),{day,duties:state.duties.filter(d=>d.date===day),facilityScope:workspaceSession?.uid?'uid:'+workspaceSession.uid:'guest'})}<details class="w5-calendar-section"><summary>Lịch bay · ${fullDate(day)}</summary>${metrics(s)}<div class="schedule-grid"><section class="panel"><div class="calendar-toolbar">${monthControls()}<div class="view-switch"><button class="${view === "calendar" ? "active" : ""}" data-action="view" data-view="calendar">Tháng</button><button class="${view === "list" ? "active" : ""}" data-action="view" data-view="list">Danh sách</button></div></div>${view === "calendar" ? calendar(fs) : flightTable(fs)}<div class="calendar-footer"><div class="legend"><span><b></b> Scheduled</span><span><b class="actual"></b> Confirmed actual</span></div><span>Giờ hiển thị: UTC</span></div></section><section class="panel day-panel">${dayPanel()}</section></div><div class="below-grid"><div class="import-card"><div class="import-icon">${icon("camera")}</div><div><h3>Hạ cánh. Chụp lại. Hoàn tất.</h3><p>Nhập giờ thực tế từ ảnh MCDU / AOC FLT LOG.<br>Luôn kiểm tra và xác nhận trước khi lưu.</p></div>${btn("image", "Nhập từ ảnh ↗", null)}</div><div class="storage-note"><strong>${icon("cloud")} Personal, by design.</strong>Lưu trên máy để dùng offline. Đăng nhập Google để đồng bộ; xuất backup để giữ thêm một bản riêng.</div></div>${state.demo ? `<div class="welcome"><span>${icon("info")} Đang xem dữ liệu mẫu · tháng 10/2026. Crew là nhân vật giả.</span>${btn("fresh", "Bắt đầu logbook riêng", null, "small ghost")}</div>` : ""}</details>`;
}
function calendar(fs) {
  const date = new Date(month + "-01T00:00Z"),
    start = new Date(+date - ((date.getUTCDay() + 6) % 7) * 86400000),
    today = todayInputDate(),
    count =
      Math.ceil(
        (((date.getUTCDay() + 6) % 7) +
          new Date(
            Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
          ).getUTCDate()) /
          7,
      ) * 7;
  const flightsByDate=new Map(),dutiesByDate=new Map();
  for(const f of state.flights){if(!flightsByDate.has(f.date))flightsByDate.set(f.date,[]);flightsByDate.get(f.date).push(f);}
  for(const a of state.duties){if(a.type==='FLIGHT')continue;if(!dutiesByDate.has(a.date))dutiesByDate.set(a.date,[]);dutiesByDate.get(a.date).push(a);}
  let html = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
    .map((d) => `<div class="weekday">${d}</div>`)
    .join("");
  for (let n = 0; n < count; n++) {
    const d = new Date(+start + n * 86400000).toISOString().slice(0, 10),
      flights = flightsByDate.get(d)||[],
      duties = dutiesByDate.get(d)||[];
    html += `<button class="day ${!d.startsWith(month) ? "outside" : ""} ${d === day ? "selected" : ""} ${d === today ? "today" : ""}" data-action="day" data-day="${d}" aria-label="${d}, ${flights.length} chuyến bay" ${d === day ? 'aria-pressed="true"' : ""}><span class="day-number">${Number(d.slice(-2))}</span>${flights
      .slice(0, 2)
      .map(
        (f) =>
          `<span class="cal-flight ${f.confirmed ? "confirmed" : ""}"><span class="flight-code">${e(f.flightNo)}<br></span>${e(f.dep)}–${e(f.dest)}</span>`,
      )
      .join(
        "",
      )}${flights.length > 2 ? `<span class="cal-more">+${flights.length - 2} chuyến</span>` : ""}${duties.map((d) => `<span class="cal-more">${e(d.type)}</span>`).join("")}</button>`;
  }
  return `<div class="calendar">${html}</div>`;
}
function dayPanel() {
  const fs = state.flights
      .filter((f) => f.date === day)
      .sort((a, b) =>
        (a.scheduled?.out || "").localeCompare(b.scheduled?.out || ""),
      ),
    duties = state.duties.filter((d) => d.date === day);
  return `<div class="panel-head"><div><h3>${fullDate(day)}</h3><div class="day-label">${fs.length} sectors <span>·</span> ${shortDate(day)} <span>·</span> UTC</div></div><button class="iconbtn" data-action="duty" data-id="${e(duties[0]?.id || "")}" aria-label="Thêm hoặc sửa duty">${icon("clock")}</button></div>${
    fs.length
      ? fs
          .map((f) => {
            const times = f.confirmed ? f.actual : f.scheduled;
            return `<article class="day-route"><div class="flight-top"><strong>${e(f.flightNo)} <span class="muted tiny">· ${e(f.aircraft || "—")}</span></strong>${statusPill(f)}</div><div class="route-line"><span class="airport">${e(f.dep)}</span><span class="route-connector">${icon("plane")}</span><span class="airport">${e(f.dest)}</span></div><div class="flight-times"><b class="mono">${clock(times?.out)}</b><span class="muted mono">${duration(minutes(times?.out, times?.in))}${times?.in?.slice(0, 10) > f.date ? " · +1d" : ""}</span><b class="mono">${clock(times?.in)}</b></div><div class="flight-bottom"><button class="text-button" data-action="edit" data-id="${e(f.id)}">${f.confirmed ? "Xem logbook" : "Ghi Actual"} ${icon("arrow")}</button><button class="text-button" data-action="weather" data-id="${e(f.id)}">${icon("cloud")} METAR / TAF</button></div></article>`;
          })
          .join("")
      : `<div class="empty">${icon("calendar")}<p>Chưa có chuyến bay ngày này.</p>${btn("add", "Thêm chuyến bay", "plus", "small ghost")}</div>`
  }${duties
    .map((d) => {
      const all = state.duties
          .filter((x) => x.report)
          .sort((a, b) => a.report.localeCompare(b.report)),
        idx = all.findIndex((x) => x.id === d.id),
        summary = dutySummary(
          d,
          state.flights,
          idx > 0
            ? [...all.slice(0, idx)].sort((a, b) =>
                (b.release || "").localeCompare(a.release || ""),
              )[0]
            : null,
        );
      return `<div class="duty-strip">${icon("clock")}<span>${e(d.type)} · ${d.report ? clock(d.report) + " → " + clock(d.release) : "Chưa nhập report/release"}<br>${d.report && d.release ? "Duty " + duration(summary.minutes) : "Chưa tính Duty"}${summary.rest !== null ? (summary.rest < 0 ? " · CHỒNG DUTY " : " · Rest ") + duration(Math.abs(summary.rest)) : ""}</span><button class="text-button" style="margin-left:auto" data-action="duty" data-id="${e(d.id)}">Sửa</button></div>`;
    })
    .join(
      "",
    )}<div class="ftl-note">${icon("info")}<div>FTL: chưa có bộ quy định.<br><button data-action="rules">Xem căn cứ</button></div></div>`;
}
function flightTable(fs) {
  const filtered = fs
    .filter(
      (f) =>
        (f.flightNo + " " + f.dep + " " + f.dest)
          .toLowerCase()
          .includes(query.toLowerCase()) &&
        (logFilter === "all" ||
          (logFilter === "confirmed" ? f.confirmed : !f.confirmed)),
    )
    .sort((a, b) =>
      (a.scheduled?.out || a.date).localeCompare(b.scheduled?.out || b.date),
    );
  return filtered.length
    ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Ngày / Flight</th><th>Hành trình</th><th>Scheduled · UTC</th><th>Actual · UTC</th><th>Block / Air</th><th>Trạng thái</th><th></th></tr></thead><tbody>${filtered.map((f) => `<tr><td><span class="tiny muted">${shortDate(f.date)}</span><br><strong>${e(f.flightNo)}</strong></td><td class="route-col">${e(f.dep)} <span class="muted">→</span> ${e(f.dest)}<br><span class="tiny muted">${e(f.aircraft)} · ${e(f.reg || "Reg chưa ghi")}</span></td><td class="mono">${clock(f.scheduled?.out)}–${clock(f.scheduled?.in)}${(f.scheduled?.dep && f.scheduled.dep !== f.dep) || (f.scheduled?.dest && f.scheduled.dest !== f.dest) ? '<br><span class="tiny">' + e(f.scheduled.dep) + " → " + e(f.scheduled.dest) + "</span>" : ""}${f.scheduled?.in?.slice(0, 10) > f.date ? " +1d" : ""}</td><td class="mono">${clock(f.actual?.out)}–${clock(f.actual?.in)}${f.actual?.in?.slice(0, 10) > f.date ? " +1d" : ""}</td><td class="mono">${f.confirmed ? duration(minutes(f.actual.out, f.actual.in)) + " / " + duration(minutes(f.actual.off, f.actual.on)) : "—"}</td><td>${statusPill(f)}</td><td><button class="iconbtn" data-action="edit" data-id="${e(f.id)}" aria-label="Sửa ${e(f.flightNo)}">${icon("edit")}</button></td></tr>`).join("")}</tbody></table></div>`
    : `<div class="empty">${icon("book")}<p>Không có chuyến bay phù hợp.</p></div>`;
}
function logbook() {
  const month = getLogbookMonth(),selected=selectFlights(state.flights,{month,query,filters:navyFilters,people:state.people}),totals=statistics(selected);
  return `${state.demo?'<p class="nv-demo-note" role="note">Dữ liệu mẫu · chỉ trong kho khách trên thiết bị. <button type="button" class="text-button" data-action="fresh">Bắt đầu logbook riêng</button></p>':''}${renderLogbook({flights:state.flights,people:state.people,month,query,filters:navyFilters,limit:navyLimit,icon,selectedFlights:selected,totals})}<details class="nv-logbook-summary"><summary>Thống kê các chuyến đang lọc</summary><div data-navy-metrics>${metrics(totals)}</div></details><div class="nv-collection-actions">${btn('navy-management','Quản lý Logbook','settings')}${btn('add','Thêm chuyến bay','plus','primary')}</div>`;
}

function refreshLogbook(){
 const host=app.querySelector('[data-navy-logbook]');if(!host)return;
 const month = getLogbookMonth(),selected=selectFlights(state.flights,{month,query,filters:navyFilters,people:state.people}),totals=statistics(selected);
 host.outerHTML=renderLogbook({flights:state.flights,people:state.people,month,query,filters:navyFilters,limit:navyLimit,icon,selectedFlights:selected,totals});
 const summary=app.querySelector('[data-navy-metrics]');if(summary)summary.innerHTML=metrics(totals);
}

function refreshLogbookMonth() {
  if (tab !== "logbook" || logbookMonthOverride !== null || busyForm()) return;
  const displayedMonth = app.querySelector("[data-navy-month]")?.defaultValue;
  if (displayedMonth && displayedMonth !== getLogbookMonth()) refreshLogbook();
}
window.addEventListener("focus", refreshLogbookMonth);
 window.addEventListener("focus",refreshHomeOverview);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshHomeOverview();});
 modal.addEventListener("close",refreshHomeOverview);
 app.addEventListener('focusout',event=>{if(event.target.closest('.home-overview'))queueMicrotask(refreshHomeOverview);});
window.addEventListener("focus",()=>{refreshBriefingConnection();refreshBriefingWeather();});
document.addEventListener("visibilitychange",()=>{if(!document.hidden){refreshBriefingConnection();refreshBriefingWeather();}});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshLogbookMonth();
});
modal.addEventListener("close", refreshLogbookMonth);

function canLeaveDraft(){return !saving&&(!formDirty||confirm('Bạn còn thay đổi chưa lưu. Bỏ thay đổi để tiếp tục?'));}
modal.addEventListener('cancel',event=>{if(!canLeaveDraft())event.preventDefault();});
window.addEventListener('beforeunload',event=>{if(formDirty){event.preventDefault();event.returnValue='';}});
function navySheet(kind){
 const navigation=kind==='more',title=navigation?'Điều hướng AviLog':'Quản lý Logbook';
 const entries=navigation?tabs.map(([id,ico,label])=>btn('tab',label,ico,'',`data-tab="${id}"${id===tab?' aria-current="page"':''}`)).join(''):
  `${btn('tab','Statistics','stats','', 'data-tab="statistics"')}${btn('csv','Export CSV','download')}${btn('import','Import roster','upload')}${btn('image','Nhập từ ảnh Flight Log','camera')}${btn('wader-csv','Nhập Wader CSV','upload')}${btn('navy-backup','Backup / Restore','shield')}${btn('tab','Preferences · Settings','settings','','data-tab="settings"')}`;
 openModal(title,`<button type="button" class="nv-sheet-handle" data-sheet-handle aria-label="Đóng menu" data-action="close"></button><div class="modal-body nv-sheet-list${navigation?' nv-navigation-sheet':''}">${entries}</div>`);
 modal.classList.add('nv-sheet');modal._navySheet=mountSheet(modal);
}
function navyFilterDialog(){
 const month = getLogbookMonth();
 let draft={...navyFilters};
 openModal('Bộ lọc chuyến bay',renderFilters(draft,{flights:state.flights,people:state.people,month,query}));
 modal.classList.add('nv-filter-modal');modal._navySheet=mountSheet(modal);
 const form=modal.querySelector('[data-navy-filter-form]'),apply=form.querySelector('[data-navy-filter-apply]'),error=form.querySelector('[data-filter-error]');
 function review(){
  for(const name of ['from','to'])form.elements[name].disabled=form.elements.period.value!=='range';
  form.querySelector('[data-filter-range]').hidden=form.elements.period.value!=='range';
  draft=Object.fromEntries(new FormData(form));
  const invalid=(draft.period==='range'&&draft.from&&draft.to&&draft.from>draft.to)||(draft.minBlock!==''&&draft.maxBlock!==''&&Number(draft.minBlock)>Number(draft.maxBlock));
  error.hidden=!invalid;error.textContent=invalid?'Kiểm tra thứ tự ngày hoặc giới hạn Block.':'';apply.disabled=invalid||!form.checkValidity();
  draft={...defaultFilters(),...draft};
  apply.textContent='Show '+selectFlights(state.flights,{month,query,filters:draft,people:state.people}).length+' records';
 }
 form.addEventListener('input',review);form.addEventListener('change',review);
 form.querySelector('[data-navy-filter-clear]').onclick=()=>{for(const [key,value]of Object.entries(defaultFilters())){form.elements[key].disabled=false;form.elements[key].value=value;}review();};
 const clear=document.createElement('button');clear.type='button';clear.className='btn ghost';clear.textContent='Xóa';clear.setAttribute('aria-label','Xóa tất cả bộ lọc');clear.onclick=()=>form.querySelector('[data-navy-filter-clear]').click();modal.querySelector('.modal-head').append(clear);
 form.onsubmit=event=>{event.preventDefault();review();if(apply.disabled)return;navyFilters=draft;navyLimit=80;modal.close();refreshLogbook();};review();
}
function navyBackup(){
 tab='settings';modal.close();render();
 const target=app.querySelector('[data-workspace-backups]');target?.closest('details')?.setAttribute('open','');
 target?.scrollIntoView({block:'center'});
}
function crewContactScope(){return workspaceSession?.uid?'uid:'+workspaceSession.uid:'guest';}
function getCrewContact(id,person){const note=(person||state.people.find(p=>p.id===id))?.note||'';try{const storage=window.localStorage,scope=crewContactScope();return resolveCrewContact(readCrewContact(storage,scope,id),note,{hasStored:hasCrewContactOverride(storage,scope,id)});}catch{return resolveCrewContact({},note);}}
let crewDirectoryIndex=new Map(),crewFlightIndex=new Map(),crewDirectoryObserver=null;
function crew() {
  const search=pageViewState.crewSearch||"";
  crewFlightIndex=indexCrewFlights(state.flights);
  crewDirectoryIndex=new Map(state.people.map(p=>{const contact=getCrewContact(p.id,p);return [p.id,{person:p,contact,search:makeCrewSearchIndex(p,contact)}];}));
  return `<div class="crew-search-toolbar"><div class="crew-search-field"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><input type="search" data-crew-search value="${e(search)}" placeholder="Tìm mã Crew, tên, rank, SĐT…" aria-label="Tìm kiếm Crew Book" autocomplete="off" maxlength="120"><button type="button" data-crew-search-clear aria-label="Xóa tìm kiếm" ${search?"":"hidden"}>×</button></div><small data-crew-search-count role="status" aria-live="polite">${state.people.length} hồ sơ</small></div><div class="crew-grid crew-directory">${
    state.people
      .map((p) => {
        const entry=crewDirectoryIndex.get(p.id),contact=entry.contact;
        const expanded=Boolean(pageViewState['crew-detail:'+p.id]);
        return `<article class="crew-card crew-profile-card crew-compact-card" data-crew-person="${e(p.id)}" ${matchesCrewSearchIndex(entry.search,search)?"":"hidden"}><div class="crew-compact-row"><button type="button" class="crew-identity-button" data-crew-expand="${e(p.id)}" aria-expanded="${expanded}" aria-label="Chi tiết ${e(p.name)}"><span class="avatar">${e(p.name.split(" ").map(x=>x[0]).slice(0,2).join(""))}</span><span class="crew-identity"><strong>${e(p.name)}</strong><small>${e(p.rank)}${contact.crewCode?' · '+e(contact.crewCode):''}</small></span><svg class="crew-expand-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>${crewQuickActionsHTML(contact)}</div><div class="crew-compact-detail" data-crew-detail ${expanded?'':'hidden'}>${expanded?renderCrewDetail(entry):''}</div></article>`;
      })
      .join("") || '<div class="empty">Chưa có người trong Crew Book.</div>'
  }</div><div class="empty crew-search-empty" data-crew-search-empty hidden>Không tìm thấy hồ sơ phù hợp.</div>`;
}
function renderCrewDetail(entry){
 const {person:p,contact}=entry,fs=crewFlightIndex.get(p.id)||[],s=statistics(fs);
 let last=null;for(const flight of fs)if(flight.confirmed&&(!last||flight.date>last.date))last=flight;
 return `<div class="crew-profile-meta">${crewCodeHTML(contact,p.id)}<button class="iconbtn" data-action="edit-person" data-id="${e(p.id)}" aria-label="Sửa ${e(p.name)}">${icon("edit")}</button></div>${crewContactHTML(contact,p.id)}<div class="crew-stats"><span><b>${s.sectors}</b>sectors</span><span><b class="mono">${duration(s.block)}</b>block hrs</span></div><p>${last?"Lần gần nhất: "+shortDate(last.date)+" · "+e(last.dep)+" → "+e(last.dest):"Chưa có chuyến đã xác nhận cùng nhau."}</p>${p.note?'<details class="crew-original-note"><summary>Note gốc</summary><p>'+e(p.note)+'</p></details>':''}${btn("crew-history","Xem lịch sử ↗",null,"small ghost",`data-id="${e(p.id)}"`)}`;
}
// Independent columns: expansion never changes the vertical positions of
// cards in another column. Redistribute only on search/width changes.
function mountCrewDirectory(){
 const directory=app.querySelector('.crew-directory');if(!directory)return;
 const cards=new Map([...directory.querySelectorAll('[data-crew-person]')].map(card=>[card.dataset.crewPerson,card]));
 const ordered=[...crewDirectoryIndex.keys()].map(id=>cards.get(id)).filter(Boolean);
 let signature='';
 const layout=()=>{
  if(!directory.isConnected||tab!=='crew')return;
  const q=compileCrewQuery(pageViewState.crewSearch||'');const visible=ordered.filter(card=>!card.hidden);if(q.text)visible.sort((a,b)=>crewSearchScore(crewDirectoryIndex.get(b.dataset.crewPerson).search,q)-crewSearchScore(crewDirectoryIndex.get(a.dataset.crewPerson).search,q));
  const count=Math.max(1,Math.min(visible.length||1,matchMedia('(max-width:720px)').matches?1:Math.floor((directory.clientWidth+10)/400)));
  const next=count+':'+visible.map(card=>card.dataset.crewPerson).join('|');
  if(next===signature)return;signature=next;
  if(!ordered.length)return;
  const columns=Array.from({length:count},()=>{const col=document.createElement('div');col.className='crew-directory-column';return col;});
  const hidden=document.createElement('div');hidden.hidden=true;hidden.className='crew-directory-filtered';
  visible.forEach((card,i)=>columns[i%count].append(card));
  ordered.filter(card=>card.hidden).forEach(card=>hidden.append(card));
  directory.replaceChildren(...columns,hidden);
 };
 directory._layoutCrew=layout;
 applyCrewSearch();
 if(typeof ResizeObserver==='function'){crewDirectoryObserver=new ResizeObserver(layout);crewDirectoryObserver.observe(directory);}
}
window.addEventListener('resize',()=>{if(tab==='crew')app.querySelector('.crew-directory')?._layoutCrew?.();});
function applyCrewSearch(){
 const field=app.querySelector('[data-crew-search]');if(!field)return;
 const search=field.value;pageViewState.crewSearch=search;
 let visible=0;const q=compileCrewQuery(search);
 for(const card of app.querySelectorAll('[data-crew-person]')){
  const entry=crewDirectoryIndex.get(card.dataset.crewPerson);
  const matches=Boolean(entry&&matchesCrewSearchIndex(entry.search,q));if(card.hidden===matches)card.hidden=!matches;if(matches)visible++;
 }
 const count=app.querySelector('[data-crew-search-count]');if(count)count.textContent=search.trim()?visible+' / '+state.people.length+' hồ sơ':state.people.length+' hồ sơ';
 const clear=app.querySelector('[data-crew-search-clear]');if(clear)clear.hidden=!search;
 const empty=app.querySelector('[data-crew-search-empty]');if(empty)empty.hidden=!(search.trim()&&state.people.length&&!visible);
 app.querySelector('.crew-directory')?._layoutCrew?.();
}
app.addEventListener('click',event=>{
 const button=event.target.closest('[data-crew-expand]');if(!button)return;
 const detail=button.closest('[data-crew-person]')?.querySelector('[data-crew-detail]');if(!detail)return;
 const expanded=detail.hidden;
 if(expanded&&!detail.hasChildNodes()){const entry=crewDirectoryIndex.get(button.dataset.crewExpand);if(!entry)return;detail.innerHTML=renderCrewDetail(entry);}
 detail.hidden=!expanded;button.setAttribute('aria-expanded',String(expanded));pageViewState['crew-detail:'+button.dataset.crewExpand]=expanded;
});
app.addEventListener('input',event=>{if(event.target.matches('[data-crew-search]'))applyCrewSearch();});
app.addEventListener('search',event=>{if(event.target.matches('[data-crew-search]'))applyCrewSearch();},true);
app.addEventListener('click',event=>{if(!event.target.closest('[data-crew-search-clear]'))return;const field=app.querySelector('[data-crew-search]');if(field){field.value='';applyCrewSearch();field.focus();}});
function bars(entries, format = duration) {
  const max = Math.max(1, ...entries.map((x) => x[1]));
  return `<div class="bars">${entries.map(([name, n]) => `<div class="bar-row"><span>${e(name)}</span><div class="bar-track"><div style="width:${Math.round((n / max) * 100)}%"></div></div><b class="mono">${format(n)}</b></div>`).join("") || '<div class="empty">Chưa có Actual đã xác nhận.</div>'}</div>`;
}
function statsPage(fs, s) {
  return `<div class="panel w5-stat-period"><div class="panel-head">${monthControls()}<span class="pill gray">Confirmed actual only</span></div></div>${renderDashboardOverview(fs,state.settings,state.flights)}<details class="w5-dashboard-more"><summary>Phân tích chi tiết · ${month}</summary>${metrics(s)}<div class="two-columns"><section class="panel"><div class="panel-head"><h3>Aircraft type</h3>${icon("plane")}</div>${bars(Object.entries(s.aircraft))}</section><section class="panel"><div class="panel-head"><h3>PF / PM & thao tác</h3>${icon("stats")}</div>${bars(
    [
      ["PF", s.pf],
      ["PM", s.pm],
      ["Takeoff", s.takeoffs],
      ["Landing", s.landings],
    ],
    String,
  )}</section><section class="panel"><div class="panel-head"><h3>Airports · số lượt</h3>${icon("pin")}</div>${bars(Object.entries(s.airports), String)}</section><section class="panel"><div class="panel-head"><h3>Crew · block time</h3>${icon("people")}</div>${bars(state.people.map((p) => [p.name, statistics(fs.filter((f) => [f.captainId, f.foId, ...(f.crewIds || [])].includes(p.id))).block]))}</section></div><div class="wide-note" style="margin-top:20px">PIC ${duration(s.pic)} · SIC ${duration(s.sic)} · Night ${duration(s.night)}. SIC chưa ghi: ${s.unknownSIC} chuyến; SIC theo cách tính cũ: ${s.legacySIC} chuyến, cần kiểm tra. PICUS ${duration(s.picus)} · IFR ${duration(s.ifr)} · Instrument ${duration(s.instrument)} · Cross-country ${duration(s.crossCountry)}. Các nhóm không cộng chung; simulator/training không cộng vào line flying.</div></details>`;
}
function entryPrefixes(){try{return readEntryPrefixes(window.localStorage,crewContactScope());}catch{return {flight:'',registration:''};}}
function settingsPage() {
  const s = state.settings, prefixes=entryPrefixes();
  return `<div class="settings-grid"><section class="panel settings-card"><h3>Personal workspace</h3><p class="muted">${workspaceSession?.uid?"Hồ sơ, lịch bay, logbook, crew và cài đặt được tách theo tài khoản Google. Lưu trên máy để dùng offline; khi có mạng, xem trạng thái gửi dữ liệu ở thanh tài khoản.":"Bạn đang dùng không gian khách trên thiết bị. Đăng nhập Google, rồi xem trước dữ liệu khách để chọn nội dung cần đồng bộ."}</p><form id="settings-form">${account?.currentUser()?.displayName?`<p class="muted">Gợi ý từ Google: ${e(account.currentUser().displayName)}. Bạn có thể dùng tên / nickname riêng bên dưới.</p>`:""}<div class="form-grid">${input("name", "Tên hiển thị", s.name, "text", 'maxlength="60" required')}${input("base", "Home base (IATA)", s.base, "text", 'maxlength="4"')}${input("flightPrefix","Flight Number Prefix",prefixes.flight,"text",'maxlength="3" placeholder="HVN" autocomplete="off" autocapitalize="characters" spellcheck="false"')}${input("registrationPrefix","Aircraft Registration Prefix",prefixes.registration,"text",'maxlength="7" placeholder="VN-A" autocomplete="off" autocapitalize="characters" spellcheck="false"')}<p class="muted">Tự điền đầu mã khi thêm chuyến mới. Để trống nếu không dùng. Cài đặt riêng tài khoản trên thiết bị này.</p><label>Múi giờ dữ liệu<input value="UTC · không đổi" disabled></label><label>Gói sử dụng<input value="Free Preview" disabled></label></div><hr class="divider"><h3>Nhắc lịch</h3>${[
    [
      "tomorrow",
      "Lịch ngày mai",
      "Hiện thông báo lịch ngày mai theo ngày UTC.",
    ],
    [
      "beforeDuty",
      "Trước report / duty",
      "Cần nhập giờ report trong từng duty.",
    ],
    [
      "missingActual",
      "Chưa ghi giờ thực tế",
      "Chuyến kết thúc dự kiến hơn 30 phút, chưa có Actual xác nhận.",
    ],
  ]
    .map(
      ([key, title, desc]) =>
        `<div class="toggle-row"><div><strong>${title}</strong><p>${desc}</p></div><input type="checkbox" name="${key}" ${s[key] ? "checked" : ""} aria-label="${title}"></div>`,
    )
    .join(
      "",
    )}<div class="form-grid">${input("leadMinutes", "Nhắc trước report (phút)", s.leadMinutes, "number", 'min="5" max="1440" required')}${input("eveningHour", "Giờ nhắc tối hôm trước (UTC)", s.eveningHour, "number", 'min="0" max="23" required')}</div><div class="actions"><button class="btn primary" type="submit">${icon("check")}Lưu cài đặt</button>${btn("notifications", s.notifications ? "Tắt thông báo" : "Bật thông báo trình duyệt", "bell")}</div></form><div class="source-card">Preview kiểm tra reminder khi app đang mở. Chưa có push nền khi app đã đóng. Trên iOS, cài PWA bằng Share → Add to Home Screen; quyền thông báo tùy phiên bản và trình duyệt.</div></section><div><section class="panel settings-card"><div data-workspace-backups></div><h3>Backup logbook & export</h3><p class="muted">Backup JSON gồm chuyến bay, crew, cài đặt và ảnh. Giữ file này ở nơi riêng tư. Restore gộp dữ liệu và giữ Actual đã xác nhận hiện có.</p><div class="actions">${workspaceSession?.uid?"":btn("backup", "Backup JSON khách", "download")}${btn("csv", "Export CSV", "file")}${workspaceSession?.uid?"":btn("restore", "Restore backup", "upload")}${btn("trash", "Thùng rác (" + (state.trash || []).length + ")", null, "ghost")}</div></section><section class="panel settings-card" style="margin-top:20px"><h3>Duty / Rest & FTL</h3><p class="muted">Theo dõi thời lượng thực tế. Chưa có giới hạn FTL Vietnam Airlines được cài đặt.</p><div class="actions">${btn("rules", "Xem căn cứ", "shield")}${btn("duty-list", "Danh sách duty", "clock")}</div></section><section class="panel settings-card" style="margin-top:20px"><h3>Free / Pro</h3><p class="muted">Admin có thể xem tên, email và số lần mở chức năng đã xác thực. Không thu nội dung logbook hoặc câu trả lời. <a href="/atpl/privacy.html">Quyền riêng tư và dữ liệu</a>.</p><p class="muted">Chỗ dành cho gói Pro và quảng cáo sau này. Preview chưa có thanh toán hoặc quảng cáo thật.</p><div class="actions">${btn("plan", "Thông tin preview ↗", null, "ghost")}${state.demo ? btn("fresh", "Bắt đầu logbook riêng", null, "ghost") : ""}</div></section></div></div>`;
}
function editFlight(original, imported, ocrWarning, scanReading=null, continuation={}) {
  if(modal.open&&modal.querySelector('#flight-form')&&formDirty&&!canLeaveDraft())return;
  const prefixes=!original&&!imported?entryPrefixes():{flight:'',registration:''};
  const f = structuredClone(
      imported ||
        original || {
          id: uid(),
          date: todayInputDate(),
          flightNo: prefixes.flight,
          reg: prefixes.registration,
          dep: state.settings.base || "SGN",
          dest: "",
          aircraft: "A321",
          scheduled: {},
          actual: {},
          role: "PM",
          picMinutes: 0,
          nightMinutes: 0,
          source: "manual",
          confidence: 100,
          ...continuation,
        },
    ),
    old = original || find(f.id);
  const v14Enabled=!workspaceSession?.uid||account?.config?.logbookV14Enabled===true;
  if(v14Enabled&&!old&&!f.logbook)f.logbook={version:1};
  const title=imported ? "Kiểm tra Actual từ ảnh" : old ? "Chi tiết chuyến bay" : "Thêm chuyến bay";
  const history=old||imported?[]:state.flights.filter(flight=>flight.date<=f.date).sort((a,b)=>b.date.localeCompare(a.date));
  const lastAircraft=history.find(flight=>flight.reg&&flight.aircraft);
  const lastCrew=history.find(flight=>flight.captainId||flight.foId||flight.crewIds?.length);
  const body=renderFlightEditor(f,{original:old,imported,warning:ocrWarning||'',icon,scan:scanReading,v14Enabled,lastAircraft,lastCrew});
  openModal(title,body);
  modal._flightEditor=mountFlightEditor(modal,{title,icon,lastAircraft,lastCrew});
  const form = modal.querySelector("form");
  form._timeValues=f;
  form._entryPrefixes=prefixes;
  // New manual entry: link the route until Scheduled is deliberately edited.
  if(!old&&!imported){
    const independent=new Set();
    form.addEventListener('input',event=>{
      const key=event.target.name;
      if(key==='s_dep'||key==='s_dest'){independent.add(key);return;}
      if(key!=='dep'&&key!=='dest')return;
      const planned=form.elements.namedItem('s_'+key);
      if(planned&&!independent.has(planned.name))planned.value=event.target.value.toUpperCase();
    });
  }
  // Normalize number-only edits before the history/same-day lookup runs.
  form.addEventListener('focusout',event=>{
    const key=event.target.name;
    if(key!=='flightNo'&&key!=='reg')return;
    const prefix=key==='flightNo'?prefixes.flight:prefixes.registration;
    if(prefix&&event.target.value!==prefix)event.target.value=completeEntryIdentifier(event.target.value,prefix);
  });
  bindUTCInputs(form);
  form._crewEntry=mountCrewEntry(form,state.people,f);
  form._original = old;
  form._imported = imported;
  form._scanReading=scanReading;
  const assist=mountFlightAssist(form,{flights:state.flights,onOpen:record=>{const current=find(record.id);if(current){editFlight(current);toast('Đã mở chuyến cùng ngày từ dữ liệu của bạn.');}}});
  const dispose=modal._flightEditor.dispose;modal._flightEditor.dispose=()=>{assist.dispose();dispose();};
  form.addEventListener("input", actualSummary);
  form.addEventListener("change", actualSummary);
  actualSummary();
  form.addEventListener("submit", saveFlight);
  if(old?.evidence&&!safeImage(imported?.attachment||old?.attachment)){const holder=document.createElement('div');holder.className='source-card';holder.textContent='Ảnh minh chứng: đang kiểm tra bản offline…';form.querySelector('[data-flight-evidence]').append(holder);const capture=asyncCapture();workspaceSession.loadEvidence(old.evidence.sha256).then(url=>{assertAsync(capture);if(url){const image=document.createElement('img');image.className='image-preview';image.alt='Ảnh minh chứng đã lưu trên máy';image.src=url;holder.replaceChildren(image);}else holder.textContent=old.evidence.cloudReady?'Ảnh đã có trên cloud, chưa tải về máy này. Dùng Settings → Tải ảnh để dùng offline.':'Ảnh chưa gửi từ máy nguồn; cần mở máy đã thêm ảnh.';const label=document.createElement('label');label.className='check';label.innerHTML='<input type="checkbox" name="removeAttachment"> Bỏ ảnh khỏi chuyến này';holder.append(label);}).catch(err=>{if(holder.isConnected)holder.textContent=err.message;});}
}
function safeImage(value) {
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(
    value || "",
  )
    ? value
    : "";
}
function actualSummary(event) {
  const form=modal.querySelector('#flight-form');
  if(form)updateFlightEditor(form,{changedField:event?.target?.name});
}
async function saveFlight(ev) {
  ev.preventDefault();
  const form = ev.currentTarget;
  if(form._saving)return;
  const saveMode=form._saveMode;
  updateFlightEditor(form);
  const fd = new FormData(form);
  form._saving=true;
  modal._flightEditor?.setSaveState('saving');
  try {
    const old = form._original,
      imported = form._imported,
      actual = {},
      resolvedPeople=resolveFlightPeople(state.people,form._crewEntry.read());
    for (const k of ["out", "off", "on", "in"])
      if (fd.get("a_" + k)) actual[k] = readUTCInput(fd,"a_"+k,form._timeValues?.actual?.[k]);
    let f = {
      ...(old || {}),
      id: form.dataset.id,
      date: fd.get("date"),
      flightNo: form._entryPrefixes?.flight?completeEntryIdentifier(fd.get("flightNo"),form._entryPrefixes.flight):fd.get("flightNo").toUpperCase().replace(/\s/g, ""),
      dep: fd.get("dep").toUpperCase(),
      dest: fd.get("dest").toUpperCase(),
      aircraft: fd.get("aircraft"),
      reg: form._entryPrefixes?.registration?completeEntryIdentifier(fd.get("reg"),form._entryPrefixes.registration,{optional:true}):fd.get("reg"),
      scheduled: {
        ...(old?.scheduled || {}),
        dep: fd.get("s_dep").toUpperCase(),
        dest: fd.get("s_dest").toUpperCase(),
        out: readUTCInput(fd,"s_out",form._timeValues?.scheduled?.out),
        in: readUTCInput(fd,"s_in",form._timeValues?.scheduled?.in),
      },
      actual,
      confirmed: fd.has("confirmed"),
      captainId: resolvedPeople.captainId,
      foId: resolvedPeople.foId,
      crewIds: resolvedPeople.crewIds,
      role: fd.get("role"),
      landingMode: fd.get("landingMode"),
      takeoffBy: fd.get("takeoffBy"),
      landingBy: fd.get("landingBy"),
      picMinutes: Number(fd.get("picMinutes")),
      nightMinutes: Number(fd.get("nightMinutes")),
      note: fd.get("note"),
      source: fd.get("source"),
      confidence: Number(fd.get("confidence")),
      updatedAt: new Date().toISOString(),
      attachment: imported?.attachment || old?.attachment,
    };
    if(String(fd.get('nightMinutes')??'').trim()==='')delete f.nightMinutes;
    // An unchanged route placeholder must not add fields to historical Scheduled.
    for(const key of ['dep','dest'])if(old&&!Object.hasOwn(old.scheduled||{},key)&&f.scheduled[key]===old[key])delete f.scheduled[key];
    const v14Enabled=!workspaceSession?.uid||account?.config?.logbookV14Enabled===true;
    if(!v14Enabled&&(old?.logbook||old?.auditTrail))throw Error('Bản ghi V14 chỉ đọc khi V14 chưa bật trên máy chủ. Không lưu để tránh mất dữ liệu; cập nhật rules/cấu hình.');
    if(v14Enabled){const logbook=readLogbookFields(fd,old?.logbook||form._timeValues?.logbook);if(logbook)f.logbook=logbook;}
    if(imported&&f.confirmed&&!fd.has('scanReviewed')){modal._flightEditor?.show('log');throw Error('Hãy đối chiếu ảnh và các trường giữ lại trước khi chốt FINAL.');}
    if(requiresFinalPermission(old,f)&&!fd.has('replaceConfirmed'))throw Error('Actual đã xác nhận được bảo vệ. Tích cho phép thay đổi để tiếp tục.');
    const sameWaderNumber = isWaderCsvFlight(old) && f.date === old.date && f.flightNo === old.flightNo;
    if (f.flightNo && !sameWaderNumber &&
      state.flights.some((x) => x.id !== f.id && x.date===f.date && normalizeFlightCode(x.flightNo)===normalizeFlightCode(f.flightNo)))
      throw Error("Chuyến này đã có trong ngày. Mở chuyến cũ để ghi Actual.");
    validateFlight(f);
    if (f.captainId && f.captainId === f.foId)
      throw Error("Captain và First Officer cần khác nhau.");
    const file = fd.get("evidence"), evidenceCapture=asyncCapture();
    if (file?.size) {
      if (
        file.size > 6 * 1024 * 1024 ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type)
      )
        throw Error("Ảnh JPG/PNG/WebP tối đa 6 MB");
      f.attachment = await asDataURL(file);assertAsync(evidenceCapture);
    }
    if (fd.has("removeAttachment")) {delete f.attachment;delete f.evidence;}
    const beforeEvidence=await evidenceFingerprint(old),afterEvidence=await evidenceFingerprint(f);assertAsync(evidenceCapture);
    if(requiresFinalPermission(old,f,{beforeEvidence,afterEvidence})&&!fd.has('replaceConfirmed'))throw Error('Ảnh/Actual của FINAL đang được bảo vệ. Cần cho phép thay đổi.');
    if(v14Enabled)f=recordFlightRevision(old,f,{reason:fd.get('revisionReason')||'',replaceConfirmed:fd.has('replaceConfirmed'),beforeEvidence,afterEvidence});
    validateFlight(f);
    const next = structuredClone(state),
      i = next.flights.findIndex((x) => x.id === f.id);
    next.people=resolvedPeople.people;
    if (i < 0) next.flights.push(f);
    else next.flights[i] = f;
    await commit(next, "Đã lưu chuyến bay",{confirmActualReplacement:fd.has("replaceConfirmed")});
    modal._flightEditor?.setSaveState('saved');
    selectFlightDate(f.date);
    if(saveMode==='next'||saveMode==='return'){
      render();
      editFlight(null,null,'',null,{
        date:f.actual.in?.slice(0,10)||f.date,
        dep:f.dest,dest:saveMode==='return'?f.dep:'',
        reg:f.reg,aircraft:f.aircraft,captainId:f.captainId,foId:f.foId,crewIds:f.crewIds,
      });
    }else{
      modal.close();
      render();
    }
  } catch (err) {
    error(err.message);
    modal._flightEditor?.setSaveState('error');
  } finally {
    form._saving=false;
    if(form.isConnected)modal._flightEditor?.setSaveState(modal.querySelector('[data-error]:not([hidden])')?'error':'ready');
  }
}
function importWaderCsv() {
  openModal("Nhập Wader CSV", `
    <div class="modal-body">
      <p>Chọn CSV xuất từ Logbook của Wader. Avilog đọc file trên thiết bị và hiển thị các bản ghi để bạn kiểm tra.</p>
      <label class="file-zone">${icon("upload")}<strong>Chọn file Wader CSV</strong>
        <input type="file" accept=".csv,text/csv" data-wader-file><small>CSV · tối đa 10 MB</small>
      </label>
      <p role="status" data-wader-progress></p>
      <div class="error" data-error role="alert" hidden></div>
      <div data-wader-preview></div>
      <label class="check" data-wader-review hidden>
        <input type="checkbox" data-wader-confirm> Tôi đã kiểm tra dữ liệu và xác nhận giờ trong CSV là UTC.
      </label>
    </div>`,
    `${btn("close", "Đóng", null, "ghost")}<button type="button" class="btn primary" data-wader-save disabled>Lưu vào Logbook</button>`,
  );
  const capture = asyncCapture();
  const fileInput = modal.querySelector("[data-wader-file]");
  const progress = modal.querySelector("[data-wader-progress]");
  const preview = modal.querySelector("[data-wader-preview]");
  const review = modal.querySelector("[data-wader-review]");
  const confirmImport = modal.querySelector("[data-wader-confirm]");
  const save = modal.querySelector("[data-wader-save]");
  const pageSize = 20;
  let parsed, ready, page = 0, generation = 0;

  function renderPreview() {
    const total = ready.flights.length + ready.duties.length;
    const skipped = parsed.flights.length + parsed.duties.length - total;
    const display = [...ready.flights, ...ready.duties].slice(page * pageSize, (page + 1) * pageSize);
    const block = ready.flights.reduce((sum, flight) => sum + minutes(flight.actual.out, flight.actual.in), 0);
    const partial = ready.flights.filter(flight => !flight.actual.off || !flight.actual.on).length;
    preview.innerHTML = `
      <p><strong>${ready.flights.length} chuyến bay · ${ready.duties.length} simulator · ${duration(block)} Block</strong></p>
      ${skipped + parsed.duplicates ? `<p>${skipped + parsed.duplicates} bản ghi trùng được bỏ qua.</p>` : ""}
      ${partial ? `<p>${partial} chuyến thiếu OFF hoặc ON. Các mốc thiếu sẽ để trống.</p>` : ""}
      ${parsed.previousExperience ? `<p>${parsed.previousExperience} dòng tổng kinh nghiệm không có chuyến riêng và được bỏ qua.</p>` : ""}
      ${parsed.instrumentNotes ? "<p>Giờ Actual Instrument thiếu mốc đối chiếu hoặc vượt thời gian trên không được giữ trong ghi chú.</p>" : ""}
      ${parsed.issues.length ? `<details class="source-card"><summary>${parsed.issues.length} dòng lỗi sẽ được bỏ qua</summary>
        <ul>${parsed.issues.slice(0, 30).map(issue => `<li>Dòng ${issue.line} · ${e(issue.reason)}</li>`).join("")}</ul>
        ${parsed.issues.length > 30 ? "<p>Đang hiển thị 30 lỗi đầu tiên.</p>" : ""}</details>` : ""}
      ${display.length ? `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>Ngày</th><th>Chuyến / Simulator</th><th>OUT</th><th>OFF</th><th>ON</th><th>IN</th></tr></thead>
        <tbody>${display.map(record => {
          const times = record.actual || { out: record.report, in: record.release };
          const timestamp = value => value ? clock(value) + (value.slice(0, 10) > record.date ? " +1d" : "") : "—";
          const label = record.actual ? [record.flightNo, record.dep + " → " + record.dest].filter(Boolean).join(" · ") : "Simulator";
          return `<tr><td>${e(record.date)}</td><td>${e(label)}</td>${["out", "off", "on", "in"].map(key => `<td>${timestamp(times[key])}</td>`).join("")}</tr>`;
        }).join("")}</tbody>
      </table></div>` : ""}
      ${total > pageSize ? `<div class="actions"><button type="button" class="btn" data-wader-page="-1" ${page === 0 ? "disabled" : ""}>Trước</button>
        <span>${page * pageSize + 1}–${Math.min(total, (page + 1) * pageSize)} / ${total}</span>
        <button type="button" class="btn" data-wader-page="1" ${(page + 1) * pageSize >= total ? "disabled" : ""}>Sau</button></div>` : ""}
    `;
    review.hidden = !total;
    save.disabled = !total || !confirmImport.checked;
  }

  preview.onclick = event => {
    const button = event.target.closest("[data-wader-page]");
    if (!button) return;
    page += Number(button.dataset.waderPage);
    renderPreview();
    preview.querySelector(`[data-wader-page="${button.dataset.waderPage}"]:not(:disabled)`)?.focus();
  };
  fileInput.onchange = async () => {
    const current = ++generation;
    const file = fileInput.files[0];
    parsed = ready = null;
    page = 0;
    preview.replaceChildren();
    review.hidden = true;
    confirmImport.checked = false;
    save.disabled = true;
    progress.textContent = "";
    modal.querySelector("[data-error]").hidden = true;
    if (!file) return;
    formDirty = true;
    try {
      progress.textContent = "Đang đọc Wader CSV…";
      const {WADER_CSV_MAX_BYTES,parseWaderCsv,newWaderCsvRecords}=await loadWaderCsv();
      if (!asyncCurrent(capture) || current !== generation) return;
      if (file.size > WADER_CSV_MAX_BYTES) throw Error("CSV tối đa 10 MB.");
      const result = await parseWaderCsv(await file.text());
      if (!asyncCurrent(capture) || current !== generation) return;
      parsed = result;
      ready = newWaderCsvRecords(workspaceSession.view(), parsed);
      renderPreview();
    } catch (err) {
      if (asyncCurrent(capture) && current === generation) error(err.message);
    } finally {
      if (asyncCurrent(capture) && current === generation) progress.textContent = "";
    }
  };
  confirmImport.onchange = () => {
    save.disabled = !confirmImport.checked || !(ready?.flights.length || ready?.duties.length);
  };
  save.onclick = async () => {
    if (!parsed || !confirmImport.checked || saving) return;
    try {
      assertAsync(capture);
      if (parsed.flights.length && workspaceSession.uid && account?.config?.logbookV14Enabled !== true)
        throw Error("Tài khoản này chưa bật phân bổ giờ Logbook V14. CSV chưa được lưu.");
      save.disabled = fileInput.disabled = confirmImport.disabled = true;
      saving = true;
      const {newWaderCsvRecords}=await loadWaderCsv();
      assertAsync(capture);
      const { view: updated, records } = await workspaceSession.appendImport(view => newWaderCsvRecords(view, parsed), capture.token);
      if (!asyncCurrent(capture)) return;
      state = updated;
      if (!records.flights.length && !records.duties.length) {
        ready = records;
        page = 0;
        renderPreview();
        return;
      }
      formDirty = pendingRemote = false;
      workspaceController?.schedule();
      toast(`Đã nhập ${records.flights.length} chuyến bay và ${records.duties.length} simulator từ Wader`);
      if (records.flights.length) selectFlightDate(records.flights.map(flight => flight.date).sort().at(-1));
      modal.close();
      render();
    } catch (err) {
      if (asyncCurrent(capture)) error(err.message);
    } finally {
      saving = false;
      if (asyncCurrent(capture)) {
        fileInput.disabled = confirmImport.disabled = false;
        confirmImport.onchange();
      }
    }
  };
}

function importRoster() {
  importPreview = null;
  const rosterMonth = tab === "logbook" ? getLogbookMonth() : month;
  openModal(
    "Import month plan",
    `<div class="modal-body"><div class="steps"><b>01 · Đọc file</b><span>→</span><b>02 · Kiểm tra</b><span>→</span><span>03 · Lưu Scheduled</span></div><p>PDF được đọc trên thiết bị. Lịch mới chỉ cập nhật Scheduled; Actual đã ghi được giữ nguyên. Chuyến không xuất hiện trong file mới sẽ không tự bị xóa.</p><div class="file-zone">${icon("upload")}<strong>Chọn month-plan PDF</strong><input id="roster-file" type="file" accept="application/pdf"><span class="tiny muted">PDF có lớp chữ · tối đa 20 MB / 60 trang</span></div><div class="progress" id="import-progress"></div><div class="form-grid">${input("roster-month", "Tháng / năm của roster", rosterMonth, "month", 'id="roster-month" required')}</div><div class="form-section"><span>Văn bản nhận được · có thể chỉnh sửa</span>${btn("roster-sample", "Dùng mẫu 09/10", null, "small ghost")}</div><textarea id="roster-text" rows="7" placeholder="09/10 VN7388 SGN-DLI 07:14-08:06&#10;VN7389 DLI-SGN 08:40-09:30"></textarea><p class="tiny muted" style="margin-top:9px">Parser preview hỗ trợ dòng ngày/tháng + VNxxxx + DEP-DEST + HH:MM-HH:MM (UTC). Bố cục khác cần sửa văn bản về định dạng này.</p><div class="error" data-error hidden></div><div id="roster-preview"></div></div>`,
    `${btn("close", "Hủy", null, "ghost")}${btn("roster-parse", "Đọc & xem trước", "arrow", "primary")}`,
  );
  modal.querySelector("#roster-file").onchange = async (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    setImportBusy(true);const capture=asyncCapture();formDirty=true;
    try {
      const text = await extractPDF(file,text=>{if(asyncCurrent(capture))importProgress(text);});assertAsync(capture);modal.querySelector("#roster-text").value=text;
      toast("Đã đọc PDF. Kiểm tra văn bản trước khi phân tích.");
    } catch (err) {
      if(asyncCurrent(capture))error(err.message);
    } finally {
      if(asyncCurrent(capture))setImportBusy(false);
    }
  };
}
function importProgress(text) {
  const el = modal.querySelector("#import-progress");
  if (el) el.textContent = text;
}
function setImportBusy(busy) {
  for (const b of modal.querySelectorAll('button[data-action$="parse"],button[data-action="image-ocr-crop"],button[data-action="image-ocr-full"],button[data-action="image-ai-read"]'))
    b.disabled = busy;
}
function previewRoster() {
  try {
    const parsed = parseRoster(
      modal.querySelector("#roster-text").value,
      modal.querySelector("#roster-month").value,
    );
    if (!parsed.flights.length)
      throw Error(
        "Chưa nhận ra chuyến nào. Sửa dòng về định dạng mẫu, rồi đọc lại.",
      );
    importPreview = parsed.flights;
    const merge = mergeRoster(state.flights, parsed.flights,{v14Enabled:!workspaceSession?.uid||account?.config?.logbookV14Enabled===true});
    modal.querySelector("#roster-preview").innerHTML =
      `<div class="form-section"><span>${parsed.flights.length} chuyến cần kiểm tra</span><span class="pill amber">Chưa lưu</span></div>${parsed.unrecognized.length ? `<div class="source-card">${parsed.unrecognized.length} dòng chưa nhận diện:<br>${parsed.unrecognized.slice(0, 6).map(e).join("<br>")}<br>Kiểm tra lại file gốc để tránh sót chuyến / hoạt động.</div>` : ""}<div class="wide-note" style="margin-top:12px">${merge.changes.filter((x) => x.type === "new").length} mới · ${merge.changes.filter((x) => x.type === "updated").length} đổi lịch · ${merge.changes.filter((x) => x.type === "unchanged").length} không đổi. Không xóa chuyến bị thiếu.</div><form id="roster-review">${parsed.flights.map((f, i) => `<div class="import-row" data-row="${i}"><div class="import-row-head"><strong>${e(f.flightNo)} · ${e(f.dep)} → ${e(f.dest)}</strong><span class="pill gray">${merge.changes[i].type}</span></div><div class="form-grid">${input("date", "Ngày UTC", f.date, "date", "required")}${input("flightNo", "Flight", f.flightNo, "text", "required")}${input("dep", "DEP", f.dep, "text", "required")}${input("dest", "DEST", f.dest, "text", "required")}${timeInput("out", "Scheduled OUT", f.scheduled.out)}${timeInput("in", "Scheduled IN", f.scheduled.in)}</div></div>`).join("")}</form><label class="check" style="margin-top:15px"><input id="roster-confirm" type="checkbox">Tôi đã đối chiếu ngày, route và giờ UTC với file gốc.</label>`;
    modal.querySelector(".modal-footer").innerHTML =
      `${btn("close", "Hủy", null, "ghost")}${btn("roster-parse", "Đọc lại", null)}${btn("roster-save", "Xác nhận Scheduled", "check", "primary")}`;
    modal.querySelector("[data-error]").hidden = true;
    modal
      .querySelector("#roster-preview")
      .scrollIntoView({ block: "start", behavior: "smooth" });
  } catch (err) {
    error(err.message);
  }
}
async function saveRoster() {
  try {
    if (!modal.querySelector("#roster-confirm")?.checked)
      throw Error("Cần xác nhận đã kiểm tra với nguồn trước khi lưu.");
    const rows = [...modal.querySelectorAll("[data-row]")].map((row) => {
      const get = (name) => row.querySelector(`[name="${name}"]`).value;
      const f = {
        ...importPreview[Number(row.dataset.row)],
        date: get("date"),
        flightNo: get("flightNo").toUpperCase().replace(/\s/g, ""),
        dep: get("dep").toUpperCase(),
        dest: get("dest").toUpperCase(),
        scheduled: { out: toUTC(get("out")), in: toUTC(get("in")) },
      };
      validateFlight(f);
      return f;
    });
    const m = mergeRoster(state.flights, rows,{v14Enabled:!workspaceSession?.uid||account?.config?.logbookV14Enabled===true}),
      next = { ...state, flights: m.flights };
    await commit(next, "Đã cập nhật Scheduled · Actual được giữ nguyên");
    selectFlightDate(rows[0].date);
    modal.close();
    render();
  } catch (err) {
    error(err.message);
  }
}
function scanFeedback(text) {
  const target=modal.querySelector('#image-ocr-feedback');
  if(!target)return;
  if(modal.querySelector('[name="family"]')?.value!=='A320'||!text.trim()){target.hidden=true;return;}
  const scan=readA320Scan(text);
  const eventKeys=['out','off','on','in'];
  const conflict=scanTargetConflict(modal._imageTarget?.record,{flightNo:scan.flightNo,dep:scan.dep,dest:scan.dest,date:modal.querySelector('#image-date')?.value});
  target.hidden=false;
  target.innerHTML=`<strong>Smart Scan V4 · đọc thử (chưa lưu)</strong>${conflict?`<p class="ocr-warnings" role="alert"><b>Không khớp chuyến:</b> ${e(conflict)} Kiểm tra ảnh trước khi xem trước Actual.</p>`:""}<p>Flight: <b>${e(scan.flightNo||'Chưa nhận')}</b> · DEP: <b>${e(scan.dep||'—')}</b> · DEST: <b>${e(scan.dest||'—')}</b></p><p>UTC: ${eventKeys.map(k=>`<b>${k.toUpperCase()}</b> ${e(scan.clocks[k]||'—')}`).join(' · ')}</p><p>Kiểm tra thời gian: FLIGHT ${e(scan.reported.flight||'—')} · BLOCK ${e(scan.reported.block||'—')} · <b>${scan.verified}/2 khớp</b></p>${scan.fltLogPage?`<p>Mẫu: AOC FLT LOG · ngày trên ảnh: <b>${e(scan.screenDay||"—")}</b> (chọn tháng/năm theo lịch bay).</p>`:""}${scan.statusPage?`<p>Ngày hiển thị trên MCDU: <b>${e(scan.screenDate||'Chưa đọc rõ')}</b> · không nhất thiết là ngày OUT.</p>${scan.screenDate&&!modal._imageTarget?`<button class="btn small ghost" type="button" data-scan-use-date="${e(scan.screenDate)}">Dùng ngày trên ảnh</button>`:''}`:''}${scan.warnings.length?`<p class="ocr-warnings">Cần đối chiếu: ${scan.warnings.map(e).join(' ')}</p>`:'<p>Đã nhận dạng đủ bốn mốc và hành trình. Vẫn phải kiểm tra ngày UTC với ảnh gốc.</p>'}<p class="tiny muted">Điểm nhận dạng tham khảo: ${scan.confidence}/100 · không phải chứng nhận độ chính xác.</p>`;
}
function setupImageCrop(dataURL) {
  const details=modal.querySelector('#image-crop-tools'),canvas=modal.querySelector('#image-crop-canvas');
  if(!details||!canvas)return;
  details.hidden=false;
  const ctx=canvas.getContext('2d');
  const image=new Image();
  image.onload=()=>{
    if(!canvas.isConnected)return;
    canvas.width=Math.min(440,image.naturalWidth);
    canvas.height=Math.round(canvas.width*image.naturalHeight/image.naturalWidth);
    const draw=()=>{
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      if(imageCropRect){
        const r=imageCropRect;
        ctx.fillStyle='rgba(24,75,142,.12)';ctx.strokeStyle='#4ff08c';ctx.lineWidth=3;
        ctx.fillRect(r.x*canvas.width,r.y*canvas.height,r.width*canvas.width,r.height*canvas.height);
        ctx.strokeRect(r.x*canvas.width,r.y*canvas.height,r.width*canvas.width,r.height*canvas.height);
      }
    };
    redrawImageCrop=draw;draw();
  };
  image.src=dataURL;
  let origin=null;
  const locate=ev=>{const r=canvas.getBoundingClientRect();return{x:Math.max(0,Math.min(1,(ev.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(ev.clientY-r.top)/r.height))};};
  canvas.addEventListener('pointerdown',ev=>{if(!canvas.width)return;origin=locate(ev);canvas.setPointerCapture(ev.pointerId);});
  canvas.addEventListener('pointermove',ev=>{if(!origin)return;const point=locate(ev);imageCropRect={x:Math.min(origin.x,point.x),y:Math.min(origin.y,point.y),width:Math.abs(point.x-origin.x),height:Math.abs(point.y-origin.y)};redrawImageCrop();});
  canvas.addEventListener('pointerup',ev=>{
    if(!origin)return;
    const point=locate(ev),r={x:Math.min(origin.x,point.x),y:Math.min(origin.y,point.y),width:Math.abs(point.x-origin.x),height:Math.abs(point.y-origin.y)};
    origin=null;
    if(r.width<.08||r.height<.08){imageCropRect=null;modal.querySelector('#image-crop-hint').textContent='Vùng chọn quá nhỏ. Hãy kéo lại quanh toàn bộ màn hình.';}
    else{imageCropRect=r;modal.querySelector('#image-crop-hint').textContent='Đã chọn vùng màn hình. Bấm “Đọc lại vùng chọn”.';}
    redrawImageCrop();
  });
  canvas.addEventListener('pointercancel',()=>{origin=null;});
}
async function readFlightVision(file,capture){
 const user=account?.currentUser();
 if(!user||user.uid!==workspaceSession?.uid)throw Error('Đăng nhập Google để sử dụng Smart Scan AI.');
 const token=await user.getIdToken();assertAsync(capture);
 const image=await createImageBitmap(file);
 let jpeg;
 try{
  const factor=Math.min(1,1600/Math.max(image.width,image.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*factor));canvas.height=Math.max(1,Math.round(image.height*factor));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Không xử lý được ảnh.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  jpeg=canvas.toDataURL('image/jpeg',.86);
 }finally{image.close();}
 assertAsync(capture);
 const response=await fetch('/api/admin/flight-vision',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({image:jpeg}),cache:'no-store',signal:AbortSignal.timeout(45000)});
 const data=await response.json();assertAsync(capture);
 if(!response.ok||typeof data.text!=='string')throw Error(data.error||'Không đọc được ảnh bằng AI.');
 return data.text;
}
async function rescanVision(){
 if(!imageFile||!imageAttachment)throw Error('Chọn ảnh trước.');
 if(modal.querySelector('[name="family"]').value!=='A320')throw Error('AI hiện hỗ trợ hai mẫu A320/A321.');
 if(!confirm('Gửi ảnh MCDU đến Groq để đọc? Chỉ tiếp tục nếu hãng cho phép.'))return;
 const capture=asyncCapture(),generation=++imageScanGeneration;
 setImportBusy(true);formDirty=true;
 try{
  importProgress('Groq AI · đang đọc ảnh…');
  const result=await readFlightVision(imageFile,capture);
  if(!asyncCurrent(capture)||generation!==imageScanGeneration)return;
  imageReadByAI=true;modal.querySelector('#image-text').value=result;scanFeedback(result);
  importProgress('AI đã đọc. Đối chiếu ảnh, số chuyến và giờ rồi bấm Xem trước Actual.');
 }catch(err){if(asyncCurrent(capture)&&generation===imageScanGeneration)error(err.message);}
 finally{if(asyncCurrent(capture)&&generation===imageScanGeneration)setImportBusy(false);}
}
async function rescanSelectedImage(mode) {
  if(!imageFile) {error('Chọn ảnh FLT LOG trước khi đọc lại.');return;}
  if(mode==='manual' && (!imageCropRect||imageCropRect.width<.08||imageCropRect.height<.08)){error('Chạm kéo trên ảnh để chọn vùng màn hình trước.');modal.querySelector('#image-crop-tools').open=true;return;}
  const capture=asyncCapture(),generation=++imageScanGeneration;setImportBusy(true);
  try{
    const result=await extractImage(imageFile,text=>{if(asyncCurrent(capture)&&generation===imageScanGeneration)importProgress(text);},{family:modal.querySelector('[name="family"]').value,mode,crop:imageCropRect});
    assertAsync(capture);
    if(generation!==imageScanGeneration)return;
    imageReadByAI=false;modal.querySelector('#image-text').value=result;
    scanFeedback(result);
    importProgress('Đã đọc lại. Đối chiếu các trường trước khi lưu.');
  }catch(err){if(asyncCurrent(capture)&&generation===imageScanGeneration)error(err.message);}
  finally{if(asyncCurrent(capture)&&generation===imageScanGeneration)setImportBusy(false);}
}
function imageImport(targetId) {
  const target=targetId?find(targetId):null;
  if(targetId&&(!target||!workspaceSession.view().flights.some(f=>f.id===targetId)))throw Error('Chuyến bay không còn trong dữ liệu. Mở lại chuyến trước khi nhập ảnh.');
  const editor=modal.open?modal.querySelector('#flight-form'):null;
  if(editor&&(formDirty||editor._imported||editor._saving)){
    modal._flightEditor?.show('log');
    throw Error('Hãy lưu các thay đổi của chuyến bay trước khi nhập ảnh Flight Log. Nội dung đang nhập vẫn được giữ.');
  }
  const targetCapture=target?(editor?.dataset.id===targetId?modal._formCapture:workspaceSession.captureForm()):null;
  if(target&&(!targetCapture||!coordinator.isCurrent(targetCapture.token)))throw Error('Phiên đã thay đổi; mở lại chuyến bay trước khi nhập ảnh.');
  const family=target?.aircraft==='A321'?'A320':families[target?.aircraft]?target.aircraft:'A320';
  imageAttachment = null;
  imageIsSample = false;
  imageReadByAI = false;
  imageFile = null;
  imageCropRect = null;
  imageScanGeneration++;
  redrawImageCrop = () => {};
  openModal(
    target ? "Nhập ảnh Flight Log · " + e(target.flightNo) : "Nhập từ ảnh FLT LOG",
    `<div class="modal-body">${target?`<div class="source-card" data-image-flight-target><strong>${e(target.flightNo)} · ${e(target.dep)} → ${e(target.dest)}</strong><p>${e(target.date)} · UTC · ${e(target.aircraft||'Chưa ghi loại tàu bay')}</p><p>Ảnh chỉ cập nhật chuyến này sau khi bạn kiểm tra và bấm Lưu.</p><label class="check"><input type="checkbox" id="image-confirm-target"> Tôi xác nhận ảnh đúng chuyến này; dùng số hiệu/hành trình đã lưu nếu OCR không đọc đúng.</label></div>`:''}<div class="steps"><b>01 · Chọn ảnh</b><span>→</span><b>02 · OCR</b><span>→</span><span>03 · Xác nhận</span></div><p>Chọn OCR offline hoặc AI Vision. AI gửi ảnh tới Groq chỉ khi bạn xác nhận. Không tự lưu.</p><label>Phương thức đọc<select id="image-read-method"><option value="ocr">OCR offline</option><option value="ai">Groq AI Vision · A320/A321</option></select></label><div class="form-grid">${select(
      "family",
      "Aircraft family",
      family,
      Object.entries(families).map(([k, v]) => [k, v.label]),
    )}${input("image-date", "Ngày OUT · UTC", target ? target.date : todayInputDate(), "date", 'id="image-date" required')}</div><div class="file-zone flight-scan-sources"><strong>Scan Flight Log · MCDU / AOC / ACARS</strong><div class="flight-scan-pickers"><label class="btn primary flight-scan-picker">${icon("camera")}<span>Chụp ảnh mới</span><input type="file" id="image-file" aria-label="Chụp ảnh mới" accept="image/jpeg,image/png,image/webp" capture="environment"></label><label class="btn flight-scan-picker">${icon("image")}<span>Chọn ảnh đã chụp</span><input type="file" id="image-gallery" aria-label="Chọn ảnh đã chụp từ thư viện" accept="image/jpeg,image/png,image/webp"></label></div><span class="tiny muted">JPG / PNG / WebP · tối đa 6 MB</span></div><details class="source-card"><summary>Ảnh mẫu E190 · ACARS OOOI</summary><img class="image-preview" src="/examples/e190-oooi.png" alt="Mẫu màn hình E190: OUT/OFF và IN/ON theo hai cột"><p>Chọn E190 khi đọc mẫu này. Kiểm tra riêng số chuyến, sân bay, ngày OUT và bốn mốc giờ; thông tin chưa rõ có thể sửa tay.</p></details><div id="image-evidence"></div><div class="actions">${btn("image-ai-read","Đọc bằng AI (Groq)","camera","small")}</div><details id="image-crop-tools" class="source-card" hidden><summary>Smart Scan V4 · khoanh vùng màn hình / đọc lại</summary><p>Khung viền là vùng AviLog tự tìm. Nếu thiếu chữ hoặc giờ, kéo trực tiếp lên ảnh từ góc trái trên đến góc phải dưới để chọn lại toàn bộ màn hình AOC (gồm FLT ID, DEP/DEST và các giờ).</p><canvas id="image-crop-canvas" class="image-crop-canvas" aria-label="Chạm kéo để chọn vùng AOC trên ảnh"></canvas><p id="image-crop-hint" class="tiny muted">Chạm kéo trên ảnh để chọn vùng muốn đọc lại.</p><div class="actions">${btn("image-ocr-crop", "Đọc lại vùng chọn", "camera", "small")}${btn("image-ocr-full", "Đọc lại toàn ảnh", "camera", "small ghost")}</div></details><div class="progress" id="import-progress"></div><div class="form-section"><span>Văn bản OCR · sửa khi cần</span>${btn("image-sample", "Dùng dữ liệu mẫu", null, "small ghost")}</div><textarea id="image-text" rows="8" placeholder="VN0506/-- VVNB/ZGGG&#10;OUT 06:00&#10;OFF 06:13&#10;ON 07:35&#10;IN 07:58"></textarea><div id="image-ocr-feedback" class="source-card" aria-live="polite" hidden></div><div class="error" data-error hidden></div></div>`,
    `${btn(target ? "image-cancel" : "close", target ? "Quay lại chuyến bay" : "Hủy", null, "ghost")}${btn("image-parse", "Xem trước Actual", "arrow", "primary", targetId ? `data-id="${e(targetId)}"` : "")}`,
  );
  if(target){
    modal._imageTarget={id:target.id,record:structuredClone(target),capture:targetCapture};
    modal._formCapture=targetCapture;
    modal.querySelector('.modal-head [data-action="close"]').dataset.action='image-cancel';
  }
  const scanChosenPhoto = async (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    ev.target.value='';
    imageAttachment=null;
    modal.querySelector('#image-text').value='';
    modal.querySelector('#image-evidence').replaceChildren();
    modal.querySelector('#image-crop-tools').hidden=true;
    scanFeedback('');
    imageIsSample = false;imageReadByAI=false;imageFile=file;imageCropRect=null;const capture=asyncCapture(),generation=++imageScanGeneration;formDirty=true;
    setImportBusy(true);
    try {
      if (file.size > 6 * 1024 * 1024) throw Error("Ảnh tối đa 6 MB");
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
        throw Error("Dùng JPG/PNG/WebP");
      const attachment = await asDataURL(file);assertAsync(capture);if(generation!==imageScanGeneration)return;imageAttachment=attachment;
      modal.querySelector("#image-evidence").innerHTML =
        `<img class="image-preview" src="${safeImage(imageAttachment)}" alt="Ảnh FLT LOG đang nhập">`;
      setupImageCrop(imageAttachment);
      if(modal.querySelector('#image-read-method').value==='ai'){
        if(modal.querySelector('[name="family"]').value!=='A320')throw Error('AI hiện hỗ trợ A320/A321.');
        if(!confirm('Gửi ảnh MCDU đến Groq để đọc? Chỉ tiếp tục nếu hãng cho phép.')){importProgress('Ảnh đã chọn. Bấm đọc lại OCR hoặc AI khi sẵn sàng.');return;}
        importProgress('Groq AI · đang đọc ảnh…');
        const result=await readFlightVision(file,capture);
        assertAsync(capture);if(generation!==imageScanGeneration)return;
        imageReadByAI=true;modal.querySelector('#image-text').value=result;scanFeedback(result);
        importProgress('AI đã đọc. Kiểm tra các trường rồi bấm Xem trước Actual.');return;
      }
      const text=await extractImage(file,text=>{if(asyncCurrent(capture)&&generation===imageScanGeneration)importProgress(text);},{family:modal.querySelector('[name="family"]').value,onRegion:r=>{if(asyncCurrent(capture)&&generation===imageScanGeneration&&r){imageCropRect=r;redrawImageCrop();modal.querySelector('#image-crop-hint').textContent='Đã tìm vùng màn hình tự động. Kéo để chỉnh nếu cần.';}}});
      assertAsync(capture);if(generation!==imageScanGeneration)return;modal.querySelector("#image-text").value=text;scanFeedback(text);
      // Only open the prefilled draft automatically when this AOC layout is fully cross-checked.
      if(modal.querySelector('[name="family"]').value==='A320'){
        const scan=readA320Scan(text),selectedDate=modal.querySelector('#image-date').value;
        const clocks=['out','off','on','in'].map(k=>scan.clocks[k]);
        const found=lookupFlights(state.flights,{flightNo:scan.flightNo,date:selectedDate});
        const match=target|| (found.kind==='same-day'?found.matches[0]:null);
        const routeMatches=!match||(normalizeFlightCode(match.flightNo)===normalizeFlightCode(scan.flightNo)&&match.date===selectedDate&&icaoFor(match.dep)===scan.dep&&icaoFor(match.dest)===scan.dest);
        if(scan.statusPage&&scan.screenDate===selectedDate&&scan.flightNo&&scan.dep&&scan.dest&&clocks.every(Boolean)&&clocks.every((value,i)=>i===0||value>=clocks[i-1])&&scan.verified===2&&scan.mismatch===0&&!scan.warnings.length&&found.kind!=='ambiguous'&&routeMatches){
          setImportBusy(false);
          previewImage(targetId);return;
        }
      }
      importProgress("OCR xong. Kiểm tra văn bản và bấm Xem trước.");
    } catch (err) {
      if(asyncCurrent(capture)&&generation===imageScanGeneration)error(err.message);
    } finally {
      if(asyncCurrent(capture)&&generation===imageScanGeneration)setImportBusy(false);
    }
  };
  for(const picker of modal.querySelectorAll('#image-file,#image-gallery'))picker.addEventListener('change',scanChosenPhoto);
  modal.querySelector('#image-ocr-feedback').addEventListener('click',event=>{
    const button=event.target.closest('[data-scan-use-date]');
    if(!button||modal._imageTarget)return;
    modal.querySelector('#image-date').value=button.dataset.scanUseDate;
    scanFeedback(modal.querySelector('#image-text').value);
  });
  modal.querySelector('#image-text').addEventListener('input',ev=>scanFeedback(ev.target.value));
  modal.querySelector('[name="family"]').addEventListener('change',()=>scanFeedback(modal.querySelector('#image-text').value));
}
function cancelFlightImage(){
  const target=modal._imageTarget;
  if(!target){modal.close();return;}
  if(!coordinator.isCurrent(target.capture.token))throw Error('Phiên đã thay đổi; mở lại chuyến bay.');
  if(!workspaceSession.view().flights.some(f=>f.id===target.id))throw Error('Chuyến bay không còn trong dữ liệu. Đóng cửa sổ và mở lại danh sách.');
  imageScanGeneration++;imageFile=null;imageAttachment=null;imageCropRect=null;
  editFlight(target.record);modal._formCapture=target.capture;
}
function previewImage(targetId) {
  try {
    const f = parseAircraft(
      modal.querySelector("#image-text").value,
      modal.querySelector('[name="family"]').value,
      modal.querySelector("#image-date").value,
    );
    const found=lookupFlights(state.flights,{flightNo:f.flightNo,date:f.date});
    const show=(old,targetCapture=null)=>{
      if(old){const latest=verifyScanMergeTarget(workspaceSession.view().flights,old.id,f);
        if(targetCapture&&JSON.stringify(latest)!==JSON.stringify(old))throw Error('Chuyến đã thay đổi từ lúc mở ảnh. Mở lại chuyến để đối chiếu bản mới.');
        old=latest;
      }
      const imported=prepareScanDraft(old,f);

      imported.attachment=imageAttachment||old?.attachment;
      imported.source=imageIsSample?'sample text · '+f.aircraft:imageReadByAI?'image AI · Groq Qwen · A320/A321':f.source;
      if(old&&scanComparison(old,f).some(row=>row.state==='missing'))imported.source=(imported.source+' + dữ liệu cũ cần kiểm tra').slice(0,120);
      editFlight(old,imported,f.note,f);
      if(targetCapture)modal._formCapture=targetCapture;
    };
    if(targetId){
      const target=modal._imageTarget;
      if(!target||target.id!==targetId||!coordinator.isCurrent(target.capture.token))throw Error('Phiên nhập ảnh đã thay đổi; mở lại đúng chuyến bay.');
      if(!workspaceSession.view().flights.some(record=>record.id===targetId))throw Error('Chuyến bay không còn trong dữ liệu. Không tạo chuyến mới từ cửa sổ này.');
      const conflict=scanTargetConflict(target.record,f);
      if(conflict){
        const candidate=found.kind==='same-day'?find(found.matches[0].id):null;
        if(candidate&&candidate.id!==targetId&&!scanTargetConflict(candidate,f)){
          if(!confirm(conflict+'\nẢnh có thể thuộc '+candidate.flightNo+' · '+candidate.dep+' → '+candidate.dest+'. Mở bản nháp của chuyến này để đối chiếu?'))return;
          show(candidate);return;
        }
        throw Error(conflict+' Không cập nhật chuyến này. Kiểm tra số hiệu, ngày, hành trình hoặc mở đúng chuyến bay trước khi scan.');
      }
      if(modal.querySelector('#image-confirm-target')?.checked){
        if(f.date!==target.record.date)throw Error('Ngày OUT UTC khác chuyến đã chọn. Kiểm tra ngày trước khi tiếp tục.');
        f.flightNo=target.record.flightNo;f.dep=target.record.dep;f.dest=target.record.dest;
        f.note=[f.note,'Đã đối chiếu nhận dạng chuyến bằng bản ghi được người dùng xác nhận. Kiểm tra từng giờ với ảnh gốc.'].filter(Boolean).join(' ');
        if(modal.querySelector('[name="family"]').value==='A320'){
          const scan=readA320Scan(modal.querySelector('#image-text').value),clocks={...scan.clocks};
          // A failed duration check never silently turns an uncertain pair into verified Actual.
          for(const [durationKey,keys] of [['block',['out','in']],['flight',['off','on']]]){
            const report=scan.reported[durationKey],computed=scan.computed[durationKey];
            if(report&&computed!==null){const [h,m]=report.split(':').map(Number);if(h*60+m!==computed)for(const key of keys)delete clocks[key];}
          }
          f.actual=normalizeEvents(f.date,clocks);
        }
      }
      show(target.record,target.capture);return;
    }
    if(found.kind==='ambiguous'){
      openModal('Chọn chuyến khớp ảnh',`<div class="modal-body"><p>Nhiều bản ghi cùng số hiệu/ngày. Chọn rõ chuyến cần ghi, không tự chọn kết quả đầu tiên.</p><div data-scan-match-list></div><div class="error" data-error hidden></div></div>`);
      const list=modal.querySelector('[data-scan-match-list]'),capture=asyncCapture();
      for(const record of found.matches){const button=document.createElement('button');button.type='button';button.className='btn';const conflict=scanTargetConflict(record,f);button.textContent=record.flightNo+' · '+record.dep+' → '+record.dest+' · '+(record.reg||'Chưa có reg')+(conflict?' · Không khớp':'');button.disabled=Boolean(conflict);button.onclick=()=>{try{assertAsync(capture);const latest=verifyScanMergeTarget(workspaceSession.view().flights,record.id,f);show(latest);}catch(err){error(err.message);}};list.append(button);}
      if(!found.matches.some(record=>!scanTargetConflict(record,f)))error('Không có hành trình khớp ảnh. Kiểm tra ảnh/ngày hoặc mở bản ghi đúng.');return;
    }
    show(found.kind==='same-day'?find(found.matches[0].id):null);
  } catch (err) {
    error(err.message);
  }
}
async function sharedCrewRequest(path,body){
 const current=workspaceSession,user=account?.currentUser();if(!current?.uid||user?.uid!==current.uid)throw Error('Cần đăng nhập Google.');
 const token=await user.getIdToken();if(current!==workspaceSession||!current.isCurrent())throw Error('Tài khoản đã đổi.');
 const r=await fetch(path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(15000)});
 const value=await r.json();if(current!==workspaceSession||!current.isCurrent())throw Error('Tài khoản đã đổi.');if(!r.ok)throw Error(value.error||'Không truy cập được danh bạ.');return value;
}
async function publishSharedCrew(){
 await sharedCrewRequest('/api/admin/shared-crew');
 const current=workspaceSession,rows=exportCrewDirectory(state.people,p=>getCrewContact(p.id,p)).people.filter(p=>p.crewCode);
 if(!rows.length)throw Error('Không có Crew Code hợp lệ.');
 if(!confirm('Xuất bản '+rows.length+' tên, rank và Crew Code từ tài khoản này vào thư viện dùng chung? Chỉ thực hiện khi được phép chia sẻ. Thư viện cũ sẽ được thay thế.'))return;
 if(current!==workspaceSession||!current.isCurrent())return;
 const result=await sharedCrewRequest('/api/admin/shared-crew',{action:'publish',rows});toast('Đã xuất bản '+result.count+' Crew Code.');
}
function sharedCrewDialog(){
 const current=workspaceSession;
 openModal('Danh bạ Crew dùng chung','<div class="modal-body"><p>Danh bạ chỉ đọc · cần quyền Admin và kết nối mạng.</p><input type="search" data-shared-query placeholder="Tìm Crew Code, tên không dấu, rank" autocapitalize="off" autocomplete="off" maxlength="120" aria-label="Tìm danh bạ dùng chung"><p data-shared-status role="status"></p><div data-shared-rows></div><div class="actions"><button type="button" data-shared-prev>Trước</button><button type="button" data-shared-next>Tiếp</button></div></div>');
 const context=modal.dataset.context,field=modal.querySelector('[data-shared-query]'),status=modal.querySelector('[data-shared-status]'),rows=modal.querySelector('[data-shared-rows]'),prev=modal.querySelector('[data-shared-prev]'),next=modal.querySelector('[data-shared-next]');
 let offset=0,sequence=0,timer,poll;
 const guard=()=>modal.open&&modal.dataset.context===context&&current===workspaceSession&&current.isCurrent();
 async function load(){if(!guard())return;const n=++sequence;const query=field.value;const start=offset;try{const data=await sharedCrewRequest('/api/shared-crew/search?'+new URLSearchParams({q:query,offset:String(start)}));if(!guard()||n!==sequence||query!==field.value||start!==offset)return;
  rows.innerHTML=data.rows.map(p=>'<div class="stat-row" style="padding:8px 0;border-bottom:1px solid var(--ui-line)"><strong>'+e(p.name)+'</strong><small> · '+e(p.rank)+' · '+e(p.crewCode)+'</small></div>').join('');
  status.textContent=data.total+' hồ sơ · '+(data.total?offset+1:0)+'–'+Math.min(data.total,offset+data.rows.length);prev.disabled=offset===0;next.disabled=offset+100>=data.total;
 }catch(err){if(guard()&&n===sequence){rows.replaceChildren();status.textContent=err.message;prev.disabled=next.disabled=true;}}}
 field.oninput=()=>{sequence++;offset=0;clearTimeout(timer);rows.replaceChildren();status.textContent='Đang tìm…';prev.disabled=next.disabled=true;timer=setTimeout(load,350);};prev.onclick=()=>{offset=Math.max(0,offset-100);load();};next.onclick=()=>{offset+=100;load();};
 load();poll=setInterval(()=>{if(!guard()){clearInterval(poll);clearTimeout(timer);}else if(document.visibilityState==='visible')load();},60000);
 modal.addEventListener('close',()=>{clearInterval(poll);clearTimeout(timer);rows.replaceChildren();},{once:true});
}
function crewExportDialog(){
 const current=workspaceSession;
 openModal("Xuất danh bạ Crew",'<div class="modal-body"><p>Chỉ xuất tên, Rank và Crew Code. Không gồm Logbook, lịch bay, ATPL hay Note gốc.</p><label class="check"><input type="checkbox" data-crew-share-contacts> Kèm số điện thoại và email (chỉ khi được phép chia sẻ)</label><p>File JSON chứa thông tin riêng tư. Chỉ gửi cho người được phép nhận.</p><button class="btn primary" type="button" data-crew-export-confirm>Xuất file Crew Book</button></div>');
 modal.querySelector('[data-crew-export-confirm]').onclick=()=>{
  if(current!==workspaceSession||!current.isCurrent())return error('Tài khoản đã thay đổi.');
  const data=exportCrewDirectory(state.people,p=>getCrewContact(p.id,p),{includeContacts:modal.querySelector('[data-crew-share-contacts]').checked});
  download('avilog-crew-directory.json',JSON.stringify(data,null,2),'application/json');modal.close();
 };
}
function crewImportDialog(){
 const current=workspaceSession;
 openModal("Nhập danh bạ Crew",'<div class="modal-body"><p>Đích: '+e(current.displayIdentity())+'. Chỉ bổ sung hồ sơ Crew, không ghi đè thông tin đã có. Hồ sơ trùng hoặc mâu thuẫn được bỏ qua.</p><input type="file" accept=".json,application/json" data-crew-import-file><p data-crew-import-status role="status"></p><button type="button" class="btn primary" data-crew-import-confirm disabled>Nhập danh bạ</button></div>');
 const capture=modal.dataset.context,field=modal.querySelector('[data-crew-import-file]'),status=modal.querySelector('[data-crew-import-status]'),save=modal.querySelector('[data-crew-import-confirm]');
 let rows=null;
 const guard=()=>current===workspaceSession&&current.isCurrent()&&modal.open&&modal.dataset.context===capture;
 const preview=()=>previewCrewDirectory(state.people,rows,p=>getCrewContact(p.id,p),uid);
 const summary=p=>p.added+' hồ sơ mới · '+p.updated+' bổ sung · '+p.skipped+' đã có · '+p.conflicts+' mâu thuẫn (bỏ qua)';
 field.onchange=async()=>{rows=null;save.disabled=true;try{const file=field.files[0];if(!file||file.size>5*1024*1024)throw Error('Chọn file JSON tối đa 5 MB.');const data=parseCrewDirectory(JSON.parse(await file.text()));if(!guard())return;rows=data;const p=preview();status.textContent=summary(p);save.disabled=!(p.added||p.updated);}catch(err){if(guard())status.textContent=err.message;}};
 save.onclick=async()=>{if(!guard()||!rows)return;save.disabled=true;try{const p=preview();if(!p.added&&!p.updated){status.textContent=summary(p);return;}const next=structuredClone(state);next.people=p.people;await commit(next,'Đã nhập danh bạ Crew');if(!guard())return;modal.close();render();}catch(err){if(guard()){status.textContent=err.message;save.disabled=false;}}};
}
function personEditor(id) {
  const p = state.people.find((x) => x.id === id) || {
    id: uid(),
    name: "",
    rank: "Captain",
    note: "",
  };
  const contact=getCrewContact(p.id),session=workspaceSession,scope=crewContactScope();
  openModal(
    "Crew profile",
    `<form id="person-form"><div class="modal-body"><p>Chỉ lưu thông tin liên hệ được phép sử dụng. Crew Code, Phone và Email được tự điền từ Note nếu chưa có thông tin riêng. Note gốc vẫn đồng bộ như trước; chỉnh sửa các ô liên hệ lưu riêng trên thiết bị này.</p><div class="form-grid">${input("name", "Tên / nickname", p.name, "text", 'required maxlength="80"')}${select(
      "rank",
      "Vai trò",
      p.rank,
      [
        ["Captain", "Captain"],
        ["FO", "First Officer"],
        ["Crew", "Cabin / Other crew"],
      ],
    )}${input("crewCode","Crew Code",contact.crewCode,"text",'maxlength="32" autocapitalize="characters" autocomplete="off" placeholder="VD: AB0123"')}${input("phone","Phone",contact.phone,"tel",'maxlength="40" autocomplete="tel" placeholder="+84…" ')}${input("email","Email",contact.email,"email",'maxlength="254" autocomplete="email"')}<label class="full">Ghi chú<textarea name="note" maxlength="1000">${e(p.note)}</textarea></label></div><div class="error" data-error hidden></div></div></form>`,
    `${btn("close", "Hủy", null, "ghost")}<button class="btn primary" type="submit" form="person-form">Lưu profile</button>`,
  );
  modal.querySelector("form").onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      const fd = new FormData(ev.currentTarget),
        next = structuredClone(state),
        i = next.people.findIndex((x) => x.id === p.id),
        data = {
          ...p,
          name: fd.get("name").trim(),
          rank: fd.get("rank"),
          note: fd.get("note"),
        };
      if (!data.name) throw Error("Nhập tên hoặc nickname");
      const nextContact=normalizeCrewContact({phone:fd.get("phone"),email:fd.get("email"),crewCode:fd.get("crewCode")});
      if(session!==workspaceSession||!session.isCurrent())throw Error("Tài khoản đã thay đổi.");
      if(nextContact.phone||nextContact.email||nextContact.crewCode){try{const probe="avilog-contact-probe:"+p.id;window.localStorage.setItem(probe,"1");window.localStorage.removeItem(probe);}catch{throw Error("Thiết bị không cho lưu liên hệ. Chưa lưu hồ sơ.");}}
      if(nextContact.crewCode&&next.people.some(x=>x.id!==p.id&&getCrewContact(x.id).crewCode===nextContact.crewCode))throw Error("Crew Code này đã có trong Crew Book.");
      if (i < 0) next.people.push(data);
      else next.people[i] = data;
      await commit(next, "Đã lưu crew");
      if(session!==workspaceSession||!session.isCurrent())throw Error("Hồ sơ đã lưu; tài khoản đã đổi, chưa lưu liên hệ.");
      try{writeCrewContact(window.localStorage,scope,p.id,nextContact,{noteOverride:true});}catch{throw Error("Hồ sơ đã lưu, nhưng thiết bị không cho lưu Crew Code/Phone/Email. Thử lại.");}
      modal.close();
      render();
    } catch (err) {
      error(err.message);
    }
  };
}
function crewHistory(id) {
  const p = state.people.find((x) => x.id === id);
  const fs = state.flights.filter((f) =>
    [f.captainId, f.foId, ...(f.crewIds || [])].includes(id),
  );
  openModal(
    "Lịch sử · " + e(p.name),
    `<div class="modal-body"><p>${fs.length} chuyến đã gán crew này. Tổng giờ chỉ cộng Actual xác nhận.</p>${flightTable(fs)}</div>`,
  );
}
function dutyEditor(id) {
  const d = state.duties.find((x) => x.id === id) || {
    id: uid(),
    date: day,
    type: "FLIGHT",
    report: "",
    release: "",
    note: "",
  };
  openModal(
    "Duty & Rest",
    `<form id="duty-form"><div class="modal-body"><p>Nhập report / release thực tế hoặc kế hoạch bạn muốn theo dõi. Chưa áp dụng giới hạn FTL hãng.</p><div class="form-grid">${input("date", "Ngày duty", d.date, "date", "required")}${select(
      "type",
      "Loại hoạt động",
      d.type,
      [
        "FLIGHT",
        "STANDBY",
        "RESERVE",
        "DAY OFF",
        "POSITIONING",
        "SIM",
        "TRAINING",
      ].map((x) => [x, x]),
    )}${timeInput("report", "Report / Start · UTC", d.report)}${timeInput("release", "Release / End · UTC", d.release)}<label class="full">Ghi chú<textarea name="note" rows="3" maxlength="1000">${e(d.note)}</textarea></label><label class="full">Gom các chuyến vào duty này<select multiple size="5" name="flightIds">${state.flights.map((f) => `<option value="${e(f.id)}" ${f.dutyId === d.id || (f.dutyId === undefined && f.date === d.date && d.type === "FLIGHT") ? "selected" : ""}>${f.date} · ${e(f.flightNo)} ${e(f.dep)}-${e(f.dest)}</option>`).join("")}</select></label></div><div class="error" data-error hidden></div></div></form>`,
    `${state.duties.some((x) => x.id === d.id) ? btn("archive-duty", "Bỏ duty", null, "ghost danger", `data-id="${e(d.id)}"`) : ""}${btn("close", "Hủy", null, "ghost")}<button class="btn primary" type="submit" form="duty-form">Lưu duty</button>`,
  );
  modal.querySelector("form").onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      const fd = new FormData(ev.currentTarget),
        item = {
          id: d.id,
          date: validDate(fd.get("date")),
          type: fd.get("type"),
          report: toUTC(fd.get("report")) || "",
          release: toUTC(fd.get("release")) || "",
          note: fd.get("note"),
        };
      if (item.report && item.release && minutes(item.report, item.release) < 0)
        throw Error("Release phải sau report. Kiểm tra ngày UTC.");
      const ids = fd.getAll("flightIds");
      if (item.type !== "FLIGHT" && ids.length)
        throw Error(
          "Chỉ gom chuyến line flying vào FLIGHT duty; bỏ chọn chuyến cho loại hoạt động này.",
        );
      const next = structuredClone(state),
        i = next.duties.findIndex((x) => x.id === d.id);
      if (i < 0) next.duties.push(item);
      else next.duties[i] = item;
      next.flights = next.flights.map((f) =>
        ids.includes(f.id)
          ? { ...f, dutyId: d.id }
          : f.dutyId === d.id ||
              (f.dutyId === undefined &&
                f.date === d.date &&
                d.type === "FLIGHT")
            ? { ...f, dutyId: null }
            : f,
      );
      await commit(next, "Đã lưu duty");
      day = item.date;
      month = day.slice(0, 7);
      modal.close();
      render();
    } catch (err) {
      error(err.message);
    }
  };
}
function dutyList() {
  openModal(
    "Duty & Rest tracking",
    `<div class="modal-body"><p>SIM / training / positioning được theo dõi riêng, không cộng vào block hoặc sectors line flying.</p>${
      [...state.duties]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(
          (d) =>
            `<div class="notice-item"><div>${icon("clock")}</div><div><strong>${shortDate(d.date)} · ${e(d.type)}</strong>${clock(d.report)} → ${clock(d.release)} UTC<br>${e(d.note)}</div>${btn("duty", "Sửa", null, "small", `data-id="${e(d.id)}"`)}</div>`,
        )
        .join("") || '<div class="empty">Chưa có duty.</div>'
    }</div>`,
    `${btn("close", "Đóng", null, "ghost")}${btn("duty", "Thêm duty", "plus", "primary")}`,
  );
}
async function weather(id,refresh=false) {
  const flight=workspaceSession.view().flights.find(f=>f.id===id);if(!flight)throw Error('Không tìm thấy chuyến bay.');
  const today=flight.date===new Date().toISOString().slice(0,10);
  openModal('METAR / TAF · '+e(flight.dep)+' → '+e(flight.dest),`<div class="modal-body"><p>Thời tiết ngày chuyến: <strong>${e(flight.date)} UTC</strong>. Chỉ lưu chữ của sân bay đi/đến. Xem giờ phát hành trong bản tin gốc; không thay briefing chính thức hoặc khẳng định là thời tiết tại giờ OUT/IN.</p><div id="weather-results"></div><p data-weather-status></p>${today?btn('weather-refresh','Lấy lại và lưu bản tin hiện tại',null,'',`data-id="${e(id)}"`):''}</div>`);
  const target=modal.querySelector('#weather-results'),status=modal.querySelector('[data-weather-status]'),capture=asyncCapture();
  const renderSaved=()=>{const saved=workspaceSession.view().flights.find(f=>f.id===id)?.weather;if(!saved?.reports?.length){target.innerHTML='<div class="source-card">Chưa lưu thời tiết cho ngày chuyến. '+(today?'Cần mạng để lấy bản tin hôm nay.':'App không gắn bản tin mới nhất vào chuyến ngày khác.')+'</div>';return;}target.innerHTML=saved.reports.map(report=>`<div class="form-section"><strong>${e(report.station)}</strong><span class="pill ${report.stale?'amber':'gray'}">ĐÃ LƯU DẠNG CHỮ${report.stale?' · CACHE CŨ':''}</span></div><p>${e(report.provider)} · Lấy lúc ${e(report.fetchedAt)}</p><h3>METAR</h3><pre class="weather-report">${e(report.metar||'Chưa có bản tin.')}</pre><h3>TAF</h3><pre class="weather-report">${e(report.taf||'Chưa có bản tin.')}</pre><p><a href="${e(report.sources?.metar||report.source)}" target="_blank" rel="noopener">Nguồn METAR</a> · <a href="${e(report.sources?.taf||report.source)}" target="_blank" rel="noopener">Nguồn TAF</a></p>`).join('');};
  renderSaved();if(today&&navigator.onLine){status.textContent='Đang kiểm tra bản tin hai sân bay…';try{const results=await collectTodayWeather({id,refresh});assertAsync(capture);renderSaved();status.textContent=results.flatMap(result=>result.errors).map(error=>error.station+': '+error.message).join(' · ')||'Đã kiểm tra và lưu bản tin chữ trên máy.';}catch(err){if(target.isConnected)status.textContent=err.message;}}else if(!navigator.onLine)status.textContent='Offline · xem bản chữ đã lưu, chưa cập nhật nguồn.';
}

function rules() {
  const r = evaluateRules(state.duties, null);
  openModal(
    "FTL · Xem căn cứ",
    `<div class="modal-body"><span class="pill amber">Chưa đánh giá · no rules installed</span><div class="source-card">${e(r.message)}<br><br><strong>Version:</strong> chưa cài<br><strong>Ngày hiệu lực:</strong> chưa xác định<br><strong>Section / nguồn:</strong> chờ tài liệu bạn cung cấp<br><br>Engine đã tách version, nguồn và ngưỡng cảnh báo. Duty / Rest hiện là thông tin theo dõi cá nhân; không có kết luận đủ điều kiện khai thác.</div><p style="margin-top:18px">Các mức giao diện dự kiến khi có bộ quy định được xác minh:</p><div class="ftl-sample"><span class="pill green">Xanh · trong giới hạn</span><span class="pill amber">Vàng · gần giới hạn</span><span class="pill red">Đỏ · vượt giới hạn</span></div><p style="margin-top:15px">Ví dụ màu hiển thị, không phải kết quả đánh giá duty hiện tại.</p></div>`,
  );
}
function reminderModal() {
  const r = reminders(state);
  openModal(
    "Thông báo & nhắc lịch",
    `<div class="modal-body"><p>Lịch ngày mai và giờ report theo UTC. Preview chưa gửi push khi app đã đóng.</p>${r.map((n) => `<div class="notice-item"><div>${icon("bell")}</div><div><strong>${e(n.title)}</strong>${e(n.text)}</div>${n.flightId ? btn("edit", "Ghi Actual", null, "small", `data-id="${e(n.flightId)}"`) : ""}</div>`).join("") || '<div class="empty">Không có nhắc lịch mới.</div>'}</div>`,
    `${btn("close", "Đóng", null, "ghost")}${btn("tab", "Cài đặt nhắc lịch", null, "primary", 'data-tab="settings"')}`,
  );
}
async function notify() {
  if (
    !state?.settings.notifications ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  )
    return;
  const ready = await navigator.serviceWorker?.ready;
  for (const r of reminders(state)) {
    if (
      r.id.startsWith("tomorrow:") &&
      new Date().getUTCHours() !== state.settings.eveningHour
    )
      continue;
    if (notificationShown.has(r.id)) continue;
    notificationShown.add(r.id);
    if (ready)
      await ready.showNotification(r.title, {
        body: r.text,
        tag: r.id,
        icon: "/icon-192-v2.png",
      });
  }
}
function download(name, contents, type) {
  const url = URL.createObjectURL(new Blob([contents], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function exportCSV() {
  const headers = [
    "Date UTC",
    "Flight",
    "DEP",
    "DEST",
    "Type",
    "Reg",
    "Scheduled OUT",
    "Scheduled IN",
    "Actual OUT",
    "Actual OFF",
    "Actual ON",
    "Actual IN",
    "Block minutes",
    "Airborne minutes",
    "PF/PM",
    "PIC minutes",
    "SIC minutes",
    "Takeoff by",
    "Landing by",
    "Landing mode",
    "Night minutes",
    "Confirmed",
    "Source",
    "Confidence",
    "Note",
    "SIC origin", "PICUS minutes", "IFR minutes", "VFR minutes", "Actual instrument minutes", "Cross-country minutes",
    "Takeoffs day", "Takeoffs night", "Landings day", "Landings night", "Audit entries",
  ];
  const rows = state.flights.map((f) => [
    f.date,
    f.flightNo,
    f.dep,
    f.dest,
    f.aircraft,
    f.reg,
    f.scheduled?.out,
    f.scheduled?.in,
    ...["out", "off", "on", "in"].map((k) => f.actual?.[k]),
    f.confirmed ? minutes(f.actual?.out, f.actual?.in) : "",
    f.confirmed ? minutes(f.actual?.off, f.actual?.on) : "",
    f.role,
    f.picMinutes,
    f.confirmed ? timeTotals(f).sic??"" : "",
    f.takeoffBy,
    f.landingBy,
    f.landingMode,
    f.nightMinutes,
    f.confirmed,
    f.source,
    f.confidence,
    f.note,
    f.logbook?'Explicit / unknown':'Legacy block minus PIC; review',
    ...['picusMinutes','ifrMinutes','vfrMinutes','instrumentMinutes','crossCountryMinutes','takeoffDay','takeoffNight','landingDay','landingNight'].map(k=>f.logbook?.[k]??''),
    f.auditTrail?.entries.length||0,
  ]);
  download(
    "avilog-logbook.csv",
    "\uFEFF" +
      [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n"),
    "text/csv;charset=utf-8",
  );
  toast("Đã xuất CSV");
}
function restoreDialog() {
  openModal(
    "Restore backup",
    `<div class="modal-body"><p>Chọn backup AviLog JSON. Dữ liệu được kiểm tra trước; chỉ gộp sau khi bạn xác nhận. Actual đang xác nhận sẽ được giữ nguyên.</p><div class="file-zone">${icon("upload")}<input type="file" id="backup-file" accept="application/json,.json"><span class="tiny muted">Tối đa 50 MB</span></div><div id="restore-preview"></div><div class="error" data-error hidden></div></div>`,
  );
  modal.querySelector("#backup-file").onchange = async (ev) => {
    const capture=asyncCapture();formDirty=true;try {
      const f = ev.target.files[0];
      if (!f) return;
      if (f.size > 50 * 1024 * 1024) throw Error("Backup tối đa 50 MB");
      const sourceText=await f.text();assertAsync(capture);const data = JSON.parse(sourceText);
      const m = restoreBackup(data, state.flights);
      if (!Array.isArray(data.people) || !Array.isArray(data.duties))
        throw Error("Backup thiếu people/duties");
      for (const p of data.people)
        if (
          typeof p.id !== "string" ||
          !p.id ||
          typeof p.name !== "string" ||
          typeof p.rank !== "string"
        )
          throw Error("Crew backup không hợp lệ");
      for (const d of data.duties) {
        validDate(d.date);
        if (
          typeof d.id !== "string" ||
          !d.id ||
          ![
            "FLIGHT",
            "STANDBY",
            "RESERVE",
            "DAY OFF",
            "POSITIONING",
            "SIM",
            "TRAINING",
          ].includes(d.type) ||
          (d.report &&
            (typeof d.report !== "string" ||
              !Number.isFinite(Date.parse(d.report)))) ||
          (d.release &&
            (typeof d.release !== "string" ||
              !Number.isFinite(Date.parse(d.release)))) ||
          (d.report &&
            d.release &&
            Date.parse(d.release) < Date.parse(d.report))
        )
          throw Error("Duty backup không hợp lệ");
      }
      for (const key of ["people", "duties"])
        if (new Set(data[key].map((x) => x.id)).size !== data[key].length)
          throw Error("Backup có ID trùng trong " + key);
      for (const f of data.flights)
        if (f.attachment && !safeImage(f.attachment))
          throw Error("Ảnh backup không hợp lệ");
      modal._backup = { ...data, flights: m.flights };
      modal.querySelector("#restore-preview").innerHTML =
        `<div class="source-card">${data.flights.length} chuyến trong backup<br>${m.flights.length - state.flights.length} chuyến mới<br>${data.people.length} crew profiles · ${data.duties.length} duties<br>Actual đã xác nhận hiện có sẽ được giữ nguyên.</div>`;
      modal.querySelector(".modal-footer").innerHTML =
        `${btn("close", "Hủy", null, "ghost")}${btn("restore-save", "Xác nhận gộp backup", "check", "primary")}`;
    } catch (err) {
      if(asyncCurrent(capture)){modal._backup = null;error(err.message);}
    }
  };
}
async function restoreSave() {
  try {
    const data = modal._backup;
    if (!data) throw Error("Chưa có backup hợp lệ");
    const next = structuredClone(state);
    next.flights = data.flights;
    for (const key of ["people", "duties"])
      for (const item of data[key])
        if (!next[key].some((x) => x.id === item.id)) next[key].push(item);
    await commit(next, "Đã gộp backup; giữ nguyên Actual đã xác nhận");
    modal._backup = null;
    modal.close();
    render();
  } catch (err) {
    error(err.message);
  }
}
async function fresh() {
  openModal(
    "Bắt đầu logbook riêng",
    `<div class="modal-body"><p>Bước này bỏ dữ liệu demo khỏi workspace hiện tại. Bạn có thể xuất backup trước khi bắt đầu. Logbook mới sẽ trống để nhập roster và crew của bạn.</p><div class="source-card">${state.flights.length} chuyến hiện có · ${state.people.length} crew profiles.</div></div>`,
    `${btn("backup", "Backup trước", "download")}${btn("close", "Giữ hiện tại", null, "ghost")}${btn("fresh-confirm", "Bắt đầu trống", "check", "primary")}`,
  );
}
function pickLogbookMonth(event) {
  const input = event.target;
  if (!input.matches("[data-navy-month]") || !/^\d{4}-(0[1-9]|1[0-2])$/.test(input.value)) return;
  logbookMonthOverride = input.value;
  selectFlightDate(input.value + "-01");
  navyFilters = { ...navyFilters, period: "month" };
  navyLimit = 80;
  render();
}
app.addEventListener("change", pickLogbookMonth);
app.addEventListener("input", pickLogbookMonth);
app.addEventListener("change", (ev) => {
  if (ev.target.matches('[data-filter="status"]')) {
    logFilter = ev.target.value;
    render();
  }
});
app.addEventListener("input", (ev) => {
  if (ev.target.matches('[data-filter="search"]')) {
    const start = ev.target.selectionStart;
    query = ev.target.value;navyLimit=80;
    if(tab==="logbook")refreshLogbook();else render();
    const next = app.querySelector('[data-filter="search"]');
    next.focus();
    if(next.type!=="search")next.setSelectionRange(start, start);else {try{next.setSelectionRange(start,start);}catch{}}
  }
});
document.addEventListener("submit", async (ev) => {
  if (ev.target.id !== "settings-form") return;
  ev.preventDefault();
  try {
    const fd = new FormData(ev.target),
      next = structuredClone(state);
    const prefixes=normalizeEntryPrefixes({flight:fd.get("flightPrefix"),registration:fd.get("registrationPrefix")}),scope=crewContactScope();
    next.settings = {
      ...next.settings,
      name: fd.get("name").trim(),
      base: fd.get("base").toUpperCase(),
      tomorrow: fd.has("tomorrow"),
      beforeDuty: fd.has("beforeDuty"),
      missingActual: fd.has("missingActual"),
      leadMinutes: Number(fd.get("leadMinutes")),
      eveningHour: Number(fd.get("eveningHour")),
    };
    await commit(next, null);
    if(scope!==crewContactScope())throw Error("Tài khoản đã đổi; chưa lưu đầu mã trên thiết bị.");
    try{writeEntryPrefixes(window.localStorage,scope,prefixes);}catch{render();throw Error("Đã lưu hồ sơ, nhưng thiết bị không cho lưu đầu mã.");}
    toast("Đã lưu cài đặt");
    render();
  } catch (err) {
    error(err.message);
  }
});
document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("[data-action]");
  if (!b) return;
  const action = b.dataset.action,
    id = b.dataset.id;
  try {
    switch (action) {
      case "close":
        if(!canLeaveDraft())break;
        modal.close();
        break;
      case "navy-account": { const menu=app.querySelector("[data-account-menu]");if(menu){menu.open=!menu.open;menu.querySelector("summary").focus();}break;}
      case "w5-map": openModal("Route map",renderRouteMap(tab==="statistics"?getFlights().filter(f=>f.confirmed):state.flights.filter(f=>f.date===day),{full:true}));break;
      case "w5-refresh": if(tab==="weather")await weatherWatch?.refresh({force:true});else {await workspaceController?.syncNow();await workspaceSession?.refresh();if(tab==="schedule")await refreshBriefingWeather(true);}break;
      case "navy-more": navySheet("more");break;
      case "navy-management": navySheet("management");break;
      case "wader-csv": importWaderCsv();break;
      case "navy-filters": navyFilterDialog();break;
      case "navy-backup": navyBackup();break;
      case "navy-clear": navyFilters=defaultFilters();query="";navyLimit=80;refreshLogbook();break;
      case "navy-period": navyFilters={...navyFilters,period:navyFilters.period==="all"?"month":"all"};navyLimit=80;refreshLogbook();break;
      case "navy-more-records": navyLimit+=80;refreshLogbook();break;
      case "tab":
        if(!canLeaveDraft())break;
        if (b.dataset.tab === "atpl") {if(await beforeAccountSwitch()){const discard=formDirty;modal.close();if(discard){formDirty=false;state=workspaceSession.view();render();}draftPrepared=false;await companion.open('/atpl/');}break;}
        modal.close();
        if(b.hasAttribute("data-home-today")&&b.dataset.tab==="schedule"){day=todayInputDate();month=day.slice(0,7);}
        await companion.open('/?tab='+encodeURIComponent(b.dataset.tab));
        companionReady();
        break;
      case "view":
        view = b.dataset.view;
        render();
        break;
      case "day":
        day = b.dataset.day;
        month = day.slice(0, 7);
        render();
        break;
      case "month-prev":
      case "month-next": {
        const selectedMonth = tab === "logbook" ? getLogbookMonth() : month;
        const d = new Date(selectedMonth + "-01T12:00Z");
        d.setUTCMonth(d.getUTCMonth() + (action === "month-next" ? 1 : -1));
        selectFlightDate(d.toISOString().slice(0, 10));
        render();
        break;
      }
      case "home-pending": {
        const section=app.querySelector('#home-pending-list');
        if(section){section.focus({preventScroll:true});section.scrollIntoView({block:'start',behavior:'auto'});}
        break;
      }
      case "today":
        day = todayInputDate();
        month = day.slice(0, 7);
        render();
        break;
      case "add":
        editFlight();
        break;
      case "edit":
        editFlight(find(id));
        break;
      case "import":
        importRoster();
        break;
      case "roster-sample":
        modal.querySelector("#roster-text").value = sampleRoster;
        modal.querySelector("#roster-month").value = "2026-10";
        break;
      case "roster-parse":
        previewRoster();
        break;
      case "roster-save":
        await saveRoster();
        break;
      case "image":
        if(!b.matches('.fe-scan')&&!canLeaveDraft())break;
        imageImport(id);
        break;
      case "image-cancel":
        cancelFlightImage();
        break;
      case "image-sample":
        modal.querySelector("#image-text").value = modal.querySelector('[name="family"]').value==='E190'?'FLIGHT NO DEP/DEST\nAT411M GMMX/GMMN\nOUT OFF\n1230Z 1307Z\nIN ON\n1337Z 1333Z':sampleAOC;
        imageAttachment = null;
        imageFile = null;
        imageCropRect = null;
        imageScanGeneration++;
        imageIsSample = true;imageReadByAI=false;
        modal.querySelector("#image-evidence").innerHTML = "";
        modal.querySelector('#image-crop-tools').hidden = true;
        scanFeedback(modal.querySelector('#image-text').value);
        break;
      case "image-parse":
        previewImage(id);
        break;
      case "image-ai-read":
        await rescanVision();break;
      case "image-ocr-crop":
        await rescanSelectedImage('manual');
        break;
      case "image-ocr-full":
        await rescanSelectedImage('full');
        break;
      case "shared-crew":
        sharedCrewDialog();
        break;
      case "publish-shared-crew":
        await publishSharedCrew();
        break;
      case "crew-export":
        crewExportDialog();
        break;
      case "crew-import":
        crewImportDialog();
        break;
      case "add-person":
        personEditor();
        break;
      case "edit-person":
        personEditor(id);
        break;
      case "crew-history":
        crewHistory(id);
        break;
      case "duty":
        dutyEditor(id);
        modal.querySelector('[name="type"]').onchange = (ev) => {
          if (ev.target.value !== "FLIGHT")
            for (const option of modal.querySelector('[name="flightIds"]')
              .options)
              option.selected = false;
        };
        break;
      case "duty-list":
        dutyList();
        break;
      case "weather-refresh":
        await weather(id,true);
        break;
      case "weather":
        await weather(id);
        break;
      case "rules":
        rules();
        break;
      case "reminders":
        reminderModal();
        break;
      case "notifications": {
        if (state.settings.notifications) {
          await commit(
            { ...state, settings: { ...state.settings, notifications: false } },
            "Đã tắt thông báo",
          );
          render();
          break;
        }
        if (!("Notification" in window) || !("serviceWorker" in navigator))
          throw Error(
            "Trình duyệt chưa hỗ trợ thông báo PWA. Bạn vẫn xem nhắc lịch trong app.",
          );
        const notificationCapture=workspaceSession.captureForm(),notificationSession=workspaceSession;const permission = await Notification.requestPermission();if(notificationSession!==workspaceSession||!coordinator.isCurrent(notificationCapture.token))throw Error("Tài khoản đã đổi; không bật thông báo cho phiên mới.");
        if (permission !== "granted")
          throw Error(
            "Quyền thông báo chưa được cấp. Kiểm tra cài đặt trình duyệt.",
          );
        await commit(
          { ...state, settings: { ...state.settings, notifications: true } },
          "Đã bật thông báo khi app mở",
        );
        render();
        break;
      }
      case "backup":
        download(
          "avilog-backup-" + new Date().toISOString().slice(0, 10) + ".json",
          JSON.stringify(
            { ...state, exportedAt: new Date().toISOString() },
            null,
            2,
          ),
          "application/json",
        );
        toast("Đã xuất backup JSON");
        break;
      case "csv":
        exportCSV();
        break;
      case "restore":
        restoreDialog();
        break;
      case "restore-save":
        await restoreSave();
        break;
      case "archive-flight":
      case "archive-duty":
        state=await workspaceSession.archive(action === "archive-flight" ? "flight" : "duty",id,modal._formCapture?.token||workspaceSession.token);workspaceController?.schedule();toast("Đã chuyển vào Thùng rác; có thể khôi phục");
        modal.close();
        render();
        break;
      case "trash":
        openModal(
          "Thùng rác · có thể khôi phục",
          `<div class="modal-body"><p>Các bản ghi dưới đây chưa bị xóa vĩnh viễn và không cộng vào thống kê.</p>${(state.trash || []).map((r) => `<div class="notice-item"><div><strong>${e(r.data.flightNo || r.data.type)} · ${e(r.data.date)}</strong>${e(r.kind)} · ${e(r.at)}</div>${btn("unarchive", "Khôi phục", null, "small", `data-id="${e(r.id)}"`)}</div>`).join("") || '<div class="empty">Thùng rác trống.</div>'}</div>`,
        );
        break;
      case "unarchive":
        state=await workspaceSession.restore(id,workspaceSession.token);workspaceController?.schedule();toast("Đã khôi phục");
        modal.close();
        render();
        break;
      case "fresh":
        await fresh();
        break;
      case "fresh-confirm":
        await commit(
          {
            ...sampleState(),
            flights: [],
            duties: [],
            people: [],
            trash: [],
            demo: false,
            settings: state.settings,
          },
          "Logbook riêng đã sẵn sàng",
        );
        logbookMonthOverride = null;
        day = todayInputDate();
        month = day.slice(0, 7);
        modal.close();
        render();
        break;
      case "plan":
        openModal(
          "AviLog · Free preview",
          `<div class="modal-body"><p>Tất cả luồng preview đang mở để bạn thử. Chưa có thanh toán hoặc quảng cáo thật.</p><div class="source-card">✓ Schedule / Actual & logbook<br>✓ PDF / A320 image import có xác nhận<br>✓ Crew Book & thống kê<br>✓ Backup JSON / CSV<br><br>Đăng nhập Google dùng chung với Ôn thi. Dữ liệu và ảnh đã tải vẫn dùng offline; thông báo hiện chạy khi app mở. FTL chưa có bộ quy định hãng.</div></div>`,
        );
        break;
    }
  } catch (err) {
    error(err.message);
  }
});
try {await bootWorkspace();resumeWelcomeEntry();companionReady();} catch(err){app.innerHTML=`<div class="loading"><h2>Không mở được bộ nhớ logbook</h2><p>${e(err.message)}</p><p>Cho phép lưu dữ liệu website rồi tải lại.</p></div>`;}
getAccountClient().then(client=>{account=client;client.subscribe(()=>{if(workspaceSession&&!workspaceSession.isCurrent())transitionAccount();else if(workspaceSession&&welcomeRequired())showWelcome();else accountUI?.render();});connectWorkspaceServices();}).catch(err=>{if(welcomeRequired()){welcomeError='Đăng nhập chưa sẵn sàng. '+err.message;showWelcome();}else toast('Đăng nhập chưa sẵn sàng: '+err.message);});
if ("serviceWorker" in navigator){
  const sw=navigator.serviceWorker;
  let lastCheck=0,reloading=false;
  const stopWorkerWatch=watchWorkerActivation(sw,()=>{
    if(!busyForm()&&!saving&&!reloading){reloading=true;location.reload();return;}
    toast('Có phiên bản AviLog mới. Lưu bản nháp rồi đóng/mở lại app để cập nhật.');
  });
  window.addEventListener('pagehide',stopWorkerWatch,{once:true});
  sw.register('/sw.js',{updateViaCache:'none'}).then(reg=>{
    const activateWaiting=()=>requestWaitingWorkerActivation(reg,sw,()=>!busyForm()&&!saving&&!document.hidden&&!reloading);
    let watched=null;
    const installed=()=>{if(watched?.state==='installed')activateWaiting();};
    const watchInstall=()=>{watched?.removeEventListener('statechange',installed);watched=reg.installing;watched?.addEventListener('statechange',installed);activateWaiting();};
    const check=()=>{activateWaiting();if(!navigator.onLine||document.hidden||Date.now()-lastCheck<60000)return;lastCheck=Date.now();reg.update().then(activateWaiting).catch(()=>{});};
    reg.addEventListener('updatefound',watchInstall);
    document.addEventListener('visibilitychange',check);
    window.addEventListener('focus',check);
    window.addEventListener('online',check);
    modal.addEventListener('close',activateWaiting);
    window.addEventListener('pagehide',()=>{watched?.removeEventListener('statechange',installed);reg.removeEventListener('updatefound',watchInstall);document.removeEventListener('visibilitychange',check);window.removeEventListener('focus',check);window.removeEventListener('online',check);modal.removeEventListener('close',activateWaiting);},{once:true});
    watchInstall();check();
  }).catch(()=>toast('Chưa bật được offline cache. Dữ liệu vẫn lưu trên thiết bị.'));
}
setInterval(() => {
  refreshHomeOverview();
  refreshBriefingConnection();
  refreshLogbookMonth();
  refreshBriefingWeather();
  const c = document.querySelector("#utc-clock");
  if (c) c.innerHTML = new Date().toISOString().slice(11, 16) + " <b>UTC</b>";
  notify().catch(() => {});
}, 60000);
