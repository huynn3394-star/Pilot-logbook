import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {questionList,questionRow,questionExplanation,quickReviewKey,resumeReview,readReviewPosition,saveReviewPosition} from '../public/atpl/quick-review.js';

test('quick review includes every usable question and bolds the original key across all banks',async()=>{
 const catalog=JSON.parse(await readFile('public/atpl/catalog.json','utf8'));
 for(const bank of catalog.banks){
  const html=await readFile('public'+bank.url,'utf8');
  const data=JSON.parse(html.match(/id="bank-data"[^>]*>(.*?)<\/script>/s)[1])[bank.code];
  const before=JSON.stringify(data),questions=questionList(data.questions);
  assert.equal(questions.length,bank.count,bank.code);
  for(const q of questions){
   const row=questionRow(q);
   assert.equal((row.match(/<strong>/g)||[]).length,1,q.uid);
   assert(row.includes(`<strong><span class="quick-review-letter">${q.answer}.</span>`),q.uid);
  }
  const first=questions[0];
  assert(questionList(data.questions,{search:first.uid}).some(q=>q.id===first.id));
  if(first.topic)assert(questionList(data.questions,{topic:first.topic}).every(q=>q.topic===first.topic));
  assert.equal(questionList(data.questions,{search:'no-such-question-xyz98765'}).length,0);
  assert.equal(JSON.stringify(data),before,'review does not mutate '+bank.code);
 }
});

test('quick review explanations are independently collapsed by default, retaining warnings and source text',()=>{
 const q={id:1,uid:'MET-1',valid:true,question:'Example?',options:{A:'Yes',B:'No'},answer:'A',review:{vi:'Giải thích mẫu',en:'Example explanation',status:'conflict',referenceRecords:[{title:'Oxford ATPL',url:'https://example.com/book'}]}};
 const html=questionExplanation(q);
 assert.match(html,/^<details class="quick-review-explanation quick-review-explanation-warning" data-review-explanation><summary>Giải thích – Explanation/);
 assert.match(html,/Cần đối chiếu/);
 assert.match(html,/Giải thích mẫu/);
 assert.match(html,/English explanation/);
 assert.match(html,/Oxford ATPL/);
 assert.match(html,/<\/div><\/details>$/);
 assert.match(questionRow(q),/<\/ul><details class="quick-review-explanation/);
 assert.match(questionExplanation({answer:'A'}),/Chưa có lời giải chi tiết/);
});

test('quick review resumes stable question UID and filter per subject and account without changing practice',()=>{
 const data=[{id:1,uid:'a',valid:true,topic:'Wind',question:'One',options:{A:'a'}},{id:2,uid:'b',valid:true,topic:'Wind',question:'Two',options:{A:'b'}},{id:3,uid:'c',valid:true,topic:'Cloud',question:'Three',options:{A:'c'}}];
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const key=quickReviewKey('MET','user1');assert.notEqual(key,quickReviewKey('MET'));assert.notEqual(key,quickReviewKey('POF','user1'));assert.notEqual(key,quickReviewKey('MET','user2'));
 assert.equal(saveReviewPosition(storage,key,data[1],{search:'',topic:'Wind'}),true);
 const result=resumeReview(data,readReviewPosition(storage,key));assert.equal(result.index,1);assert.equal(result.list[result.index].uid,'b');assert.equal(result.topic,'Wind');
 const reordered=resumeReview([data[1],data[0],data[2]],readReviewPosition(storage,key));assert.equal(reordered.index,0);assert.equal(reordered.list[0].uid,'b');
 assert.equal(resumeReview(data,{question:'missing',topic:'deleted'}).list.length,3);
 assert.equal(saveReviewPosition(null,key,data[0],{}),false);assert.equal(readReviewPosition({getItem:()=>'{bad'},key),null);
 assert.equal(saveReviewPosition(storage,key,null,{}),false);assert.equal(readReviewPosition(storage,key).question,'b');
});

import {learningTopicModel,renderLearningTopics} from '../public/atpl/quick-review.js';
test('smart learning reads only valid bank IDs, measures attempt-weighted accuracy, prioritizes recorded wrong answers without mutation',()=>{const qs=[{id:1,uid:'MET-1',valid:true,topic:'Wind'},{id:2,valid:true,topic:'Wind'},{id:3,valid:true,topic:'Cloud'},{id:4,valid:true},{id:5,valid:false,topic:'Wind'}],state={progress:{1:{attempts:3,correct:1},2:{attempts:1,correct:1},3:{attempts:2,correct:2},5:{attempts:99,correct:0},99:{attempts:9,correct:0}},wrong:[1,5,99]},before=JSON.stringify({qs,state}),m=learningTopicModel(qs,state);assert.equal(m.total,4);assert.equal(m.seen,3);assert.equal(m.attempts,6);assert.equal(m.accuracy,67);assert.equal(m.wrong,1);assert.equal(m.topics[0].topic,'Wind');assert.equal(m.topics[0].accuracy,50);assert.equal(m.topics[0].sample,'small');assert.deepEqual(m.priority.map(x=>x.id),[1]);assert.match(renderLearningTopics(m),/Ôn 1 câu ưu tiên/);assert.match(renderLearningTopics(m),/Ít dữ liệu/);assert.equal(JSON.stringify({qs,state}),before);});
test('smart learning empty and malformed progress never produces invented mastery or unsafe markup',()=>{const qs=[{id:1,valid:true,topic:'<script>'}],m=learningTopicModel(qs,{progress:{1:{attempts:1,correct:9}},wrong:[1]});assert.equal(m.accuracy,null);assert.equal(m.seen,0);assert.equal(m.priority.length,0);const html=renderLearningTopics(m);assert.doesNotMatch(html,/<script>/);assert.match(html,/&lt;script&gt;/);assert.match(html,/Chưa có câu sai/);});

import {spacedReviewPlan} from '../public/atpl/quick-review.js';
test('spaced review uses real saved timestamps, wrong first, bounded queue and conservative missing dates',()=>{const now=Date.parse('2026-12-22T10:00:00Z'),day=86400000;const qs=Array.from({length:8},(_,i)=>({id:i+1,uid:'MET-'+(i+1),valid:i!==7,answer:'A',options:{A:'yes',B:'no'}}));const state={wrong:[1],progress:{1:{attempts:5,correct:4,lastAt:now},2:{attempts:1,correct:1,lastAt:now-day},3:{attempts:7,correct:7,lastAt:now-7*day},4:{attempts:4,correct:4,lastAt:now-7*day},5:{attempts:2,correct:2,lastAt:null},6:{attempts:2,correct:1,lastAt:now+day},7:{attempts:3,correct:2,lastSelected:'B',lastAt:now},8:{attempts:1,correct:0,lastAt:now}}},before=JSON.stringify(state),p=spacedReviewPlan(qs,state,now);assert.equal(p.due,4);assert.equal(p.undated,2);assert.equal(p.later,1);assert.equal(p.nextDueAt,now+7*day);assert.deepEqual(p.queue.slice(0,2).map(x=>x.id),[7,1]);assert.equal(JSON.stringify(state),before);assert.match(renderLearningTopics(learningTopicModel(qs,state,now)),/Ôn 6 câu theo lịch/);});
test('spaced review never schedules unseen or invalid counts; due boundary and limit exact',()=>{const now=Date.parse('2026-12-22T10:00:00Z'),qs=Array.from({length:31},(_,i)=>({id:i+1,valid:true})),state={progress:Object.fromEntries(qs.slice(0,30).map(q=>[q.id,{attempts:1,correct:1,lastAt:now-86400000}]))};assert.equal(spacedReviewPlan(qs,state,now-1).due,0);assert.equal(spacedReviewPlan(qs,state,now).due,30);assert.equal(spacedReviewPlan(qs,state,now).queue.length,20);assert.equal(spacedReviewPlan(qs,{},now).queue.length,0);});

import {mappedQuestionSources} from '../public/atpl/quick-review.js';
test('quick review exposes published question-specific source pages without changing the source key',()=>{for(const uid of ['FPL-01-001','GNAV-05-037']){const mapped=mappedQuestionSources(uid);assert(mapped.length>0);const q={id:1,uid,valid:true,question:'Original?',answer:'A',options:{A:'Yes',B:'No'},review:{status:'limited',vi:'Giải thích mẫu'}},before=JSON.stringify(q),html=questionRow(q);assert.match(html,/Có ánh xạ trang sách/);assert.match(html,/data-mapped-source=/);assert.match(html,/PDF \d+\/\d+/);assert.match(html,/Cần đối chiếu/);assert.match(html,/<strong><span class="quick-review-letter">A\.<\/span>/);assert.equal((html.match(/<strong>/g)||[]).length,1);assert.equal(JSON.stringify(q),before);}assert.deepEqual(mappedQuestionSources('constructor'),[]);assert.deepEqual(mappedQuestionSources('unknown'),[]);assert.match(questionExplanation({uid:'unknown',answer:'A'}),/Chưa có nguồn đối chiếu cụ thể/);assert.match(questionExplanation({uid:'unknown',answer:'A',review:{referenceRecords:[{title:'General book'}]}}),/chưa có ánh xạ trang sách/);});

import {examReadiness} from '../public/atpl/quick-review.js';
test('exam readiness requires three recent substantial reports, coverage and unrounded score targets',()=>{const now=Date.parse('2026-12-22T10:00:00Z'),d=86400000,examHistory=[{at:now-d,size:40,correct:35},{at:now-2*d,size:40,correct:36},{at:now-3*d,size:40,correct:34},{at:now-40*d,size:40,correct:40},{at:now,size:5,correct:5},{at:now+d,size:40,correct:40},{at:now-2*d,size:40,correct:36}],state={examHistory},before=JSON.stringify(state);const m=examReadiness(state,{seen:80,total:100},now);assert.equal(m.status,'goal');assert.equal(m.recent.length,3);assert.equal(m.average,88);assert.equal(examReadiness(state,{seen:79,total:100},now).status,'review');assert.equal(examReadiness({examHistory:examHistory.slice(0,2)},{seen:100,total:100},now).status,'insufficient');assert.equal(examReadiness({examHistory:[{at:now,size:200,correct:169},...examHistory.slice(0,2)]},{seen:80,total:100},now).status,'review');assert.equal(JSON.stringify(state),before);});
test('exam readiness never treats study accuracy as a mock exam or missing coverage as mastery',()=>{const now=Date.parse('2026-12-22T10:00:00Z'),m=learningTopicModel([{id:1,valid:true,topic:'Wind'}],{progress:{1:{attempts:10,correct:10}},examHistory:[]},now);assert.equal(m.accuracy,100);assert.equal(m.readiness.average,null);assert.equal(m.readiness.status,'insufficient');assert.match(renderLearningTopics(m),/Chưa đủ bài thi thử/);assert.match(renderLearningTopics(m),/không phải chuẩn thi chính thức/);assert.equal(examReadiness({}, {seen:0,total:0},now).coverage,null);});

test('compact smart learning keeps due summary and actionable queue without expanded schedule by default',()=>{const now=Date.parse('2026-12-22T10:00:00Z'),q={id:1,valid:true,answer:'A',options:{A:'yes',B:'no'}},model=learningTopicModel([q],{wrong:[1],progress:{1:{attempts:1,correct:0,lastAt:now,lastSelected:'B'}}},now),html=renderLearningTopics(model);assert.match(html,/data-smart-seen>1\/1/);assert.match(html,/data-smart-wrong>1/);assert.match(html,/1 đến hạn/);assert.match(html,/<details class="smart-review-detail"><summary>Chi tiết lịch ôn/);assert.match(html,/data-smart-due>Ôn 1 câu theo lịch/);assert.match(html,/data-exam-readiness="insufficient"/);});
