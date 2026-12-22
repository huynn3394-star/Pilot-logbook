/* Actual local app screenshots, synthetic guest browser contexts only. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const {enterWorkspace,navigate,flightScheduled}=require('./ui-controls.cjs');
const out=path.resolve('test-results/ui-preview');
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const {createServer}=await import('../server.js');
 const server=createServer({firebaseConfig:{enabled:false},weather:{get:async()=>{throw Error('Demo: no live weather feed');}}});
 let unavailable=false;
 const handler=server.listeners('request')[0];server.removeAllListeners('request');
 server.on('request',(req,res)=>unavailable?req.socket.destroy():handler(req,res));
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const report={scope:'Actual local app; synthetic guest records; Chromium/WebKit, not physical devices',checks:[],errors:[]};
 try{
  for(const [name,engine] of Object.entries({chromium,webkit})){
   const browser=await engine.launch();
   try{for(const width of [320,390,820,1440]){
    const context=await browser.newContext({viewport:{width,height:width<721?844:1000}});
    const p=await context.newPage();p.setDefaultTimeout(15000);
    const errors=[];p.on('pageerror',e=>errors.push({message:e.message,url:p.url()}));
    try{
     await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
     await p.clock.setFixedTime(new Date('2026-10-26T12:00:00Z'));
     // Fresh launch must preserve the welcome gate and open Home after guest entry.
     await p.goto(origin+'/');await p.locator('[data-welcome-guest]').waitFor();
     assert.equal(await p.locator('.home-overview').count(),0);
     await enterWorkspace(p);await p.locator('[data-screen=home] .home-overview').waitFor();
     await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});
     // A returning workspace opens the same default screen without the welcome gate.
     await p.reload();await p.locator('[data-screen=home] .home-overview').waitFor();
     assert.equal(await p.locator('[data-welcome-guest]').count(),0);
     assert(await p.locator('.home-card').filter({hasText:'Chuyến bay tiếp theo'}).locator('button').count());
     await p.screenshot({path:path.join(out,name+'-'+width+'-home-initial.png'),animations:'disabled'});
     await navigate(p,'logbook');
     await p.locator('[data-action=add]:visible').first().click();
     const f=p.locator('#flight-form');await f.waitFor();
     for(const [field,value] of Object.entries({flightNo:'VN9911',date:'2026-10-26',dep:'SGN',dest:'HAN',reg:'VN-A603'}))await f.locator('[name='+field+']').fill(value);
     await flightScheduled(p);
     for(const [field,value] of Object.entries({s_out:'06:00',s_out_date:'2026-10-26',s_in:'08:00',s_in_date:'2026-10-26'}))await f.locator('[name='+field+']').fill(value);
     await p.locator('.fe-save').click();await p.locator('#modal').waitFor({state:'hidden'});
     // Add an upcoming sector in the same UTC day, separate from the overdue sector.
     await p.locator('[data-action=add]:visible').first().click();await f.waitFor();
     for(const [field,value] of Object.entries({flightNo:'VN9912',date:'2026-10-26',dep:'HAN',dest:'SGN',reg:'VN-A604'}))await f.locator('[name='+field+']').fill(value);
     await flightScheduled(p);
     for(const [field,value] of Object.entries({s_out:'16:00',s_out_date:'2026-10-26',s_in:'18:00',s_in_date:'2026-10-26'}))await f.locator('[name='+field+']').fill(value);
     await p.locator('.fe-save').click();await p.locator('#modal').waitFor({state:'hidden'});
     // Capture the settled screen, not the temporary saved-flight toast.
     await p.waitForFunction(()=>!document.querySelector('#toast')?.classList.contains('show'),null,{timeout:10000});
     for(const theme of ['light','dark']){
      await p.evaluate(async theme=>(await import('/lib/appearance.js')).setAppearance({theme}),theme);
      for(const tab of ['home','schedule','logbook','weather','crew','statistics','settings']){
       const label=name+'-'+width+'-'+theme+'-'+tab;
       try{
        await navigate(p,tab);await p.locator('[data-screen='+tab+']').waitFor();
        if(tab==='home'){
         await p.locator('.home-overview').waitFor();
         const upcoming=p.locator('.home-card').filter({hasText:'Chuyến bay tiếp theo'});
         assert.match(await upcoming.innerText(),/VN9912/);
         const overdue=p.locator('.home-card').filter({hasText:'Actual cần đối chiếu'});
         await p.locator('[data-action=home-pending]').click();
         assert.equal(await p.evaluate(()=>document.activeElement?.id),'home-pending-list');
         await p.evaluate(()=>window.scrollTo(0,0));
         assert.match(await overdue.innerText(),/VN9911/);
         assert(!((await overdue.innerText()).includes('VN9912')));
         // Flight actions use the real editor and close without changing records.
         const before=await p.evaluate(async()=>JSON.stringify(await (await import('/lib/storage.js')).readState()));
         await upcoming.locator('[data-action=edit]').click();await p.locator('#flight-form').waitFor();
         assert.equal(await p.locator('#flight-form [name=flightNo]').inputValue(),'VN9912');
         await p.locator('#modal [data-action=close]').first().click();await p.locator('#modal').waitFor({state:'hidden'});
         assert.equal(await p.evaluate(async()=>JSON.stringify(await (await import('/lib/storage.js')).readState())),before);
         await p.locator('.home-shortcut[data-tab=weather]').click();await p.locator('[data-screen=weather]').waitFor();
         await navigate(p,'home');await p.locator('.home-overview').waitFor();
         // Home's today link must override a previously selected briefing day.
         await navigate(p,'schedule');
         await p.locator('[data-action=day][data-day="2026-10-25"]').first().click();
         await navigate(p,'home');
         await p.locator('[data-home-today]').click();
         await p.locator('.briefing-sector').filter({hasText:'VN9912'}).waitFor();
         await navigate(p,'home');await p.locator('.home-overview').waitFor();
         if(width===390&&theme==='light'){
          const beforeClock=await p.evaluate(async()=>JSON.stringify(await (await import('/lib/storage.js')).readState()));
          await p.clock.setFixedTime(new Date('2026-10-27T00:01:00Z'));
          await p.evaluate(()=>{document.activeElement?.blur();window.dispatchEvent(new Event('focus'));});
          await p.locator('[data-home-day="2026-10-27"]').waitFor();
          assert.match(await p.locator('.home-card').filter({hasText:'Chuyến bay tiếp theo'}).innerText(),/Chưa có chuyến bay/);
          assert.match(await p.locator('#home-pending-list').innerText(),/VN9912/);
          assert.equal(await p.evaluate(async()=>JSON.stringify(await (await import('/lib/storage.js')).readState())),beforeClock);
          await p.clock.setFixedTime(new Date('2026-10-26T12:00:00Z'));
          await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
          await p.locator('[data-home-day="2026-10-26"]').waitFor();
          assert.match(await upcoming.innerText(),/VN9912/);
         }
        }
        if(tab==='schedule'){await p.locator('.briefing-day-summary').waitFor();await p.locator('[data-action=today]:visible').first().click();await p.locator('.briefing-sector').filter({hasText:'VN9911'}).waitFor();await p.locator('.briefing-day-plan').waitFor();assert.equal(await p.locator('[data-briefing-gap]').count(),1);assert.match(await p.locator('[data-briefing-gap]').innerText(),/08:00 ground interval theo lịch/);assert.match(await p.locator('.briefing-plan-foot').innerText(),/VN9912/);assert.equal(await p.locator('.briefing-sector').filter({hasText:'VN9911'}).locator('[data-sector-status]').getAttribute('data-sector-status'),'review');const wx=p.locator('[data-briefing-weather]').first();await wx.locator('summary').click();assert.equal(await wx.locator('.briefing-wx-station').count(),2);assert.equal(await wx.locator('[data-wx-state=missing]').count(),4);await wx.locator('summary').click();await p.evaluate(async()=>{const {saveAirportReviewCache}=await import('/workspace/airport-review.js');saveAirportReviewCache(localStorage,'VVTS',{station:'VVTS',name:'Synthetic airport reference',elevationFt:33,source:'https://ourairports.com/data/',fetchedAt:new Date().toISOString(),runways:[{leIdent:'07',heIdent:'25',lengthFt:10000,widthFt:150}],frequencies:[{type:'TWR',mhz:118.1}]});});const ap=p.locator('[data-briefing-airport=VVTS]').first();await ap.locator('summary').click();await ap.getByText('Synthetic airport reference').waitFor();assert.match(await ap.innerText(),/118.1 MHz/);await ap.locator('summary').click();const nt=p.locator('[data-briefing-notam]').first();await nt.locator('summary').click();assert.equal(await nt.locator('a[target="_blank"]').count(),3);assert.equal(await nt.locator('[data-notam-status=unavailable]').isVisible(),true);assert.match(await nt.innerText(),/VVTS/);assert.match(await nt.innerText(),/VVNB/);await nt.locator('summary').click();}
        await p.screenshot({path:path.join(out,label+'.png'),animations:'disabled'});
        const metrics=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+2,rail:[...document.querySelectorAll('.avilog-rail .nav a,.avilog-rail .nav button')].filter(n=>n.getBoundingClientRect().width>0).map(n=>({text:n.innerText,font:parseFloat(getComputedStyle(n).fontSize),height:n.getBoundingClientRect().height,overflow:n.scrollWidth>n.clientWidth+2}))}));
        assert(!metrics.overflow,label+' page overflow');
        const controls=await p.evaluate(()=>Array.from(document.querySelectorAll('#app .topbar .top-actions>.iconbtn,#app .topbar .workspace-account-menu>summary,#app .topbar .page-management>summary,#app .topbar [data-weather-manage]>summary')).filter(n=>n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0&&getComputedStyle(n).visibility==='visible').map(n=>({label:n.getAttribute('aria-label')||n.textContent.trim(),foreground:getComputedStyle(n).color,background:getComputedStyle(n).backgroundColor})));
        const luminance=c=>{const rgb=c.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722};
        for(const control of controls){const fg=luminance(control.foreground),bg=luminance(control.background);const ratio=(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);assert(ratio>=4.5,label+' header contrast '+JSON.stringify(control)+' ratio '+ratio);}
        metrics.controls=controls;
        if(tab==='schedule'&&width>=1061)assert(await p.locator('.w5-briefing').evaluate(n=>n.getBoundingClientRect().width<=1041),label+' readable desktop briefing width');for(const item of metrics.rail){assert(item.font>=10,label+' rail font');assert(item.height>=44,label+' rail touch target');assert(!item.overflow,label+' rail item overflow');}
        report.checks.push({label,metrics});
       }catch(e){report.errors.push({label,error:e.message});await p.screenshot({path:path.join(out,label+'-failure.png')}).catch(()=>{});}
      }
      const label=name+'-'+width+'-'+theme+'-atpl';
      try{await p.goto(origin+'/atpl/');await p.locator('[data-bank]').first().waitFor();await p.screenshot({path:path.join(out,label+'.png'),animations:'disabled'});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));report.checks.push({label});}catch(e){report.errors.push({label,error:e.message});}
      // Complete optional account bootstrap before replacing the library document.
      await p.waitForFunction(()=>!!document.querySelector('[data-account-content] button'),null,{timeout:15000});
      await p.goto(origin+'/?tab=logbook');await enterWorkspace(p);
     }
     if(width===390){
      const label=name+'-390-home-offline';
      await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});
      const cached=await p.evaluate(async()=>{
       const k=(await caches.keys()).find(k=>k.startsWith('avilog-shell-'));
       if(!k)return false;
       const c=await caches.open(k);
       return !!(await c.match('/'))&&!!(await c.match('/ui/home.js'))&&!!(await c.match('/ui/home.css'));
      });assert(cached,label+' Home installed');
      const before=await p.evaluate(async()=>JSON.stringify(await (await import('/lib/storage.js')).readState()));
      try{
       unavailable=true;if(name==='chromium')await context.setOffline(true);
       assert(await p.evaluate(()=>fetch('/api/health',{cache:'no-store'}).then(()=>false).catch(()=>true)),label+' uncached request must fail');
       await p.goto(origin+'/?tab=home',{waitUntil:'domcontentloaded'});
       await p.locator('[data-screen=home] .home-overview').waitFor();
       assert.match(await p.locator('.home-card').filter({hasText:'Chuyến bay tiếp theo'}).innerText(),/VN9912/);
       assert.match(await p.locator('#home-pending-list').innerText(),/VN9911/);
       assert.equal(await p.locator('[data-welcome-guest]').count(),0);
       assert.equal(await p.evaluate(async()=>JSON.stringify(await (await import('/lib/storage.js')).readState())),before);
       if(name==='chromium'){
        if(await p.evaluate(()=>navigator.onLine)){await context.setOffline(false);await context.setOffline(true);}
        await p.waitForFunction(()=>navigator.onLine===false,null,{timeout:10000});
        await p.locator('.home-connection').filter({hasText:'Ngoại tuyến'}).waitFor();
        assert(await p.evaluate(()=>fetch('/api/health?home-offline-confirm='+Date.now(),{cache:'no-store'}).then(()=>false).catch(()=>true)),label+' origin still unavailable');
       }
       await p.screenshot({path:path.join(out,label+'.png'),animations:'disabled'});
       report.checks.push({label,mode:name==='chromium'?'Browser offline':'Origin connections refused'});
       // A separate offline briefing navigation must preserve roster, source
       // limitations and cached airport data. Do not require WebKit onLine
       // false when the origin is deliberately unavailable.
       await navigate(p,'schedule');
       await p.locator('[data-action=today]:visible').first().click();
       await p.locator('.briefing-sector').filter({hasText:'VN9911'}).waitFor();
       const first=p.locator('[data-briefing-flight]').first(),wx=first.locator('[data-briefing-weather]'),ap=first.locator('[data-briefing-airport=VVTS]'),nt=first.locator('[data-briefing-notam]');
       await wx.locator('summary').click();await nt.locator('summary').click();await ap.locator('summary').click();
       await ap.getByText('Synthetic airport reference').waitFor();assert.match(await ap.innerText(),/118.1 MHz/);
       assert.equal(await nt.locator('[data-notam-status=unavailable]').isVisible(),true);
       assert.equal(await wx.locator('[data-wx-state=missing]').count(),4);
       await navigate(p,'home');await navigate(p,'schedule');
       assert.equal(await wx.evaluate(n=>n.open),true);assert.equal(await nt.evaluate(n=>n.open),true);assert.equal(await ap.evaluate(n=>n.open),true);
       await ap.getByText('Synthetic airport reference').waitFor();
       assert(await p.evaluate(()=>fetch('/api/health?briefing-offline='+Date.now(),{cache:'no-store'}).then(()=>false).catch(()=>true)));
       assert.equal(await p.evaluate(async()=>JSON.stringify(await (await import('/lib/storage.js')).readState())),before);
       await p.screenshot({path:path.join(out,name+'-390-briefing-offline.png'),animations:'disabled'});
       report.checks.push({label:name+'-390-briefing-offline',mode:name==='chromium'?'Browser offline':'Origin connections refused'});
      }finally{unavailable=false;if(name==='chromium')await context.setOffline(false);}
     }
     if(errors.length)report.errors.push({label:name+'-'+width,error:JSON.stringify(errors)});
    }catch(e){report.errors.push({label:name+'-'+width,error:e.message});await p.screenshot({path:path.join(out,name+'-'+width+'-setup-failure.png')}).catch(()=>{});}
    finally{await context.close();}
   }}finally{await browser.close();}
  }
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));await fs.writeFile(path.join(out,'QA.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({checks:report.checks.length,errors:report.errors},null,2));if(report.errors.length)process.exitCode=1;}
})().catch(e=>{console.error(e);process.exitCode=1});
