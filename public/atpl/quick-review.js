// Read the published bank without opening a study session or changing progress.
import {citationsFor} from './book-citations.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase();


/* AGK first-batch educational illustration preview. Original bank keys and scoring unchanged.
 * Embedded assets travel with the cached shell module; no external image request. */
const AGK_VISUAL_PREVIEW={"questions":{"AGK-001":{"visual":"wing","caption":"Kết cấu cánh dạng hộp — minh họa tổng quát, không phải bản vẽ kết cấu A321 chính xác."},"AGK-002":{"visual":"wing","caption":"Kết cấu cánh dạng hộp — minh họa tổng quát, không phải bản vẽ kết cấu A321 chính xác."},"AGK-003":{"visual":"wing","caption":"Kết cấu cánh dạng hộp — minh họa tổng quát, không phải bản vẽ kết cấu A321 chính xác."},"AGK-005":{"visual":"fuselage","caption":"Kết cấu bán monocoque — khung ngang, thanh dọc và vỏ chịu lực; hình giản lược."},"AGK-006":{"visual":"bending","caption":"Mômen uốn cánh: lực nâng lên, trọng lượng nhiên liệu/động cơ xuống. Không phải quy trình nhiên liệu A321."},"AGK-009":{"visual":"fuselage","caption":"Kết cấu bán monocoque — khung ngang, thanh dọc và vỏ chịu lực; hình giản lược."},"AGK-010":{"visual":"fuselage","caption":"Kết cấu bán monocoque — khung ngang, thanh dọc và vỏ chịu lực; hình giản lược."},"AGK-011":{"visual":"coordinates","caption":"Station và Water Line xác định vị trí so với datum; không thể hiện datum chính xác của A321."},"AGK-012":{"visual":"windscreen","caption":"Mặt cắt kính nhiều lớp theo ví dụ Oxford; không xác nhận số lớp, gioăng hay vật liệu A321 cụ thể."},"AGK-013":{"visual":"cantilever","caption":"Cánh được đỡ tại gốc, không có giằng bên ngoài."},"AGK-014":{"visual":"wing","caption":"Kết cấu cánh dạng hộp — minh họa tổng quát, không phải bản vẽ kết cấu A321 chính xác."},"AGK-015":{"visual":"rib","caption":"Lỗ giảm nhẹ và mép gấp tăng cứng cục bộ; không khẳng định khoét lỗ làm tăng độ cứng tổng thể."},"AGK-017":{"visual":"balance","caption":"Đối trọng gần phía trước bản lề — minh họa nguyên lý mass balance, không phải thiết kế cánh lái A321."}},"drawings":{"wing":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 700 365\" role=\"img\" aria-label=\"Wing structure — cutaway\"><rect width=\"700\" height=\"365\" rx=\"12\" fill=\"#f4f7fa\"/><g font-family=\"Arial,sans-serif\" fill=\"#16364c\"><text x=\"22\" y=\"34\" font-size=\"22\" font-weight=\"bold\">Wing structure — cutaway</text><path d=\"M90 105L620 61L642 228L90 285Z\" fill=\"#d9e7ed\" stroke=\"#45677d\" stroke-width=\"2\"/><path d=\"M90 139L624 91L624 114L90 164Z M90 238L639 190L639 212L90 261Z\" fill=\"#426d8b\" stroke=\"#345875\" stroke-width=\"2\"/><g fill=\"#d2a663\" stroke=\"#886a37\" stroke-width=\"1.5\"><path d=\"M160 133L168 235L180 233L172 132Z\"/><path d=\"M244 125.2L252 227.2L264 225.2L256 124.2Z\"/><path d=\"M328 117.4L336 219.4L348 217.4L340 116.4Z\"/><path d=\"M412 109.6L420 211.6L432 209.6L424 108.6Z\"/><path d=\"M496 101.8L504 203.8L516 201.8L508 100.8Z\"/><path d=\"M580 94L588 196L600 194L592 93Z\"/></g><g stroke=\"#24836e\" stroke-width=\"4\"><path d=\"M90 183L633 134\"/><path d=\"M90 206L633 157\"/><path d=\"M90 224L633 175\"/></g><path d=\"M90 105L620 61L624 91L90 139Z\" fill=\"#adc1cf\" opacity=\".85\"/><path d=\"M90 261L639 212L642 228L90 285Z\" fill=\"#adc1cf\"/><g font-size=\"15\"><text x=\"24\" y=\"78\">Front spar</text><path d=\"M105 82L220 126\" stroke=\"#345875\"/><text x=\"305\" y=\"63\">Ribs</text><path d=\"M331 67L337 149\" stroke=\"#886a37\"/><text x=\"500\" y=\"278\">Rear spar</text><path d=\"M540 261L526 211\" stroke=\"#345875\"/><text x=\"176\" y=\"307\">Stringers</text><path d=\"M235 292L257 210\" stroke=\"#24836e\"/><text x=\"527\" y=\"44\">Skin</text><path d=\"M552 47L568 70\" stroke=\"#345875\"/></g><text x=\"92\" y=\"327\" font-size=\"13\">Root</text><text x=\"605\" y=\"253\" font-size=\"13\">Tip</text><text x=\"22\" y=\"344\" font-size=\"13\">AviLog original educational illustration • not to scale</text></g></svg>","fuselage":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 700 365\" role=\"img\" aria-label=\"Fuselage — stressed skin\"><rect width=\"700\" height=\"365\" rx=\"12\" fill=\"#f4f7fa\"/><g font-family=\"Arial,sans-serif\" fill=\"#16364c\"><text x=\"22\" y=\"34\" font-size=\"22\" font-weight=\"bold\">Fuselage — stressed skin</text><g stroke=\"#45677d\" stroke-width=\"2\"><path d=\"M140 91H540Q595 91 595 186Q595 281 540 281H140\" fill=\"#c8dce7\" opacity=\".65\"/><ellipse cx=\"140\" cy=\"186\" rx=\"55\" ry=\"95\" fill=\"#eef4f7\"/><ellipse cx=\"250\" cy=\"186\" rx=\"55\" ry=\"95\" fill=\"none\" stroke=\"#d0a05c\" stroke-width=\"10\"/><ellipse cx=\"365\" cy=\"186\" rx=\"55\" ry=\"95\" fill=\"none\" stroke=\"#d0a05c\" stroke-width=\"10\"/><ellipse cx=\"480\" cy=\"186\" rx=\"55\" ry=\"95\" fill=\"none\" stroke=\"#d0a05c\" stroke-width=\"10\"/><path d=\"M140 91H540M103 116H510M85 186H540M103 254H510M140 281H540\" fill=\"none\" stroke=\"#24836e\" stroke-width=\"5\"/><path d=\"M140 91H540Q585 91 592 146H140Z\" fill=\"#a6bdcb\" opacity=\".9\"/></g><g font-size=\"15\"><text x=\"24\" y=\"59\">Frames / formers</text><path d=\"M165 64L212 119\" stroke=\"#886a37\"/><text x=\"333\" y=\"64\">Stressed skin</text><path d=\"M420 68L439 102\" stroke=\"#345875\"/><text x=\"390\" y=\"314\">Stringers</text><path d=\"M420 297L421 254\" stroke=\"#24836e\"/><text x=\"24\" y=\"315\">Cabin / payload volume</text><path d=\"M125 297L140 205\" stroke=\"#345875\"/></g><text x=\"22\" y=\"344\" font-size=\"13\">AviLog original educational illustration • not to scale</text></g></svg>","bending":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 700 365\" role=\"img\" aria-label=\"Wing bending — load relief\"><rect width=\"700\" height=\"365\" rx=\"12\" fill=\"#f4f7fa\"/><g font-family=\"Arial,sans-serif\" fill=\"#16364c\"><text x=\"22\" y=\"34\" font-size=\"22\" font-weight=\"bold\">Wing bending — load relief</text><path d=\"M100 249Q330 243 630 136\" stroke=\"#426d8b\" stroke-width=\"13\" fill=\"none\"/><path d=\"M100 85V279\" stroke=\"#71899b\" stroke-width=\"15\"/><g stroke=\"#24836e\" stroke-width=\"3\" fill=\"none\"><path d=\"M190 235v-95m-8 10l8 -10 8 10\"/><path d=\"M300 215v-95m-8 10l8 -10 8 10\"/><path d=\"M410 195v-95m-8 10l8 -10 8 10\"/><path d=\"M520 175v-95m-8 10l8 -10 8 10\"/><path d=\"M610 155v-95m-8 10l8 -10 8 10\"/></g><g stroke=\"#b07836\" stroke-width=\"4\" fill=\"none\"><path d=\"M285 218v65m-8 -10l8 10 8 -10M438 185v75m-8 -10l8 10 8 -10\"/></g><text x=\"280\" y=\"80\" font-size=\"16\" fill=\"#24836e\">Distributed lift</text><text x=\"290\" y=\"308\" font-size=\"15\">Fuel / engine weight</text><text x=\"25\" y=\"307\" font-size=\"15\">Wing root</text><text x=\"540\" y=\"274\" font-size=\"15\">Opposing moments</text><text x=\"22\" y=\"344\" font-size=\"13\">AviLog original educational illustration • not to scale</text></g></svg>","coordinates":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 700 365\" role=\"img\" aria-label=\"Airframe reference coordinates\"><rect width=\"700\" height=\"365\" rx=\"12\" fill=\"#f4f7fa\"/><g font-family=\"Arial,sans-serif\" fill=\"#16364c\"><text x=\"22\" y=\"34\" font-size=\"22\" font-weight=\"bold\">Airframe reference coordinates</text><path d=\"M95 158Q113 106 188 106H575L641 146L575 218H188Q120 218 95 158Z\" fill=\"#dce8ef\" stroke=\"#45677d\" stroke-width=\"2\"/><path d=\"M168 66V285\" stroke=\"#b07836\" stroke-width=\"3\"/><path d=\"M168 265H640M168 265V66\" stroke=\"#45677d\" stroke-width=\"2\"/><g stroke=\"#24836e\" stroke-dasharray=\"6 5\"><path d=\"M250 106V265\"/><path d=\"M350 106V265\"/><path d=\"M450 106V265\"/><path d=\"M550 106V265\"/><path d=\"M168 185H642M168 135H642\"/></g><g font-size=\"15\"><text x=\"42\" y=\"80\">Station datum</text><text x=\"460\" y=\"292\">Station → aft</text><text x=\"25\" y=\"200\">WL ↑</text><text x=\"250\" y=\"280\">Horizontal datum</text></g><text x=\"22\" y=\"344\" font-size=\"13\">AviLog original educational illustration • not to scale</text></g></svg>","windscreen":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 700 365\" role=\"img\" aria-label=\"Windscreen — laminated example\"><rect width=\"700\" height=\"365\" rx=\"12\" fill=\"#f4f7fa\"/><g font-family=\"Arial,sans-serif\" fill=\"#16364c\"><text x=\"22\" y=\"34\" font-size=\"22\" font-weight=\"bold\">Windscreen — laminated example</text><g stroke=\"#45677d\" stroke-width=\"2\"><path d=\"M133 99L510 99L592 141L213 141Z\" fill=\"#b4d8eb\"/><path d=\"M133 151L510 151L592 193L213 193Z\" fill=\"#e8cc8d\"/><path d=\"M133 205L510 205L592 247L213 247Z\" fill=\"#b4d8eb\"/><path d=\"M133 99V116L213 159L592 159V141M133 151V163L213 205L592 205V193M133 205V222L213 264L592 264V247\" fill=\"#7799ae\" opacity=\".5\"/><path d=\"M150 121L495 121L561 154\" stroke=\"#24836e\" stroke-width=\"5\" fill=\"none\"/></g><g font-size=\"16\"><text x=\"24\" y=\"76\">Toughened glass</text><path d=\"M150 80L204 105\" stroke=\"#345875\"/><text x=\"24\" y=\"177\">Vinyl interlayer</text><path d=\"M145 173L191 176\" stroke=\"#886a37\"/><text x=\"411\" y=\"295\">Conductive heating layer</text><path d=\"M532 279L536 149\" stroke=\"#24836e\"/></g><text x=\"22\" y=\"344\" font-size=\"13\">AviLog original educational illustration • not to scale</text></g></svg>","cantilever":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 700 365\" role=\"img\" aria-label=\"Cantilever wing\"><rect width=\"700\" height=\"365\" rx=\"12\" fill=\"#f4f7fa\"/><g font-family=\"Arial,sans-serif\" fill=\"#16364c\"><text x=\"22\" y=\"34\" font-size=\"22\" font-weight=\"bold\">Cantilever wing</text><path d=\"M110 65V288\" stroke=\"#7893a5\" stroke-width=\"24\"/><path d=\"M122 130L630 178L630 211L122 254Z\" fill=\"#9bb9cb\" stroke=\"#345875\" stroke-width=\"3\"/><path d=\"M122 176L630 194\" stroke=\"#426d8b\" stroke-width=\"9\"/><g stroke=\"#24836e\" stroke-width=\"3\" fill=\"none\"><path d=\"M230 176v-55m-7 9l7 -9 7 9\"/><path d=\"M350 176v-55m-7 9l7 -9 7 9\"/><path d=\"M470 176v-55m-7 9l7 -9 7 9\"/><path d=\"M590 176v-55m-7 9l7 -9 7 9\"/></g><text x=\"22\" y=\"309\" font-size=\"16\">Fixed root</text><text x=\"478\" y=\"251\" font-size=\"16\">Unsupported tip</text><text x=\"257\" y=\"306\" font-size=\"16\">No external bracing</text><text x=\"22\" y=\"344\" font-size=\"13\">AviLog original educational illustration • not to scale</text></g></svg>","rib":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 700 365\" role=\"img\" aria-label=\"Wing rib — lightening holes\"><rect width=\"700\" height=\"365\" rx=\"12\" fill=\"#f4f7fa\"/><g font-family=\"Arial,sans-serif\" fill=\"#16364c\"><text x=\"22\" y=\"34\" font-size=\"22\" font-weight=\"bold\">Wing rib — lightening holes</text><path d=\"M55 226Q100 65 338 89Q525 105 650 205L650 237L55 250Z\" fill=\"#bacbd6\" stroke=\"#345875\" stroke-width=\"3\"/><path d=\"M55 226Q100 65 338 89Q525 105 650 205\" stroke=\"#69899d\" stroke-width=\"13\" fill=\"none\"/><g fill=\"#f4f7fa\" stroke=\"#a37838\" stroke-width=\"9\"><ellipse cx=\"185\" cy=\"178\" rx=\"50\" ry=\"45\"/><ellipse cx=\"315\" cy=\"183\" rx=\"53\" ry=\"42\"/><ellipse cx=\"445\" cy=\"192\" rx=\"48\" ry=\"33\"/></g><path d=\"M315 226V277H390\" stroke=\"#a37838\" stroke-width=\"2\" fill=\"none\"/><text x=\"400\" y=\"282\" font-size=\"16\">Formed edge / flange</text><path d=\"M185 178V74\" stroke=\"#345875\" stroke-width=\"2\"/><text x=\"109\" y=\"63\" font-size=\"16\">Lightening hole</text><text x=\"24\" y=\"319\" font-size=\"15\">Removes material; edge reinforcement is a design feature.</text><text x=\"22\" y=\"344\" font-size=\"13\">AviLog original educational illustration • not to scale</text></g></svg>","balance":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 700 365\" role=\"img\" aria-label=\"Control surface — mass balance\"><rect width=\"700\" height=\"365\" rx=\"12\" fill=\"#f4f7fa\"/><g font-family=\"Arial,sans-serif\" fill=\"#16364c\"><text x=\"22\" y=\"34\" font-size=\"22\" font-weight=\"bold\">Control surface — mass balance</text><path d=\"M60 171Q210 81 370 155L405 174L370 205Q210 240 60 185Z\" fill=\"#c5d8e2\" stroke=\"#345875\" stroke-width=\"2\"/><path d=\"M405 174L645 184L405 205Z\" fill=\"#8bb8cc\" stroke=\"#345875\" stroke-width=\"2\"/><circle cx=\"405\" cy=\"184\" r=\"12\" fill=\"#426d8b\"/><path d=\"M405 185L349 124\" stroke=\"#8297a7\" stroke-width=\"12\"/><rect x=\"318\" y=\"98\" width=\"54\" height=\"39\" rx=\"6\" fill=\"#d6a859\" stroke=\"#a37838\" stroke-width=\"2\"/><path d=\"M348 98V67H165\" stroke=\"#a37838\" stroke-width=\"2\" fill=\"none\"/><text x=\"24\" y=\"72\" font-size=\"16\">Balance weight</text><path d=\"M405 201V279\" stroke=\"#345875\"/><text x=\"360\" y=\"299\" font-size=\"16\">Hinge</text><text x=\"475\" y=\"235\" font-size=\"16\">Control surface</text><text x=\"24\" y=\"320\" font-size=\"15\">Mass balance changes the inertia characteristics around the hinge.</text><text x=\"22\" y=\"344\" font-size=\"13\">AviLog original educational illustration • not to scale</text></g></svg>"}};
export function agkVisualHTML(q){
 const uid=q?.uid;
 if(typeof uid!=='string'||!Object.hasOwn(AGK_VISUAL_PREVIEW.questions,uid))return '';
 const entry=AGK_VISUAL_PREVIEW.questions[uid];
 const svg=AGK_VISUAL_PREVIEW.drawings[entry.visual];
 if(!svg)return '';
 return '<figure data-agk-visual="'+esc(uid)+'" style="margin:12px 0 14px;max-width:760px"><div style="font-weight:600;font-size:14px;margin-bottom:6px">Hình minh họa kỹ thuật</div><div style="border-radius:10px;overflow:hidden;background:#f4f7fa">'+svg.replace('<svg ','<svg style="display:block;width:100%;height:auto" ')+'</div><figcaption style="font-size:12px;line-height:1.5;margin-top:6px">'+esc(entry.caption)+' · Bản thử nghiệm</figcaption></figure>';
}
export function mountAGKStudyVisuals(view,questions){
 if(!view||!Array.isArray(questions))return ()=>{};
 const byID=new Map(questions.map(q=>[String(q.id),q]));
 const draw=()=>{
  for(const card of view.querySelectorAll('.qcard[data-question-id]')){
   const explanation=card.querySelector('.explanation');
   if(!explanation||explanation.querySelector('[data-agk-visual]'))continue;
   const html=agkVisualHTML(byID.get(card.dataset.questionId));
   if(!html)continue;
   const focus=explanation.querySelector('.answer-focus');
   if(focus)focus.insertAdjacentHTML('afterend',html);
   else explanation.insertAdjacentHTML('afterbegin',html);
  }
 };
 draw();
 const observer=new MutationObserver(draw);
 observer.observe(view,{childList:true,subtree:true});
 return ()=>observer.disconnect();
}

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
// Reuse the published question-to-book index; a topic match is not proof.
export function mappedQuestionSources(uid){
 if(typeof uid!=='string'||!/^[-A-Za-z0-9_]+$/.test(uid)||['constructor','prototype','__proto__','toString','valueOf','hasOwnProperty','isPrototypeOf','propertyIsEnumerable','toLocaleString','__defineGetter__','__defineSetter__','__lookupGetter__','__lookupSetter__'].includes(uid))return [];
 try{return citationsFor(uid).filter(s=>s&&s.title&&Number.isInteger(s.pdfPage)&&s.pdfPage>0&&s.pdfPage<=s.pdfPages);}catch{return [];}
}
function mappedSourcesHTML(mapped){
 return mapped.map(s=>{
  const title=[s.title,s.edition,s.chapter?'Chương '+s.chapter:'',s.section,s.printedPage?'Trang sách '+s.printedPage:'','PDF '+s.pdfPage+'/'+s.pdfPages].filter(Boolean).join(' · ');
  const link=safeUrl(s.url),image=s.image?.url;
  return '<article class="quick-review-source" data-mapped-source="'+esc(s.id)+'"><small>'+ (s.role==='primary'?'Nguồn sách chính':'Tài liệu bổ trợ')+'</small><p><b>'+esc(title)+'</b></p>'+paragraphs(s.summaryVi)+paragraphs(s.noteVi)+(typeof image==='string'&&/^\/atpl\/media\/[a-f0-9]{64}\.(webp|png|jpg)$/.test(image)?'<details><summary>Ảnh trang sách</summary>'+figure(image,title)+'</details>':'')+(link?'<p><a href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">Mở tài liệu</a></p>':s.sourceFile?'<p>Tệp nguồn: '+esc(s.sourceFile)+'</p>':'')+'</article>';
 }).join('');
}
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
 const mapped=mappedQuestionSources(q.uid),mappedHTML=mappedSourcesHTML(mapped);
 const sourceStatus=mapped.length?'Có ánh xạ trang sách · '+mapped.length+' nguồn':evidence.length||lessonSource||q.reference?.pdfPage?'Có chỉ dẫn nguồn trong lời giải':refs.length||q.reference?.source?'Có tài liệu tham khảo · chưa có ánh xạ trang sách':'Chưa có nguồn đối chiếu cụ thể';
 const simpleSource=!sources&&!lessonSource&&q.reference?.source?'<p>'+esc(q.reference.source)+(q.reference.pdfPage?' · PDF '+esc(q.reference.pdfPage):'')+'</p>':'';
 return '<details class="quick-review-explanation'+(warn?' quick-review-explanation-warning':'')+'" data-review-explanation><summary>Giải thích – Explanation'+(warn?' <span class="quick-review-explanation-status">· Cần đối chiếu</span>':'')+'</summary><div class="quick-review-explanation-body">'+(labels[status]?'<p class="quick-review-explanation-status">'+esc(labels[status])+'</p>':'')+(conclusion&&conclusion!==q.answer?'<p class="quick-review-explanation-status"><b>Kết luận đối chiếu: '+esc(conclusion)+'</b> · Key gốc: '+esc(q.answer)+'. Không thay đáp án chấm điểm.</p>':'')+(body.join('')||(!englishBody?'<p>Chưa có lời giải chi tiết trong bộ đề.</p>':''))+(englishBody?'<details'+(!body.length?' open':'')+'><summary>English explanation</summary><div lang="en">'+englishBody+'</div></details>':'')+'<p class="quick-review-source-status" data-review-source-status>'+esc(sourceStatus)+'</p>'+(mappedHTML||sources||links||lessonSource||simpleSource?'<details data-review-sources><summary>Tài liệu đối chiếu</summary>'+mappedHTML+sources+links+lessonSource+simpleSource+'<p>Trang nguồn hỗ trợ nguyên lý hoặc phương pháp; không tự xác nhận đáp án gốc. Tài liệu cũ có thể không phản ánh quy định hiện hành.</p></details>':'')+'</div></details>';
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
 }).join('')}</ul>${agkVisualHTML(q)}${questionExplanation(q,media,lessons)}${conflict?'<p class="quick-review-note">Có điểm cần đối chiếu trong đề hoặc đáp án nguồn.</p>':''}</article></li>`;
}

// Separate, device-local bookmark for quick review; never touches scored sessions.
export function quickReviewKey(subject,uid=null){
 return 'avilog.quickReview.v1:'+encodeURIComponent(subject)+':'+(uid?'user:'+encodeURIComponent(uid):'guest');
}
export function resumeReview(questions,saved){
 const search=typeof saved?.search==='string'?saved.search:'',topic=typeof saved?.topic==='string'?saved.topic:'';
 let list=questionList(questions,{search,topic}),filters={search,topic};
 if(!list.length){filters={search:'',topic:''};list=questionList(questions,filters);}
 const index=list.findIndex(q=>String(q.uid||q.id)===String(saved?.question??''));
 return {list,index:Math.max(0,index),...filters};
}
export function readReviewPosition(storage,key){
 try{const value=JSON.parse(storage?.getItem(key)||'null');return value&&typeof value==='object'?value:null;}catch{return null;}
}
export function saveReviewPosition(storage,key,question,filters){
 if(!storage||!question)return false;
 try{storage.setItem(key,JSON.stringify({question:String(question.uid||question.id),search:filters.search,topic:filters.topic}));return true;}catch{return false;}
}
// Read-only learning analytics: historical attempts are not a prediction of exam performance.
// Suggested intervals derived from existing aggregate history, not a new
// mastery score or a record of spaced-repetition grading events.
export function spacedReviewPlan(questions,state={},now=Date.now()){
 const wrong=new Set(Array.isArray(state?.wrong)?state.wrong.map(String):[]),progress=state?.progress||{},due=[],later=[],undated=[];
 for(const q of questions){
  if(!q.valid||!Object.hasOwn(progress,String(q.id)))continue;
  const p=progress[q.id];
  if(!Number.isSafeInteger(p?.attempts)||p.attempts<1||!Number.isSafeInteger(p.correct)||p.correct<0||p.correct>p.attempts)continue;
  const markedWrong=wrong.has(String(q.id)),lastWrong=typeof p.lastSelected==='string'&&Object.hasOwn(q.options||{},p.lastSelected)&&p.lastSelected!==q.answer;
  const rate=p.correct/p.attempts;
  const interval=markedWrong||lastWrong?0:rate<.6?1:rate<.8?3:p.correct<2?1:p.correct<4?3:p.correct<7?7:14;
  const last=typeof p.lastAt==='number'?p.lastAt:typeof p.lastAt==='string'?Date.parse(p.lastAt):NaN;
  const row={id:q.id,uid:q.uid||String(q.id),interval,rate,wrong:markedWrong||lastWrong};
  if(!Number.isFinite(last)||last<=0||last>now){undated.push(row);continue;}
  row.dueAt=last+interval*86400000;
  (row.dueAt<=now?due:later).push(row);
 }
 const cmp=(a,b)=>Number(b.wrong)-Number(a.wrong)||a.rate-b.rate||(a.dueAt||0)-(b.dueAt||0)||String(a.uid).localeCompare(String(b.uid));
 due.sort(cmp);undated.sort(cmp);later.sort((a,b)=>a.dueAt-b.dueAt||cmp(a,b));
 const queue=[...due,...undated];
 return {due:due.length,undated:undated.length,later:later.length,nextDueAt:later[0]?.dueAt??null,queue:queue.slice(0,20)};
}
// Exam practice indicators, not an official examination pass threshold.
export function examReadiness(state,coverage,now=Date.now()){
 const minScore=85,minCoverage=80,minSize=30,minReports=3,windowDays=30;
 const rows=[],seen=new Set();
 for(const r of Array.isArray(state?.examHistory)?state.examHistory:[]){
  const at=typeof r?.at==='number'?r.at:typeof r?.at==='string'?Date.parse(r.at):NaN;
  if(!Number.isFinite(at)||at<=0||at>now||now-at>windowDays*86400000||!Number.isSafeInteger(r.size)||r.size<minSize||!Number.isSafeInteger(r.correct)||r.correct<0||r.correct>r.size)continue;
  const key=at+':'+r.size+':'+r.correct;if(seen.has(key))continue;seen.add(key);
  rows.push({at,size:r.size,correct:r.correct,percent:Math.round(100*r.correct/r.size)});
 }
 rows.sort((a,b)=>b.at-a.at);
 const recent=rows.slice(0,minReports),total=recent.reduce((n,r)=>n+r.size,0),correct=recent.reduce((n,r)=>n+r.correct,0);
 const enough=recent.length>=minReports,covered=coverage.total>0?Math.round(coverage.seen/coverage.total*100):null;
 const goal=enough&&covered!==null&&coverage.seen/coverage.total>=minCoverage/100&&recent.every(r=>r.correct/r.size>=minScore/100);
 return {coverage:covered,recent,average:total?Math.round(100*correct/total):null,goal,status:!enough?'insufficient':goal?'goal':'review',minScore,minCoverage,minSize,minReports,windowDays};
}
function readinessHTML(r){
 const label=r.status==='goal'?'Đạt mục tiêu ôn nội bộ':r.status==='insufficient'?'Chưa đủ bài thi thử':'Cần củng cố thêm';
 return '<section class="smart-exam-plan" data-exam-readiness="'+r.status+'"><div class="smart-learning-title"><strong>Exam Readiness</strong><small>'+label+'</small></div><div class="smart-learning-metrics"><div><small>Độ bao phủ</small><strong>'+(r.coverage===null?'—':r.coverage+'%')+'</strong></div><div><small>Điểm thi thử TB</small><strong>'+(r.average===null?'—':r.average+'%')+'</strong></div><div><small>Bài đủ điều kiện</small><strong>'+r.recent.length+'/'+r.minReports+'</strong></div></div><details><summary>Chi tiết mục tiêu</summary>'+(r.recent.length?'<div class="smart-exam-scores">'+r.recent.map((v,i)=>'<div><small>Bài '+(i+1)+' · '+v.correct+'/'+v.size+' câu</small><strong>'+v.percent+'%</strong></div>').join('')+'</div>':'<p>Chưa có bài thi thử phù hợp.</p>')+'<p>Mục tiêu tự ôn: bao phủ ít nhất 80%, 3 bài gần nhất trong 30 ngày, mỗi bài ít nhất 30 câu và đạt 85%. Đây là tiêu chí nội bộ, không phải chuẩn thi chính thức hay dự báo khả năng đậu. Có thể lặp lại câu đã gặp.</p></details></section>';
}
export function learningTopicModel(questions,state={},now=Date.now()){
 const groups=new Map(),wrong=new Set(Array.isArray(state?.wrong)?state.wrong.map(String):[]),progress=state?.progress||{};
 const all={total:0,seen:0,attempts:0,correct:0,wrong:0},priority=[];
 for(const q of questions){
  if(!q.valid)continue;
  const topic=typeof q.topic==='string'&&q.topic.trim()?q.topic:'';
  if(!groups.has(topic))groups.set(topic,{topic,total:0,seen:0,attempts:0,correct:0,wrong:0});
  const g=groups.get(topic),p=Object.hasOwn(progress,String(q.id))?progress[q.id]:null;
  const known=Number.isSafeInteger(p?.attempts)&&p.attempts>0&&Number.isSafeInteger(p.correct)&&p.correct>=0&&p.correct<=p.attempts;
  for(const row of [all,g]){row.total++;if(known){row.seen++;row.attempts+=p.attempts;row.correct+=p.correct;if(wrong.has(String(q.id)))row.wrong++;}}
  if(known&&wrong.has(String(q.id)))priority.push({id:q.id,topic,uid:q.uid||String(q.id),rate:p.correct/p.attempts});
 }
 const topics=[...groups.values()].map(g=>({...g,accuracy:g.attempts?Math.round(g.correct/g.attempts*100):null,sample:g.seen>=5?'adequate':'small'})).sort((a,b)=>b.wrong-a.wrong||(a.accuracy??101)-(b.accuracy??101)||a.topic.localeCompare(b.topic));
 priority.sort((a,b)=>a.rate-b.rate||String(a.uid).localeCompare(String(b.uid)));
 return {...all,accuracy:all.attempts?Math.round(all.correct/all.attempts*100):null,topics,priority:priority.slice(0,10),review:spacedReviewPlan(questions,state,now),readiness:examReadiness(state,all,now)};
}
export function renderLearningTopics(model){
 const rows=model.topics.slice(0,100).map((g,i)=>'<div class="smart-topic-row"><div><strong>'+esc(g.topic||'Chưa phân nhóm')+'</strong><small>'+g.seen+'/'+g.total+' đã làm · '+g.wrong+' câu cần ôn'+(g.sample==='small'?' · Ít dữ liệu':'')+'</small></div><span>'+ (g.accuracy===null?'—':g.accuracy+'%')+'</span>'+(g.topic?'<button type="button" class="quiet" data-smart-topic="'+i+'">Ôn</button>':'')+'</div>').join('');
 const review=model.review||{due:0,undated:0,later:0,queue:[]};
 const schedule='<section class="smart-review-plan"><div class="smart-learning-title"><strong>Ôn theo lịch</strong><small>'+review.due+' đến hạn'+(review.undated?' · '+review.undated+' thiếu mốc':'')+'</small></div><details class="smart-review-detail"><summary>Chi tiết lịch ôn</summary><div class="smart-learning-metrics"><div><small>Đến hạn</small><strong>'+review.due+'</strong></div><div><small>Thiếu mốc giờ</small><strong>'+review.undated+'</strong></div><div><small>Chưa đến hạn</small><strong>'+review.later+'</strong></div></div></details>'+(review.queue.length?'<button type="button" class="quiet" data-smart-due>Ôn '+review.queue.length+' câu theo lịch</button>':'<p>Chưa có câu đến hạn hoặc thiếu mốc giờ.</p>')+'<p class="smart-review-disclaimer">Xem đáp án không tính là lượt trả lời.</p></section>';
 return '<div class="smart-learning-title"><strong>Smart Learning</strong><small>Dựa trên lịch sử đã lưu của môn này</small></div><div class="smart-learning-metrics"><div><small>Đã làm</small><strong data-smart-seen>'+model.seen+'/'+model.total+'</strong></div><div><small>Đúng theo lượt</small><strong>'+(model.accuracy===null?'—':model.accuracy+'%')+'</strong></div><div><small>Cần ôn lại</small><strong data-smart-wrong>'+model.wrong+'</strong></div></div><details class="smart-learning-topics"><summary>Phân tích chủ đề</summary>'+rows+'<p>Ít dữ liệu: dưới 5 câu khác nhau đã làm. Không phải dự báo điểm thi.</p></details>'+(model.priority.length?'<button type="button" class="quiet" data-smart-priority>Ôn '+model.priority.length+' câu ưu tiên</button>':'<p>Chưa có câu sai được ghi nhận trong tiến độ hiện tại.</p>')+schedule+(model.readiness?readinessHTML(model.readiness):'');
}
export function mountQuickReview({uid=null,writable=true,readProgress=()=>null}={}){
 const view=document.getElementById('view');
 const data=JSON.parse(document.getElementById('bank-data').textContent)[window.ATPL_SUBJECT];
 const media=JSON.parse(document.getElementById('media-data').textContent);
 if(window.ATPL_SUBJECT==='AGK'){const stop=mountAGKStudyVisuals(view,data.questions);window.addEventListener('pagehide',stop,{once:true});}
 const panel=document.createElement('section');panel.id='quick-review';panel.hidden=true;panel.setAttribute('aria-labelledby','quick-review-title');view.after(panel);
 const topics=[...new Set(data.questions.filter(q=>q.valid).map(q=>q.topic).filter(Boolean))];
 const total=data.questions.filter(q=>q.valid).length;
 const key=quickReviewKey(window.ATPL_SUBJECT,uid);
 let storage=null;try{storage=window.localStorage;}catch{}
 let transitioning=false;window.addEventListener('atpl-account-changing',()=>{transitioning=true;});
 panel.innerHTML=`<div class="quick-review-header"><button type="button" class="quiet" data-review-back aria-label="Trở về luyện tập">← Thoát</button><h1 id="quick-review-title" tabindex="-1">Ôn nhanh</h1><p data-review-save role="status" class="quick-review-note"></p></div><details class="quick-review-filter-box"><summary>Tìm / Chủ đề</summary><div class="quick-review-filters"><label>Tìm câu hỏi<input type="search" data-review-search placeholder="Mã câu, nội dung hoặc đáp án…" autocomplete="off"></label><label>Chủ đề<select data-review-topic><option value="">Tất cả chủ đề</option>${topics.map(t=>`<option value="${esc(t)}">${esc(t)}</option>`).join('')}</select></label><button type="button" class="quiet" data-review-clear>Xóa bộ lọc</button></div></details><div class="quick-review-position"><p data-review-count role="status" aria-live="polite"></p><form data-review-jump><label for="quick-review-number">Đến câu</label><input id="quick-review-number" type="number" min="1" inputmode="numeric" required aria-label="Số thứ tự trong danh sách đang ôn"><button type="submit" class="quiet">Đi</button></form></div><ol class="quick-review-list" aria-label="Câu hỏi hiện tại"></ol><p data-review-empty hidden>Không tìm thấy câu hỏi phù hợp. Hãy thử từ khóa khác hoặc xóa bộ lọc.</p><nav class="quick-review-nav" aria-label="Chuyển câu"><button type="button" class="quiet" data-review-prev>← Câu trước</button><button type="button" data-review-next>Câu tiếp →</button></nav>`;
 const search=panel.querySelector('[data-review-search]'),topic=panel.querySelector('[data-review-topic]'),number=panel.querySelector('#quick-review-number'),prev=panel.querySelector('[data-review-prev]'),next=panel.querySelector('[data-review-next]'),jump=panel.querySelector('[data-review-jump]');
 const filterBox=panel.querySelector('.quick-review-filter-box'),saveLabel=panel.querySelector('[data-review-save]');
 let questions=[],index=0,previousScroll=0,opener,priorityIds=null,selectedOrder=null;
 function draw({move=false}={}){
  const q=questions[index];
  panel.querySelector('.quick-review-list').innerHTML=q?questionRow(q,media,data.lessons||{}):'';
  panel.querySelector('[data-review-count]').textContent=q?`Câu ${index+1} / ${questions.length}${questions.length!==total?' · lọc từ '+total+' câu':''}`:'0 / '+total+' câu';
  panel.querySelector('[data-review-empty]').hidden=Boolean(q);
  prev.disabled=!q||index===0;next.disabled=!q||index>=questions.length-1;
  number.max=String(Math.max(1,questions.length));number.value=q?String(index+1):'';number.disabled=!q;jump.querySelector('button').disabled=!q;
  if(q&&selectedOrder){saveLabel.textContent='Danh sách gợi ý · không thay đổi vị trí ôn thường';}
  else if(q){const saved=writable&&!transitioning&&saveReviewPosition(storage,key,q,{search:search.value,topic:topic.value});saveLabel.textContent=saved?'✓ Đã lưu':'Chưa lưu được vị trí';}
  else saveLabel.textContent='Giữ vị trí trước đó';
  if(move&&q){const heading=panel.querySelector('.quick-review-question h2');heading.tabIndex=-1;heading.focus({preventScroll:true});window.scrollTo(0,0);}
 }
 function filter(){
  const current=questions[index],id=current&&String(current.uid||current.id);
  questions=questionList(data.questions,{search:search.value,topic:topic.value}).filter(q=>!priorityIds||priorityIds.has(String(q.id)));
  if(selectedOrder)questions.sort((a,b)=>selectedOrder.get(String(a.id))-selectedOrder.get(String(b.id)));
  index=Math.max(0,questions.findIndex(q=>String(q.uid||q.id)===id));draw();
 }
 function open(button,selection=null){
  if(transitioning)return;opener=button;previousScroll=window.scrollY;priorityIds=null;selectedOrder=null;
  const restored=resumeReview(data.questions,readReviewPosition(storage,key));
  search.value=restored.search;topic.value=restored.topic;
  if(topic.value!==restored.topic){topic.value='';questions=questionList(data.questions,{search:search.value,topic:''});index=Math.max(0,questions.findIndex(q=>String(q.uid||q.id)===String(restored.list[restored.index]?.uid||restored.list[restored.index]?.id)));}else{questions=restored.list;index=restored.index;}
  if(selection){search.value='';topic.value=selection.topic||'';priorityIds=selection.ids?new Set(selection.ids.map(String)):null;selectedOrder=selection.ids?new Map(selection.ids.map((id,i)=>[String(id),i])):null;questions=questionList(data.questions,{topic:topic.value}).filter(q=>!priorityIds||priorityIds.has(String(q.id)));if(selectedOrder)questions.sort((a,b)=>selectedOrder.get(String(a.id))-selectedOrder.get(String(b.id)));index=0;}
  filterBox.open=false;view.hidden=true;panel.hidden=false;document.body.classList.add('quick-review-active');draw();
  panel.querySelector('h1').focus({preventScroll:true});window.scrollTo(0,0);
 }
 let displayedModel=null,displayedHTML='';
 function refreshSmart({force=false}={}){
  if(transitioning||view.hidden||document.hidden)return;
  const smart=view.querySelector('[data-smart-learning]');if(!smart||(!force&&smart.contains(document.activeElement)))return;
  let model;try{model=learningTopicModel(data.questions,readProgress()||{});}catch{model=learningTopicModel(data.questions);}
  const html=renderLearningTopics(model);
  displayedModel=model;if(html===displayedHTML&&smart.childElementCount)return;
  const open=[...smart.querySelectorAll('details')].map(d=>d.open);
  smart.innerHTML=html;smart.querySelectorAll('details').forEach((d,i)=>{d.open=Boolean(open[i]);});displayedHTML=html;
 }
 function addEntry(){
  const modes=view.querySelector('.modes');if(!modes)return;
  if(!modes.querySelector('[data-smart-learning]')){
   const smart=document.createElement('section');smart.className='smart-learning-card';smart.dataset.smartLearning='';
   smart.addEventListener('click',event=>{if(transitioning)return;const model=displayedModel;if(!model)return;const topicButton=event.target.closest('[data-smart-topic]'),priorityButton=event.target.closest('[data-smart-priority]'),dueButton=event.target.closest('[data-smart-due]');if(topicButton){const row=model.topics[Number(topicButton.dataset.smartTopic)];if(row?.topic)open(topicButton,{topic:row.topic});}else if(priorityButton&&model.priority.length)open(priorityButton,{ids:model.priority.map(q=>q.id)});else if(dueButton&&model.review.queue.length)open(dueButton,{ids:model.review.queue.map(q=>q.id)});});modes.prepend(smart);displayedHTML='';refreshSmart({force:true});
  }
  if(modes.querySelector('[data-quick-review]'))return;
  const button=document.createElement('button');button.type='button';button.className='mode';button.dataset.quickReview='';button.innerHTML='<strong>Ôn nhanh</strong><small>Từng câu · Đáp án in đậm · Tự lưu vị trí ôn.</small>';button.addEventListener('click',()=>open(button));modes.prepend(button);
 }
 addEntry();new MutationObserver(addEntry).observe(view,{childList:true});
 const refresh=()=>refreshSmart();window.addEventListener('focus',refresh);window.addEventListener('atpl-local-change',refresh);document.addEventListener('visibilitychange',refresh);const refreshTimer=setInterval(refresh,60000);window.addEventListener('pagehide',()=>{clearInterval(refreshTimer);window.removeEventListener('focus',refresh);window.removeEventListener('atpl-local-change',refresh);document.removeEventListener('visibilitychange',refresh);},{once:true});
 panel.querySelector('[data-review-back]').addEventListener('click',()=>{panel.hidden=true;view.hidden=false;document.body.classList.remove('quick-review-active');opener?.focus({preventScroll:true});window.scrollTo(0,previousScroll);refreshSmart();});
 search.addEventListener('input',filter);topic.addEventListener('change',filter);
 panel.querySelector('[data-review-clear]').addEventListener('click',()=>{priorityIds=null;selectedOrder=null;search.value='';topic.value='';filter();search.focus();});
 prev.addEventListener('click',()=>{if(index>0){index--;draw({move:true});}});
 next.addEventListener('click',()=>{if(index+1<questions.length){index++;draw({move:true});}});
 jump.addEventListener('submit',event=>{event.preventDefault();const target=Number(number.value)-1;if(Number.isInteger(target)&&target>=0&&target<questions.length){index=target;draw({move:true});}});
 panel.addEventListener('error',event=>{const img=event.target;if(img.tagName!=='IMG')return;img.hidden=true;img.closest('figure').querySelector('figcaption').textContent='Chưa tải được hình. Kết nối mạng hoặc tải offline môn này.';},true);
}
