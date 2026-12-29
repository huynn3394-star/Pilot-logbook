import {getCoordinator} from '../account/coordinator.js';
export {createCoordinator,getCoordinator} from '../account/coordinator.js';
// Local-only boot: no Firebase or network wait is allowed on this path.
export async function bootstrapBank(identity){
 const coordinator=getCoordinator(),selection=coordinator.getCachedSelection(),selectedUID=selection?.uid||null;
 let storage=null;try{storage=localStorage;}catch{}
 let bank;
 if(!selectedUID){bank={engineStorage:storage?{getItem:key=>storage.getItem(key),setItem(key,value){if(coordinator.getCachedSelection())throw new Error('Đang chuyển tài khoản; tải lại trang.');storage.setItem(key,value);}}:null,writable:Boolean(storage),uid:null,release(){}};}
 else{
  const {openAccountBank}=await import('./sync/store.js');
  bank=await openAccountBank({storage,uid:selectedUID,identity,locks:navigator.locks,isCurrent:()=>coordinator.getCachedSelection()?.uid===selectedUID,onChange:()=>globalThis.dispatchEvent(new CustomEvent('atpl-local-change'))});
 }
 function changing(){if((coordinator.getCachedSelection()?.uid||null)===selectedUID)return;bank.transitioning=true;bank.release();globalThis.dispatchEvent(new CustomEvent('atpl-account-changing'));location.reload();}
 const unsubscribe=coordinator.subscribe(changing);
 if((coordinator.getCachedSelection()?.uid||null)!==selectedUID){changing();return new Promise(()=>{});}
 addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
 addEventListener('pagehide',()=>{unsubscribe();bank.release();},{once:true});
 return bank;
}

// Read the exact installed public bank metadata without a document Fetch API
// request when controlled. WebKit can report an offline intercepted fetch as a
// document pageerror even when the rejected promise is caught.
export async function loadBankIdentities({worker=globalThis.navigator?.serviceWorker?.controller,cacheStorage=globalThis.caches,Channel=globalThis.MessageChannel,fetchImpl=globalThis.fetch,online=globalThis.navigator?.onLine!==false,timeout=3000}={}){
 const valid=value=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length>0&&Object.entries(value).every(([code,id])=>id?.code===code&&typeof id.bankSHA256==='string'&&id.questions&&typeof id.questions==='object');
 try{
  let response;
  if(worker){
   if(!Channel||!cacheStorage)return {};
   const version=await new Promise(resolve=>{
    const channel=new Channel();let finished=false,timer;
    const finish=value=>{if(finished)return;finished=true;clearTimeout(timer);channel.port1.close();resolve(value);};
    timer=setTimeout(()=>finish(null),timeout);
    channel.port1.onmessage=event=>finish(event.data?.version);
    channel.port1.onmessageerror=()=>finish(null);
    try{worker.postMessage({type:'avilog-shell-version'},[channel.port2]);}catch{channel.port2.close();finish(null);}
   });
   if(typeof version!=='string'||!version.startsWith('avilog-shell-'))return {};
   response=await cacheStorage.match('/atpl/identities.json',{cacheName:version});
  }else if(online)response=await fetchImpl('/atpl/identities.json',{signal:AbortSignal.timeout(8000)});
  if(response?.ok){const value=await response.json();if(valid(value))return value;}
 }catch{}
 return {};
}
