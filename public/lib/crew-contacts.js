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
export function writeCrewContact(storage,scope,id,value){const contact=normalizeCrewContact(value),k=key(scope,id);if(contact.phone||contact.email||contact.crewCode)storage.setItem(k,JSON.stringify(contact));else storage.removeItem(k);return contact;}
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
