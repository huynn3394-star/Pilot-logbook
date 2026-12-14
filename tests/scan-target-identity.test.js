import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scanTargetConflict} from '../public/lib/flight-assist.js';
import {readA320Scan} from '../public/lib/a320-scan.js';
const text='AOC 000I STATUS 1/3\nFLIGHT ID ORIG/DEST\nVNB113 VVDN/VVTS\nRETURN UTC DATE\n----Z 0449 14DEC26\nOUT OFF\n93012 83252\nIN € , ON\n04462 04402\nBLOCK FLIGHT\n0145 0115';
test('damaged flight ID is a candidate, invalid hours remain absent',()=>{
 const s=readA320Scan(text);
 assert.equal(s.flightNo,'VN0113');assert.equal(s.clocks.on,'04:40');assert.equal(s.clocks.in,'04:46');
 assert.equal(s.clocks.out,undefined);assert.equal(s.clocks.off,undefined);assert(s.warnings.length);
});
test('never replace contradictory flight identity with opened flight',()=>{
 const target={flightNo:'HVN112',date:'2026-12-14',dep:'SGN',dest:'DAD'};
 assert.match(scanTargetConflict(target,{flightNo:'VN0113',date:target.date,dep:'VVDN',dest:'VVTS'}),/Số hiệu/);
 assert.match(scanTargetConflict(target,{flightNo:'',date:target.date,dep:'VVDN',dest:'VVTS'}),/Hành trình/);
 assert.equal(scanTargetConflict(target,{flightNo:'VN0112',date:target.date,dep:'VVTS',dest:'VVDN'}),'');
 assert.match(scanTargetConflict(target,{flightNo:'VN0112',date:'2026-12-13'}),/Ngày/);
});
