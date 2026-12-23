import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStagingEnv} from '../lib/qa-staging.mjs';
import {readFirebaseConfig} from '../lib/firebase-auth.js';

const live={PORT:'3100',ATPL_ACCOUNTS_ENABLED:'true',ATPL_APP_ORIGIN:'https://avilog.up.railway.app',
 FIREBASE_PROJECT_ID:'avilog-live-test',FIREBASE_API_KEY:'live-key-sentinel',FIREBASE_APP_ID:'live-app-sentinel',
 FIREBASE_STORAGE_BUCKET:'avilog-live-test.firebasestorage.app',AVILOG_ADMIN_ENABLED:'true',
 AVILOG_ADMIN_EMAILS:'live-admin@example.test',AVILOG_WORKSPACE_SYNC_ENABLED:'true',
 AVILOG_EVIDENCE_SYNC_ENABLED:'true',MET_OFFICE_PASSWORD:'live-secret-sentinel',DATABASE_URL:'live-db-sentinel'};
const qa={AVILOG_QA_ENABLE:'true',AVILOG_QA_ORIGIN:'https://staging.example.test',
 AVILOG_QA_FIREBASE_PROJECT_ID:'avilog-qa-example',AVILOG_QA_FIREBASE_API_KEY:'qa-key',
 AVILOG_QA_FIREBASE_APP_ID:'qa-app'};

test('QA staging defaults to guest and drops all inherited live credentials',()=>{
 const safe=buildStagingEnv(live);
 assert.equal(safe.PORT,'3100');
 assert.deepEqual(readFirebaseConfig(safe),{enabled:false});
 assert.equal(safe.AVILOG_ADMIN_ENABLED,'false');
 assert.equal(safe.AVILOG_WORKSPACE_SYNC_ENABLED,'false');
 assert.equal(safe.AVILOG_EVIDENCE_SYNC_ENABLED,'false');
 for(const key of ['FIREBASE_PROJECT_ID','FIREBASE_API_KEY','FIREBASE_APP_ID','FIREBASE_STORAGE_BUCKET',
 'AVILOG_ADMIN_EMAILS','MET_OFFICE_PASSWORD','DATABASE_URL','ATPL_APP_ORIGIN']) assert.equal(key in safe,false,key);
});

test('QA staging enables only separately supplied test Firebase configuration',()=>{
 const safe=buildStagingEnv({...live,...qa,AVILOG_QA_V14:'true'});
 const config=readFirebaseConfig(safe);
 assert.equal(config.enabled,true);
 assert.equal(config.projectId,qa.AVILOG_QA_FIREBASE_PROJECT_ID);
 assert.equal(config.apiKey,'qa-key');
 assert.equal(config.appId,'qa-app');
 assert.equal(config.appOrigin,qa.AVILOG_QA_ORIGIN);
 assert.equal(config.storageBucket,'avilog-qa-example.firebasestorage.app');
 assert.equal(config.workspaceSyncEnabled,true);
 assert.equal(config.evidenceSyncEnabled,true);
 assert.equal(config.logbookV14Enabled,true);
 assert.equal(config.emulators,undefined);
 assert.equal(safe.AVILOG_ADMIN_ENABLED,'false');
 assert.equal(safe.MET_OFFICE_PASSWORD,undefined);
});

test('QA staging refuses production origin, project reuse, incomplete keys, and invalid port',()=>{
 for(const patch of [
  {AVILOG_QA_ORIGIN:'https://avilog.up.railway.app'},
  {ATPL_APP_ORIGIN:'https://staging.example.test'},
  {AVILOG_QA_ORIGIN:'http://staging.example.test'},
  {AVILOG_QA_ORIGIN:'https://staging.example.test/path'},
  {AVILOG_QA_FIREBASE_PROJECT_ID:'avilog-live-test'},
  {FIREBASE_PROJECT_ID:'avilog-qa-example'},
  {AVILOG_QA_FIREBASE_API_KEY:''},
  {AVILOG_QA_FIREBASE_APP_ID:''},
  {PORT:'0'}
 ]) assert.throws(()=>buildStagingEnv({...live,...qa,...patch}));
});
