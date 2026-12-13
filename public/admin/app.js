import {getAccountClient} from '../account/client.js';
const $=id=>document.getElementById(id),number=n=>Number(n||0).toLocaleString('vi-VN'),escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={weather:'Thời tiết',schedule:'Lịch bay',logbook:'Logbook',atpl:'Ôn thi ATPL',crew:'Crew Book',statistics:'Statistics',settings:'Cài đặt',desktop:'Máy tính',tablet:'Máy tính bảng',mobile:'Điện thoại'};
const date=value=>new Date(value).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
let client,data=null,generation=0,busy=false,request,crewConfirmation=null,crewBusy=false,accountDirectory=null,accountsBusy=false;
function status(message,error=false){$('status').textContent=message;$('status').classList.toggle('error',error);}
function clear(){accountDirectory=null;$('accounts-list').replaceChildren();$('shared-grants').replaceChildren();$('accounts-status').textContent='';$('shared-info').textContent='';crewConfirmation=null;$('crew-apply').disabled=true;$('crew-targets').value='';$('crew-result').textContent='';$('crew-admin-form').hidden=true;data=null;$('dashboard').hidden=true;$('gate').hidden=false;$('account-name').textContent='';for(const id of ['cards','chart','daily','features','system','devices'])$(id).replaceChildren();}
const row=(label,value)=>'<div class="stat-row"><span>'+escape(label)+'</span><strong>'+escape(value)+'</strong></div>';
function render(value){
 data=value;$('crew-admin-form').hidden=!value.crewTransferEnabled;$('crew-admin-config').textContent=value.crewTransferEnabled?'Đã bật quyền chuyển riêng Crew Code.':'Chưa bật quyền chuyển: cần tài khoản dịch vụ Firebase riêng và kho audit bền vững.';$('storage-note').hidden=value.system.persistent;$('storage-note').textContent='Thống kê tạm thời từ '+date(value.startedAt)+'. Dữ liệu sẽ mất khi máy chủ khởi động lại hoặc website được triển khai lại. Các khoảng 7/30/90 ngày chỉ gồm phần đã ghi nhận; nên xuất CSV nếu muốn giữ số liệu.';$('gate').hidden=true;$('dashboard').hidden=false;$('account-name').textContent=value.account.name;$('updated').textContent='Cập nhật '+date(value.generatedAt)+' · Tự làm mới mỗi 30 giây';$('started').textContent=date(value.startedAt);
 const s=value.summary;$('cards').innerHTML=[['Hoạt động 5 phút',s.active5,'Trong 30 phút: '+number(s.active30)],['Người dùng hôm nay',s.today,'Trình duyệt riêng biệt'],['Người dùng 7 ngày',s.week,'Không cộng trùng giữa các ngày'],['Người dùng 30 ngày',s.month,'Không phải số tài khoản']].map((c,i)=>'<article class="card"><small>'+(i===0?'<span class="live"></span>':'')+escape(c[0])+'</small><strong>'+number(c[1])+'</strong><p>'+escape(c[2])+'</p></article>').join('');
 const max=Math.max(1,...value.daily.map(d=>d.visitors)),step=620/value.daily.length;
 $('chart').innerHTML=value.daily.some(d=>d.visitors)?'<svg viewBox="0 0 660 200" role="img" aria-label="Số người dùng theo ngày"><line x1="20" x2="640" y1="170" y2="170" stroke="#dce4ed"/>'+value.daily.map((d,i)=>'<rect x="'+(20+i*step+1)+'" y="'+(170-d.visitors/max*145)+'" width="'+Math.max(2,step-3)+'" height="'+(d.visitors/max*145)+'" rx="2" fill="#0f766e"><title>'+escape(d.day)+': '+number(d.visitors)+' người dùng</title></rect>').join('')+'<text x="20" y="194" font-size="11" fill="#596d87">'+escape(value.daily[0].day)+'</text><text x="640" y="194" text-anchor="end" font-size="11" fill="#596d87">'+escape(value.daily.at(-1).day)+'</text></svg>':'<div class="empty">Chưa có lượt truy cập trong khoảng này.</div>';
 $('daily').innerHTML=value.daily.map(d=>'<tr><td>'+escape(d.day)+'</td><td>'+(d.available?number(d.visitors):'—')+'</td><td>'+(d.available?number(d.views):'—')+'</td></tr>').join('');
 const largest=Math.max(1,...value.features.map(f=>f.views));$('features').innerHTML=value.features.length?value.features.map(f=>'<div class="feature"><header><span>'+escape(names[f.feature]||f.feature)+'</span><strong>'+number(f.views)+'</strong></header><div class="track"><span style="width:'+Math.round(f.views/largest*100)+'%"></span></div><small>'+number(f.visitors)+' trình duyệt</small></div>').join(''):'<p class="muted">Số liệu sẽ xuất hiện khi người dùng mở ứng dụng.</p>';
 const c=value.counters;$('system').innerHTML=row('Máy chủ','Đang hoạt động')+row('Lượt xem · '+value.days+' ngày',number(s.views))+row('Phiên mở tab · '+value.days+' ngày',number(s.sessions))+row('Yêu cầu thời tiết',number(c.weather_requests))+row('Lỗi lấy thời tiết',number(c.weather_errors))+row('Lỗi máy chủ (5xx)',number(c.http_errors))+row('Lỗi giao diện đã ghi nhận',number(c.browser_errors))+row('Lưu thống kê',value.system.persistent?'Bộ nhớ bền vững · 90 ngày':'Bộ nhớ tạm · mất khi khởi động lại')+row('Phiên bản triển khai',value.system.deployment||'Bản phát triển');
 $('devices').innerHTML=value.devices.length?value.devices.map(d=>row(names[d.device]||d.device,number(d.visitors))).join(''):'<p class="muted">Chưa có dữ liệu thiết bị.</p>';
}
async function refresh(){
 if(busy||!client?.currentUser())return;busy=true;const current=client.currentUser(),epoch=generation;request=new AbortController();$('refresh').disabled=true;
 try{const token=await current.getIdToken();const response=await fetch('/api/admin/overview?days='+$('days').value,{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.any([request.signal,AbortSignal.timeout(15000)])});const value=await response.json();if(epoch!==generation||client.currentUser()?.uid!==current.uid)return;if(!response.ok){clear();throw Error(value.error||'Chưa đọc được thống kê.');}render(value);status('');if(!accountDirectory)loadAccounts();}
 catch(error){if(epoch===generation&&error.name!=='AbortError')status(error.message||'Chưa đọc được thống kê.',true);}finally{busy=false;$('refresh').disabled=false;if(epoch!==generation&&client.currentUser())queueMicrotask(refresh);}
}
$('login').addEventListener('click',async()=>{try{$('login').disabled=true;status('Đang mở đăng nhập Google…');await client.login();}catch(error){status(error.message,true);}finally{$('login').disabled=false;}});
$('logout').addEventListener('click',async()=>{generation++;request?.abort();clear();try{await client.logout();}catch(error){status(error.message,true);}});
$('refresh').addEventListener('click',refresh);$('days').addEventListener('change',()=>{refresh();loadAccounts();});
$('export').addEventListener('click',()=>{if(!data)return;const csv='\uFEFFNgày,Người dùng,Lượt xem\r\n'+data.daily.map(d=>[d.day,d.available?d.visitors:'',d.available?d.views:''].join(',')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='avilog-thong-ke-'+data.daily.at(-1).day+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
async function crewRequest(path,body){
 const user=client?.currentUser(),epoch=generation;if(!user)throw Error('Cần đăng nhập.');
 const token=await user.getIdToken();
 const response=await fetch(path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(120000)});
 const value=await response.json();if(epoch!==generation||client.currentUser()?.uid!==user.uid)throw Error('Tài khoản đã thay đổi.');if(!response.ok)throw Error(value.error||'Không chuyển được danh bạ.');return value;
}
function crewTargets(){return $('crew-targets').value.split(/[\n,;]+/).map(v=>v.trim()).filter(Boolean);}
$('crew-targets').addEventListener('input',()=>{crewConfirmation=null;$('crew-apply').disabled=true;$('crew-result').textContent='';});
async function runCrewTransfer(apply){
 if(crewBusy)return;crewBusy=true;const epoch=generation;
 $('crew-preview').disabled=true;$('crew-apply').disabled=true;$('crew-targets').disabled=true;
 try{
  const value=await crewRequest('/api/admin/crew-transfer',{targets:crewTargets(),...(apply?{confirmation:crewConfirmation}:{})});
  crewConfirmation=apply?null:value.confirmation;
  $('crew-result').textContent=(apply?'Kết quả chuyển:':'Nguồn: '+value.source+' · '+value.sourceCount+' Crew Code')+'\n'+value.targets.map(t=>t.email+' · '+t.added+' mới, '+t.updated+' bổ sung, '+t.skipped+' đã có, '+t.conflicts+' mâu thuẫn, '+t.batch+' trong lượt này'+(t.remaining?', '+t.remaining+' lượt sau':'')).join('\n')+(value.outcomes?'\n'+value.outcomes.map(t=>t.email+': '+(t.status==='success'?'Đã ghi '+t.written:t.status==='unchanged'?'Không cần ghi':'Chưa xác nhận kết quả, xem trước lại')).join('\n'):'');
  if(!apply&&!value.targets.some(t=>t.batch))crewConfirmation=null;
 }catch(error){if(epoch===generation){crewConfirmation=null;$('crew-result').textContent=error.message;}}
 finally{crewBusy=false;$('crew-preview').disabled=false;$('crew-targets').disabled=false;$('crew-apply').disabled=!crewConfirmation;}
}
$('crew-admin-form').addEventListener('submit',e=>{e.preventDefault();runCrewTransfer(false);});
$('crew-apply').addEventListener('click',()=>{if(crewConfirmation&&confirm('Xác nhận chỉ chia sẻ Crew Code cho các tài khoản đã xem trước và bạn được phép chia sẻ?'))runCrewTransfer(true);});
$('crew-audit').addEventListener('click',async()=>{if(crewBusy)return;try{const value=await crewRequest('/api/admin/crew-transfer/audit');$('crew-result').textContent=value.entries.map(x=>date(x.at)+' · '+x.target+' · '+x.planned+' hồ sơ · '+x.status).join('\n')||'Chưa có lịch sử chuyển.';}catch(error){$('crew-result').textContent=error.message;}});
function drawAccounts(){
 if(!accountDirectory)return;const {accounts,directory}=accountDirectory,q=$('accounts-search').value.trim().toLowerCase(),grants=new Map(directory.grants.map(g=>[g.email,g]));
 $('accounts-list').innerHTML=accounts.map((a,i)=>({a,i})).filter(({a})=>(a.email+' '+a.name).toLowerCase().includes(q)).map(({a,i})=>'<tr><td>'+(i+1)+'</td><td><strong>'+escape(a.name)+(a.disabled?' · Đã khóa':'')+'</strong><div class="muted">'+escape(a.email)+'</div></td><td>'+number(a.interactions)+'</td><td>'+escape(a.last_seen?date(a.last_seen):'—')+'</td><td>'+(directory.owner===a.uid?'Nguồn':grants.has(a.email)&&(!grants.get(a.email).uid||grants.get(a.email).uid===a.uid)?'Đã cấp':'Chưa cấp')+'</td></tr>').join('');
 $('shared-info').textContent=directory.persistent?number(directory.count)+' Crew Code'+(directory.updated?' · Cập nhật '+date(directory.updated):' · Chưa xuất bản'):'Chưa kích hoạt: cần kho Railway bền vững.';
 $('shared-grant-form').hidden=!directory.persistent;
 $('shared-grants').innerHTML=directory.grants.map(g=>'<div class="stat-row"><span>'+escape(g.email)+(g.uid?'':' · Chờ xác thực')+'</span><button type="button" data-revoke-email="'+escape(g.email)+'">Thu hồi</button></div>').join('');
}
async function loadAccounts(){if(accountsBusy||!client?.currentUser())return;accountsBusy=true;const epoch=generation;try{const value=await crewRequest('/api/admin/accounts?days='+$('days').value);if(epoch!==generation)return;accountDirectory=value;drawAccounts();$('accounts-status').textContent=number(value.accounts.length)+(value.scope==='firestore'?' tài khoản · Firebase ngày 14/12/2026 và các tài khoản đã ghi nhận sau đó':value.scope==='firebase-all'?' tài khoản Firebase':' tài khoản đã ghi nhận · chưa có danh sách Firebase đầy đủ')+(value.accountListError?' · Không đọc được Firebase':'');}catch(e){if(epoch===generation)$('accounts-status').textContent=e.message;}finally{accountsBusy=false;}}
async function changeGrant(email,allow){const epoch=generation;try{await crewRequest('/api/admin/shared-crew',{action:'grant',email,allow});if(epoch!==generation)return;await loadAccounts();}catch(e){if(epoch===generation)$('shared-info').textContent=e.message;}}
$('accounts-refresh').onclick=loadAccounts;$('accounts-search').oninput=drawAccounts;
$('shared-grant-form').onsubmit=async e=>{e.preventDefault();const email=$('shared-email').value.trim();if(confirm('Cấp quyền đọc thư viện Crew Code cho '+email+'?'))await changeGrant(email,true);};
$('shared-grants').onclick=e=>{const b=e.target.closest('[data-revoke-email]');if(b&&confirm('Thu hồi quyền của '+b.dataset.revokeEmail+'?'))changeGrant(b.dataset.revokeEmail,false);};
try{
 client=await getAccountClient();await client.ready;$('login').textContent='Đăng nhập bằng Google';$('login').disabled=!client.config.enabled;
 client.subscribe(({user,status:state})=>{generation++;request?.abort();clear();$('logout').hidden=!user;if(user){status('Đang xác minh quyền quản trị…');refresh();}else status(state==='disabled'?'Đăng nhập Google chưa được bật trên ứng dụng.':'Chỉ tài khoản Google đã được chủ ứng dụng cấp quyền mới xem được thống kê.');});
 setInterval(()=>{if(document.visibilityState==='visible')refresh();},30000);
}catch(error){clear();status(error.message||'Chưa mở được đăng nhập.',true);}
