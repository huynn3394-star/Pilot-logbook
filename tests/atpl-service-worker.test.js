import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
const source=await readFile('public/sw.js','utf8');
function worker({saved,fetcher=async()=>new Response('unavailable',{status:503})}={}){const handlers={},shell=[],puts=[],deleted=[];const cache={addAll:async urls=>{shell.push(...urls.map(u=>new URL(u.url).pathname));if(urls.some(u=>u.url.includes('firebase-config')))throw new Error('provider config offline');},put:async(...args)=>{puts.push(args);if(args[0] instanceof Request)shell.push(new URL(args[0].url).pathname);},match:async()=>saved};const context={self:{location:{origin:'https://avilog.example'},addEventListener:(k,fn)=>handlers[k]=fn,skipWaiting:async()=>{},clients:{claim:async()=>{}}},clients:{},caches:{open:async()=>cache,keys:async()=>['avilog-shell-obsolete','avilog-atpl-v1','unrelated-app-cache'],delete:async key=>deleted.push(key),match:async()=>undefined},fetch:fetcher,URL,Response,Request,Promise,AbortSignal,setTimeout,clearTimeout,console};vm.runInNewContext(source,context);return {handlers,shell,puts,deleted};}
test('OAuth helper requests always bypass the worker and private callbacks cannot enter its caches',()=>{
 const w=worker();for(const route of ['/__/auth/handler?code=sensitive','/__/auth/iframe','/api/health']){let intercepted=false;w.handlers.fetch({request:new Request('https://avilog.example'+route),respondWith:()=>{intercepted=true;},waitUntil(){}});assert.equal(intercepted,false,route);}
});
test('offline reload uses the downloaded immutable bank but does not hide an actual HTTP failure',async()=>{
 let response;const saved=new Response('downloaded bank'),w=worker({saved,fetcher:async()=>{throw new TypeError('offline');}});
 w.handlers.fetch({request:{url:'https://avilog.example/atpl/banks/MB-known.html',method:'GET',cache:'reload',mode:'navigate'},respondWith:p=>response=p,waitUntil(){}});assert.equal(await(await response).text(),'downloaded bank');
 const online=worker({saved:new Response('old bank')});online.handlers.fetch({request:{url:'https://avilog.example/atpl/banks/MB-known.html',method:'GET',cache:'reload',mode:'navigate'},respondWith:p=>response=p,waitUntil(){}});assert.equal((await response).status,503);
});
test('all local account modules precache without needing a reachable provider config',async()=>{
 const w=worker({fetcher:async request=>typeof request==='string'&&request.includes('firebase-config')?new Response('provider unavailable',{status:503}):new Response('shell asset')});let installation;w.handlers.install({waitUntil:p=>installation=p});await installation;
 for(const url of ['/atpl/account-bootstrap.js','/atpl/account.js','/atpl/account-ui.js','/atpl/account-panel.js','/atpl/account-backup.js','/atpl/sync/model.js','/atpl/sync/common.js','/atpl/sync/store.js','/atpl/sync/import.js','/atpl/sync/controller.js','/atpl/vendor/firebase-client.js','/atpl/identities.json','/atpl/privacy.html'])assert.ok(w.shell.includes(url),url);
 assert.ok(!w.shell.includes('/atpl/firebase-config.json'));let activation;w.handlers.activate({waitUntil:p=>activation=p});await activation;assert.deepEqual(w.deleted,['avilog-shell-obsolete']);
});
test('pre-upgrade offline banks keep verified bytes while only framing headers migrate',async()=>{
 const text='Original immutable bank ✓',hash='a'.repeat(64),saved=new Response(text,{headers:{'Content-Type':'text/html','X-Frame-Options':'DENY','Content-Security-Policy':"img-src 'self' data:; frame-ancestors 'none'",'X-ATPL-Verified-SHA256':hash}});
 let reply;const w=worker({saved});w.handlers.fetch({request:new Request('https://avilog.example/atpl/banks/POF-old.html'),respondWith:p=>reply=p,waitUntil(){}});
 const response=await reply;assert.equal(response.headers.get('x-frame-options'),'SAMEORIGIN');assert.equal(response.headers.get('content-security-policy'),"img-src 'self' data:; frame-ancestors 'self'");assert.equal(response.headers.get('x-atpl-verified-sha256'),hash);assert.equal(await response.text(),text);
});
test('source-image responses retain their original headers and bytes',async()=>{
 const saved=new Response('image bytes',{headers:{'Content-Type':'image/webp','X-Frame-Options':'DENY'}});let reply;
 worker({saved}).handlers.fetch({request:new Request('https://avilog.example/atpl/media/source.webp'),respondWith:p=>reply=p,waitUntil(){}});
 const response=await reply;assert.equal(response.headers.get('x-frame-options'),'DENY');assert.equal(await response.text(),'image bytes');
});
