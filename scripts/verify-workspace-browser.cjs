/* Synthetic data only. Actual Google Auth emulator popup, native IDB and SDK
 * Firestore/Storage. This is not real Google OAuth or a physical iPad test. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
const {chromium,webkit}=require('playwright');
const {knownProviderAbort,knownProviderCancellation}=require('./qa-network.cjs');
const root=path.resolve(__dirname,'..'),out=path.join(root,'test-results/avilog-workspace');fs.mkdirSync(out,{recursive:true});
const {accountMenu}=require('./ui-controls.cjs');
async function login(page,origin,email){
 await page.goto(origin);await page.locator('[data-workspace-account]').waitFor();
 await accountMenu(page);const event=page.waitForEvent('popup'),change=await page.getByRole('button',{name:'Đăng nhập tài khoản khác',exact:true}).count();await page.getByRole('button',{name:change?'Đăng nhập tài khoản khác':'Tiếp tục với Google',exact:true}).click();const popup=await event;await popup.waitForLoadState();
 await popup.getByRole('button',{name:'Add new account'}).click();await popup.locator('#email-input').fill(email);await popup.locator('#display-name-input').fill('Synthetic pilot');await popup.getByRole('button',{name:'Sign in with Google.com',exact:true}).click();
 await page.locator('[data-workspace-account]').filter({hasText:email}).waitFor({timeout:20000});
 await page.waitForFunction(async()=>{const a=await(await import('/account/client.js')).getAccountClient();await a.ready;return a.currentUser()&&!(await import('/account/coordinator.js')).getCoordinator().getCachedSelection()?.loginPending;});
 return page.evaluate(async()=>(await(await import('/account/client.js')).getAccountClient()).currentUser().uid);
}
async function workspace(page,origin){
 // The neutral page avoids a second main-UI writer; every module below is the
 // production implementation, authenticated by the persisted real SDK session.
 await page.goto(origin+'/atpl/privacy.html');
 await page.waitForFunction(async()=>!(await navigator.locks.query()).held.some(l=>l.name.startsWith('avilog-workspace-v1:')));
 await page.evaluate(async()=>{
  const {getAccountClient}=await import('/account/client.js'),{getCoordinator}=await import('/account/coordinator.js'),{openWorkspaceSession}=await import('/workspace/session.js'),{createWorkspaceController}=await import('/workspace/controller.js'),{createTransfers}=await import('/workspace/transfers.js');
  const account=await getAccountClient();await account.ready;const coordinator=getCoordinator(),session=await openWorkspaceSession({coordinator});
  const Q=globalThis.Q={account,coordinator,session,attempts:[],lostAck:false,abortAck:false,ackArmed:false,offline:false};
  const repo=new Proxy(session.repository,{get(target,key){if(key==='acceptAck')return async(...args)=>{if(Q.ackArmed){Q.ackArmed=false;const original=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...values){if(this.name==='workspaces'){this.transaction.abort();throw new DOMException('Synthetic ack quota failure','QuotaExceededError');}return original.apply(this,values);};try{return await target.acceptAck(...args);}finally{IDBObjectStore.prototype.put=original;}}return target.acceptAck(...args);};const value=target[key];return typeof value==='function'?value.bind(target):value;}});
  Q.controller=createWorkspaceController({account,repository:repo,coordinator,online:()=>!Q.offline, scheduler:{setTimeout:()=>0,clearTimeout(){},random:()=>.5},transportFactory:()=>{
   const raw=account.workspaceTransport();return{...raw,subscribe:()=>()=>{},commit:async op=>{Q.attempts.push(op.operationId);const ack=await raw.commit(op);if(Q.holdAck){Q.holdAck=false;Q.ackHeld=true;await new Promise(resolve=>Q.releaseAck=resolve);}if(Q.lostAck){Q.lostAck=false;throw Object.assign(Error('Synthetic response lost after server commit'),{code:'unavailable'});}if(Q.abortAck){Q.abortAck=false;Q.ackArmed=true;}return ack;}};
  }});
  Q.transfers=createTransfers({account,repository:session.repository,coordinator});Q.close=()=>{Q.controller.stop();Q.transfers.stop();session.release();};addEventListener('pagehide',Q.close,{once:true});
 });
 await page.waitForFunction(()=>Q.session.writable);
}
async function sync(page){return page.evaluate(async()=>{await Q.controller.syncNow();await Q.session.refresh();return Q.controller.status();});}
const snapshot=page=>page.evaluate(()=>Q.session.repository.read());
async function readGuestSnapshot() {
 const {readState} = await import('/lib/storage.js');
 return JSON.stringify(await readState());
}
async function edit(page,field,value){await page.evaluate(async({field,value})=>{const form=Q.session.captureForm(),next=Q.session.view();next.flights[0][field]=value;await Q.session.saveView({...form,next,confirmActualReplacement:true});},{field,value});}
(async()=>{
 const {createServer}=await import(pathToFileURL(path.join(root,'server.js'))),{readFirebaseConfig}=await import(pathToFileURL(path.join(root,'lib/firebase-auth.js'))),fixture=await import(pathToFileURL(path.join(root,'tests/fixtures/workspace.js')));
 const config=readFirebaseConfig({ATPL_ACCOUNTS_ENABLED:'true',ATPL_APP_ORIGIN:'http://127.0.0.1:0',FIREBASE_PROJECT_ID:'demo-atpl-sync',FIREBASE_API_KEY:'demo-api-key',FIREBASE_APP_ID:'1:123:web:demo',ATPL_USE_EMULATORS:'true',AVILOG_WORKSPACE_SYNC_ENABLED:'true',AVILOG_EVIDENCE_SYNC_ENABLED:'true',FIREBASE_STORAGE_BUCKET:'demo-atpl-sync.firebasestorage.app'});
 const server=createServer({firebaseConfig:config});let unavailable=new Set(),blocked=0;const handler=server.listeners('request')[0];server.removeAllListeners('request');server.on('request',(req,res)=>{const id=/qa-device=([^;]+)/.exec(req.headers.cookie||'')?.[1];if(unavailable.has(id)){blocked++;req.socket.destroy();return;}handler(req,res);});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;config.appOrigin=origin;config.authDomain=new URL(origin).host;
 const catalog=JSON.parse(fs.readFileSync(path.join(root,'public/atpl/catalog.json'))),providerAborts=[],networkFailures=[],providerOffline=new Set();
 const report={at:new Date().toISOString(),commit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),realGoogleOAuth:false,physicalIPad:false,sourceQuestionCount:catalog.banks.reduce((n,b)=>n+b.count,0),sourceSHA256:catalog.sourceSHA256,engineSHA256:catalog.engineSHA256,browsers:{},failures:[]};assert.equal(report.sourceQuestionCount,6426);
 async function offline(context,page,on,id,name){await page.evaluate(on=>Q.offline=on,on);if(name==='chromium'){await context.setOffline(on);return;}if(on){unavailable.add(id);providerOffline.add(id);for(const port of[9099,8080,9199]){const url='http://127.0.0.1:'+port+'/qa-offline-probe',rejected=await page.evaluate(async url=>{try{await fetch(url);return false;}catch{return true;}},url);assert.equal(rejected,true);assert.ok(providerAborts.some(item=>item.id===id&&item.url===url),'Each provider must really be blocked');}}else{unavailable.delete(id);providerOffline.delete(id);}}

 try{for(const[name,type]of Object.entries({chromium,webkit}).filter(([name])=>!process.env.WORKSPACE_QA_BROWSER||name===process.env.WORKSPACE_QA_BROWSER)){
  const browser=await type.launch({headless:true}),a=await browser.newContext({serviceWorkers:'block'}),a2=await browser.newContext({serviceWorkers:'block'}),b=await browser.newContext({serviceWorkers:'block'}),guest=await browser.newContext({serviceWorkers:'block'}),pa=await a.newPage(),p2=await a2.newPage(),pb=await b.newPage(),pg=await guest.newPage(),errors=[];
  for(const[id,p]of[['a',pa],['a2',p2],['b',pb],['guest',pg]]){p.on('pageerror',error=>errors.push({id,at:Date.now(),message:error.message}));p.on('requestfailed',request=>networkFailures.push({id,at:Date.now(),url:request.url(),error:request.failure()?.errorText}));}
  for(const[id,context]of[['a',a],['a2',a2],['b',b],['guest',guest]]){await context.addCookies([{name:'qa-device',value:id,url:origin}]);for(const port of[9099,8080,9199])await context.route('http://127.0.0.1:'+port+'/**',route=>{if(providerOffline.has(id)){providerAborts.push({id,at:Date.now(),url:route.request().url()});return route.abort();}return route.continue();});}
  try{
   const uiRaces=await require('./workspace-ui-races.cjs')({browser,origin,name,login});if(process.env.WORKSPACE_QA_UI_RACES_ONLY==='1'){report.browsers[name]={phase:'ui-races-only',uiRaces};continue;}
   const uid=await login(pa,origin,name+'-workspace-alice@example.test');assert.equal(await login(p2,origin,name+'-workspace-alice@example.test'),uid);const bob=await login(pb,origin,name+'-workspace-bob@example.test');assert.notEqual(bob,uid);
   await pg.goto(origin);
   const guestBaseline = await pg.waitForFunction(readGuestSnapshot);
   const guestBefore = await guestBaseline.jsonValue();
   await guestBaseline.dispose();
   await workspace(pa,origin);await workspace(p2,origin);await workspace(pb,origin);assert.equal((await snapshot(pb)).records.length,0);assert.equal((await sync(pa)).kind,'synced');
   await offline(a,pa,true,'a',name);
   const image=await pa.evaluate(async seed=>{
    const next=Q.session.view(),form=Q.session.captureForm();next.people.push(seed.person.data);next.duties.push(seed.duty.data);next.flights.push({...seed.flight.data,crewIds:['p1'],captainId:'p1',dutyId:'d1'});next.settings.name='Synthetic account pilot';next.settings.leadMinutes=37;
    const canvas=document.createElement('canvas');canvas.width=23;canvas.height=19;canvas.getContext('2d').fillRect(0,0,23,19);const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));await Q.session.saveView({...form,next,evidenceFile:{id:'f1',file:blob}});const state=await Q.session.repository.read();return state.records.find(r=>r.kind==='flight').evidence;
   },{person:fixture.personRecord(),duty:fixture.dutyRecord(),flight:fixture.flightRecord({revision:0})});
   assert.equal((await sync(pa)).kind,'offline');assert.equal((await snapshot(pa)).records.length,5);
   // Close/reopen the production Session with native IDB while still offline.
   await pa.evaluate(async()=>{Q.close();const {openWorkspaceSession}=await import('/workspace/session.js');for(let i=0;i<50;i++){const locks=await navigator.locks.query();if(!locks.held.some(l=>l.name.startsWith('avilog-workspace-v1:')))break;await new Promise(r=>setTimeout(r,10));}Q.session=await openWorkspaceSession({coordinator:Q.coordinator});return Q.session.view();});assert.equal((await snapshot(pa)).records.find(r=>r.kind==='flight').evidence.sha256,image.sha256);
   await offline(a,pa,false,'a',name);await workspace(pa,origin);assert.equal((await sync(pa)).kind,'synced');await pa.evaluate(()=>Q.transfers.pump());assert.equal(await pa.evaluate(()=>Q.transfers.status().kind),'ready');assert.equal((await sync(pa)).kind,'synced');assert.equal((await sync(p2)).kind,'synced');
   const received=(await snapshot(p2)).records.find(r=>r.kind==='flight');assert.equal(received.data.actual.in,'2026-10-09T05:10:00.000Z');assert.equal(received.evidence.sha256,image.sha256);assert.equal(await p2.evaluate(hash=>Q.session.repository.getBlob(hash).then(Boolean),image.sha256),false,'metadata pull must not eagerly download images');
   await p2.evaluate(()=>Q.transfers.downloadAll());assert.equal(await p2.evaluate(()=>Q.transfers.status().kind),'offline-ready');const receivedHash=await p2.evaluate(async hash=>(await import('/workspace/schema.js')).sha256(await(await Q.session.repository.getBlob(hash)).arrayBuffer()),image.sha256);assert.equal(receivedHash,image.sha256);
   assert.equal((await sync(pb)).kind,'synced');assert.equal((await snapshot(pb)).records.length,0);const denied=await pb.evaluate(async({uid,ref})=>{const token=await Q.account.currentUser().getIdToken(),key=encodeURIComponent('users/'+uid+'/evidence/v1/'+ref.sha256),response=await fetch('http://127.0.0.1:9199/v0/b/demo-atpl-sync.firebasestorage.app/o/'+key+'?alt=media',{headers:{Authorization:'Firebase '+token}});return response.status;},{uid,ref:image});assert.equal(denied,403);
   console.log(name+': same Google UID restores metadata and original image; other UID/guest isolated');
   // Concurrent independent fields merge; concurrent Actual keeps a conflict.
   await offline(a,pa,true,'a',name);await offline(a2,p2,true,'a2',name);await edit(pa,'note','phone note');const scheduled={...received.data.scheduled,out:'2026-10-09T04:01:00.000Z'};await edit(p2,'scheduled',scheduled);await offline(a,pa,false,'a',name);assert.equal((await sync(pa)).kind,'synced');await offline(a2,p2,false,'a2',name);assert.equal((await sync(p2)).kind,'synced');await sync(pa);assert.equal((await snapshot(pa)).records.find(r=>r.kind==='flight').data.note,'phone note');assert.equal((await snapshot(pa)).records.find(r=>r.kind==='flight').data.scheduled.out,scheduled.out);
   const actual={...received.data.actual,in:'2026-10-09T05:11:00.000Z'};await offline(a,pa,true,'a',name);await offline(a2,p2,true,'a2',name);await edit(pa,'actual',actual);await edit(p2,'actual',{...actual,in:'2026-10-09T05:12:00.000Z'});await offline(a,pa,false,'a',name);await sync(pa);await offline(a2,p2,false,'a2',name);assert.equal((await sync(p2)).kind,'conflict');assert.ok((await p2.evaluate(()=>Q.session.repository.conflicts())).some(c=>c.groups.includes('actual')));
   // Conflict is durable, then explicitly choose the authoritative remote body.
   await p2.evaluate(async()=>{const c=(await Q.session.repository.conflicts())[0];await Q.session.repository.resolveConflict({conflictId:c.id,changes:[{kind:c.kind,id:c.recordId,base:c.remote,next:c.remote}]});});assert.equal((await sync(p2)).kind,'synced');await sync(pa);
   // Both unknown server reply and real local IDB ack abort retain the immutable
   // operation and any user edit staged after that failure.
   for(const failure of['lostAck','abortAck']){
    await edit(pa,'note',failure+' before');await pa.evaluate(f=>Q[f]=true,failure);assert.equal((await sync(pa)).kind,'error');const pending=await pa.evaluate(()=>Q.session.repository.pending());assert.ok(pending.length);const id=pending[0].operationId;await edit(pa,'note',failure+' tail');if(process.env.WORKSPACE_QA_MUTATE_ACK==='1')await pa.evaluate(()=>Q.controller.stop());assert.equal((await sync(pa)).kind,'synced');assert.equal((await pa.evaluate(()=>Q.session.repository.pending())).length,0);assert.ok((await pa.evaluate(()=>Q.attempts)).filter(x=>x===id).length>=2);await sync(p2);assert.equal((await snapshot(p2)).records.find(r=>r.kind==='flight').data.note,failure+' tail');
   }
   const earlyUnexpected=errors.filter(e=>!(knownProviderAbort(e,providerAborts)||knownProviderCancellation(e,networkFailures)));if(earlyUnexpected.length){fs.writeFileSync(path.join(out,name+'-network-proof.json'),JSON.stringify({errors,providerAborts,networkFailures},null,2));assert.deepEqual(earlyUnexpected,[]);}
   // Backup integrity and UID switch are tested against native persisted bytes.
   await pa.evaluate(async()=>{const form=Q.session.captureForm(),next=Q.session.view();for(let i=0;i<8;i++)next.people.push({id:'backup-crew-'+i,name:'Synthetic backup crew '+i,rank:'FO',note:'x'.repeat(700)});await Q.session.saveView({...form,next});});assert.equal((await sync(pa)).kind,'synced');await sync(p2);
   const backup=await pa.evaluate(async()=>{const m=await import('/workspace/backup.js'),capture=await m.captureBackup({repository:Q.session.repository,token:Q.session.token}),parts=[];try{for await(const part of m.exportBackupParts({capture,loadBlob:hash=>Q.session.repository.getBlob(hash),maxBytes:8000}))parts.push(JSON.parse(part.jsonText));return parts;}finally{await Q.session.repository.unpinBlobs(capture.pinId);}});
   assert.ok(backup.length);const integrity=await p2.evaluate(async parts=>{const m=await import('/workspace/backup.js'),files=parts.map((p,i)=>new File([JSON.stringify(p)],'part-'+i+'.json',{type:'application/json'})),current=await Q.session.repository.read();const complete=await m.previewRestore({parts:files,targetUID:Q.session.uid,current});const bad=structuredClone(parts);bad[0].payload.entries[0].type='corrupt';let rejected=false;try{await m.previewRestore({parts:bad.map((p,i)=>new File([JSON.stringify(p)],'bad-'+i)),targetUID:Q.session.uid,current});}catch{rejected=true;}return{complete:complete.complete,rejected};},backup);assert.equal(integrity.complete,true);assert.equal(integrity.rejected,true);
   assert.ok(backup.length>1,'The fixture must really be multipart');const missing=await p2.evaluate(async parts=>{const m=await import('/workspace/backup.js'),files=parts.slice(0,1).map((p,i)=>new File([JSON.stringify(p)],'part-'+i));return(await m.previewRestore({parts:files,targetUID:Q.session.uid,current:await Q.session.repository.read()})).complete;},backup);assert.equal(missing,false);for(let i=0;i<backup.length;i++)fs.writeFileSync(path.join(out,name+'-backup-part-'+i+'.json'),JSON.stringify(backup[i]));
   const asyncRaces=await require('./workspace-async-races.cjs')(pa);
   // Restore the same real Auth identity before the separate scale phase.
   console.log(name+': restore login after async guards');await login(pa,origin,name+'-workspace-alice@example.test');await workspace(pa,origin);assert.equal((await sync(pa)).kind,'synced');console.log(name+': scale seed starts');
   const scale=await require('./workspace-scale.cjs')(uid),pullStarted=Date.now();assert.equal((await sync(pa)).kind,'synced');scale.browserPullAndIDBMilliseconds=Date.now()-pullStarted;assert.equal((await snapshot(pa)).records.filter(r=>r.kind==='flight').length,10000);
   await pa.evaluate(async()=>{await Q.session.archive('duty','scale-duty-a');const form=Q.session.captureForm(),next=Q.session.view();next.flights.find(f=>f.id==='scale-0').dutyId='scale-duty-b';await Q.session.saveView({...form,next});const id=Q.session.view().trash.find(t=>t.kind==='duty').id;await Q.session.restore(id);});
   const backlinks=await pa.evaluate(()=>{const view=Q.session.view();return{reassigned:view.flights.find(f=>f.id==='scale-0').dutyId,original:view.flights.filter(f=>f.dutyId==='scale-duty-a').length};});assert.equal(backlinks.reassigned,'scale-duty-b');assert.equal(backlinks.original,9999);assert.equal((await sync(pa)).kind,'synced');
   assert.equal(await pg.evaluate(readGuestSnapshot),guestBefore);const diagnostics=errors.filter(e=>(knownProviderAbort(e,providerAborts)||knownProviderCancellation(e,networkFailures))),unexpected=errors.filter(e=>!(knownProviderAbort(e,providerAborts)||knownProviderCancellation(e,networkFailures)));assert.deepEqual(unexpected,[]);
   await pa.screenshot({path:path.join(out,name+'-session.png')});report.browsers[name]={version:browser.version(),sameUID:true,differentUID:true,serviceWorkerMode:'disabled for controlled provider cuts; native cold-start verified separately',offlineMode:name==='chromium'?'context offline':'origin refusal plus preinstalled Auth/Firestore/Storage cuts, each probed',originalImageHash:image.sha256,independentFields:true,actualConflict:true,lostReplyAndIDBAbort:true,backupIntegrity:true,guestPreserved:true,uiRaces,asyncRaces,scale,verifiedProviderAbortDiagnostics:diagnostics.length,errors:unexpected};console.log(name+': offline reopen, field merge/conflict, lost receipt + native ack abort, backup integrity and 10,000-flight archive/reassign passed',JSON.stringify(scale));
  }catch(error){await pa.screenshot({path:path.join(out,name+'-failure.png')}).catch(()=>{});report.failures.push({browser:name,error:error.message,errors});throw error;}
  finally{unavailable.clear();await Promise.all([a.close(),a2.close(),b.close(),guest.close()]);await browser.close();}
 }}finally{report.blockedOriginRequests=blocked;fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
