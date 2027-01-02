const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'test-results/atpl');fs.mkdirSync(out,{recursive:true});
const jump=(p,n)=>p.evaluate(n=>{const b=document.createElement('button');b.dataset.action='jump';b.dataset.qid=n;document.body.append(b);b.click();b.remove()},n);
// This suite verifies offline readiness, including account fallback UI. Finish
// local setup before the next scripted document replacement: WebKit otherwise
// misreports same-origin loads started during replacement as access-control
// pageerrors (https://github.com/microsoft/playwright/issues/43120). Rapid
// navigation with deliberately withheld cloud UI is covered by subject-entry.
const accountReady=p=>p.waitForFunction(()=>!!document.querySelector('[data-account-content] button'),null,{timeout:15000});
(async()=>{
 const {createServer}=await import(pathToFileURL(path.join(root,'server.js')));const server=createServer();let failPath=null,originUnavailable=false,blockedOriginRequests=0,workerUpgrade=false;
 const handler=server.listeners('request')[0];server.removeAllListeners('request');server.on('request',(req,res)=>{if(originUnavailable){blockedOriginRequests++;req.socket.destroy();return}if(workerUpgrade&&new URL(req.url,'http://test').pathname==='/sw.js'){
 const original=fs.readFileSync(path.join(root,'public/sw.js'),'utf8'),updated=original.replace(/const CACHE = "([^"]+)"/,(_,version)=>'const CACHE = "'+version+'-qa-next-release"');
 assert.notEqual(updated,original);res.writeHead(200,{'Content-Type':'application/javascript','Cache-Control':'no-store','Service-Worker-Allowed':'/'});res.end(updated);return;
 }if(new URL(req.url,'http://test').pathname===failPath){res.writeHead(503,{'Content-Type':'text/plain'});res.end('Intentional test interruption')}else handler(req,res)});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const report={date:new Date().toISOString(),browsers:{}};
 try{for(const [name,type]of Object.entries({chromium,webkit})){
  workerUpgrade=false;
   const browser=await type.launch({headless:true}),context=await browser.newContext({viewport:{width:1024,height:1366},hasTouch:true}),rootPage=await context.newPage(),errors=[];let p=rootPage;p.on('pageerror',e=>errors.push({message:e.message,stack:e.stack,url:p.url()}));
  // Finish installing the shell before the first navigation can interrupt registration.
  await p.goto(base);await require('./ui-controls.cjs').enterWorkspace(p);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await p.locator('[data-action="tab"][data-tab="atpl"]:visible').first().click();await p.waitForURL('**/atpl/');await p.locator('iframe[data-companion-frame]').waitFor({state:'attached'});p=await(await p.locator('iframe[data-companion-frame]').elementHandle()).contentFrame();await p.locator('[data-bank]').first().waitFor();await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await accountReady(p);
  const catalog=await p.evaluate(async()=>await(await fetch('/atpl/catalog.json')).json()),visibleBanks=catalog.banks.filter(b=>!b.reference);assert.equal(await p.locator('[data-bank]').count(),13);assert.equal(await p.locator('[data-bank=MBR]').count(),0);
  const state=await p.evaluate(async()=>{const m=await import('/lib/storage.js');return JSON.stringify(await m.readState())});assert(state.includes('flights'));
  // Cancel after two actual saved assets: no ready marker, then reuse partial cache.
  const cancelled=await p.evaluate(async bank=>{const m=await import('/atpl/offline.js'),a=new AbortController();try{await m.downloadBank(bank,{signal:a.signal,onProgress:x=>{if(x.completed===2)a.abort()}});return{error:'not cancelled'}}catch(e){return{error:e.name,ready:(await m.bankStatus(bank)).ready}}},catalog.banks.find(b=>b.code==='COM'));
  assert.equal(cancelled.error,'AbortError');assert.equal(cancelled.ready,false);
  // Real503 failure through the server, not a fake cache implementation.
  const agk=catalog.banks.find(b=>b.code==='AGK');failPath=agk.url;
  await require('./ui-controls.cjs').libraryManage(p,'AGK');await p.locator('[data-download="AGK"]').click();await p.waitForFunction(()=>!document.querySelector('[data-download="AGK"]').disabled);assert(!(await p.locator('[data-bank="AGK"] [data-ready]').innerText()).includes('✓'));assert((await p.locator('[data-bank="AGK"] .atpl-progress').innerText()).length>20);failPath=null;
  for(const b of visibleBanks){
   await require('./ui-controls.cjs').libraryManage(p,b.code);await p.locator(`[data-download="${b.code}"]`).click();await p.waitForFunction(code=>!document.querySelector(`[data-download="${code}"]`).disabled,b.code,{timeout:180000});
   assert((await p.locator(`[data-bank="${b.code}"] [data-ready]`).innerText()).includes('✓'),name+':'+b.code+':'+await p.locator(`[data-bank="${b.code}"] .atpl-progress`).innerText());
   if(b.code==='COM') {const corrupted=await p.evaluate(async b=>{const m=await import('/atpl/offline.js'),c=await caches.open(m.ATPL_CACHE),manifest=await(await c.match(b.manifest)).json();await c.put(manifest.assets.find(a=>a.url.endsWith('.webp')).url,new Response('corrupted-but-present'));return(await m.bankStatus(b)).ready},b);assert.equal(corrupted,false,'Unverified replacement must not still be called offline-ready');await require('./ui-controls.cjs').libraryManage(p,'COM');await p.locator('[data-download="COM"]').click();await p.waitForFunction(()=>!document.querySelector('[data-download="COM"]').disabled)}
  }
  // Simulate an existing installation: original verified bank assets remain,
  // but the newly added textbook pages have not been downloaded yet.
  const pageUpgrade=await p.evaluate(async bank=>{
   const m=await import('/atpl/offline.js'),{bookAssetsFor}=await import('/atpl/book-page-assets.js'),images=bookAssetsFor(bank.code),cache=await caches.open(m.ATPL_CACHE);
   const original=await(await cache.match(bank.manifest)).text();
   for(const a of images)await cache.delete(a.url);
   const before=(await m.bankStatus(bank)).ready,fetches=[],savedFetch=window.fetch;
   window.fetch=(input,...args)=>{fetches.push(typeof input==='string'?input:input.url);return savedFetch(input,...args)};
   let result;try{result=await m.downloadBank(bank)}finally{window.fetch=savedFetch}
   const after=(await m.bankStatus(bank)).ready,markerPreserved=original===await(await cache.match(bank.manifest)).text();
   await cache.put(images[0].url,new Response('corrupted page'));
   const corrupted=(await m.bankStatus(bank)).ready;await m.downloadBank(bank);
   const repaired=await m.hash(await(await cache.match(images[0].url)).arrayBuffer());
   return {before,after,corrupted,repaired,expected:images[0].sha256,markerPreserved,bankRefetched:fetches.includes(bank.url),sizeCorrect:result.bytes===m.downloadSize(bank)};
  },catalog.banks.find(b=>b.code==='FPL'));
  assert.equal(pageUpgrade.before,false);assert(pageUpgrade.after&&pageUpgrade.markerPreserved&&pageUpgrade.sizeCorrect);assert.equal(pageUpgrade.corrupted,false);assert.equal(pageUpgrade.repaired,pageUpgrade.expected);assert.equal(pageUpgrade.bankRefetched,false);
  // A retired reference stays readable for existing backups/direct URLs, while
  // its download control is absent from the 11-subject library.
  await p.evaluate(async bank=>(await import('/atpl/offline.js')).downloadBank(bank),catalog.banks.find(b=>b.code==='MBR'));
  // Missing asset must invalidate ready; retry must repair it.
  const missing=await p.evaluate(async b=>{const m=await import('/atpl/offline.js'),c=await caches.open(m.ATPL_CACHE),a=await(await c.match(b.manifest)).json();await c.delete(a.assets.find(a=>a.url.endsWith('.webp')).url);return (await m.bankStatus(b)).ready},catalog.banks.find(b=>b.code==='MB'));
  assert.equal(missing,false);await require('./ui-controls.cjs').libraryManage(p,'MB');await p.locator('[data-download="MB"]').click();await p.waitForFunction(()=>!document.querySelector('[data-download="MB"]').disabled);
  // Storage failure can be safely injected at the actual browser cache boundary.
  const quota=await p.evaluate(async b=>{const m=await import('/atpl/offline.js'),c=await caches.open(m.ATPL_CACHE);await c.delete(b.manifest);const original=Cache.prototype.put;Cache.prototype.put=async function(){throw new DOMException('Test quota full','QuotaExceededError')};let result;try{await m.downloadBank(b);result={error:'none'}}catch(e){result={error:e.name,message:m.downloadError(e)}}finally{Cache.prototype.put=original}return{...result,ready:(await m.bankStatus(b)).ready}},catalog.banks.find(b=>b.code==='HUM'));
  assert.equal(quota.error,'QuotaExceededError');assert.equal(quota.ready,false);assert(quota.message.includes('Chưa tải xong'));
  await require('./ui-controls.cjs').libraryManage(p,'HUM');await p.locator('[data-download="HUM"]').click();await p.waitForFunction(()=>!document.querySelector('[data-download="HUM"]').disabled);
  // New SW activation must retain the ATPL cache and unrelated caches.
   // Serve changed bytes at the canonical URL, as on a real release.
   await p.evaluate(async()=>{await(await caches.open('unrelated-app-cache')).put('/keep',new Response('keep'));await(await caches.open('avilog-shell-obsolete')).put('/old',new Response('old'));});
   p=rootPage;workerUpgrade=true;
   const initialKeys=await p.evaluate(()=>caches.keys());
   try{await p.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration('/');if(!reg)throw Error('No installed worker');await reg.update();});}catch(error){if(!/Execution context was destroyed|navigation|frame was detached/i.test(error.message))throw error;}
   try{
    // Await the boolean value in Node. An asynchronous browser predicate may
    // resolve to false after waitForFunction has already accepted its Promise.
    // Keep the exact same activation and cleanup requirements.
    const deadline=Date.now()+120000;let settled=null;
    while(Date.now()<deadline){
     try{
      settled=await p.evaluate(async()=>{
       const sw=navigator.serviceWorker.controller;
       if(!sw||sw.state!=='activated')return null;
       const version=await new Promise(resolve=>{const c=new MessageChannel(),t=setTimeout(()=>{c.port1.close();resolve(null)},1000);c.port1.onmessage=e=>{clearTimeout(t);c.port1.close();resolve(e.data?.version)};sw.postMessage({type:'avilog-shell-version'},[c.port2]);});
       if(typeof version!=='string'||!version.includes('-qa-next-release'))return null;
       const keys=await caches.keys();
       return keys.includes(version)&&!keys.some(k=>k.startsWith('avilog-shell-')&&k!==version)?{version,keys}:null;
      });
     }catch(error){if(!/Execution context was destroyed|navigation|frame was detached/i.test(error.message))throw error;}
     if(settled)break;
     await new Promise(resolve=>setTimeout(resolve,250));
    }
    assert(settled,'Canonical updated worker must control page AND finish deleting old shell caches');
    console.log('WORKER UPDATE PASS',name,settled.version.slice(-80),settled.keys.length);
   }catch(error){
    console.error('WORKER UPDATE DIAGNOSTICS',await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration('/');return{controller:navigator.serviceWorker.controller?.scriptURL,active:r?.active?.state,installing:r?.installing?.state,waiting:r?.waiting?.state,keys:await caches.keys()};}).catch(()=>null));throw error;
   }
   const cacheKeys=await p.evaluate(()=>caches.keys());assert(cacheKeys.includes('avilog-atpl-v1'));assert(cacheKeys.includes('unrelated-app-cache'));assert(!cacheKeys.includes('avilog-shell-obsolete'));assert(cacheKeys.some(k=>k.includes('-qa-next-release')));assert(!cacheKeys.some(k=>k.startsWith('avilog-shell-')&&!k.includes('-qa-next-release')));assert(initialKeys.some(k=>k.startsWith('avilog-shell-')&&!k.includes('-qa-next-release')));
   assert.equal(await p.evaluate(async()=>await(await(await caches.open('unrelated-app-cache')).match('/keep')).text()),'keep');
  // Playwright WebKit offline emulation rejects even literal SW navigations:
  // https://github.com/microsoft/playwright/issues/42775 . Refuse all origin
  // connections for WebKit instead; Chromium uses the actual offline flag.
  if(name==='chromium')await context.setOffline(true);else originUnavailable=true;
  p=rootPage;await p.goto(base+'/atpl/');await p.locator('[data-bank="POF"] [data-ready]').filter({hasText:'✓'}).waitFor({timeout:30000});await accountReady(p);
  const banks={};let popupCount=0;
  for(const b of catalog.banks){
   await p.goto(base+b.url);await p.locator('[data-action="study"]').first().waitFor();await accountReady(p);await require('./ui-controls.cjs').bankManage(p);await p.locator('#atpl-offline-button').waitFor();await p.locator('[data-bank-manage]>summary').click();
   const grade=await p.evaluate(()=>{const E=window.ATPLQuizEngine,b=Object.values(JSON.parse(document.getElementById('bank-data').textContent))[0].questions,valid=b.filter(q=>q.valid);let s=E.startExam(E.defaultState(),valid.map(q=>q.id));for(const q of valid)s=E.answerExam(s,q.id,q.answer);s=E.submitExam(s,b);const round=E.importBackup(E.exportBackup(s),b);return{count:valid.length,correct:s.exam.report.correct,backup:round.examHistory[0].correct===valid.length}});assert.equal(grade.correct,b.count,b.code);assert(grade.backup);
   await p.locator('[data-action="study"]').first().click();const id=b.code==='INS'?148:1;await jump(p,id);
   const key=await p.evaluate(id=>Object.values(JSON.parse(document.getElementById('bank-data').textContent))[0].questions.find(q=>q.id===id).answer,id);await p.locator(`[data-action="answer"][data-key="${key}"]`).click();
   if(['FPL','GNAV'].includes(b.code)){assert(await p.locator('.book-sources').isVisible(),b.code+' book evidence works offline');assert.match(await p.locator('.book-source').first().innerText(),/CAE Oxford/);assert(await p.locator('.book-source blockquote').count());await p.locator('.book-page img').first().scrollIntoViewIfNeeded();await p.locator('.book-page img').first().evaluate(img=>img.decode());assert.equal(await p.locator('.book-page img').first().evaluate(img=>img.naturalHeight),2400);await p.locator('[data-book-page]').first().click();await p.locator('#image-dialog img').evaluate(img=>img.decode());assert.equal(await p.locator('#image-dialog img').evaluate(img=>img.naturalHeight),2400);await p.locator('[data-action=image-zoom]').click();assert(await p.locator('#image-dialog .image-stage').evaluate(el=>el.classList.contains('zoomed')));await p.locator('[data-action=image-close]').click();}
   if(b.code==='INS')assert.deepEqual(await p.locator('.answer-option .letter').allTextContents(),['E','F','G','H']);
   await p.locator('[data-action="bookmark"]').click();
   const old=await p.locator('html').getAttribute('data-theme');await require('./ui-controls.cjs').bankManage(p);await p.locator('[data-action="theme"]').click();assert.notEqual(await p.locator('html').getAttribute('data-theme'),old);await p.locator('[data-bank-manage]>summary').click();
   const source=p.locator('[data-action="source"],[data-action="image"]').first();if(await source.count()){
    await source.evaluate(el=>{for(let x=el.parentElement;x;x=x.parentElement)if(x.tagName==='DETAILS')x.open=true});await source.click();await p.locator('#image-dialog img').evaluate(img=>img.decode());assert(await p.locator('#image-dialog img').evaluate(img=>img.naturalWidth>500));await p.locator('[data-action="image-close"]').click();popupCount++;
   }
   assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)),b.code+' overflow');
   await p.reload();await p.locator('[data-action="resume"]').first().click();await jump(p,id);assert.equal(await p.locator('[data-action="bookmark"]').innerText(),'★');await accountReady(p);
   if(b.code==='AGK'){
    await p.locator('[data-action=home]').first().click();
    await p.locator('[data-quick-review]').click();
    const mappings=await p.evaluate(async()=>{const m=await import('/atpl/quick-review.js'),q=Object.values(JSON.parse(document.getElementById('bank-data').textContent))[0].questions;return m.questionList(q).flatMap((item,index)=>{const t=document.createElement('template');t.innerHTML=m.agkVisualHTML(item);const f=t.content.querySelector('figure[data-agk-visual]'),img=f?.querySelector('img');return f?[{uid:item.uid,index:index+1,src:img?.getAttribute('src')||null}]:[];});});
    assert.equal(mappings.length,674);const unique=[...new Map(mappings.filter(m=>m.src).map(m=>[m.src,m])).values()];assert.equal(unique.length,81);
    const clear=p.locator('#quick-review [data-review-clear]');await p.locator('#quick-review .quick-review-filter-box summary').click();await clear.click();await p.locator('#quick-review .quick-review-filter-box summary').click();
    for(const m of unique){
     await p.locator('#quick-review-number').fill(String(m.index));await p.locator('[data-review-jump] button').click();
     const f=p.locator('#quick-review [data-agk-visual="'+m.uid+'"]');await f.waitFor();
     const summary=f.locator('details summary');if(await summary.count())await summary.click();
     const img=f.locator('img');await img.evaluate(im=>im.decode());assert(await img.isVisible());assert.equal(await img.getAttribute('src'),m.src);
     assert(await img.evaluate(im=>im.naturalWidth>0&&im.naturalHeight>0));
     if(/wing-cutaway|hydraulic-basics-3d/.test(m.src)){await f.locator('.agk-zoom-action').click();const dialog=p.locator('.agk-image-dialog[open]');await dialog.locator('img').evaluate(im=>im.decode());await dialog.locator('[data-agk-scale="3"]').click();assert.equal(await dialog.locator('[data-agk-scale="3"]').getAttribute('aria-pressed'),'true');await dialog.locator('[data-agk-close]').click();await dialog.waitFor({state:'hidden'});}
    }
    for(const uid of ["AGK-004","AGK-051","AGK-054","AGK-070","AGK-076","AGK-077","AGK-078","AGK-079","AGK-091","AGK-093","AGK-114","AGK-122","AGK-142","AGK-143","AGK-159","AGK-160","AGK-162","AGK-163","AGK-170","AGK-174","AGK-175","AGK-180","AGK-181","AGK-182","AGK-183","AGK-184","AGK-186","AGK-187","AGK-189","AGK-190","AGK-191","AGK-192","AGK-193","AGK-195","AGK-196","AGK-198","AGK-207","AGK-208","AGK-209","AGK-210","AGK-217","AGK-235","AGK-246","AGK-253","AGK-258","AGK-260","AGK-265","AGK-284","AGK-292"]){const note=mappings.find(m=>m.uid===uid);assert(note&&!note.src);await p.locator('#quick-review-number').fill(String(note.index));await p.locator('[data-review-jump] button').click();assert(await p.locator('#quick-review [data-agk-visual="'+uid+'"].agk-compact-note').isVisible());}
    for(const uid of ['AGK-013','AGK-053','AGK-061','AGK-066','AGK-067','AGK-072','AGK-087','AGK-090','AGK-094','AGK-099','AGK-100','AGK-101','AGK-102','AGK-103','AGK-104','AGK-105','AGK-108','AGK-132','AGK-148','AGK-109','AGK-121','AGK-139','AGK-149','AGK-119','AGK-123','AGK-118','AGK-150','AGK-115','AGK-144','AGK-147','AGK-151','AGK-154','AGK-165','AGK-171','AGK-177','AGK-188','AGK-194','AGK-200','AGK-205','AGK-212','AGK-222','AGK-244','AGK-249','AGK-271','AGK-280','AGK-300','AGK-303','AGK-305','AGK-309','AGK-330','AGK-336','AGK-352','AGK-353','AGK-361','AGK-367','AGK-373','AGK-389','AGK-399','AGK-401','AGK-425','AGK-430','AGK-436','AGK-437','AGK-443','AGK-450','AGK-454','AGK-478','AGK-482','AGK-486','AGK-498','AGK-499','AGK-500','AGK-529','AGK-538','AGK-540','AGK-557','AGK-558','AGK-560','AGK-563','AGK-566','AGK-573','AGK-576','AGK-592','AGK-596','AGK-598','AGK-600','AGK-605','AGK-626','AGK-642','AGK-643','AGK-644','AGK-645','AGK-652','AGK-656','AGK-664','AGK-674']){const item=mappings.find(m=>m.uid===uid);assert(item?.src);await p.locator('#quick-review-number').fill(String(item.index));await p.locator('[data-review-jump] button').click();const f=p.locator('#quick-review [data-agk-visual="'+uid+'"]');const summary=f.locator('details summary');if(await summary.count())await summary.click();const img=f.locator('img');await img.evaluate(im=>im.decode());assert(await img.isVisible());assert.equal(await img.getAttribute('src'),item.src);}
    await p.locator('[data-review-back]').click();console.log('AGK OFFLINE ARTWORK PASS',name,unique.length);
   }
   if(b.code==='MB')assert.equal(await p.locator('.mb-mode-link,.bank-edition,.mb-edition').count(),0,'MB shows only the Word-source edition');
   if(b.code==='COM'){
    const target=await p.evaluate(id=>Object.values(JSON.parse(document.getElementById('bank-data').textContent))[0].questions.find(q=>q.valid&&q.id!==id&&Object.keys(q.options).some(k=>k!==q.answer)),id);
    await jump(p,target.id);await p.locator('[data-action="answer"][data-key="'+Object.keys(target.options).find(k=>k!==target.answer)+'"]').click();
    await p.locator('[data-action=home]').first().click();await p.locator('[data-smart-learning]').waitFor();
    const before=await p.evaluate(()=>localStorage.getItem('atpl_com_v2_state'));
    const state=JSON.parse(before);assert(state.wrong.includes(target.id));
    const model=await p.evaluate(async()=>{const q=Object.values(JSON.parse(document.getElementById('bank-data').textContent))[0].questions;return (await import('/atpl/quick-review.js')).learningTopicModel(q,JSON.parse(localStorage.getItem('atpl_com_v2_state')));});
    assert.equal(await p.locator('[data-smart-wrong]').innerText(),String(model.wrong));assert.equal(await p.locator('[data-smart-seen]').innerText(),model.seen+'/'+model.total);
    await p.locator('[data-smart-priority]').click();await p.locator('#quick-review').waitFor();assert.equal(await p.locator('[data-review-id]').getAttribute('data-review-id'),String(model.priority[0].id));await p.locator('[data-review-back]').click();
    await p.locator('[data-smart-due]').click();assert.equal(await p.locator('[data-review-id]').getAttribute('data-review-id'),String(model.review.queue[0].id));await p.locator('[data-review-back]').click();assert.equal(await p.evaluate(()=>localStorage.getItem('atpl_com_v2_state')),before,'Viewing recommended answers must not change scored progress');
    assert.equal(await p.locator('[data-exam-readiness]').getAttribute('data-exam-readiness'),'insufficient');
    for(const width of [390,820,1440]){await p.setViewportSize({width,height:1000});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await p.locator('[data-smart-learning]').screenshot({path:path.join(out,name+'-smart-learning-'+width+'.png')});}await p.setViewportSize({width:1024,height:1366});
   }
   banks[b.code]=grade;console.log('OFFLINE PASS',name,b.code,grade.correct);
  }
  assert(popupCount>=8,'real offline source-image popups required');
  await p.goto(base);await require('./ui-controls.cjs').enterWorkspace(p);const after=await p.evaluate(async()=>{const m=await import('/lib/storage.js');return JSON.stringify(await m.readState())});assert.equal(after,state,'Logbook IndexedDB unchanged');
  await p.locator('[data-action="tab"][data-tab="atpl"]:visible').first().click();await p.waitForURL('**/atpl/');await p.locator('iframe[data-companion-frame]').waitFor({state:'attached'});const offlineLibrary=await(await p.locator('iframe[data-companion-frame]').elementHandle()).contentFrame();await offlineLibrary.locator('[data-bank="POF"] [data-ready]').filter({hasText:'✓'}).waitFor();await p.screenshot({path:path.join(out,name+'-ipad-offline.png'),fullPage:true});
  await accountReady(offlineLibrary);
  const identities=await offlineLibrary.evaluate(async()=>{const m=await import('/atpl/account-bootstrap.js');let attempts=0;const value=await m.loadBankIdentities({fetchImpl:()=>{attempts++;throw Error('Document fetch must not run under controlling worker')}});return {attempts,codes:Object.keys(value),hasAGK:!!value.AGK?.questions};});assert.equal(identities.attempts,0);assert.equal(identities.codes.length,14);assert(identities.hasAGK);
  assert(!(await offlineLibrary.locator('#atpl-status').innerText()).includes('load failed'),'Offline must not display a script registration error');
  assert.deepEqual(errors,[],name);report.browsers[name]={version:browser.version(),offlineMode:name==='chromium'?'context.setOffline(true)':'All origin connections refused; Playwright WebKit issue 42775',blockedOriginRequests,banks,popupCount,cancellation:true,httpFailure:true,quotaFailure:true,missingAssetRepair:true,workerUpdateRetainsDownloads:true,logbookUnchanged:true,errors};fs.writeFileSync(path.join(out,'Browser_QA.json'),JSON.stringify(report,null,2));await browser.close();originUnavailable=false;
 }}finally{server.close()}
 report.complete=true;fs.writeFileSync(path.join(out,'Browser_QA.json'),JSON.stringify(report,null,2));console.log('PASS Chromium offline + WebKit origin unavailable, source-key scoring, images and logbook preservation');
})().catch(e=>{console.error(e);process.exit(1)});
