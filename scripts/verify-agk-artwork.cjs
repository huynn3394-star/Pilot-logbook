/* AGK browser render regression. Local isolated harness; no live accounts or progress writes. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium,webkit}=require('playwright');
(async()=>{
 const out=path.resolve('test-results/agk-artwork');await fs.mkdir(out,{recursive:true});
 const report={scope:'Local actual AGK module and styles, synthetic container; not physical device or professional artwork acceptance',checks:[],errors:[]};
 const {createServer}=await import('../server.js'),server=createServer({firebaseConfig:{enabled:false}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let phase='';
 try{
  for(const [name,engine] of Object.entries({chromium,webkit})){
   const browser=await engine.launch({headless:true});
   try{for(const width of [390,820,1440]){
    phase=name+' '+width;const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();
    try{
     await page.route('**/*',r=>{
      const url=r.request().url();
      if(url===origin+'/__agk-qa')return r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="vi" data-theme="dark"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/atpl/atpl.css"><link rel="stylesheet" href="/ui/system.css"><link rel="stylesheet" href="/ui/study-shell.css"></head><body class="study-shell"><main class="app" style="box-sizing:border-box;width:100%;max-width:100%;margin:0;padding:12px"><div id="qa" style="min-width:0;width:100%"></div></main></body></html>'});
      return url.startsWith(origin+'/')?r.continue():r.abort();
     });
     await page.goto(origin+'/__agk-qa');await page.evaluate(async()=>{window.qaModule=await import('/atpl/quick-review.js');window.qaModule.mountAGKImageViewer(document);});
     const mappings=await page.evaluate(()=>Array.from({length:498},(_,i)=>{const uid='AGK-'+String(i+1).padStart(3,'0'),template=document.createElement('template');template.innerHTML=window.qaModule.agkVisualHTML({uid});const f=template.content.querySelector('figure'),img=f?.querySelector('img');return{uid,art:f?.dataset.agkArt,src:img?.getAttribute('src')||null,note:!!f?.classList.contains('agk-compact-note'),collapsed:!!f?.querySelector('details:not([open])'),mapped:!!f};}).filter(m=>m.mapped));
     assert.equal(mappings.length,498);assert.deepEqual(mappings.filter(m=>m.note).map(m=>m.uid),["AGK-004","AGK-051","AGK-054","AGK-070","AGK-076","AGK-077","AGK-078","AGK-079","AGK-091","AGK-093","AGK-114","AGK-122","AGK-142","AGK-143","AGK-159","AGK-160","AGK-162","AGK-163","AGK-170","AGK-174","AGK-175","AGK-180","AGK-181","AGK-182","AGK-183","AGK-184","AGK-186","AGK-187","AGK-189","AGK-190","AGK-191","AGK-192","AGK-193","AGK-195","AGK-196","AGK-198","AGK-207","AGK-208","AGK-209","AGK-210","AGK-217","AGK-235","AGK-246","AGK-253","AGK-258","AGK-260","AGK-265","AGK-284","AGK-292","AGK-302","AGK-315","AGK-317","AGK-388","AGK-393","AGK-462","AGK-463","AGK-466","AGK-469","AGK-470","AGK-471","AGK-472","AGK-473","AGK-474","AGK-475","AGK-476","AGK-492"]);assert.equal(mappings.filter(m=>m.art==='approved').length,30);assert.equal(mappings.filter(m=>m.src&&m.collapsed).length,402);
     const definitionChecks=await page.evaluate(()=>Array.from({length:498},(_,i)=>{const uid='AGK-'+String(i+1).padStart(3,'0'),html=window.qaModule.agkVisualHTML({uid}),t=document.createElement('template');t.innerHTML=html;const fig=t.content.querySelector('figure');const definition=fig?.querySelector('.agk-definition');return {uid,hasDefinition:!!fig?.textContent.includes('Định nghĩa:'),outsideReview:!definition||!definition.closest('details'),mapped:!!fig};}).filter(x=>x.mapped));assert.equal(definitionChecks.length,498);assert.ok(definitionChecks.every(x=>x.hasDefinition&&x.outsideReview));
     const assets=[...new Map(mappings.filter(m=>m.src).map(m=>[m.src,m])).values()];assert.equal(assets.length,66);
     for(const asset of assets){
      phase=name+' '+width+' '+asset.uid;
      await page.evaluate(uid=>document.getElementById('qa').innerHTML=window.qaModule.agkVisualHTML({uid}),asset.uid);
      const fig=page.locator('#qa figure'),img=fig.locator('img');
      if(asset.collapsed){assert(!(await img.isVisible()),asset.uid+' draft initially hidden');await fig.locator('summary').click();}
      await img.evaluate(im=>im.decode());assert(await img.isVisible());
      const geometry=await img.evaluate(im=>{const r=im.getBoundingClientRect(),f=im.closest('figure').getBoundingClientRect();return{width:r.width,height:r.height,nw:im.naturalWidth,nh:im.naturalHeight,declaredWidth:Number(im.getAttribute('width')),declaredHeight:Number(im.getAttribute('height')),fits:r.width<=f.width+1,ratioError:Math.abs(r.width/r.height-im.naturalWidth/im.naturalHeight)};});
      assert(geometry.nw>0&&geometry.nh>0&&geometry.width>0&&geometry.height>0&&geometry.fits&&geometry.ratioError<.02,JSON.stringify(geometry));
      assert.equal(geometry.nw,geometry.declaredWidth);assert.equal(geometry.nh,geometry.declaredHeight);
      const key=asset.src.split('/').pop().replace(/\.[^.]+$/,'');
      if(name==='chromium'&&width===1440)await img.screenshot({path:path.join(out,key+'.png')});
      if(/agk-wing-cutaway|agk-windscreen-3d-review|agk-flow-valves-3d-review|agk-pressure-valves-3d-review|agk-filters-3d-review|agk-structural-materials-3d-review|agk-hydraulic-basics-3d-review|agk-oleo-strut-3d-review|agk-gear-locks-3d-review|agk-cantilever-definition-review|agk-tyres-3d-review|agk-brake-stack-3d-review|agk-antiskid-review|agk-aquaplaning-review|agk-cable-controls-3d-review|agk-control-stops-review|agk-roll-yaw-review|agk-cabin-pressure-3d-review|agk-cabin-profile-review|agk-outflow-control-3d-review|agk-cabin-safety-valves-3d-review|agk-pack-cycle-3d-review|agk-heat-exchanger-duct-3d-review|agk-air-moisture-review|agk-cabin-indications-review|agk-oxygen-physiology-review|agk-oxygen-equipment-review|agk-fuel-feed-review|agk-fuel-quantity-review|agk-fuel-oil-heat-review|agk-piston-four-stroke-review|agk-piston-valve-train-review|agk-piston-lubrication-review|agk-piston-magneto-review|agk-piston-mixture-combustion-review|agk-piston-carburettor-review|agk-piston-fuel-injection-review|agk-piston-turbocharger-review|agk-piston-supercharger-review|agk-piston-boost-performance-review|agk-propeller-geometry-review|agk-propeller-governor-review|agk-turbofan-architecture-review|agk-axial-compressor-review|agk-compressor-stall-surge-review|agk-centrifugal-compressor-review|agk-annular-combustor-review|agk-turbine-expansion-review|agk-gas-duct-nozzle-review|agk-electric-charge-review|agk-electric-energy-sources-review|agk-dc-measurements-review|agk-dc-series-parallel-review|agk-electrical-circuit-protection-review/.test(key)){
       const opener=fig.locator('.agk-zoom-action');await opener.click();
       const dialog=page.locator('.agk-image-dialog[open]'),stage=dialog.locator('.agk-viewer-scroll');await dialog.locator('img').evaluate(im=>im.decode());
       for(const scale of ['2','3']){await dialog.locator('[data-agk-scale="'+scale+'"]').click();assert.equal(await dialog.locator('[data-agk-scale="'+scale+'"]').getAttribute('aria-pressed'),'true');assert(await stage.evaluate(n=>n.scrollWidth>n.clientWidth*1.8));await stage.evaluate(n=>n.scrollLeft=n.scrollWidth);assert(await stage.evaluate(n=>n.scrollLeft>0));}
       if(width===820)await page.screenshot({path:path.join(out,name+'-820-'+key+'-zoom.png')});
       await dialog.locator('[data-agk-scale="fit"]').click();assert(await stage.evaluate(n=>n.scrollWidth<=n.clientWidth+2));await dialog.locator('[data-agk-close]').click();await dialog.waitFor({state:'hidden'});assert(await opener.evaluate(n=>document.activeElement===n));
      }
      report.checks.push({browser:name,width,uid:asset.uid,asset:key,decoded:true,aspectPreserved:true,geometry,zoomChecked:/agk-wing-cutaway|agk-windscreen-3d-review|agk-flow-valves-3d-review|agk-pressure-valves-3d-review|agk-filters-3d-review|agk-structural-materials-3d-review|agk-hydraulic-basics-3d-review|agk-oleo-strut-3d-review|agk-gear-locks-3d-review|agk-cantilever-definition-review|agk-tyres-3d-review|agk-brake-stack-3d-review|agk-antiskid-review|agk-aquaplaning-review|agk-cable-controls-3d-review|agk-control-stops-review|agk-roll-yaw-review|agk-cabin-pressure-3d-review|agk-cabin-profile-review|agk-outflow-control-3d-review|agk-cabin-safety-valves-3d-review|agk-pack-cycle-3d-review|agk-heat-exchanger-duct-3d-review|agk-air-moisture-review|agk-cabin-indications-review|agk-oxygen-physiology-review|agk-oxygen-equipment-review|agk-fuel-feed-review|agk-fuel-quantity-review|agk-fuel-oil-heat-review|agk-piston-four-stroke-review|agk-piston-valve-train-review|agk-piston-lubrication-review|agk-piston-magneto-review|agk-piston-mixture-combustion-review|agk-piston-carburettor-review|agk-piston-fuel-injection-review|agk-piston-turbocharger-review|agk-piston-supercharger-review|agk-piston-boost-performance-review|agk-propeller-geometry-review|agk-propeller-governor-review|agk-turbofan-architecture-review|agk-axial-compressor-review|agk-compressor-stall-surge-review|agk-centrifugal-compressor-review|agk-annular-combustor-review|agk-turbine-expansion-review|agk-gas-duct-nozzle-review|agk-electric-charge-review|agk-electric-energy-sources-review|agk-dc-measurements-review|agk-dc-series-parallel-review|agk-electrical-circuit-protection-review/.test(key)});
     }
    }finally{await context.close();}
   }}finally{await browser.close();}
  }
 }catch(e){report.errors.push({phase,error:e.stack||String(e)});process.exitCode=1;}
 finally{server.closeAllConnections();await new Promise(r=>server.close(r));await fs.writeFile(path.join(out,'QA.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({checks:report.checks.length,errors:report.errors}));}
})().catch(e=>{console.error(e);process.exitCode=1;});
