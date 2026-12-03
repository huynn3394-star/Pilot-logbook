/** Form-only keyboard navigation. No save, date inference or persistence. */
import {normalizeUTCClock} from './utc-input.js';

const entrySelector='input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button]):not([type=submit]):not([type=reset]),select,textarea';
const canFocus=input=>!input.disabled&&!input.readOnly&&!input.closest('[hidden],[inert]')&&input.getClientRects().length>0&&getComputedStyle(input).visibility!=='hidden'&&![...input.closest('form').querySelectorAll('details:not([open])')].some(details=>details.contains(input));
const singleLine=input=>input?.tagName==='INPUT'&&!['date','time','datetime-local'].includes(input.type)&&input.matches(entrySelector);

// OUT/OFF/ON/IN is chronological even where the four cells use two columns.
export function flightEntryOrder(wide=false){
 const route=['flightNo','date','s_out','s_in','dep','dest','a_out','a_off','a_on','a_in'];
 const aircraft=['reg','aircraft','captainId','foId','crewName'];
 const details=['role','landingMode','takeoffBy','landingBy','log_takeoffDay','log_landingDay','log_takeoffNight','log_landingNight','log_sicMinutes','log_picusMinutes','log_ifrMinutes','log_vfrMinutes','log_instrumentMinutes','log_crossCountryMinutes'];
 const totals=['picMinutes','nightMinutes','note'];
 return wide?[...route,...aircraft,...details,...totals]:['flightNo','date','reg','aircraft','s_out','s_in','captainId','foId','crewName','dep','dest','a_out','a_off','a_on','a_in',...details.slice(2,4),...details.slice(4,8),...details.slice(0,2),...totals.slice(0,2),...details.slice(8),'note'];
}

export function mountFormNavigation(form,{order=()=>[],saveButton=null,toolbar=false}={}){
 const modal=form.closest('dialog'),mobile=matchMedia('(max-width:720px)');
 let last=null,disposed=false,frame=0;
 const bar=document.createElement('div');bar.className='fe-input-nav';bar.hidden=true;bar.setAttribute('role','group');bar.setAttribute('aria-label','Chuyển ô nhập');
 bar.innerHTML='<button type="button" data-input-prev aria-label="Ô trước">↑<span>Trước</span></button><span data-input-label></span><button type="button" data-input-next aria-label="Ô tiếp theo"><span>Tiếp</span>↓</button><button type="button" data-input-done>Xong</button>';
 if(toolbar)form.after(bar);
 function fields(){
  const inputs=[...form.querySelectorAll(entrySelector)].filter(input=>!input.matches('[data-utc-event-date]')&&canFocus(input));
  const names=order(),rank=new Map(names.map((name,i)=>[name,i]));
  return inputs.sort((a,b)=>(rank.get(a.name)??names.length)-(rank.get(b.name)??names.length));
 }
 function label(input){return input.getAttribute('aria-label')?.replace(' · giờ UTC 24h','')||input.closest('label')?.querySelector('span')?.textContent||input.name||'';}
 function update(){
  if(disposed)return;
  const focused=document.activeElement,active=form.contains(focused)&&focused.matches(entrySelector)&&canFocus(focused);
  if(active)last=focused;
  const usingBar=bar.contains(focused)&&last?.isConnected,current=active?focused:last;
  bar.hidden=!toolbar||!mobile.matches||!active&&!usingBar;
  if(!bar.hidden){const list=fields(),index=list.indexOf(current);bar.querySelector('[data-input-label]').textContent=label(current);bar.querySelector('[data-input-prev]').disabled=index<=0;bar.querySelector('[data-input-next]').disabled=index<0||index===list.length-1;}
  // iOS keeps the layout viewport tall while the keyboard reduces visualViewport.
  const viewport=globalThis.visualViewport,keyboard=toolbar&&mobile.matches&&(active||usingBar)&&viewport&&viewport.height<innerHeight-100;
  modal?.classList.toggle('fe-keyboard-open',Boolean(keyboard));
  if(keyboard){modal.style.setProperty('--fe-visible-height',viewport.height+'px');modal.style.setProperty('--fe-visible-top',viewport.offsetTop+'px');}
  else{modal?.style.removeProperty('--fe-visible-height');modal?.style.removeProperty('--fe-visible-top');}
 }
 function focus(input){
  if(!input?.isConnected)return;
  input.focus({preventScroll:true});
  if(singleLine(input)&&['text','search','tel','url'].includes(input.type))input.select();
  input.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  update();
 }
 function move(input,direction){
  if(!input||!form.isConnected||form._saving)return;
  if(direction>0){
   if(input.matches('[data-utc-clock]')){
    try{const value=normalizeUTCClock(input.value),changed=value!==input.value;input.value=value;input.setCustomValidity('');if(changed)input.dispatchEvent(new Event('input',{bubbles:true}));}
    catch(error){input.setCustomValidity(error.message);}
   }
   if(!input.reportValidity())return;
  }
  // Commit change/blur handlers before selecting the next field; autofill may
  // replace the form, in which case a stale form must never take focus back.
  input.dispatchEvent(new Event('change',{bubbles:true}));
  if(!form.isConnected)return;
  const list=fields(),index=list.indexOf(input),next=list[index+direction];
  if(index>=0&&next)focus(next);
  else if(direction>0&&saveButton?.isConnected&&!saveButton.disabled){input.blur();saveButton.focus({preventScroll:true});update();}
 }
 function keydown(event){
  const input=event.target;
  if(event.key!=='Enter'||event.defaultPrevented||event.isComposing||event.keyCode===229||event.ctrlKey||event.metaKey||event.altKey||!singleLine(input))return;
  event.preventDefault();if(event.repeat)return;
  move(input,event.shiftKey?-1:1);
 }
 function focusChanged(){update();queueUpdate();}
 function queueUpdate(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{update();const input=document.activeElement;if(modal?.classList.contains('fe-keyboard-open')&&form.contains(input)&&input.matches(entrySelector))input.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});});}
 bar.addEventListener('pointerdown',event=>{if(event.target.closest('button'))event.preventDefault();});
 bar.addEventListener('click',event=>{const button=event.target.closest('button');if(!button)return;if(button.hasAttribute('data-input-done')){document.activeElement?.blur();last?.blur();update();}else move(last,button.hasAttribute('data-input-prev')?-1:1);});
 for(const input of form.querySelectorAll(entrySelector)){if(input.type==='number')input.inputMode='numeric';if(singleLine(input))input.enterKeyHint='next';}
 modal?.addEventListener('close',dispose,{once:true});
 form.addEventListener('keydown',keydown);form.addEventListener('focusin',focusChanged);form.addEventListener('focusout',queueUpdate);form.addEventListener('toggle',queueUpdate,true);
 globalThis.visualViewport?.addEventListener('resize',queueUpdate);globalThis.visualViewport?.addEventListener('scroll',queueUpdate);mobile.addEventListener('change',queueUpdate);
 function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(frame);bar.remove();form.removeEventListener('keydown',keydown);form.removeEventListener('focusin',focusChanged);form.removeEventListener('focusout',queueUpdate);form.removeEventListener('toggle',queueUpdate,true);globalThis.visualViewport?.removeEventListener('resize',queueUpdate);globalThis.visualViewport?.removeEventListener('scroll',queueUpdate);mobile.removeEventListener('change',queueUpdate);modal?.classList.remove('fe-keyboard-open');modal?.style.removeProperty('--fe-visible-height');modal?.style.removeProperty('--fe-visible-top');modal?.removeEventListener('close',dispose);}
 return {move,dispose};
}
