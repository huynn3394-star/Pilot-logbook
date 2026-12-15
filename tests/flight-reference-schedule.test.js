import test from 'node:test';
import assert from 'node:assert/strict';
import {lookupFlights,referenceSchedule} from '../public/lib/flight-assist.js';
const previous={id:'x',flightNo:'HVN112',confirmed:true,dep:'SGN',dest:'DAD',date:'2026-12-14',scheduled:{out:'2026-12-14T23:10:00.000Z',in:'2026-12-15T00:30:00.000Z'},actual:{out:'2026-12-14T23:20:00.000Z'}};
test('historical schedule is rebased including overnight arrival without copying Actual',()=>{
 const reference=lookupFlights([previous],{flightNo:'HVN112',date:'2026-12-16'}).routes[0];
 assert.deepEqual(reference.scheduled,{out:'2026-12-16T23:10:00.000Z',in:'2026-12-17T00:30:00.000Z'});
 assert.equal(reference.actual,undefined);
 assert.deepEqual(referenceSchedule({...previous,scheduled:{}},'2026-12-16'),{});
 assert.deepEqual(referenceSchedule({...previous,scheduled:{out:'2026-12-14T23:10:00Z',in:'2026-12-14T00:30:00Z'}},'2026-12-16'),{});
});
