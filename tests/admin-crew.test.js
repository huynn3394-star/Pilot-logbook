import test from 'node:test';import assert from 'node:assert/strict';
import {planCrewCodeTransfer,createCrewTransfer,validateCrewTransferInput,createCrewTransferBackend} from '../lib/admin-crew.js';
const record=(id,name,note='',archived=false)=>({schemaVersion:1,kind:'person',id,revision:1,archived,data:{id,name,rank:'FO',note}});
test('admin transfer copies only code, preserves destination note, skips duplicates and archived records',()=>{
 const src=[record('a','Pilot A','Crew Code: 00123\nPhone: 0900000000\nEmail: a@example.test\nprivate'),record('b','Pilot B','Crew Code: 00999'),record('c','Pilot C','Crew Code: 00555'),record('d','Pilot D','Crew Code: 00001')];
 const dst=[record('existing','Pilot A','keep note'),record('other','Other','Crew Code: 00999'),record('archive','Pilot C','',true)];
 const p=planCrewCodeTransfer(src,dst,'target');
 assert.deepEqual(p.count,{added:1,updated:1,skipped:0,conflicts:2});
 assert.equal(p.changes[0].data.note,'keep note\nCrew Code: 00123');
 assert.equal(p.changes[1].data.note,'Crew Code: 00001');
 assert(!JSON.stringify(p.changes).includes('a@example.test'));
});
test('only source account can supply data; commit needs exact preview and audits before each destination write',async()=>{
 let writes=0,events=[],version=1;
 const snapshot=async uid=>({records:uid==='source'?[record('x','Pilot X','Crew Code: 00123')]:[],revision:version,updateTime:String(version)});
 const backend={snapshot,lookup:async()=> 'target',commit:async(uid,s,changes)=>{assert.equal(uid,'target');assert.equal(changes.length,1);assert.equal(events.at(-1),'start');writes++;}};
 const audit={start:()=>{events.push('start');return 'id';},finish:(id,status)=>events.push(status)};
 const transfer=createCrewTransfer({backend,audit}),account={uid:'source',email:'source@example.test'},body={targets:['target@example.test']};
 const p=await transfer(account,body);assert.equal(writes,0);version++;
 await assert.rejects(transfer(account,{...body,confirmation:p.confirmation}),/Xem trước lại/);
 const q=await transfer(account,body);await transfer(account,{...body,confirmation:q.confirmation});assert.equal(writes,1);assert.deepEqual(events,['start','success']);
 assert.throws(()=>validateCrewTransferInput({...body,source:'someone'},account.email));
 assert.throws(()=>validateCrewTransferInput({targets:[account.email]},account.email));
});

test('dedicated account reader has no Crew write methods, uses auth-only scope and paginates',async()=>{
 const {generateKeyPairSync}=await import('node:crypto');
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});
 let calls=0,time=Date.now();
 const fetchImpl=async(url,options)=>{
  if(url==='https://oauth2.googleapis.com/token'){
   const assertion=options.body.get('assertion'),claims=JSON.parse(Buffer.from(assertion.split('.')[1],'base64url'));
   assert.equal(claims.scope,'https://www.googleapis.com/auth/identitytoolkit');
   return Response.json({access_token:'fixture',expires_in:3600});
  }
  const u=new URL(url);assert.equal(u.hostname,'identitytoolkit.googleapis.com');
  assert.match(u.pathname,/accounts:batchGet$/);assert.equal(options.method,'GET');
  calls++;
  return Response.json(calls===1?{users:[{localId:'a',email:'a@example.test',createdAt:'10'}],nextPageToken:'next'}:{users:[{localId:'b',email:'b@example.test',createdAt:'20'}]});
 };
 const reader=createCrewTransferBackend({projectId:'demo-admin',credential:{type:'service_account',project_id:'demo-admin',client_email:'reader@example.test',private_key:privateKey},fetchImpl,now:()=>time,accountListOnly:true});
 assert.deepEqual(Object.keys(reader),['listAccounts','getAccountListAt']);
 assert.deepEqual((await reader.listAccounts()).map(a=>a.uid),['a','b']);
 assert.equal(calls,2);await reader.listAccounts();assert.equal(calls,2);assert.equal(reader.getAccountListAt(),time);time+=5001;await reader.listAccounts({force:true});assert.equal(calls,3);time+=30001;await reader.listAccounts();assert.equal(calls,4);
});
