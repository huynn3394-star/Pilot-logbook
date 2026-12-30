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

test('account dates are not overwritten by a restarted process and authoritative grant excludes snapshot accounts',async()=>{
 const config={owner:{stringValue:'owner'},accounts:{stringValue:JSON.stringify([{uid:'a',email:'a@example.org',first_seen:10,last_seen:500}])}};
 const mock=async(url)=>{assert.equal(url.pathname.split('/').at(-1),'config');return Response.json({fields:config});};
 const req={headers:{authorization:'Bearer owner'}};
 const fallback=firestoreDirectory(req,mock,[{uid:'a',email:'a@example.org',first_seen:100,last_seen:200,interactions:2}]);
 const [a]=await fallback.registry();assert.equal(a.first_seen,10);assert.equal(a.last_seen,500);
 const live=firestoreDirectory(req,async()=>{throw Error('snapshot must not be read');},[{uid:'b',email:'b@example.org',first_seen:30,last_seen:80}],true);
 assert.deepEqual((await live.registry()).map(x=>x.uid),['b']);
});
