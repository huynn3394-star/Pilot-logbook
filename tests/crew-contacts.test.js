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
