import test from 'node:test';import assert from 'node:assert/strict';import {normalizeCrewContact,crewContactLinks,readCrewContact,writeCrewContact,crewContactHTML} from '../public/lib/crew-contacts.js';
test('phone and email links validated and normalized',()=>{
 const links=crewContactLinks({phone:'090 000 0000',email:'pilot+test@example.test'});
 assert.equal(links.tel,'tel:0900000000');assert.equal(links.sms,'sms:0900000000');assert.equal(links.zalo,'https://zalo.me/0900000000');assert.equal(links.viber,'viber://chat?number=%2B84900000000');assert.equal(links.email,'mailto:pilot%2Btest@example.test');
 assert.throws(()=>normalizeCrewContact({phone:'javascript:alert(1)'}));assert.throws(()=>normalizeCrewContact({email:'test@example.test?subject=bad'}));
});
test('device-local contacts remain scoped by account and crew ID',()=>{
 const m=new Map(),s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 writeCrewContact(s,'uid:a','p1',{phone:'0900000000'});
 assert.equal(readCrewContact(s,'uid:a','p1').phone,'0900000000');assert.equal(readCrewContact(s,'uid:b','p1').phone,'');assert.equal(readCrewContact(s,'uid:a','p2').phone,'');
 writeCrewContact(s,'uid:a','p1',{});assert.equal(m.size,0);
 assert(crewContactHTML({},'x').includes('Thêm thông tin'));
 assert(crewContactHTML({phone:'0900000000',email:'pilot@example.test'},'x').includes('mailto:pilot@example.test'));
});

import {crewCodeHTML} from '../public/lib/crew-contacts.js';
test('crew code preserves leading zeros and accepts alphanumeric codes independently of phone/email',()=>{
 const m=new Map(),s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 writeCrewContact(s,'uid:a','p1',{crewCode:' 00123 '});assert.equal(readCrewContact(s,'uid:a','p1').crewCode,'00123');
 writeCrewContact(s,'uid:a','p1',{crewCode:'ab-123'});assert.equal(readCrewContact(s,'uid:a','p1').crewCode,'AB-123');
 assert.equal(readCrewContact(s,'uid:b','p1').crewCode,'');assert(crewCodeHTML({crewCode:'AB-123'},'p1').includes('AB-123'));
 assert.throws(()=>normalizeCrewContact({crewCode:'<script>'}));
});

test('international prefix 00 is not mistaken for Vietnamese local phone',()=>{const l=crewContactLinks({phone:'00 44 7700 900123'});assert.equal(l.tel,'tel:+447700900123');assert.equal(l.viber,'viber://chat?number=%2B447700900123');});

import {extractCrewContact,resolveCrewContact,hasCrewContactOverride} from '../public/lib/crew-contacts.js';
test('legacy notes populate separate contact fields, preserving leading zeros and labelled codes',()=>{
 assert.deepEqual(extractCrewContact('Crew Code: 00123 | SĐT: 090 000 0000 | Email: pilot@example.test\nTraining note'),{crewCode:'00123',phone:'090 000 0000',email:'pilot@example.test'});
 assert.deepEqual(extractCrewContact('Phone: +84 900 000 000 Email: pilot@example.test CrewCode: AB-123'),{crewCode:'AB-123',phone:'+84 900 000 000',email:'pilot@example.test'});
 assert.equal(extractCrewContact('0900000000\npilot@example.test').phone,'0900000000');
 assert.equal(extractCrewContact('IDNumber: 123456789\n2026-12-11\n00123').crewCode,'');
});
test('ambiguous note values are not guessed, and saved contact fields have priority',()=>{
 assert.equal(extractCrewContact('Phone: 0900000000\nPhone: 0910000000').phone,'');
 assert.equal(extractCrewContact('Email: a@example.test\nEmail: b@example.test').email,'');
 assert.equal(extractCrewContact('Crew Code: 00123\nCrew Code: 00456').crewCode,'');
 const note='Phone: 0900000000\nCrew Code: 00123\nEmail: a@example.test';
 assert.deepEqual(resolveCrewContact({phone:'0910000000'},note),{phone:'0910000000',email:'a@example.test',crewCode:'00123'});
 assert.deepEqual(resolveCrewContact({},note,{hasStored:true}),{phone:'',email:'',crewCode:''});
 const m=new Map(),s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 writeCrewContact(s,'uid:a','p1',{}, {noteOverride:true});assert.equal(hasCrewContactOverride(s,'uid:a','p1'),true);assert.equal(hasCrewContactOverride(s,'uid:b','p1'),false);
});

import {crewMatchesSearch} from '../public/lib/crew-contacts.js';
test('crew search supports Vietnamese accents, word order, code, phone and email',()=>{
 const p={name:'Nguyễn Văn Đức'},c={crewCode:'00123',phone:'+84 900 000 000',email:'pilot@example.test'};
 for(const q of ['nguyen van duc','Đức','duc nguyen','00123','0900000000','+84 900','pilot@example',''])assert.equal(crewMatchesSearch(p,c,q),true,q);
 assert.equal(crewMatchesSearch(p,c,'tran van'),false);
 assert.equal(crewMatchesSearch(p,c,'9999'),false);
});

import {crewQuickActionsHTML} from '../public/lib/crew-contacts.js';
test('compact directory keeps validated quick links and hides missing contact actions',()=>{
 const html=crewQuickActionsHTML({phone:'0900000000',email:'pilot@example.test'});
 for(const link of ['tel:0900000000','https://zalo.me/0900000000','viber://chat?number=%2B84900000000','mailto:pilot@example.test'])assert(html.includes(link));
 assert(!crewQuickActionsHTML({}).includes('<a '));
});

import {indexCrewFlights,makeCrewSearchIndex,matchesCrewSearchIndex} from '../public/lib/crew-contacts.js';
test('crew flight index preserves order and does not double count duplicate crew references',()=>{
 const a={id:'a',captainId:'p1',foId:'p2',crewIds:['p1','p3']},b={id:'b',foId:'p1'};
 const result=indexCrewFlights([a,b]);assert.deepEqual(result.get('p1'),[a,b]);assert.deepEqual(result.get('p2'),[a]);assert.deepEqual(result.get('p3'),[a]);
});
test('precomputed search retains accent-insensitive matching and phone lookup',()=>{
 const entry=makeCrewSearchIndex({name:'Nguyễn Văn Đức'},{phone:'+84 900 000 000',crewCode:'00123'});
 assert(matchesCrewSearchIndex(entry,'duc nguyen'));assert(matchesCrewSearchIndex(entry,'0900000000'));assert(matchesCrewSearchIndex(entry,'00123'));assert(!matchesCrewSearchIndex(entry,'not found'));
});

import {exportCrewDirectory,parseCrewDirectory,previewCrewDirectory} from '../public/lib/crew-contacts.js';
test('crew directory transfer excludes notes and private contact fields by default',()=>{
 const p={id:'private-id',name:'Pilot Example',rank:'FO',note:'private note'};
 const c=()=>({crewCode:'00123',phone:'0900000000',email:'pilot@example.test'});
 const data=exportCrewDirectory([p],c);
 assert.deepEqual(data.people,[{name:'Pilot Example',rank:'FO',crewCode:'00123'}]);
 assert(!JSON.stringify(data).includes('private'));
 const rows=parseCrewDirectory(data),r=previewCrewDirectory([],rows,()=>({}),()=> 'new-id');
 assert.equal(r.added,1);assert.equal(extractCrewContact(r.people[0].note).crewCode,'00123');
 const existing={...p,note:'Keep this'};
 const merged=previewCrewDirectory([existing],rows,()=>({}),()=> 'unused');
 assert.equal(merged.updated,1);assert.equal(merged.people[0].id,p.id);assert.match(merged.people[0].note,/Keep this/);
 const conflict=previewCrewDirectory([existing],rows,()=>({crewCode:'00999'}),()=> 'unused');
 assert.equal(conflict.conflicts,1);assert.deepEqual(conflict.people,[existing]);
});

import {crewSearchScore,searchSharedCrewRows} from '../public/lib/crew-contacts.js';
test('exact crew code first, leading zeros and separators supported, shared search matches token order',()=>{const rows=[{name:'Trần Văn An',rank:'FO',crewCode:'12001'},{name:'Nguyễn Văn Đức',rank:'Captain',crewCode:'00123'},{name:'Lê Minh An',rank:'FO',crewCode:'AB-123'}];assert.equal(searchSharedCrewRows(rows,'123')[0].crewCode,'00123');assert.equal(searchSharedCrewRows(rows,'ab 123')[0].crewCode,'AB-123');assert.equal(searchSharedCrewRows(rows,'duc nguyen captain')[0].crewCode,'00123');assert.equal(searchSharedCrewRows(rows,'fo an').length,2);assert.equal(crewSearchScore(makeCrewSearchIndex(rows[1],rows[1]),'00123'),1000);});
