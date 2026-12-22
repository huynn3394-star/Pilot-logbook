/* Isolated guest/browser checks. Never uses production credentials or user records. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const {navigate,flightTab,bankManage}=require('./ui-controls.cjs');
const root=path.resolve('test-results/shared-ui');
const report={scope:'Hosted Chromium/WebKit guest contexts; not physical iOS or live-account validation',checks:[],errors:[]};
function lum(s){const m=s.match(/[\d.]+/g);assert(m&&m.length>=3,s);return m.slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0)}
function contrast(a,b){const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
(async()=>{
 await fs.mkdir(root,{recursive:true});
 const {createServer}=await import('../server.js');
 // A server-side fixture remains valid while WebKit navigates between app pages.
 const server=createServer({weather:{get:async()=>{throw Error('Isolated UI test: no live weather feed');}}});let unavailable=false,lastLabel='start';
 const handler=server.listeners('request')[0];server.removeAllListeners('request');server.on('request',(req,res)=>unavailable?req.socket.destroy():handler(req,res));
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 async function verify(p,label,theme,cardSelector){
  lastLabel=label;
  await p.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--ui-revision').trim()==='avilog-shared-v1',null,{timeout:5000});
  await p.locator(cardSelector).filter({visible:true}).first().waitFor();
  const values=await p.evaluate(sel=>{
   const cs=n=>getComputedStyle(n),r=cs(document.documentElement),card=[...document.querySelectorAll(sel)].find(n=>n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0);
   const header=document.querySelector('#app .topbar,.atpl-header,.app>.topbar');
   return {accent:r.getPropertyValue('--ui-accent').trim(),text:r.getPropertyValue('--ui-ink').trim(),paper:r.getPropertyValue('--ui-surface').trim(),muted:r.getPropertyValue('--ui-muted').trim(),font:cs(document.body).fontFamily,overflow:document.documentElement.scrollWidth>innerWidth+2,card:card&&{radius:cs(card).borderRadius,background:cs(card).backgroundColor},header:header&&{background:cs(header).backgroundColor,height:header.getBoundingClientRect().height},token:r.getPropertyValue('--ui-radius-card').trim()};
  },cardSelector);
  assert(/-apple-system|BlinkMacSystemFont/.test(values.font),label+' native font stack');
  const fontAudit=await p.evaluate(()=>[...document.querySelectorAll('h1,h2,h3,.brand,.mobile-brand,.airport,button,input,select,textarea,.metric-value,.fe-summary-grid strong')].filter(n=>n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0).map(n=>({tag:n.tagName,cls:n.className,font:getComputedStyle(n).fontFamily,numeric:getComputedStyle(n).fontVariantNumeric,clock:n.matches('.fe-time-cell [data-utc-clock],.metric-value,.fe-summary-grid strong')})));
  assert(fontAudit.length>0,label+' typography samples exist');
  for(const item of fontAudit){
   assert(!/DM Sans|Manrope/.test(item.font),label+' legacy family remains: '+JSON.stringify(item));
   if(item.clock)assert(/monospace|SFMono/i.test(item.font)||item.numeric.includes('tabular-nums'),label+' time figures must align');
  }
  values.fontAudit=fontAudit;
  assert(!values.overflow,label+' horizontal overflow');
  const rail=await p.evaluate(()=>{const nav=document.querySelector('.avilog-rail .nav');if(!nav||!nav.getBoundingClientRect().width)return null;return [...nav.querySelectorAll('a,button')].map(n=>({height:n.getBoundingClientRect().height,font:parseFloat(getComputedStyle(n).fontSize),overflow:n.scrollWidth>n.clientWidth+2}));});
  if(rail)for(const item of rail){assert(item.height>=44,label+' rail touch height');assert(item.font>=10,label+' readable rail label');assert(!item.overflow,label+' rail item overflow');}
  assert(values.card,label+' representative surface exists');
  assert.equal(values.token,'22px',label+' shared Wader card token');
  const cssColor=await p.evaluate(v=>{const n=document.createElement('span');document.body.append(n);const out={};for(const[k,c]of Object.entries(v)){n.style.color=c;out[k]=getComputedStyle(n).color}n.remove();return out},{text:values.text,paper:values.paper,muted:values.muted,accent:values.accent});
  assert(values.header.height>=((await p.evaluate(()=>innerWidth))>720?54:61),label+' toolbar height');
  assert(contrast(cssColor.text,cssColor.paper)>=4.5,label+' text contrast');
  assert(contrast(cssColor.muted,cssColor.paper)>=4.5,label+' secondary contrast');
  assert(contrast(cssColor.accent,cssColor.paper)>=4.5,label+' accent contrast');
  report.checks.push({label,theme,values});
 }
 async function diagnostics(p,name){
  await p.screenshot({path:path.join(root,name+'-failure.png'),fullPage:true}).catch(()=>{});
  report.diagnostics={lastLabel,url:p.url(),overflow:await p.evaluate(()=>[...document.querySelectorAll('body *')].filter(n=>{const r=n.getBoundingClientRect();return r.width>0&&(r.right>innerWidth+2||r.left< -2)}).slice(0,25).map(n=>({tag:n.tagName,id:n.id,class:n.className,width:n.getBoundingClientRect().width,left:n.getBoundingClientRect().left,right:n.getBoundingClientRect().right}))).catch(()=>[])};
 }
 try{
  for(const[name,engine]of Object.entries({chromium,webkit})){
   let browser=await engine.launch({headless:true});
   try{
    for(const width of [320,390,820,1440]){
     const context=await browser.newContext({viewport:{width,height:1000}}),p=await context.newPage();
     p.on('dialog',dialog=>dialog.accept());p.setDefaultTimeout(12000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
     try{
      await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
      await p.clock.setFixedTime(new Date('2026-10-09T12:00:00Z'));
      await p.goto(origin,{waitUntil:'domcontentloaded'});await require('./ui-controls.cjs').enterWorkspace(p);await p.locator('[data-workspace-account]').waitFor();
      for(const theme of ['light','dark']){
       await p.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--ui-revision').trim()==='avilog-shared-v1');
       await p.evaluate(async theme=>{const m=await import('/lib/appearance.js');m.setAppearance({theme})},theme);
       for(const tab of ['schedule','logbook','crew','statistics','weather','settings']){
        await navigate(p,tab);
        const card={schedule:'.briefing-day-summary',logbook:'.nv-flight-card',crew:'.crew-card',statistics:'.w5-pilot-card',weather:'.weather-group,.weather-watch-card',settings:'.settings-section'}[tab];
        await verify(p,`${name} ${width} ${tab}`,theme,card);
        if([390,820,1440].includes(width))await p.screenshot({path:path.join(root,`${name}-${width}-${theme}-${tab}.png`)});
       }
       await navigate(p,'logbook');
       await p.locator('[data-action=add]:visible').first().click();
       await p.locator('#flight-form [name=flightNo]').fill('VN9998');
       for(const tab of ['airports','tools','log'])await flightTab(p,tab);
       assert.equal(await p.locator('#flight-form [name=flightNo]').inputValue(),'VN9998');
       await verify(p,`${name} ${width} flight editor`,theme,'.fe-card');
       await p.locator('#modal [data-action=close]').first().click();
       await navigate(p,'atpl');await p.waitForURL('**/atpl/');
       await p.locator('iframe[data-companion-frame]').waitFor({state:'attached'});
       const library=await(await p.locator('iframe[data-companion-frame]').elementHandle()).contentFrame();
       await library.locator('[data-bank]').first().waitFor();await verify(library,`${name} ${width} ATPL library`,theme,'.atpl-card');
       const h1=await library.locator('h1').evaluate(n=>getComputedStyle(n).fontSize);assert.equal(h1,width<=720?'26px':'28px');
       if([390,820,1440].includes(width))await p.screenshot({path:path.join(root,`${name}-${width}-${theme}-library.png`)});
       const banks=await p.evaluate(async()=>await(await fetch('/atpl/catalog.json')).json());
       for(const bank of width===390?banks.banks:banks.banks.slice(0,1)){
        lastLabel=`${name} ${width} open bank ${bank.code}`;
        await p.goto(origin+bank.url,{waitUntil:'domcontentloaded'});
        await p.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--ui-revision').trim()==='avilog-shared-v1');
        // The offline button is intentionally inside a collapsed management menu.
        await p.locator('#atpl-offline-button').waitFor({state:'attached'});
        await bankManage(p);await p.locator('#atpl-offline-button').waitFor();
        await p.locator('[data-bank-manage]>summary').click();
        await verify(p,`${name} ${width} bank ${bank.code}`,theme,'.hero');
        await p.locator('[data-action=study]').first().click();await p.locator('.answer-option').first().waitFor();
        await verify(p,`${name} ${width} quiz ${bank.code}`,theme,'.qcard');
        const q=await p.evaluate(()=>{const a=Object.values(JSON.parse(document.getElementById('bank-data').textContent))[0].questions;const options=[...document.querySelectorAll('[data-action=answer]')];const id=Number(options[0]?.dataset.qid);return a.find(q=>q.id===id)||a.find(q=>q.valid)});
        const key=p.locator(`[data-action=answer][data-key="${q.answer}"]`);
        if(await key.count())await key.first().click();else await p.locator('.answer-option').first().click();
        assert(await p.locator('.answer-option.correct,.answer-option.incorrect,.answer-option.selected').count()>0);
        if(width===390&&bank.code==='POF')await p.screenshot({path:path.join(root,`${name}-${theme}-quiz.png`)});
        await bankManage(p);await p.locator('[data-action=settings]').click();
        await p.locator('#dialog[open]').waitFor();assert(await p.locator('#dialog').evaluate(n=>n.scrollWidth<=n.clientWidth+2));
        await p.keyboard.press('Escape');
       }
       await p.goto(origin,{waitUntil:'domcontentloaded'});await require('./ui-controls.cjs').enterWorkspace(p);await p.locator('[data-workspace-account]').waitFor();
      }
      assert.deepEqual(errors,[],name+' '+width+' runtime errors');
     }catch(e){await diagnostics(p,name+'-'+width);throw e}finally{await context.close()}
    }
    // Start offline acceptance in a fresh browser process, independent of
    // the many preceding ATPL navigations. Keep its context across reload
    // and main/library navigation; no retry, reseeding or omitted assertion.
    if(name==='webkit'){await browser.close();browser=await engine.launch({headless:true});}
    const context=await browser.newContext(),p=await context.newPage();
    try{
     lastLabel=name+' offline';
     await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
     await p.goto(origin,{waitUntil:'domcontentloaded'});await require('./ui-controls.cjs').enterWorkspace(p);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
     const state=await p.evaluate(async()=>{localStorage.setItem('shared-ui-sentinel','keep');const c=await caches.keys();const k=c.find(k=>k.includes('navy-teal-unified'));const cache=k&&await caches.open(k);return{key:k,css:!!(cache&&await cache.match('/ui/system.css')),tokens:!!(cache&&await cache.match('/ui/tokens.css'))}});
     assert(state.css&&state.tokens,'both shared sheets must be precached');
     assert(await p.evaluate(async()=>{const keys=await caches.keys(),k=keys.find(x=>x.includes('navy-teal-unified'));if(!k)return false;const c=await caches.open(k);return !!await c.match('/atpl/')&&!!await c.match('/atpl/catalog.json');}),'ATPL shell and catalog must be precached before offline navigation');
     // Establish the normal user journey online: open ATPL once and return to
     // the root in the same context. Confirm both pages actually run under the
     // installed controller before cutting the origin. Cold installation is
     // still tested by the shell/cache assertions above; no asset is seeded.
     await p.goto(origin+'/atpl/',{waitUntil:'domcontentloaded'});
     await p.locator('[data-bank]').first().waitFor();
     await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated');
     await p.goto(origin,{waitUntil:'domcontentloaded'});await require('./ui-controls.cjs').enterWorkspace(p);
     await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated');
     assert.equal(await p.evaluate(()=>localStorage.getItem('shared-ui-sentinel')),'keep');
     if(name==='chromium')await context.setOffline(true);else unavailable=true;
     const refused=await p.evaluate(()=>fetch('/api/health',{cache:'no-store'}).then(()=>false).catch(()=>true));assert(refused,name+' offline origin probe must fail');
     await p.reload({waitUntil:'domcontentloaded'});
     await p.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--ui-revision').trim()==='avilog-shared-v1',null,{timeout:10000});
     assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--ui-revision').trim()),'avilog-shared-v1');
     await p.goto(origin+'/atpl/',{waitUntil:'domcontentloaded'});await p.locator('[data-bank]').first().waitFor();
     await p.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--ui-revision').trim()==='avilog-shared-v1',null,{timeout:10000});
     assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--ui-revision').trim()),'avilog-shared-v1');
     assert.equal(await p.evaluate(()=>localStorage.getItem('shared-ui-sentinel')),'keep');
     assert(await p.evaluate(()=>fetch('/api/health?offline-confirm='+Date.now(),{cache:'no-store'}).then(()=>false).catch(()=>true)),name+' origin must remain unreachable after ATPL navigation');
     report.checks.push({label:name+' main/library offline with shared stylesheet and retained local data'});
    }catch(e){await diagnostics(p,name+'-offline');report.offlineDetail=await p.evaluate(async()=>({controller:navigator.serviceWorker?.controller?.state,keys:await caches.keys().catch(()=>null),sentinel:localStorage.getItem('shared-ui-sentinel'),body:document.body?.innerText.slice(0,900)})).catch(error=>({error:error.message}));throw e}finally{unavailable=false;await context.close()}
   }finally{await browser.close()}
  }
 }catch(e){report.errors.push(e.stack||String(e));process.exitCode=1}
 finally{await new Promise(r=>server.close(r));await fs.writeFile(path.join(root,'QA.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.checks.length,lastLabel,errors:report.errors,diagnostics:report.diagnostics,offlineDetail:report.offlineDetail},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
