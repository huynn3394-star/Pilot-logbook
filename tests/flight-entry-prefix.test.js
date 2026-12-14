import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeEntryPrefixes,readEntryPrefixes,writeEntryPrefixes,completeEntryIdentifier} from '../public/lib/flight-assist.js';
test('prefixes are scoped locally and can be cleared',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 writeEntryPrefixes(storage,'uid:a',{flight:'hvn',registration:'vn-a'});
 assert.deepEqual(readEntryPrefixes(storage,'uid:a'),{flight:'HVN',registration:'VN-A'});
 assert.deepEqual(readEntryPrefixes(storage,'uid:b'),{flight:'',registration:''});
 writeEntryPrefixes(storage,'uid:a',{});assert.deepEqual(readEntryPrefixes(storage,'uid:a'),{flight:'',registration:''});
 assert.throws(()=>normalizeEntryPrefixes({flight:'123'}));assert.throws(()=>normalizeEntryPrefixes({registration:'<script>'}));
});
test('numeric-only input is completed without modifying full identifiers',()=>{
 assert.equal(completeEntryIdentifier('123','HVN'),'HVN123');
 assert.equal(completeEntryIdentifier('321','VN-A',{optional:true}),'VN-A321');
 assert.equal(completeEntryIdentifier('VN-A','VN-A',{optional:true}),'');
 assert.equal(completeEntryIdentifier('','VN-A',{optional:true}),'');
 assert.equal(completeEntryIdentifier('VJ123','HVN'),'VJ123');
 assert.equal(completeEntryIdentifier('9V-SMA','VN-A'),'9V-SMA');
});
