import test from 'node:test';
import assert from 'node:assert/strict';
import {firestoreDirectory} from '../lib/firestore-directory.js';
test('Firestore directory uses user authorization, UID grants, conditional writes and ranked accounts',async()=>{
 const docs={config:{owner:{stringValue:'a'},accounts:{stringValue:JSON.stringify([{uid:'a',email:'a@example.org'},{uid:'b',email:'b@example.org'}])}},access:{members:{mapValue:{}}},library:{rows:{stringValue:'[]'},updated:{integerValue:'0'}}};
 const mock=async(url,options)=>{
  const key=url.pathname.split('/').at(-1);
  if(options.headers.Authorization==='Bearer b'&&!(key==='library'&&docs.access.members.mapValue.fields?.b))return {status:403};
  if(options.method==='PATCH'){
   assert.equal(url.searchParams.get('currentDocument.updateTime'),'version');
   docs[key]=JSON.parse(options.body).fields;
  }
  return Response.json({fields:docs[key],updateTime:'version'});
 };
 const as=uid=>firestoreDirectory({headers:{authorization:'Bearer '+uid}},mock,[{uid:'b',interactions:3}]);
 const admin=as('a'),reader=as('b');
 assert.equal((await admin.registry())[0].uid,'b');
 await admin.publish({},[{name:'Đạt',rank:'FO',crewCode:'1254'}]);
 await assert.rejects(reader.search({},'',0),{status:403});
 await admin.grant({},'b@example.org',true);
 assert.equal((await reader.search({},'dat',0)).total,1);
 await admin.grant({},'b@example.org',false);
 await assert.rejects(reader.search({},'',0),{status:403});
});
