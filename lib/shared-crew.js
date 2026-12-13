import {normalizeCrewContact,normalizeCrewSearch} from '../public/lib/crew-contacts.js';
const fail=(status,message)=>Object.assign(Error(message),{status});
const emailOK=v=>typeof v==='string'&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export function validateSharedCrew(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>10000)throw fail(400,'Danh bạ cần 1–10.000 hồ sơ.');
 const codes=new Set();
 return rows.map(r=>{
  if(!r||Object.keys(r).some(k=>!['name','rank','crewCode'].includes(k))||typeof r.name!=='string'||!r.name.trim()||r.name.length>80||typeof r.rank!=='string'||!r.rank.trim()||r.rank.length>80)throw fail(400,'Hồ sơ Crew không hợp lệ.');
  let code;try{code=normalizeCrewContact({crewCode:r.crewCode}).crewCode;}catch{throw fail(400,'Crew Code không hợp lệ.');}
  if(!code||codes.has(code))throw fail(400,'Crew Code bị thiếu hoặc trùng: '+code);
  codes.add(code);return {name:r.name.trim(),rank:r.rank.trim(),crewCode:code};
 });
}
export function createSharedCrewStore(db,{now=Date.now,persistent=false}={}){
 db.exec('CREATE TABLE IF NOT EXISTS account_registry(uid TEXT PRIMARY KEY,email TEXT NOT NULL,name TEXT NOT NULL,first_seen INTEGER NOT NULL,last_seen INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS account_daily(day TEXT NOT NULL,uid TEXT NOT NULL,interactions INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(day,uid)); CREATE TABLE IF NOT EXISTS account_events(id TEXT PRIMARY KEY,seen INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS shared_crew(code TEXT PRIMARY KEY,name TEXT NOT NULL,rank TEXT NOT NULL,search TEXT NOT NULL); CREATE TABLE IF NOT EXISTS shared_crew_meta(id INTEGER PRIMARY KEY CHECK(id=1),owner TEXT NOT NULL,updated INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS shared_crew_grants(email TEXT PRIMARY KEY,uid TEXT,granted INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS shared_crew_audit(at INTEGER NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL,subject TEXT NOT NULL);');
 const day=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
 function tx(fn){db.exec('BEGIN IMMEDIATE');try{const out=fn();db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}
 function observe(account,{eventId,interaction=false}={}){
  const time=now(),email=account.email.toLowerCase();
  tx(()=>{db.prepare('INSERT INTO account_registry VALUES(?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET email=excluded.email,name=excluded.name,last_seen=excluded.last_seen').run(account.uid,email,String(account.name||email).slice(0,160),time,time);
   if(interaction&&eventId&&db.prepare('INSERT OR IGNORE INTO account_events VALUES(?,?)').run(eventId,time).changes)db.prepare('INSERT INTO account_daily VALUES(?,?,1) ON CONFLICT(day,uid) DO UPDATE SET interactions=interactions+1').run(day(time),account.uid);
   db.prepare('DELETE FROM account_events WHERE seen<?').run(time-7*86400000);
   db.prepare('DELETE FROM account_daily WHERE day<?').run(day(time-89*86400000));
  });
 }
 function list(days=30){return db.prepare('SELECT a.uid,a.email,a.name,a.first_seen,a.last_seen,COALESCE(SUM(d.interactions),0) AS interactions FROM account_registry a LEFT JOIN account_daily d ON a.uid=d.uid AND d.day>=? GROUP BY a.uid ORDER BY interactions DESC,a.last_seen DESC,a.uid').all(day(now()-(days-1)*86400000));}
 const requireStorage=()=>{if(!persistent)throw fail(503,'Cần bật kho dữ liệu bền vững trước khi chia sẻ Crew Code.');};
 function info(){const m=db.prepare('SELECT owner,updated FROM shared_crew_meta WHERE id=1').get();return {persistent,owner:m?.owner||null,updated:m?.updated||null,count:Number(db.prepare('SELECT COUNT(*) AS n FROM shared_crew').get().n),grants:db.prepare('SELECT email,uid,granted FROM shared_crew_grants ORDER BY email').all()};}
 function audit(actor,action,subject){db.prepare('INSERT INTO shared_crew_audit VALUES(?,?,?,?)').run(now(),actor.uid,action,subject);}
 function publish(actor,rows){requireStorage();const valid=validateSharedCrew(rows);
  return tx(()=>{const old=info();if(old.owner&&old.owner!==actor.uid)throw fail(403,'Chỉ tài khoản đã xuất bản thư viện mới được cập nhật nguồn.');
   db.exec('DELETE FROM shared_crew');const insert=db.prepare('INSERT INTO shared_crew VALUES(?,?,?,?)');
   for(const r of valid)insert.run(r.crewCode,r.name,r.rank,normalizeCrewSearch(r.name+' '+r.rank+' '+r.crewCode));
   db.prepare('INSERT INTO shared_crew_meta VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET updated=excluded.updated').run(actor.uid,now());audit(actor,'publish',String(valid.length));return info();});
 }
 function grant(actor,email,allow){requireStorage();email=typeof email==='string'?email.trim().toLowerCase():'';if(!emailOK(email)||typeof allow!=='boolean')throw fail(400,'Email hoặc quyền không hợp lệ.');
  return tx(()=>{if(allow){const matches=db.prepare('SELECT uid FROM account_registry WHERE email=?').all(email);if(matches.length>1)throw fail(409,'Email có nhiều UID; cần kiểm tra tài khoản.');
    db.prepare('INSERT OR IGNORE INTO shared_crew_grants VALUES(?,?,?)').run(email,matches[0]?.uid||null,now());}else db.prepare('DELETE FROM shared_crew_grants WHERE email=?').run(email);
   audit(actor,allow?'grant':'revoke',email);return info();});
 }
 function permitted(account){requireStorage();const meta=db.prepare('SELECT owner FROM shared_crew_meta WHERE id=1').get();if(!meta)return false;if(meta.owner===account.uid)return true;
  const email=account.email.toLowerCase(),g=db.prepare('SELECT uid FROM shared_crew_grants WHERE email=?').get(email);if(!g)return false;
  if(g.uid===null){db.prepare('UPDATE shared_crew_grants SET uid=? WHERE email=? AND uid IS NULL').run(account.uid,email);return db.prepare('SELECT uid FROM shared_crew_grants WHERE email=?').get(email)?.uid===account.uid;}
  return g.uid===account.uid;
 }
 function search(account,query='',offset=0){if(!permitted(account))throw fail(403,'Tài khoản chưa được Admin cấp quyền danh bạ dùng chung.');
  const q=normalizeCrewSearch(query).slice(0,120),start=Math.max(0,Math.min(10000,Number(offset)||0));if(!Number.isInteger(start))throw fail(400,'Vị trí không hợp lệ.');
  const pattern='%'+q.replace(/[\\%_]/g,'\\$&')+'%',total=Number(db.prepare("SELECT COUNT(*) AS n FROM shared_crew WHERE search LIKE ? ESCAPE '\\'").get(pattern).n);
  return {total,offset:start,rows:db.prepare("SELECT name,rank,code AS crewCode FROM shared_crew WHERE search LIKE ? ESCAPE '\\' ORDER BY name,code LIMIT 100 OFFSET ?").all(pattern,start)};
 }
 return {observe,list,info,publish,grant,search};
}
