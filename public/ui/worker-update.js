// A controllerchange may arrive while the worker is still activating.
// Reloading a controlled document during clients.claim() can interrupt activation
// (especially with a nested ATPL document in WebKit). Wait for activated instead.
export function watchWorkerActivation(container,onReady){
 let previous=container.controller,pending=null,detach=()=>{},disposed=false;
 const changed=()=>{
  if(disposed)return;
  const worker=container.controller;
  if(!worker||worker===previous)return;
  const hadPrevious=Boolean(previous);previous=worker;
  detach();pending=null;
  if(!hadPrevious)return; // first installation must not reload a user's entry
  pending=worker;
  const ready=()=>{
   if(disposed||pending!==worker||container.controller!==worker)return;
   if(worker.state==='redundant'){detach();pending=null;return;}
   if(worker.state!=='activated')return;
   detach();pending=null;
   // Finish the activation event before invoking navigation.
   queueMicrotask(()=>{if(!disposed&&container.controller===worker&&worker.state==='activated')onReady(worker);});
  };
  worker.addEventListener('statechange',ready);
  detach=()=>worker.removeEventListener('statechange',ready);
  ready();
 };
 container.addEventListener('controllerchange',changed);
 return ()=>{disposed=true;detach();pending=null;container.removeEventListener('controllerchange',changed);};
}

// Recovery for an installed worker that did not advance after skipWaiting.
// Never send the request on first installation or while the caller has a draft.
export function requestWaitingWorkerActivation(reg,container,canActivate=()=>false){
 const waiting=reg?.waiting;
 if(!container?.controller||!waiting||waiting===container.controller||waiting.state!=='installed'||!canActivate())return false;
 try{waiting.postMessage({type:'avilog-activate-waiting'});return true;}catch{return false;}
}
