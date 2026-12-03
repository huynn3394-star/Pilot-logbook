import {test} from 'node:test';
import assert from 'node:assert/strict';
import {flightEntryOrder} from '../public/lib/form-navigation.js';
import {renderFlightEditor} from '../public/lib/flight-editor.js';
import {renderFilters,defaultFilters} from '../public/ui/navy-v2.js';
test('mobile and desktop entry orders keep OOOI chronological and include each field once',()=>{
 for(const wide of [false,true]){const order=flightEntryOrder(wide);assert.equal(new Set(order).size,order.length);assert.deepEqual(order.filter(n=>/^a_/.test(n)),['a_out','a_off','a_on','a_in']);assert(order.indexOf('picMinutes')<order.indexOf('nightMinutes'));assert(!order.some(n=>n.endsWith('_date')));}
});
test('numeric flight and filter fields advertise native numeric keyboards while identities stay textual',()=>{
 const flight={id:'qa',date:'2026-12-03',flightNo:'VN123',dep:'SGN',dest:'HAN',aircraft:'A321',reg:'VN-A123',actual:{},scheduled:{},role:'PM',picMinutes:0,nightMinutes:0};
 const html=renderFlightEditor(flight),numbers=[...html.matchAll(/<input[^>]*type="number"[^>]*>/g)].map(m=>m[0]);assert(numbers.length>=9);for(const input of numbers)assert.match(input,/inputmode="numeric"/);
 for(const name of ['flightNo','reg','dep','dest']){const input=html.match(new RegExp('<input[^>]*name="'+name+'"[^>]*>'))[0];assert.doesNotMatch(input,/inputmode="numeric"/);}
 for(const input of html.matchAll(/<input[^>]*data-utc-clock[^>]*>/g)){assert.match(input[0],/inputmode="numeric"/);assert.match(input[0],/enterkeyhint="next"/);}
 const filters=renderFilters(defaultFilters(),{flights:[],people:[],month:'2026-12',query:''});for(const input of filters.matchAll(/<input[^>]*type="number"[^>]*>/g))assert.match(input[0],/inputmode="numeric" enterkeyhint="next"/);
});
