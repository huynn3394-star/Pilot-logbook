const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
(async()=>{
 const {createServer}=await import('../server.js');
 const server=createServer({firebaseConfig:{enabled:false},weather:{get:async()=>{throw Error('Offline fixture');}}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 try{for(const engine of [chromium,webkit]){
  const browser=await engine.launch({headless:true});
  try{
   const context=await browser.newContext({viewport:{width:1100,height:850},serviceWorkers:'block'});
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
   await page.goto(origin+'/?tab=crew');await require('./ui-controls.cjs').enterWorkspace(page);
   await page.locator('[data-crew-person]').first().waitFor();
   for(let i=1;i<=4;i++){
    await page.locator('[data-page-manage]>summary').click();
    await page.locator('[data-action=add-person]').click();
    await page.locator('#person-form [name=name]').fill('Fixture Crew '+i);
    await page.locator('#person-form [name=note]').fill('Crew Code: QA-00'+i+' | Phone: 0900000000 | Email: fixture@example.test');
    await page.locator('[form=person-form][type=submit]').click();
    await page.locator('#modal').waitFor({state:'hidden'});
   }
   const cols=page.locator('.crew-directory-column');assert.equal(await cols.count(),2);
   const first=cols.nth(0).locator('[data-crew-person]').first(),other=cols.nth(1).locator('[data-crew-person]').nth(1);
   const y=(await other.boundingBox()).y;
   await first.locator('[data-crew-expand]').click();
   await first.locator('[data-crew-detail]').waitFor();
   assert(Math.abs((await other.boundingBox()).y-y)<2,'opening one column must not push other column down');
   await page.locator('[data-crew-search]').fill('Fixture Crew 4');
   await page.waitForFunction(()=>document.querySelectorAll('.crew-directory-column').length===1);
   assert.equal(await page.locator('[data-crew-person]:visible').count(),1);
   await page.locator('[data-crew-search-clear]').click();
   await page.setViewportSize({width:390,height:844});
   await page.waitForFunction(()=>document.querySelectorAll('.crew-directory-column').length===1);
   assert.equal(await page.locator('[data-crew-person]:visible').count(),6);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);
   await context.close();
  }finally{await browser.close();}
 }}finally{await new Promise(r=>{server.close(r);server.closeAllConnections();});}
 console.log('PASS crew independent column expansion, search and responsive layout');
})().catch(e=>{console.error(e);process.exitCode=1;});
