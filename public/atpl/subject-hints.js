// Source-format observations: retrospective only, not knowledge or grading.
// Generalized rules matched >=95% of at least 15 applicable questions in these exact bank versions.
// MET retains its curated hints; library rates are a separate unfiltered scan of the same question texts.
export const HINT_BANKS={
  "COM": {
    "url": "/atpl/banks/COM-fc42112256529341.html",
    "rules": {
      "dots": [
        31,
        32
      ],
      "period": [
        392,
        396
      ],
      "space": [
        80,
        82
      ]
    }
  },
  "INS": {
    "url": "/atpl/banks/INS-71f0eb25593b7fab.html",
    "rules": {
      "period": [
        555,
        558
      ],
      "capital": [
        408,
        421
      ]
    }
  },
  "MET": {
    "url": "/atpl/banks/MET-3e51693bc4f6f38b.html",
    "rules": {"dots":[310,324],"period":[570,575],"space":[51,54]}
  },
  "RNAV": {
    "url": "/atpl/banks/RNAV-d5035a0b3d2b628f.html",
    "rules": {
      "dots": [
        179,
        186
      ],
      "space": [
        79,
        81
      ]
    }
  },
  "LAW": {
    "url": "/atpl/banks/LAW-80e2a57df600873f.html",
    "rules": {
      "space": [
        55,
        56
      ]
    }
  },
  "HUM": {
    "url": "/atpl/banks/HUM-ad4f5dd0f8aa8a03.html",
    "rules": {
      "period": [
        491,
        491
      ],
      "space": [
        72,
        72
      ]
    }
  },
  "FPL": {
    "url": "/atpl/banks/FPL-cc5b79720758b082.html",
    "rules": {
      "dots": [
        24,
        25
      ],
      "space": [
        28,
        29
      ]
    }
  },
  "GNAV": {
    "url": "/atpl/banks/GNAV-61e176a3c92128d3.html",
    "rules": {
      "dots": [
        63,
        66
      ]
    }
  }
};
function odd(q,test){
 const entries=Object.entries(q.options||{});
 if(entries.length!==4||!entries.every(([k,v])=>/^[ABCD]$/.test(k)&&typeof v==="string"))return null;
 const yes=entries.filter(([k,v])=>test(v)),no=entries.filter(([k,v])=>!test(v));
 return yes.length===1?{key:yes[0][0],present:true}:no.length===1?{key:no[0][0],present:false}:null;
}
const RULES={
 dots:q=>{const m=String(q.question||"").match(/(?:^|[^.])(\.{1,4})\s*\?\s*$/);return m?{key:"ABCD"[m[1].length-1],label:"Cuối câu hỏi có "+m[1].length+" dấu chấm trước dấu hỏi"}:null;},
 period:q=>{const p=odd(q,s=>/\.\s*$/.test(s));return p?{...p,label:p.present?"Lựa chọn duy nhất có dấu chấm cuối":"Lựa chọn duy nhất không có dấu chấm cuối"}:null;},
 space:q=>{const p=odd(q,s=>/ {2,}|\s[,.;:?!]|[,;:](?=[A-Za-z])/.test(s));return p?{...p,label:"Cách đặt khoảng trắng hoặc dấu câu khác biệt"}:null;},
 capital:q=>{const p=odd(q,s=>/[a-z]\s+[A-Z][a-z]/.test(s.slice(1)));return p?{...p,label:"Cách viết hoa giữa phương án khác biệt"}:null;}
};
export function subjectHints(code,q){
 const config=HINT_BANKS[code];if(!config||!q?.valid)return [];
 return Object.entries(config.rules).flatMap(([id,[hits,total]])=>{const p=RULES[id](q);return p?[{...p,hits,total}]:[];});
}
export function mountSubjectHints(){
 const code=window.ATPL_SUBJECT,config=HINT_BANKS[code];
 if(!config||code==="MET"||location.pathname!==config.url)return;
 const view=document.getElementById("view"),source=document.getElementById("bank-data");
 if(!view||!source)return;
 let data;try{data=JSON.parse(source.textContent)[code];}catch{return;}
 const qs=new Map((data?.questions||[]).map(q=>[Number(q.id),q]));
 function render(){
  const card=view.querySelector("article.qcard[data-question-id]");
  if(!card||card.querySelector("[data-subject-hint]"))return;
  const feedback=card.querySelector(".selection-note"),revealed=card.querySelector(".answer-option.correct:disabled");
  if(!feedback||!revealed)return;
  const q=qs.get(Number(card.dataset.questionId));
  if(!q||revealed.dataset.key!==q.answer)return;
  const found=subjectHints(code,q);if(!found.length)return;
  const conflict=found.some(r=>r.key!==q.answer);
  const el=document.createElement("aside");el.className="callout"+(conflict?" warning":"");el.dataset.subjectHint="";el.setAttribute("aria-label","Mẹo nhận dạng");
  const title=document.createElement("strong");title.textContent="💡 Mẹo nhận dạng";el.append(title);
  for(const r of found){const p=document.createElement("div");p.textContent=r.label+" → "+r.key+" ("+r.hits+"/"+r.total+" câu khớp key gốc).";el.append(p);}
  const caution=document.createElement("small");caution.style.display="block";caution.style.marginTop="6px";
  caution.textContent=conflict?"Ngoại lệ: dấu hiệu không thống nhất hoặc không khớp đáp án gốc ("+q.answer+"). Không dùng để kết luận.":"Thống kê trên bộ đề này, không phải căn cứ kiến thức hay bảo đảm cho đề thi khác.";
  el.append(caution);feedback.after(el);
 }
 render();new MutationObserver(render).observe(view,{childList:true});
}
