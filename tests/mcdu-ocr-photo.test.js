import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readA320Scan} from '../public/lib/a320-scan.js';
import {findMCDUScreen} from '../public/lib/scan-screen.js';
test('status header OCR variants and suffix 2 are recognized without changing digits',()=>{
 const s=readA320Scan('AQC 000 STATUS 1/3\nFLIGHT ID ORIG/DEST\nVN0112 VVTS/VVDN\nRETURN UTC DATE\n----Z 0220 14DEC26\nOUT OFF\n01032 01132\nIN ON\n02172 02122\nBLOCK FLIGHT\n0114 0059');
 assert.equal(s.statusPage,true);assert.equal(s.verified,2);
 assert.deepEqual(s.clocks,{out:'01:03',off:'01:13',on:'02:12',in:'02:17'});
});
test('isolated field OCR errors cannot pass duration crosschecks',()=>{
 const s=readA320Scan('AOC OOOI STATUS\nVN0112 VVTS/VVDN\n14DEC26\nOUT 0103\nOFF 0113\nIN 0217\nON O232\nBLOCK 0114\nFLIGHT 0853');
 assert.equal(s.verified,1);assert.equal(s.mismatch,1);
});
test('dark glass with green glyphs is preferred to keypad and chassis',()=>{
 const width=400,height=500,pixels=new Uint8ClampedArray(width*height*4);
 const paint=(x0,y0,x1,y1,r,g,b)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*width+x)*4;pixels[i]=r;pixels[i+1]=g;pixels[i+2]=b;pixels[i+3]=255;}};
 paint(0,0,width,height,135,135,135);paint(35,70,365,460,90,90,90);paint(80,115,320,345,22,30,24);
 for(let y=140;y<320;y+=20){for(let x=100;x<298;x+=13)paint(x,y,x+5,y+9,82,235,91);}
 for(let y=355;y<445;y+=20){for(let x=60;x<350;x+=29)paint(x,y,x+23,y+13,20,20,20);}
 const rect=findMCDUScreen(pixels,width,height);
 assert(rect&&rect.x>.15&&rect.y>.18&&rect.y+rect.height<.73);
});
