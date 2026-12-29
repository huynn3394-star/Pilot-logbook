import test from 'node:test';
import assert from 'node:assert/strict';
import {loadBankIdentities} from '../public/atpl/account-bootstrap.js';
import {createSyncController} from '../public/atpl/sync/controller.js';
const fixture={AGK:{code:'AGK',bankSHA256:'test',questions:{1:{uid:'AGK-001'}}}};
const response=()=>({ok:true,json:async()=>fixture});
test('controlled metadata uses exact shell cache; never calls document fetch',async()=>{
 const worker={postMessage(message,[port]){assert.equal(message.type,'avilog-shell-version');port.postMessage({version:'avilog-shell-test'});port.close();}};
 let reads=0,fetches=0;
 const result=await loadBankIdentities({worker,cacheStorage:{async match(path,options){reads++;assert.equal(path,'/atpl/identities.json');assert.deepEqual(options,{cacheName:'avilog-shell-test'});return response();}},fetchImpl:async()=>{fetches++;throw Error('unexpected');},online:false});
 assert.deepEqual(result,fixture);assert.equal(reads,1);assert.equal(fetches,0);
});
test('missing or invalid shell metadata fails closed and never falls back to fetch',async()=>{
 for(const version of ['avilog-shell-test','unrelated']){let reads=0,fetches=0;
 const worker={postMessage(_, [port]){port.postMessage({version});port.close();}};
 assert.deepEqual(await loadBankIdentities({worker,cacheStorage:{async match(){reads++;return undefined;}},fetchImpl:async()=>{fetches++;return response();}}),{});
 assert.equal(reads,version.startsWith('avilog-shell-')?1:0);assert.equal(fetches,0);}
});
test('uncontrolled online boot still fetches public identities; offline does not',async()=>{
 let calls=0;const fetchImpl=async path=>{calls++;assert.equal(path,'/atpl/identities.json');return response();};
 assert.deepEqual(await loadBankIdentities({worker:null,online:true,fetchImpl}),fixture);
 assert.deepEqual(await loadBankIdentities({worker:null,online:false,fetchImpl}),{});assert.equal(calls,1);
});
test('empty subject metadata cannot claim successful account sync',async()=>{
 const account={config:{enabled:true},currentUser:()=>({uid:'test'}),subscribe:()=>()=>{}};
 const controller=createSyncController({account,codes:[],online:()=>true,openBank:async()=>assert.fail('unexpected bank open')});
 try{await controller.syncNow();assert.equal(controller.status().kind,'error');}finally{controller.stop();}
});
