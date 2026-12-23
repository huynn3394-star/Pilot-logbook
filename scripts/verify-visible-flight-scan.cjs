/* Local synthetic guest sessions; no camera hardware, OCR recognition or live cloud writes. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const {navigate,flightTab,flightScheduled}=require('./ui-controls.cjs');
const out=path.resolve('test-results/visible-flight-scan');
const report={scope:'Real local app; synthetic guest flights and OCR text; external providers blocked. Not physical iOS or live cloud.',checks:[],errors:[]};
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const {createServer}=await import('../server.js');const server=createServer({firebaseConfig:{enabled:false}});
 let unavailable=false;const handler=server.listeners('request')[0];server.removeAllListeners('request');server.on('request',(req,res)=>unavailable?req.socket.destroy():handler(req,res));
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{
  for(const [engineName,engine]of Object.entries({chromium,webkit})){
   const browser=engineName==='webkit'?null:await engine.launch({headless:true});
   try{for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    // Installed PWA storage is persistent. Use a fresh on-disk WebKit profile
    // per scenario rather than an ephemeral context whose storage can vanish.
    // Keep the SAME context/profile for online setup, offline navigation and reload.
    const profile=engineName==='webkit'?await fs.mkdtemp(path.join(require('node:os').tmpdir(),'avilog-scan-')):null;
    let context;
    try{context=profile?await engine.launchPersistentContext(profile,{headless:true,viewport:{width,height:1000}}):await browser.newContext({viewport:{width,height:1000}});}
    catch(error){if(profile)await fs.rm(profile,{recursive:true,force:true});throw error;}
    const p=context.pages()[0]||await context.newPage(),errors=[];
    let scanDialogDecision='accept',scanDialogMessages=[];p.on('dialog',async d=>{if(d.type()==='confirm'&&d.message().includes('Ảnh có thể thuộc')){scanDialogMessages.push(d.message());if(scanDialogDecision==='dismiss'){await d.dismiss();return;}}await d.accept();});p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
    const ready=()=>p.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--ui-revision').trim()==='avilog-shared-v1',null,{timeout:15000});
    try{
     await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
     await p.route('**/api/weather**',r=>r.fulfill({status:503,contentType:'application/json',body:'{"error":"Synthetic UI check"}'}));
     await p.clock.setFixedTime(new Date('2026-10-26T12:00:00Z'));
     await p.goto(origin,{waitUntil:'domcontentloaded'});await require('./ui-controls.cjs').enterWorkspace(p);await p.locator('[data-workspace-account]').waitFor();await ready();await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated');
     await p.evaluate(async theme=>(await import('/lib/appearance.js')).setAppearance({theme}),theme);
     await navigate(p,'logbook');
     const form=p.locator('#flight-form'),records=[];
     for(const [code,final]of [['VN9911',false],['VN9912',true]]){
      await p.locator('[data-action=add]:visible').first().click();await form.waitFor();
      for(const [name,value]of Object.entries({flightNo:code,date:'2026-10-26',dep:'HAN',dest:'CAN',reg:'VN-A603',note:'Preserve '+code}))await form.locator(`[name=${name}]`).fill(value);
      const nextActual=form.locator('[data-fe-next-actual]');await nextActual.waitFor();assert.match(await form.locator('[data-fe-actual-progress]').innerText(),/0\/4/);await nextActual.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>document.activeElement?.name==='a_out',null,{timeout:5000});assert.equal(await form.locator('[name=a_out]').inputValue(),'');
      await flightScheduled(p);
      for(const [name,value]of Object.entries({s_out:'06:00',s_out_date:'2026-10-26',s_in:'08:00',s_in_date:'2026-10-26'}))await form.locator(`[name=${name}]`).fill(value);
      if(final){for(const [name,value]of Object.entries({a_out:'06:00',a_off:'06:13',a_on:'07:35',a_in:'07:58'}))await form.locator(`[name=${name}]`).fill(value);await flightTab(p,'tools');await form.locator('[name=confirmed]').check();}
      const id=await form.getAttribute('data-id');records.push({id,code,final});await p.locator('.fe-save').click();await p.locator('#modal').waitFor({state:'hidden'});
     }
     const close=async()=>{
      await p.evaluate(()=>{window.__shortcutModalClosed=false;document.querySelector('#modal').addEventListener('close',()=>{window.__shortcutModalClosed=true},{once:true});});
      await p.locator('#modal [data-action=close]').first().click();
      await p.waitForFunction(()=>window.__shortcutModalClosed&&!document.querySelector('#modal').open);
     };
     const inspect=async(button,record)=>{
      await button.waitFor();assert.match(await button.getAttribute('aria-label'),/^Scan Flight Log/);
      const placement=await button.getAttribute('data-flight-scan-shortcut');
      // Resolve and measure within one browser task; detached pre-close DOM is not a visible control.
      const handle=await p.waitForFunction(({id,placement})=>{
       const n=[...document.querySelectorAll('[data-flight-scan-shortcut]')].find(n=>n.dataset.id===id&&n.dataset.flightScanShortcut===placement);
       if(!n?.isConnected)return null;const r=n.getBoundingClientRect(),c=getComputedStyle(n);
       if(c.minHeight!=='44px')return null;
       return {left:r.left,right:r.right,height:r.height,cssHeight:c.height,minHeight:c.minHeight,color:c.color,background:c.backgroundColor,clipped:n.scrollWidth>n.clientWidth+1};
      },{id:record.id,placement},{timeout:15000});
      const g=await handle.jsonValue();await handle.dispose();
      report.lastMeasurement={engineName,width,theme,flight:record.code,placement,geometry:g};
      assert(g.height>=44,'touch height: '+JSON.stringify(report.lastMeasurement));assert(g.left>=0&&g.right<=width+1,'visible without horizontal scrolling: '+JSON.stringify(g));assert(!g.clipped);
      await button.focus();assert(await button.evaluate(n=>document.activeElement===n));await p.keyboard.press('Enter');
      await p.locator('[data-image-flight-target]').waitFor();assert.match(await p.locator('[data-image-flight-target]').innerText(),new RegExp(record.code));
      assert.equal(await p.locator('#image-date').inputValue(),'2026-10-26');assert.equal(await p.locator('[name=family]').inputValue(),'A320');
      await p.locator('[data-action=image-cancel]').last().click();await form.waitFor();assert.equal(await form.getAttribute('data-id'),record.id);
      assert.equal(await form.locator('[name=note]').inputValue(),'Preserve '+record.code);assert.equal(await form.locator('[name=a_out]').inputValue(),record.final?'06:00':'');
      assert.equal(await p.locator('[data-flight-log-scan]').count(),1);
      if(record.final){await flightTab(p,'tools');assert.equal(await form.locator('[name=replaceConfirmed]').isChecked(),false);}
      await close();return g;
     };
     await navigate(p,'schedule');
     await p.locator('.w5-calendar-section > summary').click();
     await p.waitForFunction(()=>{const n=document.querySelector('[data-flight-scan-shortcut=schedule]');return n&&parseFloat(getComputedStyle(n).minHeight)===44});
     const geometry=[];
     for(const record of records){
      const calendar=p.locator('.w5-calendar-section');
      if(!await calendar.evaluate(node=>node.open))await calendar.locator(':scope > summary').click();
      geometry.push(await inspect(p.locator(`[data-flight-scan-shortcut=schedule][data-id="${record.id}"]`),record));
     }
     if(width===390)await p.screenshot({path:path.join(out,`${engineName}-${theme}-schedule.png`),fullPage:true});
     await navigate(p,'logbook');await p.locator('[data-filter=search]').fill('VN99');
     await p.locator('[data-flight-scan-shortcut=list]').first().waitFor();
     assert.equal(await p.locator('[data-flight-scan-shortcut=list]').count(),2);
     const count=await p.evaluate(async()=>{const m=await import('/ui/flight-scan-shortcuts.js');const h=m.mountFlightScanShortcuts(document.querySelector('#app'));h.refresh();h.refresh();return document.querySelectorAll('[data-flight-scan-shortcut=list]').length;});assert.equal(count,2,'no duplicate buttons or observers');
     for(const record of records){const button=p.locator(`[data-flight-scan-shortcut=list][data-id="${record.id}"]`);assert(await button.evaluate(n=>!!n.closest('[data-flight-card]')));geometry.push(await inspect(button,record));}
     if(width===390)await p.screenshot({path:path.join(out,`${engineName}-${theme}-logbook.png`),fullPage:true});
     const raw=(code,time='06:00')=>`AOC FLT LOG\nFLT ID/DATE DEPT/DEST\n${code}/-- VVNB/ZGGG\nOUT ${time}\nOFF 06:13\nON 07:35\nIN 07:58`;
     await p.locator(`[data-flight-scan-shortcut=list][data-id="${records[0].id}"]`).click();
     // A conflicting photo without a matching record is blocked.
     await p.locator('#image-text').fill(raw('VN9913'));await p.locator('[data-action=image-parse]').click();assert.match(await p.locator('#modal [data-error]').innerText(),/khác chuyến|Không cập nhật/);
     // A matching different record may be opened only after explicit confirmation.
     const storedBefore=await p.evaluate(async()=>JSON.stringify(await (await import('/lib/storage.js')).readState()));
     scanDialogDecision='dismiss';
     await p.locator('#image-text').fill(raw('VN9912'));await p.locator('[data-action=image-parse]').click();
     assert.match(scanDialogMessages.at(-1)||'',/VN9912/);assert.match(await p.locator('[data-image-flight-target]').innerText(),/VN9911/);
     scanDialogDecision='accept';
     await p.locator('[data-action=image-parse]').click();await form.waitFor();
     assert.equal(await form.getAttribute('data-id'),records[1].id);
     assert.equal(await p.evaluate(async()=>JSON.stringify(await (await import('/lib/storage.js')).readState())),storedBefore,'Opening alternate draft must not save');
     await close();
     await p.locator(`[data-flight-scan-shortcut=list][data-id="${records[0].id}"]`).click();
     await p.locator('#image-text').fill(raw('VN9911'));await p.locator('[data-action=image-parse]').click();await form.waitFor();assert.equal(await form.getAttribute('data-id'),records[0].id);assert.equal(await form.locator('[name=a_out]').inputValue(),'06:00');await close();
     await p.locator(`[data-flight-scan-shortcut=list][data-id="${records[0].id}"]`).click();await p.locator('[data-action=image-cancel]').last().click();assert.equal(await form.locator('[name=a_out]').inputValue(),'','preview did not save');await close();
     // FINAL may be opened through the shortcut, but saving changes still requires consent.
     await p.locator(`[data-flight-scan-shortcut=list][data-id="${records[1].id}"]`).click();await p.locator('#image-text').fill(raw('VN9912','06:01'));await p.locator('[data-action=image-parse]').click();
     await form.locator('[name=scanReviewed]').check();await flightTab(p,'tools');await form.locator('[name=confirmed]').check();await p.locator('.fe-save').click();assert.match(await form.locator('[data-error]').innerText(),/bảo vệ|cho phép/i);await close();
     // The existing compact layout places the status filter in the management menu.
     await p.locator('[data-action=navy-filters]').click();await p.locator('[name=status]').selectOption('confirmed');await p.locator('[data-navy-filter-apply]').click();await p.locator('[data-flight-scan-shortcut=list]').waitFor();assert.equal(await p.locator('[data-flight-scan-shortcut=list]').count(),1);assert.equal(await p.locator('[data-flight-scan-shortcut=list]').getAttribute('data-id'),records[1].id);
     await p.locator('[data-action=navy-filters]').click();await p.locator('[name=status]').selectOption('all');await p.locator('[data-navy-filter-apply]').click();
     await p.locator('[data-filter=search]').fill('ZZ-NO-FLIGHT');assert.equal(await p.locator('[data-flight-scan-shortcut]').count(),0);
     await p.locator('[data-filter=search]').fill('VN99');await p.locator('[data-flight-scan-shortcut=list]').first().waitFor();
     // Global importer remains separate and unbound.
     await p.locator('[data-action=navy-management]').click();await p.locator('#modal [data-action=image]').click();await p.locator('#image-date').waitFor();assert.equal(await p.locator('[data-image-flight-target]').count(),0);await close();
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(errors,[]);
     report.checks.push({label:`${engineName} ${width}px ${theme}`,geometry});
     if(width===390&&theme==='dark'){
      await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
      const cached=await p.evaluate(async()=>{const k=(await caches.keys()).find(k=>k.includes('scan-shortcuts'));if(!k)return false;const c=await caches.open(k);return !!(await c.match('/ui/flight-scan-shortcuts.js'))&&!!(await c.match('/ui/flight-scan-shortcuts.css'));});assert(cached);
      const beforeOffline=await p.evaluate(async()=>JSON.stringify(await (await import('/lib/storage.js')).readState()));
      assert(beforeOffline.includes(records[0].id)&&beforeOffline.includes(records[1].id),'Both saved records must exist before offline navigation');
      await p.evaluate(()=>localStorage.setItem('qa-offline-scan-sentinel','keep'));
       assert.equal(await p.evaluate(()=>localStorage.getItem('qa-offline-scan-sentinel')),'keep','Storage sentinel exists before network loss');
      unavailable=true;
      // Block uncached API/network in both browsers; Chromium also supports the offline flag.
      if(engineName==='chromium')await context.setOffline(true);
      assert(await p.evaluate(()=>fetch('/api/health',{cache:'no-store'}).then(()=>false).catch(()=>true)));
      // Exercise a fresh navigation on the installed shell separately from hard reload;
      // retain the existing reload check and report any failure without hiding it.
      await p.goto(origin+'/?tab=logbook',{waitUntil:'domcontentloaded'});
      await p.locator('[data-workspace-account]').waitFor({state:'attached'});await ready();
      assert.equal(await p.evaluate(()=>localStorage.getItem('qa-offline-scan-sentinel')),'keep','Same context localStorage after offline navigation');
      assert.equal(await p.evaluate(async()=>JSON.stringify(await (await import('/lib/storage.js')).readState())),beforeOffline,'Saved flight data must remain unchanged after offline navigation');
      assert(await p.evaluate(()=>fetch('/api/health?offline-probe='+Date.now(),{cache:'no-store'}).then(()=>false).catch(()=>true)));
      await navigate(p,'logbook');
      await p.locator('[data-navy-month]').fill('2026-10');await p.locator('[data-filter=search]').fill('VN99');
      await p.locator(`[data-flight-scan-shortcut=list][data-id="${records[0].id}"]`).click();await p.locator('[data-image-flight-target]').waitFor();assert.match(await p.locator('[data-image-flight-target]').innerText(),/VN9911/);
      report.checks.push({label:`${engineName} offline navigation opens correct saved flight; OCR not invoked`});
      await p.locator('[data-action=image-cancel]').last().click();await close();
      await p.reload({waitUntil:'domcontentloaded'});
      await p.locator('[data-workspace-account]').waitFor({state:'attached'});await ready();
      assert.equal(await p.evaluate(()=>localStorage.getItem('qa-offline-scan-sentinel')),'keep','Same context localStorage after offline reload');
      assert.equal(await p.evaluate(async()=>JSON.stringify(await (await import('/lib/storage.js')).readState())),beforeOffline,'Saved flight data must remain unchanged after offline reload');
      await p.locator('[data-navy-month]').fill('2026-10');await p.locator('[data-filter=search]').fill('VN99');
      await p.locator(`[data-flight-scan-shortcut=list][data-id="${records[0].id}"]`).click();
      await p.locator('[data-image-flight-target]').waitFor();assert.match(await p.locator('[data-image-flight-target]').innerText(),/VN9911/);
      report.checks.push({label:`${engineName} offline reload retains saved flight and shortcut`});unavailable=false;if(engineName==='chromium')await context.setOffline(false);
     }
    }catch(error){
     report.failurePage=await p.evaluate(async()=>({url:location.href,title:document.title,ready:document.readyState,online:navigator.onLine,controller:navigator.serviceWorker?.controller?.scriptURL||null,text:document.body?.innerText.slice(0,600),cacheKeys:await caches.keys().catch(()=>[]),sentinel:localStorage.getItem('qa-offline-scan-sentinel'),storage:await (async()=>{try{const s=await (await import('/lib/storage.js')).readState();return {count:s?.flights?.length??null,ids:s?.flights?.map(f=>f.id)||[]};}catch(e){return {error:e.name+': '+e.message};}})()})).catch(e=>({diagnosticError:e.message}));
     await p.screenshot({path:path.join(out,`${engineName}-${width}-${theme}-failure.png`),fullPage:true}).catch(()=>{});throw error;
    }
    finally{unavailable=false;try{await context.close();}finally{if(profile)await fs.rm(profile,{recursive:true,force:true});}}
   }}finally{await browser?.close();}
  }
 }catch(error){report.errors.push(error.stack||String(error));process.exitCode=1;}
 finally{await new Promise(r=>{server.close(r);server.closeAllConnections();});await fs.writeFile(path.join(out,'QA.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({scope:report.scope,passed:report.checks.length,labels:report.checks.map(c=>c.label),errors:report.errors,lastMeasurement:report.lastMeasurement,failurePage:report.failurePage},null,2));}
})().catch(error=>{console.error(error);process.exitCode=1});
