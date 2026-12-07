import {HINT_BANKS} from './subject-hints.js';
import {mountStudyShell} from '../ui/study-shell.js';
import {applyAppearance} from '../lib/appearance.js';
import {setupAccountUI} from './account-ui.js';
import {getCatalog,enableOffline,bankStatus,downloadBank,downloadError,size,downloadSize} from './offline.js';
const host=document.querySelector('#atpl-banks'),status=document.querySelector('#atpl-status');
mountStudyShell(document.querySelector('.atpl-library'));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hintLabels={
 dots:'Đếm dấu chấm trước ?: 1=A, 2=B, 3=C, 4=D',
 period:'Chỉ một lựa chọn có hoặc không có dấu chấm cuối',
 space:'Khoảng trắng / dấu câu khác biệt',
 capital:'Viết hoa giữa lựa chọn khác biệt'
};
function hintSummary(bank){
 const config=HINT_BANKS[bank.code];
 if(!config||config.url!==bank.url)return '';
 const rows=Object.entries(config.rules).map(([id,[hits,total]])=>{
  if(!total||!hintLabels[id])return '';
  const percent=(100*hits/total).toLocaleString('vi-VN',{minimumFractionDigits:1,maximumFractionDigits:1});
  return `<div class="atpl-hint-row"><span>${esc(hintLabels[id])}</span><span class="atpl-hint-rate"><strong>${percent}%</strong><small>${hits}/${total} câu</small></span></div>`;
 }).join('');
 return rows?`<section class="atpl-hint-summary" aria-label="Dấu hiệu nhận diện đáp án"><h3>💡 Dấu hiệu nhận diện đáp án</h3>${rows}<p class="atpl-hint-note">Tỷ lệ khớp key gốc khi dấu hiệu xuất hiện, không phải tỷ lệ toàn bộ đề hay bảo đảm đúng đề thi khác.</p></section>`:'';
}
let active;
async function render(){
 const catalog=await getCatalog(),banks=catalog.banks.filter(b=>!b.reference);
 const originals=banks,summary=document.createElement('section');summary.className='study-library-summary';summary.setAttribute('aria-label','Tổng quan ngân hàng câu hỏi');summary.innerHTML=`<div><strong>${originals.length}</strong><span>môn học</span></div><div><strong>${originals.reduce((n,b)=>n+b.count,0).toLocaleString('vi-VN')}</strong><span>câu hỏi gốc</span></div><small>Đề và đáp án gốc</small>`;host.before(summary);
 host.innerHTML=banks.map(b=>`<article class="atpl-card" data-bank="${b.code}" data-reference="${Boolean(b.reference)}" data-offline-state="checking"><div class="atpl-card-top"><span class="atpl-code">${b.code}</span><span class="atpl-tag">${b.reference?'Bản tham khảo riêng':'Đề và đáp án gốc'}</span></div><h2>${esc(b.name)}</h2><p>${b.count} câu · Lời giải và ảnh nguồn</p>${hintSummary(b)}<p class="atpl-ready" data-ready role="status">Đang kiểm tra bản offline…</p><div class="atpl-actions"><a class="btn primary" href="${b.url}">Mở môn →</a><details class="atpl-card-manage" data-card-manage><summary aria-label="Quản lý môn ${b.code}" title="Tải offline và quản lý môn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M5 12h.01 M12 12h.01 M19 12h.01"/></svg></summary><div><p class="atpl-key-note">${b.reference?'Câu/key hiệu chỉnh để tham khảo. Luyện thi theo key gốc: mở Mass & Balance (MB).':'Giữ nguyên key gốc khi học và chấm thi. Kết luận đối chiếu ghi riêng.'}</p><button class="btn" data-download="${b.code}">Tải offline · ${size(downloadSize(b))}</button><button class="btn" data-cancel hidden>Dừng tải</button></div></details></div><progress max="100" value="0" hidden></progress><p class="atpl-progress" aria-live="polite"></p></article>`).join('');
 await Promise.all(banks.map(async b=>{const card=host.querySelector(`[data-bank="${b.code}"]`);try{const s=await bankStatus(b);card.dataset.offlineState=s.ready?'ready':'missing';card.querySelector('[data-ready]').textContent=s.ready?'✓ Sẵn sàng offline · đã lưu đủ đề, lời giải và ảnh nguồn':'Chưa tải đầy đủ để học offline';if(s.ready)card.querySelector('[data-download]').textContent='Kiểm tra / tải lại'}catch{card.dataset.offlineState='error';card.querySelector('[data-ready]').textContent='Chưa kiểm tra được bộ nhớ offline'}}));
 host.addEventListener('click',async ev=>{
  if(ev.target.closest('[data-cancel]')){active?.abort();return}
  const button=ev.target.closest('[data-download]');if(!button||active)return;
  const bank=banks.find(b=>b.code===button.dataset.download),card=button.closest('[data-bank]'),line=card.querySelector('.atpl-progress'),progress=card.querySelector('progress'),cancel=card.querySelector('[data-cancel]'),ready=card.querySelector('[data-ready]');
  active=new AbortController();host.querySelectorAll('[data-download]').forEach(b=>b.disabled=true);cancel.hidden=false;progress.hidden=false;ready.textContent='Đang tải — chưa sẵn sàng offline';card.dataset.offlineState='loading';
  try{await downloadBank(bank,{signal:active.signal,onProgress:p=>{progress.value=Math.floor(100*p.bytes/p.totalBytes);line.textContent=`${size(p.bytes)} / ${size(p.totalBytes)} · ${p.completed}/${p.total} tài nguyên`}});ready.textContent='✓ Sẵn sàng offline · đã lưu đủ đề, lời giải và ảnh nguồn';card.dataset.offlineState='ready';line.textContent='Đã kiểm tra đầy đủ. Bạn có thể tắt mạng và mở môn này.';button.textContent='Kiểm tra / tải lại'}catch(e){line.textContent=downloadError(e);ready.textContent='Chưa tải đầy đủ để học offline';card.dataset.offlineState='missing'}finally{active=null;cancel.hidden=true;host.querySelectorAll('[data-download]').forEach(b=>b.disabled=false)}
 });
}
enableOffline().catch(e=>{status.textContent=downloadError(e)});
render().catch(e=>{host.textContent=downloadError(e)});
window.addEventListener('offline',()=>{status.textContent='Đang offline. Mở các môn đã tải đầy đủ; tiến độ và bookmark vẫn lưu trên thiết bị.'});

setupAccountUI({element:document.getElementById('atpl-account')}).catch(()=>{document.getElementById('atpl-account').textContent='Chưa kết nối tài khoản; các môn đã tải vẫn học offline được.';});

// Keep hidden account controls reachable without covering the subject list.
document.addEventListener('click',event=>{for(const menu of document.querySelectorAll('[data-account-menu],.library-management'))if(menu.open&&!event.composedPath().includes(menu))menu.open=false;});
document.addEventListener('keydown',event=>{if(event.key==='Escape')for(const menu of document.querySelectorAll('[data-account-menu],.library-management'))if(menu.open){menu.open=false;menu.querySelector('summary').focus();}});
