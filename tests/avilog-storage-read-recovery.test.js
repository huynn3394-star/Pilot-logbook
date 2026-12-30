import test from 'node:test';
import assert from 'node:assert/strict';
import {readWorkspaceState} from '../public/lib/storage.js';
const state={flights:[{id:'saved-flight',note:'must remain intact'}]};
function connection(error){
  return {transaction(name,mode){
    assert.equal(name,'workspace');assert.equal(mode,'readonly');
    const request={result:state,error:null},tx={error:null,objectStore(store){assert.equal(store,'workspace');return {get(key){assert.equal(key,'state');return request;}};}};
    queueMicrotask(()=>{if(error){request.error=error;tx.error=error;request.onerror?.();tx.onabort?.();}else tx.oncomplete?.();});
    return tx;
  }};
}
test('transient read error reconnects and returns exact persisted data',async()=>{
 const bad=connection(new DOMException('Internal IndexedDB error','UnknownError')),good=connection();
 const queue=[bad,good],invalidated=[],delays=[];
 const result=await readWorkspaceState(async()=>queue.shift(),d=>invalidated.push(d),{delay:async ms=>delays.push(ms)});
 assert.deepEqual(result,state);assert.deepEqual(invalidated,[bad]);assert.deepEqual(delays,[250]);
});
test('persistent transient failure is surfaced after three attempts',async()=>{
 let reads=0,resets=0;const error=new DOMException('Unavailable','UnknownError');
 await assert.rejects(readWorkspaceState(async()=>{reads++;return connection(error);},()=>resets++,{delay:async()=>{}}),e=>e===error);
 assert.equal(reads,3);assert.equal(resets,2);
});
test('nontransient failure never reconnects or invents empty data',async()=>{
 let reads=0;const error=new DOMException('Access denied','SecurityError');
 await assert.rejects(readWorkspaceState(async()=>{reads++;return connection(error);},()=>assert.fail('must not reconnect'),{delay:async()=>{}}),e=>e===error);
 assert.equal(reads,1);
});
test('successful transaction returns stored value without reconnect',async()=>{
 assert.deepEqual(await readWorkspaceState(async()=>connection(),()=>assert.fail('must not reconnect')),state);
});
test('transaction creation invalid state is recovered with a new connection',async()=>{
 let reads=0;
 const bad={transaction(){throw new DOMException('Closing connection','InvalidStateError');}};
 assert.deepEqual(await readWorkspaceState(async()=>reads++===0?bad:connection(),d=>assert.equal(d,bad),{delay:async()=>{}}),state);
 assert.equal(reads,2);
});
