// Read the published bank without opening a study session or changing progress.
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase();

export function questionList(questions,{search='',topic=''}={}){
 const terms=normalize(search).trim().split(/\s+/).filter(Boolean);
 return questions.filter(q=>q.valid&&(!topic||q.topic===topic)&&terms.every(term=>normalize([q.id,q.uid,q.question,q.displayQuestion,...Object.values(q.options)].join(' ')).includes(term)));
}

function figure(url,caption){
 if(!url)return '<p class="quick-review-note">Chưa có ảnh nguồn cho hình này.</p>';
 return `<figure><a href="${esc(url)}" target="_blank" rel="noopener" aria-label="Mở hình: ${esc(caption)}"><img src="${esc(url)}" alt="${esc(caption)}" loading="lazy" decoding="async"></a><figcaption>${esc(caption)} · Chạm để mở hình</figcaption></figure>`;
}


function clean(value){return typeof value==='string'?value.trim():'';}
function paragraphs(value){return clean(value).split(/\n+/).filter(Boolean).map(p=>'<p>'+esc(p)+'</p>').join('');}
function safeUrl(value){return typeof value==='string'&&/^https?:\/\//i.test(value)?value:'';}
function mathLine(label,value){const text=typeof value==='object'&&value!==null?[value.value,value.unit].filter(v=>v!==undefined&&v!==null).join(' '):String(value??'');return text?'<p class="quick-review-math"><b>'+esc(label)+':</b> '+esc(text)+'</p>':'';}
export function questionExplanation(q,media={},lessons={}){
 const a=q.resolution||q.massAudit||q.audit||q.review||{},r=q.review||{},lesson=lessons[r.lesson]||{};
 const vi=clean(a.vi)||clean(r.vi),en=clean(a.en)||clean(r.en);
 const steps=Array.isArray(a.steps)?a.steps:[],calc=a.calculation;
 const note=clean(a.noteVi)||clean(r.noteVi),pitfall=clean(a.pitfallVi);
 const conclusion=a.bookAnswer||a.answer;
 const status=a.kind||a.status||r.status;
 const labels={supported:'Có chứng cứ hỗ trợ',verified:'Có chứng cứ hỗ trợ',reviewed:'Đã đối chiếu',derived:'Suy luận từ nguyên lý / công thức',calculation:'Tính theo công thức',limited:'Cần đối chiếu thêm',ambiguous:'Đề hoặc nguồn còn mơ hồ',insufficient:'Chưa đủ căn cứ',conflict:'Có xung đột với đáp án gốc',key_conflict:'Có xung đột với đáp án gốc',key_corrected:'Kết luận bổ sung khác key gốc',key_supported:'Có chứng cứ hỗ trợ key gốc',key_confirmed:'Có chứng cứ hỗ trợ key gốc',stem_defect:'Đề có lỗi hoặc thiếu điều kiện',source_missing:'Chưa đủ nguồn'};
 const warn=['limited','ambiguous','insufficient','conflict','key_conflict','key_corrected','stem_defect','source_missing'].includes(status)||q.sourceKeyAudit?.status==='conflict'||(conclusion&&conclusion!==q.answer);
 const seen=new Set(),body=[];
 function add(value,label=''){const text=clean(value);if(!text||seen.has(text))return;seen.add(text);body.push((label?'<h4>'+esc(label)+'</h4>':'')+paragraphs(text));}
 add(lesson.vi,'Nguyên lý');
 add(vi,lesson.vi?'Áp dụng vào câu này':'');
 for(const step of steps){add(step.vi||step.en,step.labelVi||step.labelEn||'Phân tích');const math=mathLine('Công thức',step.formula)+mathLine('Thay số',step.substitution)+mathLine('Kết quả',step.result);if(math)body.push(math);}
 if(calc){const inputs=Array.isArray(calc.inputs)?calc.inputs.map(x=>[x.label,x.value,x.unit].filter(v=>v!==undefined&&v!==null).join(' ')).join(' · '):'';const math=mathLine('Dữ kiện',inputs)+mathLine('Công thức',calc.formula)+mathLine('Thay số',calc.substitution)+mathLine('Kết quả',calc.result);if(math)body.push('<h4>Dữ kiện và phép tính</h4>'+math);}
 add(pitfall,'Điểm dễ nhầm');add(note,'Lưu ý');add(a.missing,'Điểm chưa đủ căn cứ');
 if(q.sourceKeyAudit?.status==='conflict')add(q.sourceKeyAudit.vi,'Word và Excel có key khác nhau');
 if(a.currentRule?.noteVi)add(a.currentRule.noteVi,'Phạm vi đối chiếu');
 const english=[clean(lesson.en),en,...steps.map(s=>clean(s.en)),clean(a.pitfallEn),clean(a.noteEn||r.noteEn)].filter(Boolean);
 const englishBody=[...new Set(english)].map(paragraphs).join('');
 const evidence=Array.isArray(a.evidence)?a.evidence:Array.isArray(q.reference?.evidence)?q.reference.evidence:[];
 const refs=Array.isArray(r.referenceRecords)?r.referenceRecords:[];
 const sources=evidence.map(e=>{const title=[e.title||e.book||e.source,e.chapter,e.section,e.pdfPage?'PDF '+e.pdfPage:'',e.printedPage?'trang in '+e.printedPage:''].filter(Boolean).join(' · ');const link=safeUrl(e.url);return '<div class="quick-review-source"><p><b>'+esc(title)+'</b></p>'+paragraphs(e.finding||e.explanation)+(e.imageKey&&media[e.imageKey]?'<details><summary>Xem ảnh trang nguồn</summary>'+figure(media[e.imageKey],title)+'</details>':'')+(link?'<p><a href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">Mở nguồn</a></p>':'')+'</div>';}).join('');
 const links=refs.map(e=>{const link=safeUrl(e.url);const label=esc([e.title,e.section].filter(Boolean).join(' · '));return '<p>'+(link?'<a href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">'+label+'</a>':label)+'</p>';}).join('');
 const lessonSource=lesson.pages?.length?'<p>'+esc(lesson.book||'CAE Oxford Principles of Flight (2014)')+' · '+esc(lesson.chapter||'')+' · Trang sách '+esc(lesson.pages.join(', '))+'</p>':'';
 const simpleSource=!sources&&!lessonSource&&q.reference?.source?'<p>'+esc(q.reference.source)+(q.reference.pdfPage?' · PDF '+esc(q.reference.pdfPage):'')+'</p>':'';
 return '<details class="quick-review-explanation'+(warn?' quick-review-explanation-warning':'')+'" data-review-explanation><summary>Giải thích – Explanation'+(warn?' <span class="quick-review-explanation-status">· Cần đối chiếu</span>':'')+'</summary><div class="quick-review-explanation-body">'+(labels[status]?'<p class="quick-review-explanation-status">'+esc(labels[status])+'</p>':'')+(conclusion&&conclusion!==q.answer?'<p class="quick-review-explanation-status"><b>Kết luận đối chiếu: '+esc(conclusion)+'</b> · Key gốc: '+esc(q.answer)+'. Không thay đáp án chấm điểm.</p>':'')+(body.join('')||(!englishBody?'<p>Chưa có lời giải chi tiết trong bộ đề.</p>':''))+(englishBody?'<details'+(!body.length?' open':'')+'><summary>English explanation</summary><div lang="en">'+englishBody+'</div></details>':'')+(sources||links||lessonSource||simpleSource?'<details><summary>Tài liệu đối chiếu</summary>'+sources+links+lessonSource+simpleSource+'</details>':'')+'</div></details>';
}

export function questionRow(q,media={},lessons={}){
 const figures=q.questionFigures||[],stemFigures=figures.filter(f=>f.role!=='option');
 const images=stemFigures.map(f=>figure(media[f.imageKey],f.captionVi||f.captionEn||f.title||'Hình câu hỏi'));
 if(q.figure&&!stemFigures.some(f=>f.imageKey===q.figure))images.push(figure(media[q.figure],'Hình nguồn · '+q.uid));
 for(const file of q.importedFigures||[])if(/^[a-f0-9]{64}\.(webp|png|jpg)$/.test(file))images.push(figure('/atpl/media/'+file,'Hình câu hỏi · '+q.uid));
 const conflict=q.review?.status==='conflict'||q.audit?.status==='conflict'||q.sourceKeyAudit?.status==='conflict'||['key_conflict','stem_defect','source_missing'].includes(q.resolution?.kind);
 return `<li class="quick-review-question" data-review-id="${esc(q.id)}"><article aria-labelledby="review-question-${esc(q.id)}"><div class="quick-review-meta"><span>${esc(q.uid||q.id)}</span><span>STT ${esc(q.id)}${q.topic?' · '+esc(q.topic):''}</span></div><h2 id="review-question-${esc(q.id)}" lang="en">${esc(q.displayQuestion||q.question)}</h2>${images.join('')}${q.figureBlocked?'<p class="quick-review-note">Hình nguồn còn thiếu hoặc chưa đầy đủ.</p>':''}<ul class="quick-review-options" aria-label="Các lựa chọn">${Object.entries(q.options).map(([key,text])=>{
  const content=`<span class="quick-review-letter">${esc(key)}.</span> <span lang="en">${esc(text)}</span>`;
  const optionFigures=figures.filter(f=>f.role==='option'&&f.option===key).map(f=>figure(media[f.imageKey],'Hình đáp án '+key)).join('');
  return `<li${key===q.answer?' class="quick-review-correct"':''}>${key===q.answer?`<strong>${content}<span class="quick-review-answer-label"> ✓ Đáp án theo đề</span></strong>`:content}${optionFigures}</li>`;
 }).join('')}</ul>${questionExplanation(q,media,lessons)}${conflict?'<p class="quick-review-note">Có điểm cần đối chiếu trong đề hoặc đáp án nguồn.</p>':''}</article></li>`;
}

export function mountQuickReview(){
 const view=document.getElementById('view');
 const data=JSON.parse(document.getElementById('bank-data').textContent)[window.ATPL_SUBJECT];
 const media=JSON.parse(document.getElementById('media-data').textContent);
 const panel=document.createElement('section');panel.id='quick-review';panel.hidden=true;panel.setAttribute('aria-labelledby','quick-review-title');view.after(panel);
 const topics=[...new Set(data.questions.filter(q=>q.valid).map(q=>q.topic).filter(Boolean))];
 const total=data.questions.filter(q=>q.valid).length;
 panel.innerHTML=`<div class="quick-review-header"><button type="button" class="quiet" data-review-back>← Luyện tập</button><div class="eyebrow">QUICK REVIEW</div><h1 id="quick-review-title" tabindex="-1">Ôn nhanh · ${esc(data.info.name)}</h1><p>Toàn bộ ${total} câu hỏi · Đáp án theo bộ đề được in đậm · Bấm Giải thích dưới từng câu để xem lời giải.</p><p class="quick-review-note">${window.ATPL_SUBJECT==='MBR'?'Bộ tham khảo hiệu chỉnh.':'Giữ nguyên đáp án gốc dùng để chấm thi.'} Các điểm cần đối chiếu được ghi dưới từng câu.</p></div><div class="quick-review-filters"><label>Tìm câu hỏi<input type="search" data-review-search placeholder="Mã câu, nội dung hoặc đáp án…" autocomplete="off"></label><label>Chủ đề<select data-review-topic><option value="">Tất cả chủ đề</option>${topics.map(t=>`<option value="${esc(t)}">${esc(t)}</option>`).join('')}</select></label><button type="button" class="quiet" data-review-clear>Xóa bộ lọc</button><p data-review-count role="status" aria-live="polite"></p></div><ol class="quick-review-list" aria-label="Danh sách câu hỏi"></ol><p data-review-empty hidden>Không tìm thấy câu hỏi phù hợp. Hãy thử từ khóa khác hoặc xóa bộ lọc.</p>`;
 const search=panel.querySelector('[data-review-search]'),topic=panel.querySelector('[data-review-topic]');
 let rendered=false,previousScroll=0,opener;
 function render(){
  const questions=questionList(data.questions,{search:search.value,topic:topic.value});
  panel.querySelector('.quick-review-list').innerHTML=questions.map(q=>questionRow(q,media,data.lessons||{})).join('');
  panel.querySelector('[data-review-count]').textContent=`${questions.length} / ${total} câu hỏi`;
  panel.querySelector('[data-review-empty]').hidden=questions.length>0;
 }
 function open(button){
  opener=button;previousScroll=window.scrollY;
  if(!rendered){render();rendered=true;}
  else panel.querySelectorAll('[data-review-explanation][open]').forEach(details=>{details.open=false;});
  view.hidden=true;panel.hidden=false;
  panel.querySelector('h1').focus({preventScroll:true});window.scrollTo(0,0);
 }
 function addEntry(){
  const modes=view.querySelector('.modes');if(!modes||modes.querySelector('[data-quick-review]'))return;
  const button=document.createElement('button');button.type='button';button.className='mode';button.dataset.quickReview='';button.innerHTML='<strong>Ôn nhanh</strong><small>Toàn bộ câu hỏi · Đáp án in đậm · Bấm xem lời giải.</small>';button.addEventListener('click',()=>open(button));modes.prepend(button);
 }
 addEntry();new MutationObserver(addEntry).observe(view,{childList:true});
 panel.querySelector('[data-review-back]').addEventListener('click',()=>{panel.hidden=true;view.hidden=false;opener?.focus({preventScroll:true});window.scrollTo(0,previousScroll);});
 search.addEventListener('input',render);topic.addEventListener('change',render);
 panel.querySelector('[data-review-clear]').addEventListener('click',()=>{search.value='';topic.value='';render();search.focus();});
 panel.addEventListener('error',event=>{const img=event.target;if(img.tagName!=='IMG')return;img.hidden=true;img.closest('figure').querySelector('figcaption').textContent='Chưa tải được hình. Kết nối mạng hoặc tải offline môn này.';},true);
}
