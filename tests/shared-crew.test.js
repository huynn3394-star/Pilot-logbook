import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {createSharedCrewStore,validateSharedCrew} from '../lib/shared-crew.js';
test('shared directory has one owner, verified UID grants, and immediate server revocation',()=>{
 const db=new DatabaseSync(':memory:'),s=createSharedCrewStore(db,{persistent:true}),owner={uid:'owner',email:'owner@example.test'},user={uid:'u1',email:'user@example.test'},other={uid:'u2',email:'user@example.test'};
 s.publish(owner,[{name:'Nguyễn Văn A',rank:'FO',crewCode:'00123'}]);assert.throws(()=>s.search(user),/chưa được/);s.grant(owner,user.email,true);
 assert.equal(s.search(user,'nguyen van').rows[0].crewCode,'00123');assert.throws(()=>s.search(other),/chưa được/);assert.throws(()=>s.publish(other,[{name:'B',rank:'FO',crewCode:'2'}]),/Chỉ tài khoản/);
 s.grant(owner,user.email,false);assert.throws(()=>s.search(user),/chưa được/);db.close();
});
test('rank counts verified interactions once and excludes private fields',()=>{
 const db=new DatabaseSync(':memory:'),s=createSharedCrewStore(db),a={uid:'a',email:'a@example.test'},b={uid:'b',email:'b@example.test'};
 s.observe(a,{eventId:'one',interaction:true});s.observe(a,{eventId:'one',interaction:true});s.observe(b,{eventId:'two',interaction:false});s.observe(a,{eventId:'three',interaction:true});
 assert.deepEqual(s.list().map(r=>[r.uid,r.interactions]),[['a',2],['b',0]]);assert.throws(()=>s.publish(a,[{name:'A',rank:'FO',crewCode:'1'}]),/bền vững/);
 assert.throws(()=>validateSharedCrew([{name:'A',rank:'FO',crewCode:'1',phone:'123'}]));db.close();
});
