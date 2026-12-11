import test from 'node:test';import assert from 'node:assert/strict';import {csvRows,buildAirportIndex,AirportReviewService} from '../lib/airport-review.js';
test('CSV quotes, escaped quotes and CRLF',()=>assert.deepEqual(csvRows('id,name\r\n1,"A, ""B"""\r\n'),[{id:'1',name:'A, "B"'}]));
test('airport matching, missing values and closed runways',()=>{const i=buildAirportIndex([{id:'1',icao_code:'TEST',name:'Example',elevation_ft:'0'}],[{airport_ref:'1',closed:'0',le_ident:'01',he_ident:'19',length_ft:'10000',width_ft:''},{airport_ref:'1',closed:'1'}],[{airport_ref:'1',type:'TWR',frequency_mhz:'118.1'}]);const a=i.get('TEST');assert.equal(a.elevationFt,0);assert.equal(a.runways.length,1);assert.equal(a.runways[0].widthFt,null);assert.equal(a.frequencies[0].mhz,118.1);});
test('invalid station rejected before fetch',async()=>{const s=new AirportReviewService({fetchImpl:()=>{throw Error('unexpected fetch')}});await assert.rejects(s.get('X'),{status:400});});

import {runwayGraphic} from '../public/workspace/airport-review.js';
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
test('runway schematic shows designators, converted dimensions, and escaped labels',()=>{
 const html=runwayGraphic({ends:'07L/25R',lengthFt:12467,widthFt:148,surface:'ASPH'},escape);
 assert.match(html,/<svg\b/);assert.match(html,/>07L<\/text>/);assert.match(html,/>25R<\/text>/);assert.match(html,/>3800 m<\/text>/);assert.match(html,/>45 m · ASPH<\/figcaption>/);
 const missing=runwayGraphic({leIdent:'',heIdent:'25',ends:'25',lengthFt:null,surface:'<script>'},escape);
 assert.match(missing,/>—<\/text>/);assert.match(missing,/>25<\/text>/);assert(!missing.includes('<script>'));
});
