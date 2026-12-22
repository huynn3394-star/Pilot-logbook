import {getCoordinator} from './coordinator.js';
const CONFIG_KEY='atpl_public_firebase_config_v1';
const validConfig=value=>value&&typeof value==='object'&&!Array.isArray(value)&&typeof value.enabled==='boolean';
/** Route only the public, fixed config through the controlling worker. A failed
 * offline network request must not become an unhandled WebKit document error. */
export function requestWorkerPublicConfig(worker,{Channel=globalThis.MessageChannel,timeout=5000}={}){
 return new Promise(resolve=>{
  if(!worker||!Channel){resolve(null);return;}
  let channel;try{channel=new Channel();}catch{resolve(null);return;}
  let settled=false,timer;
  const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);channel.port1.close();resolve(validConfig(value)?value:null);};
  timer=setTimeout(()=>finish(null),timeout);
  channel.port1.onmessage=event=>finish(event.data?.config);
  channel.port1.onmessageerror=()=>finish(null);
  try{worker.postMessage({type:'avilog-public-account-config'},[channel.port2]);}catch{channel.port2.close();finish(null);}
 });
}
export async function loadPublicAccountConfig({worker=globalThis.navigator?.serviceWorker?.controller,storage,fetchImpl=globalThis.fetch,online=globalThis.navigator?.onLine!==false}={}){
 if(storage===undefined)try{storage=globalThis.localStorage;}catch{}
 let config=null;
 if(worker)config=await requestWorkerPublicConfig(worker);
 else if(online)try{const r=await fetchImpl('/atpl/firebase-config.json',{cache:'no-store',signal:AbortSignal.timeout(8000)});if(r.ok)config=await r.json();}catch{}
 if(validConfig(config)){try{storage?.setItem(CONFIG_KEY,JSON.stringify(config));}catch{}return config;}
 try{config=JSON.parse(storage?.getItem(CONFIG_KEY)||'null');}catch{}
 return validConfig(config)?config:{enabled:false};
}
let promise;
export function getAccountClient(){return promise??=(async()=>{
 const config=await loadPublicAccountConfig();
 const {createAccountClient}=await import('../atpl/vendor/firebase-client.js');return createAccountClient({config,coordinator:getCoordinator()});
})();}
