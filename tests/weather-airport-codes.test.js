import {test} from 'node:test';
import assert from 'node:assert/strict';
import {weatherICAO,weatherIATA,weatherAirportLabel,readWeatherCodeMode,saveWeatherCodeMode} from '../public/workspace/weather-airport-codes.js';
import {normalizeAirports} from '../public/workspace/weather-watch.js';
import {renderWeatherStationIdentity} from '../public/workspace/weather-attention.js';
test('IATA display and input never replace ICAO storage',()=>{for(const [iata,icao] of [['DAD','VVDN'],['SGN','VVTS'],['HAN','VVNB'],['HND','RJTT'],['SIN','WSSS']]){assert.equal(weatherICAO(iata.toLowerCase()),icao);assert.equal(weatherIATA(icao),iata);assert.equal(weatherAirportLabel(icao,'iata'),iata);}assert.deepEqual(normalizeAirports(['dad','VVDN','HND']),['VVDN','RJTT']);assert.equal(weatherAirportLabel('ZZZZ','iata'),'ZZZZ');assert.throws(()=>normalizeAirports(['ZZZ']));assert.match(renderWeatherStationIdentity('VVDN',{label:'DAD'}),/<strong>DAD<\/strong><small class="weather-code-secondary">VVDN<\/small>/);});
test('display mode is device scoped and account isolated',()=>{const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};assert.equal(readWeatherCodeMode('a',storage),'icao');assert.equal(saveWeatherCodeMode('a','iata',storage),true);assert.equal(readWeatherCodeMode('a',storage),'iata');assert.equal(readWeatherCodeMode('b',storage),'icao');});
