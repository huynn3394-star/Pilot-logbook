import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readA320Scan} from '../public/lib/a320-scan.js';
import {parseAircraft} from '../public/lib/parsers.js';
const status='AOC OOOI STATUS 1/3\nFLIGHT ID ORIG/DEST\nVN0112 VVTS/VVDN\nRETURN UTC DATE\n----Z 0220 14DEC26\nOUT OFF\n0103Z 0113Z\nIN ← ON\n0217Z 0212Z\nBLOCK FLIGHT\n0114 0059\nRETURN TO\n<AOC MENU PRINT*';
test('A321 OOOI status two-column transcription maps each field and verifies durations',()=>{
 const s=readA320Scan(status);
 assert.equal(s.statusPage,true);assert.equal(s.screenDate,'2026-12-14');assert.equal(s.flightNo,'VN0112');
 assert.equal(s.dep,'VVTS');assert.equal(s.dest,'VVDN');
 assert.deepEqual(s.clocks,{out:'01:03',off:'01:13',on:'02:12',in:'02:17'});
 assert.equal(s.verified,2);assert.equal(s.mismatch,0);assert.deepEqual(s.warnings,[]);
 const f=parseAircraft(status,'A320','2026-12-14');
 assert.equal(f.dep,'SGN');assert.equal(f.dest,'DAD');assert.equal(f.confirmed,false);
 assert.equal(f.actual.on,'2026-12-14T02:12:00.000Z');
});
test('do not substitute reported durations for a missing or obscured clock',()=>{
 const s=readA320Scan(status.replace('0103Z 0113Z','01032 911432').replace('0217Z 0212Z','0217Z 9999Z'));
 assert.equal(s.clocks.out,'01:03');assert.equal(s.clocks.off,undefined);
 assert.equal(s.clocks.on,undefined);assert.equal(s.clocks.in,'02:17');
 assert.equal(s.verified,1);
});
test('UTC date on screen is not silently substituted for selected OUT date',()=>{
 const f=parseAircraft(status,'A320','2026-12-13');
 assert.equal(f.date,'2026-12-13');assert.match(f.note,/khác ngày OUT/);
 assert.equal(readA320Scan(status.replace('14DEC26','144DEC26')).screenDate,null);
});
test('old FLT LOG inline times accept Z and preserve existing mapping',()=>{
 const s=readA320Scan('AOC FLT LOG\nVN0506 VVNB/ZGGG\nOUT 0600Z\nOFF 0613Z\nON 0735Z\nIN 0758Z\nBLOCK 0158\nFLIGHT 0122');
 assert.equal(s.statusPage,false);assert.equal(s.clocks.off,'06:13');assert.equal(s.verified,2);
});
