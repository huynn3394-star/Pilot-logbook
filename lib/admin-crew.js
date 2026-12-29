import {createHash,createSign} from 'node:crypto';
import {extractCrewContact} from '../public/lib/crew-contacts.js';
import {validateRecord} from '../public/workspace/schema.js';
const fail=(status,message)=>Object.assign(Error(message),{status});
const hash=value=>createHash('sha256').update(value).digest('hex');
const nameKey=value=>String(value??'').normalize('NFC').toLowerCase().trim().replace(/\s+/g,' ');
const uidPattern=/^[A-Za-z0-9:_-]{1,128}$/;
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function validateCrewTransferInput(body,sourceEmail){
 if(!body||Object.keys(body).some(k=>!['targets','confirmation'].includes(k))||!Array.isArray(body.targets)||body.targets.length<1||body.targets.length>5)throw fail(400,'Chọn từ 1 đến 5 tài khoản nhận.');
 const targets=body.targets.map(v=>typeof v==='string'?v.trim().toLowerCase():'');
 if(targets.some(v=>v.length>254||!emailPattern.test(v)||v===sourceEmail.toLowerCase())||new Set(targets).size!==targets.length)throw fail(400,'Email đích không hợp lệ hoặc bị trùng.');
 if(body.confirmation!==undefined&&!/^[a-f0-9]{64}$/.test(body.confirmation))throw fail(400,'Mã xác nhận không hợp lệ.');
 return targets;
}
// Only verified Crew Codes derived from synced Notes. Do not copy source Notes,
// phone numbers, email addresses or any flight/ATPL records.
export function planCrewCodeTransfer(source,target,targetUID){
 const count={added:0,updated:0,skipped:0,conflicts:0},changes=[];
 const sourceRows=source.filter(r=>!r.archived).map(r=>({name:r.data.name,rank:r.data.rank,code:extractCrewContact(r.data.note).crewCode})).filter(r=>r.code);
 const codes=new Map(),names=new Map();
 for(const row of sourceRows){codes.set(row.code,(codes.get(row.code)||0)+1);names.set(nameKey(row.name),(names.get(nameKey(row.name))||0)+1);}
 const records=target.map(r=>({record:r,code:extractCrewContact(r.data.note).crewCode,key:nameKey(r.data.name)}));
 for(const row of sourceRows){
  const key=nameKey(row.name);
  if(codes.get(row.code)>1||names.get(key)>1){count.conflicts++;continue;}
  const byCode=records.filter(r=>r.code===row.code),byName=records.filter(r=>r.key===key);
  if(byCode.length>1||byName.length>1||byCode.some(r=>r.key!==key||r.record.archived)||byName.some(r=>r.record.archived||r.code&&r.code!==row.code)){count.conflicts++;continue;}
  if(byCode.length){count.skipped++;continue;}
  if(byName.length){
   const old=byName[0].record;
   // Do not append a code to a Note with an unresolved or ambiguous old label.
   if(/(?:crew[\s_-]*code|mã[\s_-]*crew|mã[\s_-]*tổ[\s_-]*bay)\s*[:：=\-]/iu.test(old.data.note||'')){count.conflicts++;continue;}
   const note=[old.data.note||'','Crew Code: '+row.code].filter(Boolean).join('\n');
   if(note.length>1000){count.conflicts++;continue;}
   changes.push({...old,data:{...old.data,note}});count.updated++;
  }else{
   const id='shared-crew-'+hash(targetUID+'\0'+row.code).slice(0,40);
   if(records.some(r=>r.record.id===id)){count.conflicts++;continue;}
   changes.push({schemaVersion:1,kind:'person',id,revision:0,archived:false,data:{id,name:row.name,rank:row.rank,note:'Crew Code: '+row.code}});count.added++;
  }
 }
 // Keep each commit atomic, with room for the head write. Larger directories
 // can be transferred in subsequent preview/confirm cycles, without duplicates.
 const batch=changes.slice(0,400);
 return {count,changes:batch,remaining:changes.length-batch.length,sourceCount:sourceRows.length};
}
const str=stringValue=>({stringValue}),int=n=>({integerValue:String(n)});
function encode(v){if(typeof v==='string')return str(v);if(typeof v==='boolean')return {booleanValue:v};if(Number.isSafeInteger(v))return int(v);if(v&&typeof v==='object'&&!Array.isArray(v))return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}};throw Error('Unsupported value');}
function decode(v){if(Object.hasOwn(v,'stringValue'))return v.stringValue;if(Object.hasOwn(v,'booleanValue'))return v.booleanValue;if(Object.hasOwn(v,'integerValue'))return Number(v.integerValue);if(v.mapValue)return fields(v.mapValue.fields);throw Error('Invalid record value');}
const fields=v=>Object.fromEntries(Object.entries(v||{}).map(([k,x])=>[k,decode(x)]));
const encFields=v=>Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]));
export function createCrewTransferBackend({projectId,credential,fetchImpl=fetch,now=Date.now,accountListOnly=false}){
 if(!credential||credential.type!=='service_account'||credential.project_id!==projectId||!emailPattern.test(credential.client_email||'')||typeof credential.private_key!=='string')throw Error('Invalid transfer credential');
 let cached=null,pending=null;
 async function token(){
  if(cached&&cached.expires>now()+60000)return cached.value;
  if(pending)return pending;
  pending=(async()=>{
   const seconds=Math.floor(now()/1000),url='https://oauth2.googleapis.com/token';
   const part=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
   const message=part({alg:'RS256',typ:'JWT'})+'.'+part({iss:credential.client_email,scope:accountListOnly?'https://www.googleapis.com/auth/identitytoolkit':'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit',aud:url,iat:seconds,exp:seconds+3600});
   const assertion=message+'.'+createSign('RSA-SHA256').update(message).sign(credential.private_key,'base64url');
   const r=await fetchImpl(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),redirect:'error',signal:AbortSignal.timeout(12000)});
   if(!r.ok)throw Object.assign(fail(503,'Không xác thực được dịch vụ chuyển Crew.'),{syncCode:'OAUTH_HTTP_'+r.status});
   const data=await r.json();if(typeof data.access_token!=='string'||!Number.isFinite(Number(data.expires_in)))throw fail(503,'Dịch vụ xác thực không hợp lệ.');
   cached={value:data.access_token,expires:now()+Number(data.expires_in)*1000};return cached.value;
  })().finally(()=>{pending=null;});
  return pending;
 }
 async function request(url,{body,allowMissing=false}={}){
  const r=await fetchImpl(url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+await token(),'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(20000)});
  if(allowMissing&&r.status===404)return null;
  if(!r.ok)throw Object.assign(fail(r.status===409||r.status===412||r.status===400?409:503,'Không thể đọc/ghi Crew cloud. Kiểm tra quyền hoặc xem trước lại.'),{syncCode:'FIREBASE_HTTP_'+r.status});
  return r.json();
 }
 const root='projects/'+projectId+'/databases/(default)/documents',base='https://firestore.googleapis.com/v1/'+root;
 const workspace=uid=>{if(!uidPattern.test(uid))throw fail(400,'Tài khoản không hợp lệ.');return '/users/'+encodeURIComponent(uid)+'/workspaces/main';};
 async function lookup(email){
  const data=await request('https://identitytoolkit.googleapis.com/v1/projects/'+projectId+'/accounts:lookup',{body:{email:[email]}});
  const users=(data.users||[]).filter(u=>u.email?.toLowerCase()===email&&u.emailVerified===true&&!u.disabled&&uidPattern.test(u.localId)&&u.providerUserInfo?.some(p=>p.providerId==='google.com'));
  if(users.length!==1)throw fail(404,'Không tìm thấy tài khoản Google đã xác minh: '+email);
  return users[0].localId;
 }
 async function snapshot(uid){
  const path=workspace(uid),before=await request(base+path,{allowMissing:true});
  const rows=await request(base+path+':runQuery',{body:{structuredQuery:{from:[{collectionId:'records'}],where:{fieldFilter:{field:{fieldPath:'kind'},op:'EQUAL',value:str('person')}},limit:10001}}});
  if(!Array.isArray(rows))throw fail(503,'Danh bạ cloud không hợp lệ.');
  const records=rows.filter(x=>x.document).map(x=>{
   const r=fields(x.document.fields);validateRecord(r);
   if(r.kind!=='person'||x.document.name!==root+path+'/records/'+hash('person\0'+r.id))throw fail(409,'Định danh Crew cloud không hợp lệ.');
   return r;
  });
  if(records.length>10000)throw fail(409,'Danh bạ vượt giới hạn chuyển.');
  const after=await request(base+path,{allowMissing:true});
  if(before?.updateTime!==after?.updateTime)throw fail(409,'Danh bạ đang thay đổi. Xem trước lại.');
  const revision=after?Number(after.fields?.revision?.integerValue):0;
  if((after&&(!Number.isSafeInteger(revision)||revision<1||Number(after.fields?.schemaVersion?.integerValue)!==1))||records.some(r=>r.revision<1||r.revision>revision))throw fail(409,'Revision danh bạ không hợp lệ.');
  return {records,revision,updateTime:after?.updateTime||null};
 }
 async function commit(uid,snapshot,changes){
  if(!changes.length)return;
  const revision=snapshot.revision+1,path=workspace(uid),head=root+path;
  const writes=[{update:{name:head,fields:{schemaVersion:int(1),revision:int(revision)}},updateTransforms:[{fieldPath:'updatedAt',setToServerValue:'REQUEST_TIME'}],currentDocument:snapshot.updateTime?{updateTime:snapshot.updateTime}:{exists:false}}];
  const prior=new Set(snapshot.records.map(r=>r.id));
  for(const r of changes){const next={...r,revision};validateRecord(next);if(next.kind!=='person'||next.archived)throw Error('Invalid transfer record');
   writes.push({update:{name:head+'/records/'+hash('person\0'+r.id),fields:encFields(next)},currentDocument:{exists:prior.has(r.id)}});
  }
  await request(base+':commit',{body:{writes}});
 }
 let accountList=null,accountListAt=0,accountListPending=null;
 async function listAccounts({force=false}={}){
  if(accountList&&now()-accountListAt<(force?5000:30000))return accountList;
  if(accountListPending)return accountListPending;
  accountListPending=(async()=>{
   const result=[];let next='',pages=0;const seen=new Set();
   do{
    if(++pages>100)throw fail(503,'Danh sách tài khoản quá lớn.');
    const url=new URL('https://identitytoolkit.googleapis.com/v1/projects/'+projectId+'/accounts:batchGet');
    url.searchParams.set('maxResults','1000');if(next)url.searchParams.set('nextPageToken',next);
    const data=await request(url.href);
    if(data.users!==undefined&&!Array.isArray(data.users))throw fail(503,'Danh sách tài khoản không hợp lệ.');
    for(const u of data.users||[]){if(!uidPattern.test(u.localId)||seen.has(u.localId))continue;seen.add(u.localId);
     result.push({uid:u.localId,email:typeof u.email==='string'?u.email.toLowerCase():'',name:String(u.displayName||u.email||'Tài khoản').slice(0,160),disabled:Boolean(u.disabled),verified:u.emailVerified===true,first_seen:Number(u.createdAt)||null,last_login:Number(u.lastLoginAt)||null,last_seen:Number(u.lastLoginAt)||null});
    }
    next=data.nextPageToken||'';
   }while(next);
   accountList=result;accountListAt=now();return result;
  })().finally(()=>{accountListPending=null;});
  return accountListPending;
 }
 return accountListOnly?{listAccounts,getAccountListAt:()=>accountListAt||null}:{lookup,snapshot,commit,listAccounts};
}
export function createCrewTransfer({backend,audit}){
 return async function transfer(account,body){
  const targets=validateCrewTransferInput(body,account.email),source=await backend.snapshot(account.uid),plans=[];
  for(const email of targets){
   const uid=await backend.lookup(email);if(uid===account.uid)throw fail(400,'Không chuyển sang chính tài khoản nguồn.');
   const snapshot=await backend.snapshot(uid),plan=planCrewCodeTransfer(source.records,snapshot.records,uid);
   plans.push({email,uid,snapshot,plan});
  }
  const confirmation=hash(JSON.stringify([account.uid,source.updateTime,source.records,plans.map(p=>[p.uid,p.snapshot.updateTime,p.plan.changes])]));
  const result=plans.map(p=>({email:p.email,...p.plan.count,remaining:p.plan.remaining,batch:p.plan.changes.length}));
  if(body.confirmation===undefined)return {source:account.email,sourceCount:plans[0].plan.sourceCount,targets:result,confirmation};
  if(body.confirmation!==confirmation)throw fail(409,'Danh bạ đã thay đổi. Xem trước lại.');
  const outcomes=[];
  for(const p of plans){
   if(!p.plan.changes.length){outcomes.push({email:p.email,status:'unchanged',written:0});continue;}
   // Audit the attempt before writing. A pending entry survives process loss.
   const id=audit.start({actor:account.email,target:p.email,planned:p.plan.changes.length});
   try{await backend.commit(p.uid,p.snapshot,p.plan.changes);audit.finish(id,'success');outcomes.push({email:p.email,status:'success',written:p.plan.changes.length});}
   catch{audit.finish(id,'uncertain');outcomes.push({email:p.email,status:'uncertain',written:null});}
  }
  return {source:account.email,targets:result,outcomes};
 };
}
