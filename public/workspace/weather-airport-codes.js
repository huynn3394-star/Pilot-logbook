import {mapAirports} from '../ui/airport-map-data.js';
import {icaoFor} from '../lib/parsers.js';
// Canonical ICAO remains the only storage, network and report identifier.
let index;
function codes(){if(index)return index;index=new Map();for(const [icao,data] of Object.entries(mapAirports)){const iata=data?.[2];if(!/^[A-Z]{4}$/.test(icao)||!/^[A-Z]{3}$/.test(iata||''))continue;if(!index.has(iata))index.set(iata,icao);else if(index.get(iata)!==icao)index.set(iata,null);}return index;}
export function weatherICAO(value){const code=String(value??'').trim().toUpperCase();if(!/^[A-Z]{3}$/.test(code))return code;const known=icaoFor(code);if(/^[A-Z]{4}$/.test(known))return known;return codes().get(code)||code;}
export function weatherIATA(icao){const iata=Object.hasOwn(mapAirports,icao)?mapAirports[icao]?.[2]:null;return /^[A-Z]{3}$/.test(iata||'')&&weatherICAO(iata)===icao?iata:null;}
export function weatherAirportLabel(icao,mode='icao'){return mode==='iata'?weatherIATA(icao)||icao:icao;}
export function readWeatherCodeMode(scope,storage=globalThis.localStorage){try{return storage.getItem('avilog-weather-code-mode-v1:'+scope)==='iata'?'iata':'icao';}catch{return 'icao';}}
export function saveWeatherCodeMode(scope,mode,storage=globalThis.localStorage){try{storage.setItem('avilog-weather-code-mode-v1:'+scope,mode==='iata'?'iata':'icao');return true;}catch{return false;}}
