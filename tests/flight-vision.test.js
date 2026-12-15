import test from 'node:test';
import assert from 'node:assert/strict';
import {visionText,createVisionReader} from '../lib/flight-vision.js';
import {readA320Scan} from '../public/lib/a320-scan.js';
const sample={layout:'flt_log',flightNo:'VN0112',dep:'VVTS',dest:'VVDN',screenDay:15,out:'00:58',off:'01:13',on:'02:08',in:'02:15',flight:'00:55',block:'01:17'};
test('vision results use same parser for both A321 layouts',()=>{
 const a=readA320Scan(visionText(sample).text),b=readA320Scan(visionText({...sample,layout:'status',screenDate:'2026-12-15'}).text);
 assert.equal(a.verified,2);assert.equal(a.screenDay,15);assert.equal(b.verified,2);assert.equal(b.screenDate,'2026-12-15');
 const partial=readA320Scan(visionText({...sample,out:null,off:'95:13'}).text);
 assert.equal(partial.clocks.out,undefined);assert.equal(partial.clocks.off,undefined);
 assert.throws(()=>visionText({...sample,layout:'unknown'}));
});
test('key absent or malformed input never calls provider',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;throw Error('unexpected')};
 await assert.rejects(createVisionReader({apiKey:'',fetchImpl}).read({}),{status:503});
 await assert.rejects(createVisionReader({apiKey:'test',fetchImpl}).read({image:'https://example.com'}),{status:400});
 assert.equal(calls,0);
});
test('provider called only within local request budget, with JSON mode',async()=>{
 let calls=0;const reader=createVisionReader({apiKey:'test',now:()=>Date.parse('2026-12-15T02:00:00Z'),fetchImpl:async (url,options)=>{
  calls++;assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');const body=JSON.parse(options.body);assert.equal(body.model,'qwen/qwen3.8-27b');assert.equal(body.response_format.type,'json_object');
  return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(sample)}}]})};
 }});
 const input={image:'data:image/jpeg;base64,/9j/2Q=='};
 assert.equal(readA320Scan((await reader.read(input)).text).verified,2);await reader.read(input);
 await assert.rejects(reader.read(input),{status:429});assert.equal(calls,2);
});
