/* Local browser measurements; not physical-device or production latency. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {performance}=require('node:perf_hooks');const {chromium,webkit}=require('playwright');const {enterWorkspace,navigate}=require('./ui-controls.cjs');
(async()=>{
 const out=path.resolve('test-results/performance');await fs.mkdir(out,{recursive:true});
 const {createServer}=await import('../server.js'),server=createServer({firebaseConfig:{enabled:false},weather:{get:async()=>{throw Error('Fixture: no live weather');}}});
 const handler=server.listeners('request')[0];let unavailable=false;
 server.removeAllListeners('request');server.on('request',(req,res)=>unavailable?req.socket.destroy():handler(req,res));
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,report={scope:'Local server, synthetic guest, no production or physical-device timings',checks:[]};
 const ms=n=>Math.round(n*10)/10;
 try{for(const [name,engine] of Object.entries({chromium,webkit})){
  for(const width of [390,820,1440]){
   const browser=await engine.launch(),context=await browser.newContext({viewport:{width,height:1000}}),p=await context.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
   try{
    const t=performance.now();await p.goto(origin);await p.locator('[data-welcome-guest]').waitFor();const welcomeMs=ms(performance.now()-t);
    const guest=performance.now();await enterWorkspace(p);await p.locator('.home-overview').waitFor();const guestHomeMs=ms(performance.now()-guest);
    const resources=await p.evaluate(()=>performance.getEntriesByType('resource').map(e=>({path:new URL(e.name).pathname,decoded:e.decodedBodySize||0,transfer:e.transferSize||0})));const unique=[...new Map(resources.map(e=>[e.path,e])).values()];
    assert(!unique.some(e=>['/lib/importers.js','/lib/wader-csv.js','/lib/scan-screen.js'].includes(e.path)),name+' startup must not evaluate import-only modules');
    await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:60000});
    const warm=performance.now();await p.reload();await p.locator('.home-overview').waitFor();const warmHomeMs=ms(performance.now()-warm);
    const transitions=[];for(const tab of ['logbook','schedule','statistics','weather','crew','settings','home']){const start=performance.now();await navigate(p,tab);await p.locator('[data-screen='+tab+']').waitFor();transitions.push({tab,visibleMs:ms(performance.now()-start)});}
    const before=await p.evaluate(async()=>JSON.stringify(await(await import('/lib/storage.js')).readState()));
    // Module graph is deliberately lazy, but cached imports must still work
    // when the origin is inaccessible, without altering the saved workspace.
    unavailable=true;if(name==='chromium')await context.setOffline(true);
    const offline=await p.evaluate(async()=>{const m=await import('/lib/lazy-imports.js'),i=await m.loadImporters(),csv=await m.loadWaderCsv();return {pdf:typeof i.extractPDF,image:typeof i.extractImage,csv:typeof csv.parseWaderCsv,unreachable:await fetch('/api/health?performance-offline='+Date.now(),{cache:'no-store'}).then(()=>false,()=>true)};});
    assert.deepEqual(offline,{pdf:'function',image:'function',csv:'function',unreachable:true});assert.equal(await p.evaluate(async()=>JSON.stringify(await(await import('/lib/storage.js')).readState())),before);assert.deepEqual(errors,[]);
    // Read-only cache inventory: never evict user downloads or enumerate private
    // IDB/evidence contents. Report only counts of known public caches.
    const cacheInventory=await p.evaluate(async()=>{const keys=await caches.keys(),result={shellCaches:0,shellEntries:0,atplEntries:0,ocrEntries:0};for(const key of keys){if(key.startsWith('avilog-shell-')){result.shellCaches++;result.shellEntries+=(await(await caches.open(key)).keys()).length;}else if(key==='avilog-atpl-v1')result.atplEntries=(await(await caches.open(key)).keys()).length;else if(key==='avilog-ocr-v1')result.ocrEntries=(await(await caches.open(key)).keys()).length;}return result;});
    assert.equal(cacheInventory.shellCaches,1,'one active shell cache');assert(cacheInventory.shellEntries>0);
    report.checks.push({browser:name,width,cacheInventory,welcomeMs,guestHomeMs,warmHomeMs,uniqueDocumentResources:unique.length,decodedBytesReported:unique.reduce((s,e)=>s+e.decoded,0),transferBytesReported:unique.reduce((s,e)=>s+e.transfer,0),transitions,lazyImports:true,offlineImports:true,stateUnchanged:true});
   }finally{unavailable=false;await browser.close();}
  }
 }}finally{server.closeAllConnections();await new Promise(r=>server.close(r));await fs.writeFile(path.join(out,'QA.json'),JSON.stringify(report,null,2));}
 console.log(JSON.stringify(report,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
