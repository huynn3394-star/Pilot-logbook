import {validateSharedCrew} from './shared-crew.js';
import {searchSharedCrewRows} from '../public/lib/crew-contacts.js';
const fail=(status,message)=>Object.assign(Error(message),{status});
export function firestoreDirectory(req,fetchImpl,observed=[],authoritative=false){
 const base='https://firestore.googleapis.com/v1/projects/avilog-atpl/databases/(default)/documents/aviDirectory/';
 async function doc(key,fields,version){
  const url=new URL(base+key);
  if(version)url.searchParams.set('currentDocument.updateTime',version);
  const res=await fetchImpl(url,{method:fields?'PATCH':'GET',headers:{Authorization:req.headers.authorization,'Content-Type':'application/json'},body:fields?JSON.stringify({fields}):undefined,redirect:'error',signal:AbortSignal.timeout(9000)});
  if(res.status===403)throw fail(403,'Tài khoản chưa được cấp quyền Crew Code.');
  if(!res.ok)throw fail(503,'Không thể cập nhật Firestore. Hãy tải lại và thử lại.');
  return res.json();
 }
 async function registry(){
  const map=new Map();
  if(!authoritative){
   const {fields}=await doc('config');
   for(const a of JSON.parse(fields.accounts.stringValue))map.set(a.uid,a);
  }
  for(const a of observed){
   const prior=map.get(a.uid);
   const first=[Number(prior?.first_seen),Number(a.first_seen)].filter(n=>n>0);
   map.set(a.uid,{...prior,...a,first_seen:first.length?Math.min(...first):null,last_seen:Math.max(Number(prior?.last_seen)||0,Number(a.last_seen)||0)||null});
  }
  return [...map.values()].map(a=>({...a,interactions:a.interactions||0})).sort((a,b)=>b.interactions-a.interactions||b.last_seen-a.last_seen||a.uid.localeCompare(b.uid));
 }
 async function info(){
  const [config,access,library]=await Promise.all(['config','access','library'].map(k=>doc(k)));
  return {persistent:true,owner:config.fields.owner.stringValue,count:JSON.parse(library.fields.rows.stringValue).length,updated:Number(library.fields.updated.integerValue),grants:Object.entries(access.fields.members.mapValue.fields||{}).map(([uid,v])=>({uid,email:v.stringValue}))};
 }
 async function grant(actor,email,allow){
  if(typeof email!=='string'||typeof allow!=='boolean')throw fail(400,'Quyền không hợp lệ.');
  email=email.trim().toLowerCase();
  const access=await doc('access'),members=access.fields.members.mapValue.fields||{};
  for(const [uid,v] of Object.entries(members))if(v.stringValue.toLowerCase()===email)delete members[uid];
  if(allow){
   const matches=(await registry()).filter(a=>!a.disabled&&a.email?.toLowerCase()===email);
   if(matches.length!==1)throw fail(400,'Cần một tài khoản đã đăng nhập AviLog với email này.');
   const [a]=matches;
   members[a.uid]={stringValue:a.email};
  }
  await doc('access',{members:{mapValue:{fields:members}}},access.updateTime);
  return info();
 }
 async function publish(actor,rows){
  const data=JSON.stringify(validateSharedCrew(rows));
  if(Buffer.byteLength(data)>1000000)throw fail(413,'Danh bạ vượt giới hạn Firestore.');
  const previous=await doc('library');
  await doc('library',{rows:{stringValue:data},updated:{integerValue:String(Date.now())}},previous.updateTime);
  return info();
 }
 async function search(account,q,offset){
  const start=Number(offset);
  if(!Number.isInteger(start)||start<0)throw fail(400,'Vị trí không hợp lệ.');
  const {fields}=await doc('library');
  const rows=searchSharedCrewRows(JSON.parse(fields.rows.stringValue),q);
  return {total:rows.length,offset:start,rows:rows.slice(start,start+100)};
 }
 return {registry,info,grant,publish,search};
}
