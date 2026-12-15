import test from 'node:test';
import assert from 'node:assert/strict';
import {readA320Scan} from '../public/lib/a320-scan.js';
import {parseAircraft} from '../public/lib/parsers.js';
const sample='AOC FLT LOG 1/5\nFLT ID/DATE DEPT/DEST\nVN0112/15 VVTS/VVDN\nTIME FOB(KLB)\nOUT 00:58 021.0\nOFF 01:13 020.8\nON 02:08 013.6\nIN 02:15 013.7\nFLIGHT 00:55\nBLOCK 01:17\n*PRINT END\n<RETURN 02:28';
test('A321 second layout reads time column and day of month, not FOB or RETURN',()=>{
 const s=readA320Scan(sample);
 assert.equal(s.fltLogPage,true);assert.equal(s.statusPage,false);assert.equal(s.screenDay,15);assert.equal(s.screenDate,null);
 assert.deepEqual(s.clocks,{out:'00:58',off:'01:13',on:'02:08',in:'02:15'});
 assert.equal(s.verified,2);assert.equal(s.mismatch,0);
 assert.equal(readA320Scan(sample.replace('OUT 00:58 021.0','OUT 021.0')).clocks.out,undefined);
 assert.equal(readA320Scan(sample.replace('ON 02:08','ON 02:09')).mismatch,1);
});
test('day-only source must match chosen UTC date and never infer month',()=>{
 assert.throws(()=>parseAircraft(sample,'A320','2026-12-14'),/FLT ID\/DATE/);
 const f=parseAircraft(sample,'A320','2026-12-15');assert.equal(f.confirmed,false);assert.equal(f.date,'2026-12-15');
});
