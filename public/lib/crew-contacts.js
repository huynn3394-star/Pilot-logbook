// Optional device-local contact details, isolated by workspace account and person ID.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function normalizeCrewContact(value={}){
 const phone=String(value.phone??'').trim(),email=String(value.email??'').trim();
 if(phone.length>40||phone&&!/^\+?[\d ().-]+$/.test(phone))throw Error('Số điện thoại không hợp lệ.');
 const digits=phone.replace(/\D/g,'');
 if(phone&&(digits.length<7||digits.length>15))throw Error('Số điện thoại cần từ 7 đến 15 chữ số.');
 if(email.length>254||email&&!/^[A-Za-z0-9.!#$%&'*+\/=?^_~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(email))throw Error('Email không hợp lệ.');
 const crewCode=String(value.crewCode??'').trim().toUpperCase();
 if(crewCode.length>32||crewCode&&!/^[A-Z0-9][A-Z0-9-]*$/.test(crewCode))throw Error('Crew Code chỉ gồm chữ, số hoặc dấu gạch ngang (tối đa 32 ký tự).');
 return {phone,email,crewCode};
}
function key(scope,id){if(!scope||typeof id!=='string'||!id||id.length>100)throw Error('Crew contact không hợp lệ.');return 'avilog-crew-contact-v1:'+encodeURIComponent(scope)+':'+encodeURIComponent(id);}
export function readCrewContact(storage,scope,id){try{return normalizeCrewContact(JSON.parse(storage.getItem(key(scope,id))||'{}'));}catch{return {phone:'',email:'',crewCode:''};}}
export function writeCrewContact(storage,scope,id,value,{noteOverride=false}={}){const contact=normalizeCrewContact(value),k=key(scope,id);if(noteOverride||contact.phone||contact.email||contact.crewCode)storage.setItem(k,JSON.stringify({...contact,...(noteOverride?{noteOverride:true}:{})}));else storage.removeItem(k);return contact;}
export function crewContactLinks(value){
 const {phone,email}=normalizeCrewContact(value),digits=phone.replace(/\D/g,'');
 const international=phone.startsWith('+')?'+'+digits:digits.startsWith('00')?'+'+digits.slice(2):digits.startsWith('0')?'+84'+digits.slice(1):digits.startsWith('84')?'+'+digits:digits;
 const dial=phone.startsWith('+')?'+'+digits:digits.startsWith('00')?'+'+digits.slice(2):digits;
 const zalo=international.startsWith('+84')?'0'+international.slice(3):international.replace(/^\+/,'');
 return {tel:phone?'tel:'+dial:'',sms:phone?'sms:'+dial:'',zalo:phone?'https://zalo.me/'+zalo:'',viber:phone?'viber://chat?number='+encodeURIComponent(international):'',email:email?'mailto:'+encodeURIComponent(email).replace('%40','@'):''};
}
export function crewContactHTML(value,id){
 const c=normalizeCrewContact(value),l=crewContactLinks(c);
 const link=(href,label,symbol,cls='')=>'<a class="crew-contact-action '+cls+'" href="'+esc(href)+'" aria-label="'+esc(label)+'"'+(href.startsWith('https:')?' target="_blank" rel="noopener noreferrer"':'')+'><span aria-hidden="true">'+symbol+'</span>'+esc(label)+'</a>';
 const missing='<button type="button" class="crew-contact-missing" data-action="edit-person" data-id="'+esc(id)+'">＋ Thêm thông tin</button>';
 return '<div class="crew-contact-fields"><section class="crew-contact-field"><small>Phone</small>'+(c.phone?'<a class="crew-contact-value" href="'+esc(l.tel)+'">'+esc(c.phone)+'</a><div class="crew-contact-actions">'+link(l.tel,'Gọi','☎','call')+link(l.sms,'SMS','✉')+link(l.zalo,'Zalo','Z','zalo')+link(l.viber,'Viber','◉','viber')+'</div>':missing)+'</section><section class="crew-contact-field"><small>Email</small>'+(c.email?'<a class="crew-contact-value" href="'+esc(l.email)+'">'+esc(c.email)+'</a><div class="crew-contact-actions">'+link(l.email,'Gửi mail','✉')+'</div>':missing)+'</section></div>';
}

export function crewCodeHTML(value,id){
 const {crewCode}=normalizeCrewContact(value);
 return '<span class="crew-code-label">Crew Code: '+(crewCode?'<strong>'+esc(crewCode)+'</strong>':'<button type="button" data-action="edit-person" data-id="'+esc(id)+'">＋ Thêm</button>')+'</span>';
}

// Derive contact fields from legacy Notes on the current device only.
// Do not mutate the synced Note, guess numeric crew IDs or overwrite saved fields.
const noteContactLabel=/(?:crew[\s_-]*code|mã[\s_-]*crew|mã[\s_-]*tổ[\s_-]*bay|(?:số\s*)?điện\s*thoại|sđt|sdt|phone(?:\s*number)?|mobile|tel(?:ephone)?|e[\s-]*mail)\s*[:：=\-]\s*/giu;
export function extractCrewContact(note){
 const text=String(note??'').slice(0,16000),candidates={phone:new Map(),email:new Map(),crewCode:new Map()};
 const add=(field,value)=>{
  const cleaned=String(value??'').trim();
  if(!cleaned)return;
  try{
   const v=normalizeCrewContact({[field]:cleaned})[field];
   if(!v)return;
   const key=field==='phone'?v.replace(/\D/g,'').replace(/^0084/,'0').replace(/^84(?=\d{9}$)/,'0'):field==='email'?v.toLowerCase():v;
   candidates[field].set(key,v);
  }catch{}
 };
 const matches=[...text.matchAll(noteContactLabel)];
 for(let i=0;i<matches.length;i++){
  const m=matches[i],start=m.index+m[0].length,end=matches[i+1]?.index??text.length;
  const label=m[0].toLowerCase(),part=text.slice(start,end).split(/[\r\n;|,]/)[0].trim();
  if(/crew|tổ[\s_-]*bay/u.test(label)){
   const code=part.match(/^([a-z0-9][a-z0-9-]{0,31})(?=\s|$)/i);
   // A following word is ambiguous unless it is another explicitly labelled field.
   if(code&&part===code[1])add('crewCode',code[1]);
  }else if(/mail/u.test(label)){
   const email=part.match(/^[A-Za-z0-9.!#$%&'*+\/=?^_~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/);
   if(email)add('email',email[0]);
  }else{
   const phone=part.match(/^\+?[\d ().-]+/);
   if(phone)add('phone',phone[0].trim().replace(/[.-]+$/,''));
  }
 }
 // A unique standalone email is safe to derive even without an Email label.
 // Unlabelled telephone numbers must be on their own line and look like a
 // Vietnamese mobile or explicitly international phone, not a crew/staff ID.
 for(const line of text.split(/[\r\n;|]+/)){
  const value=line.trim();
  if(/^(?:\+84|0084|0[35789])[\d ().-]+$/.test(value)){
   const digits=value.replace(/\D/g,'');
   if(/^(?:0[35789]\d{8}|84[35789]\d{8}|0084[35789]\d{8})$/.test(digits))add('phone',value);
  }else if(/^\+[1-9][\d ().-]+$/.test(value))add('phone',value);
 }
 for(const m of text.matchAll(/[A-Za-z0-9.!#$%&'*+\/=?^_~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g))add('email',m[0]);
 return Object.fromEntries(Object.entries(candidates).map(([field,values])=>[field,values.size===1?[...values.values()][0]:'']));
}
export function resolveCrewContact(saved,note,{hasStored=false}={}){
 // Explicitly saved values (including a deliberately cleared field) win.
 // Old partial records still receive derived values until the user saves
 // an explicit override marker. The original Note remains unchanged.
 const derived=extractCrewContact(note),stored=normalizeCrewContact(saved);
 if(hasStored)return stored;
 return Object.fromEntries(Object.keys(derived).map(field=>[field,stored[field]||derived[field]]));
}
export function hasCrewContactOverride(storage,scope,id){
 try{return JSON.parse(storage.getItem(key(scope,id))||'{}').noteOverride===true;}catch{return false;}
}

export function normalizeCrewSearch(value){
 return String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').trim().replace(/\s+/g,' ');
}
const compactCode=v=>normalizeCrewSearch(v).replace(/[^a-z0-9]/g,'');
const codeNumber=v=>/^\d+$/.test(v)?v.replace(/^0+(?=\d)/,''):null;
export function makeCrewSearchIndex(person,contact){
 const phone=String(contact?.phone??'').replace(/\D/g,''),name=normalizeCrewSearch(person?.name),code=compactCode(contact?.crewCode),rank=normalizeCrewSearch(person?.rank);
 return {name,code,rank,text:[name,rank,contact?.crewCode,contact?.email,contact?.phone].map(normalizeCrewSearch).join(' '),phone,local:phone.replace(/^0084/,'0').replace(/^84(?=\d{9}$)/,'0')};
}
export function compileCrewQuery(query){
 const text=normalizeCrewSearch(String(query??'').slice(0,120)),compact=compactCode(text),codeLike=/^[a-z0-9\s-]+$/.test(text)&&/\d/.test(text),phoneLike=/^\+?[\d ().-]+$/.test(text);
 return {text,terms:text.split(' ').filter(Boolean),compact,codeLike,phoneLike,digits:phoneLike?text.replace(/\D/g,''):''};
}
export function crewSearchScore(index,query){
 const q=typeof query==='string'?compileCrewQuery(query):query;if(!q.text)return 0;
 const code=index.code||'',name=index.name||'';
 if(q.codeLike&&code){
  if(code===q.compact)return 1000;
  if(codeNumber(code)!==null&&codeNumber(code)===codeNumber(q.compact))return 980;
  if(code.startsWith(q.compact))return 850;
  if(code.includes(q.compact))return 750;
 }
 if(name===q.text)return 700;
 if(name.startsWith(q.text))return 650;
 if(q.phoneLike&&q.digits){const local=q.digits.replace(/^0084/,'0').replace(/^84(?=\d{9}$)/,'0');if(index.phone===q.digits||index.local===local)return 900;if(index.phone.includes(q.digits)||index.local.includes(q.digits)||index.local.includes(local))return 500;}
 if(q.terms.every(term=>index.text.includes(term))){return q.terms.every(term=>name.split(' ').some(w=>w.startsWith(term)))?600:300;}
 return -1;
}
export function matchesCrewSearchIndex(index,query){return crewSearchScore(index,query)>=0;}
export function crewMatchesSearch(person,contact,query){return matchesCrewSearchIndex(makeCrewSearchIndex(person,contact),query);}
export function searchSharedCrewRows(rows,query){
 const q=compileCrewQuery(query);
 return rows.map(p=>({p,score:crewSearchScore(makeCrewSearchIndex(p,p),q)})).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score||a.p.name.localeCompare(b.p.name,'vi')||a.p.crewCode.localeCompare(b.p.crewCode)).map(x=>x.p);
}
export function indexCrewFlights(flights){
 const result=new Map();
 for(const f of flights)for(const id of new Set([f.captainId,f.foId,...(f.crewIds||[])].filter(Boolean))){
  if(!result.has(id))result.set(id,[]);result.get(id).push(f);
 }
 return result;
}
export function crewQuickActionsHTML(value){
 const links=crewContactLinks(value);
 const icons={tel:'<path d="M7 3H4a1 1 0 0 0-1 1c0 9 8 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a14 14 0 0 1-7-7l2-2z"/>',email:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/>'};
 const labels={tel:'Gọi điện',zalo:'Zalo',viber:'Viber',email:'Gửi email'};
 return '<div class="crew-quick-actions">'+['tel','zalo','viber','email'].filter(k=>links[k]).map(k=>'<a class="crew-quick-action crew-quick-'+k+'" href="'+esc(links[k])+'" aria-label="'+labels[k]+'" title="'+labels[k]+'"'+(k==='zalo'?' target="_blank" rel="noopener noreferrer"':'')+'>'+(icons[k]?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>':'<span aria-hidden="true">'+(k==='zalo'?'Z':'V')+'</span>')+'</a>').join('')+'</div>';
}

// Portable directory only: never include logbook, account IDs, original notes,
// or user session data. Optional contact fields require explicit export consent.
export function exportCrewDirectory(people,contactFor,{includeContacts=false}={}){
 return {format:'avilog-crew-directory',version:1,people:people.map(p=>{
  const c=normalizeCrewContact(contactFor(p));
  return {name:p.name,rank:p.rank,crewCode:c.crewCode,...(includeContacts?{phone:c.phone,email:c.email}:{})};
 })};
}
export function parseCrewDirectory(value){
 if(value?.format!=='avilog-crew-directory'||value.version!==1||!Array.isArray(value.people)||value.people.length>10000)throw Error('File danh bạ Crew không hợp lệ.');
 return value.people.map(p=>{
  if(!p||typeof p.name!=='string'||!p.name.trim()||p.name.length>80||typeof p.rank!=='string'||!p.rank.trim()||p.rank.length>80)throw Error('Tên hoặc Rank không hợp lệ.');
  const c=normalizeCrewContact(p);
  return {name:p.name.trim(),rank:p.rank.trim(),...c};
 });
}
export function previewCrewDirectory(people,rows,contactFor,newId){
 const result=people.map(p=>({...p})),byCode=new Map(),byName=new Map();
 const key=p=>normalizeCrewSearch(p.name);
 const add=(m,k,i)=>{if(!k)return;if(!m.has(k))m.set(k,[]);m.get(k).push(i);};
 const contacts=result.map(p=>normalizeCrewContact(contactFor(p)));
 result.forEach((p,i)=>{add(byName,key(p),i);add(byCode,contacts[i].crewCode,i);});
 let added=0,updated=0,skipped=0,conflicts=0;
 for(const row of rows){
  const nameMatches=byName.get(key(row))||[],codeMatches=byCode.get(row.crewCode)||[];
  if(codeMatches.length>1||nameMatches.length>1||codeMatches.length===1&&(key(result[codeMatches[0]])!==key(row)||nameMatches.length===1&&nameMatches[0]!==codeMatches[0])){conflicts++;continue;}
  const i=codeMatches[0]??nameMatches[0];
  if(i!==undefined){
   const c=contacts[i],p=result[i];
   if(c.crewCode&&row.crewCode&&c.crewCode!==row.crewCode){conflicts++;continue;}
   // Existing values win. Append only missing fields; never erase the Note.
   const lines=[];
   for(const [field,label] of [['crewCode','Crew Code'],['phone','Phone'],['email','Email']]){
    if(!c[field]&&row[field])lines.push(label+': '+row[field]);
   }
   if(!lines.length){skipped++;continue;}
   const note=[p.note||'',...lines].filter(Boolean).join('\n');
   if(note.length>1000){conflicts++;continue;}
   const derived=extractCrewContact(note);
   if(lines.some(line=>{const field=line.startsWith('Crew Code:')?'crewCode':line.startsWith('Phone:')?'phone':'email';return !derived[field];})){conflicts++;continue;}
   result[i]={...p,note};contacts[i]={...c,crewCode:c.crewCode||row.crewCode,phone:c.phone||row.phone,email:c.email||row.email};
   if(!c.crewCode)add(byCode,contacts[i].crewCode,i);updated++;
  }else{
   const note=[row.crewCode&&'Crew Code: '+row.crewCode,row.phone&&'Phone: '+row.phone,row.email&&'Email: '+row.email].filter(Boolean).join('\n');
   const index=result.length;result.push({id:newId(),name:row.name,rank:row.rank,note});contacts.push(normalizeCrewContact(row));add(byName,key(row),index);add(byCode,row.crewCode,index);added++;
  }
 }
 return {people:result,added,updated,skipped,conflicts};
}
