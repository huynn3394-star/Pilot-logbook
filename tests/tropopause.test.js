import test from 'node:test';import assert from 'node:assert/strict';import {parseTropopauseCSV,TropopauseService} from '../lib/tropopause.js';import {mapAirports} from '../public/ui/airport-map-data.js';
const now=Date.parse('2026-12-14T00:00:00Z'),p=mapAirports.VVTS;const csv='time,lat,lon,Geopotential_height_tropopause[gpm]\n2026-12-14T00:00:00Z,'+p[1]+','+p[0]+',16500';
test('parse only matching location, valid time and geopotential height',()=>{assert.equal(parseTropopauseCSV(csv,p,now).heightGpm,16500);assert.equal(parseTropopauseCSV(csv,p,now+4*3600000),null);assert.equal(parseTropopauseCSV(csv,[0,0],now),null);assert.equal(parseTropopauseCSV(csv.replace('16500','NaN'),p,now),null);assert.equal(parseTropopauseCSV(csv.replace('[gpm]','[Pa]'),p,now),null);});
test('on-demand shared model cache',async()=>{let calls=0;const service=new TropopauseService({now:()=>now,fetchImpl:async u=>{calls++;assert.match(u,/Geopotential_height_tropopause/);return new Response(csv);}});const [a,b]=await Promise.all([service.get('VVTS'),service.get('VVTS')]);assert.equal(a.heightGpm,16500);assert.equal(a,b);await service.get('VVTS');assert.equal(calls,1);});

test('fallback uses independent GFS mirror when primary fails',async()=>{
 const calls=[];const service=new TropopauseService({now:()=>now,fetchImpl:async url=>{calls.push(url);return url.includes('unidata.ucar.edu')?new Response('',{status:503}):new Response(csv);}});
 const result=await service.get('VVTS');assert.equal(result.heightGpm,16500);assert.match(result.source,/UW THREDDS/);assert.equal(calls.length,2);
});
test('CSV header variants remain strict about physical units and location',()=>{
 const alternate=csv.replace('time,lat,lon,Geopotential_height_tropopause[gpm]','date,latitude (degrees_north),longitude (degrees_east),Geopotential_height_tropopause (gpm)');
 assert.equal(parseTropopauseCSV(alternate,p,now).heightGpm,16500);
 assert.equal(parseTropopauseCSV(alternate.replace('(gpm)','(Pa)'),p,now),null);
});
