import {validDate} from './domain.js';
export function todayInputDate(now=new Date()){return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');}
export function normalizeUTCClock(input){const raw=String(input??'').trim();if(!raw)return '';const value=/^\d{4}$/.test(raw)?raw.slice(0,2)+':'+raw.slice(2):raw;if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))throw Error('Giờ UTC 24h: nhập HHMM hoặc HH:MM, từ 00:00 đến 23:59.');return value;}
export function utcTimestamp(date,clock,previous){const time=normalizeUTCClock(clock);if(!time)return undefined;validDate(date);const minute=date+'T'+time;if(typeof previous==='string'&&previous.endsWith('Z')&&previous.slice(0,16)===minute&&Number.isFinite(Date.parse(previous)))return previous;return minute+':00.000Z';}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function flightTimeInput(name,label,previous,{date:flightDate=todayInputDate(),placeholder='HHMM',icon=''}={}){
 const date=previous?.slice(0,10)||flightDate;
 const clock=previous?.slice(11,16)||'';
 return `<div class="fe-time-cell">
  <span class="fe-web-label">${esc(placeholder)}</span>
  <span class="fe-time-icon" aria-hidden="true">${icon}</span>
  <input type="text" name="${name}" aria-label="${esc(label)} · giờ UTC 24h" value="${esc(clock)}" data-utc-clock inputmode="numeric" enterkeyhint="next" autocomplete="off" placeholder="${esc(placeholder)}" maxlength="5" pattern="([01][0-9]|2[0-3]):?[0-5][0-9]">
  <label class="fe-time-date"><span aria-hidden="true" data-utc-date-caption>UTC</span><input type="date" name="${name}_date" aria-label="${esc(label)} · ngày UTC" value="${esc(date)}" data-utc-event-date${previous?' data-explicit-date':''}></label>
 </div>`;
}
export function readUTCInput(data,name,previous){return utcTimestamp(data.get(name+'_date'),data.get(name),previous);}
export function bindUTCInputs(form){form.addEventListener('input',event=>{if(event.target.matches('[data-utc-clock]'))event.target.setCustomValidity('');});form.addEventListener('focusout',event=>{const input=event.target;if(!input.matches('[data-utc-clock]'))return;try{input.value=normalizeUTCClock(input.value);input.setCustomValidity('');}catch(error){input.setCustomValidity(error.message);}});}
