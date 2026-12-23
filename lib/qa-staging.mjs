// Staging branch only. Do not merge this launcher into the production startup.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readFirebaseConfig} from './firebase-auth.js';

export function buildStagingEnv(input={}) {
  const port=Number(input.PORT||3000);
  if(!Number.isInteger(port)||port<1||port>65535) throw Error('Invalid staging port');
  // Deliberately do not inherit Firebase, admin, provider, or database configuration.
  const safe={PORT:String(port),NODE_ENV:'production',TZ:'UTC',
    ATPL_ACCOUNTS_ENABLED:'false',ATPL_USE_EMULATORS:'false',
    AVILOG_WORKSPACE_SYNC_ENABLED:'false',AVILOG_EVIDENCE_SYNC_ENABLED:'false',
    AVILOG_LOGBOOK_V14_ENABLED:'false',AVILOG_ADMIN_ENABLED:'false',
    AVILOG_ADMIN_MEMORY_ONLY:'true'};
  if(input.AVILOG_QA_ENABLE!=='true') return safe;
  const project=input.AVILOG_QA_FIREBASE_PROJECT_ID||'';
  if(!/^avilog-qa-[a-z0-9-]{3,19}[a-z0-9]$/.test(project)||project===input.FIREBASE_PROJECT_ID)
    throw Error('Dedicated staging Firebase project required (avilog-qa-...)');
  let origin;try{origin=new URL(input.AVILOG_QA_ORIGIN);}catch{throw Error('Staging HTTPS origin required');}
  if(origin.protocol!=='https:'||origin.origin!==input.AVILOG_QA_ORIGIN||
     origin.hostname==='avilog.up.railway.app'||origin.origin===input.ATPL_APP_ORIGIN)
    throw Error('Staging origin must be distinct from the serving app');
  Object.assign(safe,{
    ATPL_ACCOUNTS_ENABLED:'true',ATPL_APP_ORIGIN:origin.origin,
    FIREBASE_PROJECT_ID:project,FIREBASE_API_KEY:input.AVILOG_QA_FIREBASE_API_KEY||'',
    FIREBASE_APP_ID:input.AVILOG_QA_FIREBASE_APP_ID||'',
    FIREBASE_STORAGE_BUCKET:project+'.firebasestorage.app',
    AVILOG_WORKSPACE_SYNC_ENABLED:'true',AVILOG_EVIDENCE_SYNC_ENABLED:'true',
    AVILOG_LOGBOOK_V14_ENABLED:input.AVILOG_QA_V14==='true'?'true':'false'});
  readFirebaseConfig(safe); // Fail before opening a port if incomplete or malformed.
  return safe;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const safe=buildStagingEnv(process.env);
  for(const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env,safe);
  const {createServer}=await import('../server.js');
  createServer().listen(Number(safe.PORT),'0.0.0.0',()=>{
    console.log('AviLog isolated QA server: '+(safe.ATPL_ACCOUNTS_ENABLED==='true'?'test Firebase':'guest only'));
  });
}
