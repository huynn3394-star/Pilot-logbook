/* Actual Weather view with synthetic local providers, never user records or live operational data. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium,webkit}=require('playwright'),{enterWorkspace,weatherManage}=require('./ui-controls.cjs');
const out=path.resolve('test-results/ui-preview/weather-upgrade'),now=Date.parse('2026-12-22T10:15:00Z');
const source='https://ourairports.com/data/',station='VVTS';
const runway=(le,he,extra)=>({leIdent:le,heIdent:he,ends:le+'/'+he,lengthFt:10000,widthFt:148,surface:'ASPH',...extra});
const airport={station,name:'SYNTHETIC QA AIRPORT',iata:'SGN',country:'VN',latitude:10,longitude:106,elevationFt:30,source,fetchedAt:new Date(now).toISOString(),runways:[
 runway('09L','27R',{leHeadingTrue:90,heHeadingTrue:270}),
 runway('09R','27L',{leLatitude:0,leLongitude:10,heLatitude:0,heLongitude:10.02}),
 runway('18','36',{heHeadingTrue:0}),
 runway('25','07',{})
],frequencies:[{type:'TWR',description:'Synthetic',mhz:118.1}]};
const weather=s=>({station:s,provider:'SYNTHETIC QA',fetchedAt:'2026-12-22T10:01:00Z',metar:'METAR '+s+' 221000Z 36020G30KT 330V030 3000 +TSRA BKN020CB 25/24 Q1010=',taf:'TAF '+s+' 220800Z 2209/2309 02015KT 9999 SCT020 TEMPO 2212/2215 2000 TSRA BKN010CB=',sources:{metar:'https://aviationweather.gov/api/data/metar?ids='+s+'&format=raw',taf:'https://aviationweather.gov/api/data/taf?ids='+s+'&format=raw'}});
const rows=[{time:now-86400000,raw:'METAR VVTS 211015Z 36020KT 3000 TSRA BKN020CB',wind:20,dir:360,visibility:3000,ceiling:2000,temp:25,weather:'TSRA',cb:true},{time:now-3600000,raw:'METAR VVTS 220915Z 02010KT 9999 SCT020',wind:10,dir:20,visibility:10000,visibilityBound:true,temp:26},{time:now-1800000,raw:'SPECI VVTS 220945Z 36020G30KT 3000 TSRA BKN020CB',wind:20,gust:30,dir:360,visibility:3000,ceiling:2000,temp:25,speci:true,cb:true,weather:'TSRA'},{time:now+120000,raw:'METAR VVTS 221017Z 02010KT 9999',wind:10,visibility:10000}];
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const {createServer}=await import('../server.js');let modelCalls=0;
 const server=createServer({firebaseConfig:{enabled:false},weather:{get:async s=>weather(s)},airportReview:{get:async()=>airport,getMany:async stations=>({reports:Object.fromEntries(stations.map(s=>[s,{...airport,station:s}])),missing:[]})},airportVariation:{enabled:true,get:async()=>{modelCalls++;return {degrees:3,source:'NOAA WMM2025 (model estimate)',checkedDate:'2026-12-22',kind:'wmm',uncertainty:.5};}},tropopause:{get:async s=>({station:s,heightGpm:16000,validAt:new Date(now).toISOString(),source:'SYNTHETIC'})},weatherTrend:{response:async()=>({reports:{VVTS:{station,rows,version:'fixture',checkedAt:now,partial:true}},errors:{},unchanged:{}})}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const report={scope:'Synthetic providers; actual app DOM; no live WMM or physical device validation',checks:[],errors:[]};
 try{for(const [name,engine] of Object.entries({chromium,webkit})){
  const browser=await engine.launch();
  try{for(const width of [320,390,820,1440]){
   const context=await browser.newContext({viewport:{width,height:width<=720?844:1000}});const p=await context.newPage();p.setDefaultTimeout(20000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
   try{
    await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());await p.clock.setFixedTime(new Date(now));await p.goto(origin+'/?tab=weather');await enterWorkspace(p);await p.locator('[data-weather-search]').waitFor();
    await weatherManage(p);await p.getByLabel('Thêm sân bay (ICAO hoặc IATA)',{exact:true}).fill(station);await p.getByRole('button',{name:'Thêm sân bay',exact:true}).click();
    const row=p.locator('[data-weather-station=VVTS]').first();await row.waitFor({state:'attached'});await p.waitForFunction(()=>!document.querySelector('[data-watch-refresh]').disabled);
    const manage=p.locator('[data-weather-manage]');if(await manage.evaluate(n=>n.open))await manage.locator(':scope>summary').click();
    await row.evaluate(n=>{n.closest('.weather-group').querySelector(':scope>details').open=true;n.open=true;});
    const detail=row.locator('[data-airport-wind-details]'),summary=detail.locator(':scope>summary');
    await summary.waitFor();assert.equal(await detail.evaluate(n=>n.open),false);
    assert.equal(await detail.locator('.airport-heading-source').first().isVisible(),false);
    assert.equal(await row.locator('.airport-wind-values').first().isVisible(),true);
    assert.equal(await row.locator('.airport-wind-range-max').first().isVisible(),true);
    assert.match(await summary.innerText(),/More details/);
    await summary.click();await row.locator('.airport-heading-source').filter({hasText:'Approximate'}).first().waitFor();
    assert.match(await summary.innerText(),/Hide details/);
    await p.getByRole('button',{name:'Cập nhật tất cả',exact:true}).click();
    await p.waitForFunction(()=>!document.querySelector('[data-watch-refresh]').disabled);
    assert.equal(await detail.evaluate(n=>n.open),true,'Disclosure must remain expanded after refresh');
    assert.equal(await row.locator('.airport-runway-row').count(),4);assert.match(await row.locator('.airport-heading-source').allTextContents().then(x=>x.join(' ')),/Calculated/);assert.match(await row.locator('.airport-heading-source').allTextContents().then(x=>x.join(' ')),/Estimated/);
    assert.match(await row.locator('.airport-wind-range').first().innerText(),/330V030/);
    // The compact design deliberately removes visible absolute-date metadata.
    // Preserve the validity requirement by checking the new status, and the actual
    // UTC interval in the original report/parser, not an obsolete DOM selector.
    assert.equal(await row.locator('.weather-validity,.weather-product-meta').count(),0);
    const metarStatus=row.locator('[data-wx-compact=metar]'),tafStatus=row.locator('[data-wx-compact=taf]');
    assert.equal(await metarStatus.getAttribute('data-wx-tone'),'green');assert.match(await metarStatus.innerText(),/Lấy 14p trước · Trong kỳ/);
    assert.equal(await tafStatus.getAttribute('data-wx-tone'),'green');assert.match(await tafStatus.innerText(),/Lấy 14p trước · Còn hiệu lực/);
    assert.match(await row.locator('pre.weather-report').nth(1).innerText(),/2209\/2309/);
    const validity=await p.evaluate(async r=>{const {savedReportTiming,weatherCompactStatus}=await import('/workspace/weather-report.js');return {timing:savedReportTiming(r,'taf'),expired:weatherCompactStatus(r,'taf',{now:Date.parse('2026-12-23T09:00:00Z')})};},weather(station));
    assert.equal(validity.timing.validTo,'2026-12-23T09:00:00.000Z');assert.equal(validity.expired.tone,'orange');assert.equal(validity.expired.label,'Hết hiệu lực');
    await row.locator('.airport-quick-review').filter({hasText:'NOAA WMM2025'}).waitFor();
    assert(modelCalls>0);
    // A source-labelled manual reference must override WMM, without changing real headings.
    if(width===390){const answers=['-3','Synthetic AIP','2026-12-22'];const onDialog=async d=>{await d.accept(answers.shift()||'');};p.on('dialog',onDialog);await row.locator('[data-airport-variation]').click();p.off('dialog',onDialog);await row.locator('.airport-heading-source').filter({hasText:'247°T'}).waitFor();assert.match(await row.locator('.airport-quick-review').innerText(),/Synthetic AIP/);}
    for(const theme of ['light','dark']){
     await p.evaluate(async theme=>(await import('/lib/appearance.js')).setAppearance({theme}),theme);
     const label=name+'-'+width+'-'+theme;
     if(!await detail.evaluate(n=>n.open))await summary.click();
     await row.locator('.airport-heading-source').first().waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+' expanded watchlist overflow');
     await p.screenshot({path:path.join(out,label+'-airport-details.png'),fullPage:true,animations:'disabled'});
     await summary.click();assert.equal(await detail.evaluate(n=>n.open),false);assert.equal(await detail.locator('.airport-heading-source').first().isVisible(),false);
     assert.equal(await row.locator('.airport-wind-values').first().isVisible(),true);
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+' compact watchlist overflow');
     await p.screenshot({path:path.join(out,label+'-airport.png'),fullPage:true,animations:'disabled'});
     await p.locator('[data-wx-tab=trend]').click();await p.locator('[data-trend-add]').waitFor();
     if(!await p.locator('[data-trend-station=VVTS]').count()){await p.getByLabel('Sân bay theo dõi trend').fill(station);await p.locator('[data-trend-add] button').click();}
     await p.locator('[data-trend-coverage]').filter({hasText:'3 bản tin'}).waitFor();
     assert.equal(await p.locator('.trend-coverage-day').count(),10);assert.match(await p.locator('[data-trend-coverage]').innerText(),/2\/10 ngày/);assert.match(await p.locator('[data-trend-status]').innerText(),/Nguồn thiếu dữ liệu/);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+' trend overflow');
     await p.screenshot({path:path.join(out,label+'-trend.png'),fullPage:true,animations:'disabled'});
     report.checks.push({label,coordinate:true,reciprocal:true,modelFallback:true,variableWind:true,coverage:true,futureExcluded:true,manualOverride:width===390});
     await p.locator('[data-wx-tab=watchlist]').click();await row.evaluate(n=>{n.closest('.weather-group').querySelector(':scope>details').open=true;n.open=true;});
    }
    assert.deepEqual(errors,[]);
   }catch(e){report.errors.push({name,width,error:e.stack||String(e)});await p.screenshot({path:path.join(out,name+'-'+width+'-failure.png'),fullPage:true}).catch(()=>{});}
   finally{await context.close();}
  }}finally{await browser.close();}
 }}finally{server.closeAllConnections();await new Promise(r=>server.close(r));await fs.writeFile(path.join(out,'QA.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({checks:report.checks.length,errors:report.errors},null,2));}
 assert.equal(report.checks.length,16);assert.deepEqual(report.errors,[]);
})().catch(e=>{console.error(e);process.exitCode=1;});
