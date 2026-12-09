/* Daily planning and personal review data; no browser dependencies. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.StudyCoach=api;})(typeof window!=='undefined'?window:globalThis,function(){
 'use strict';
 const reasons={concept:'概念混淆',history:'史实与时间',memory:'记忆不牢',reading:'审题遗漏',multiple:'多选判断',unassigned:'尚未归因'};
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
 const arr=x=>Array.isArray(x)?x:[];
 function localDate(value){const d=new Date(value===undefined?Date.now():value);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
 function migrate(raw,questions){
  const state={...raw},known=new Set(questions.map(q=>q.id));
  state.questionMeta=Object.fromEntries(Object.entries(obj(raw.questionMeta)).filter(([id])=>known.has(id)).map(([id,v])=>{v=obj(v);return[id,{saved:v.saved===true,reason:reasons[v.reason]?v.reason:'unassigned',note:typeof v.note==='string'?v.note.slice(0,12000):'',updatedAt:typeof v.updatedAt==='string'?v.updatedAt:null}];}));
  state.sessions=arr(raw.sessions).map(s=>({...s,flaggedIds:[...new Set(arr(s.flaggedIds))].filter(id=>arr(s.questionIds).includes(id))}));
  state.studyLog=arr(raw.studyLog).filter(e=>e&&['read','note'].includes(e.kind)&&typeof e.itemId==='string'&&Number.isFinite(Date.parse(e.at))).map(e=>({...e}));
  state.dailyPlans={...obj(raw.dailyPlans)};
  state.practiceResume=raw.practiceResume&&known.has(raw.practiceResume.questionId)?{...raw.practiceResume}:null;
  return state;
 }
 function makePlan(state,questions,units,now){
  const date=localDate(now),minutes=Math.max(5,Math.min(300,Number(state.goal?.dailyMinutes)||45));
  const limit=minutes<15?3:minutes<30?6:10;
  const answers=obj(state.answers),known=new Set(questions.map(q=>q.id));
  const reviewIds=questions.filter(q=>answers[q.id]&&Number.isFinite(Date.parse(answers[q.id].nextReviewAt))&&Date.parse(answers[q.id].nextReviewAt)<=new Date(now??Date.now()).getTime()).sort((a,b)=>Number(answers[a.id].correct)-Number(answers[b.id].correct)||Date.parse(answers[a.id].nextReviewAt)-Date.parse(answers[b.id].nextReviewAt)).slice(0,Math.min(5,limit)).map(q=>q.id);
  const subjects=['theory','china','history','ethics','current'];
  const weakness=id=>{const done=questions.filter(q=>q.subject===id&&answers[q.id]);return done.length?done.filter(q=>!answers[q.id].correct).length/done.length:1;};
  subjects.sort((a,b)=>weakness(b)-weakness(a));
  const buckets=subjects.map(id=>questions.filter(q=>q.subject===id&&!arr(answers[q.id]?.selected).length&&!reviewIds.includes(q.id)).map(q=>q.id));
  const newIds=[];
  while(newIds.length<limit-reviewIds.length&&buckets.some(x=>x.length))for(const bucket of buckets)if(bucket.length&&newIds.length<limit-reviewIds.length)newIds.push(bucket.shift());
  const unread=units.filter(u=>!arr(state.read).includes(u.id));
  const readingId=unread.find(u=>u.id===state.lastUnit)?.id||unread[0]?.id||null;
  return{date,minutes,readingId,reviewIds,newIds,questionIds:[...reviewIds,...newIds].filter(id=>known.has(id)),createdAt:new Date(now??Date.now()).toISOString()};
 }
 function planStatus(plan,state,now){
  const today=localDate(now),answered=new Set(arr(state.attempts).filter(a=>!a.migratedUnknownDate&&arr(a.selected).length&&localDate(a.at)===today).map(a=>a.questionId));
  const reviewDone=arr(plan.reviewIds).filter(id=>answered.has(id)).length,newDone=arr(plan.newIds).filter(id=>answered.has(id)).length;
  const readingDone=!!plan.readingId&&arr(state.read).includes(plan.readingId);
  const total=arr(plan.questionIds).length+(plan.readingId?1:0),done=reviewDone+newDone+(readingDone?1:0);
  return{reviewDone,newDone,readingDone,total,done,percent:total?Math.round(done/total*100):100,remainingIds:arr(plan.questionIds).filter(id=>!answered.has(id))};
 }
 function reviewStats(state,questions){
  const wrong=questions.filter(q=>state.answers?.[q.id]&&!state.answers[q.id].correct),saved=questions.filter(q=>state.questionMeta?.[q.id]?.saved);
  const counts=Object.fromEntries(Object.keys(reasons).map(k=>[k,0]));
  wrong.forEach(q=>{const reason=state.questionMeta?.[q.id]?.reason;counts[reasons[reason]?reason:'unassigned']++;});
  return{wrong,saved,counts};
 }
 function reasoningFor(state,id){return{saved:false,reason:'unassigned',note:'',...obj(state.questionMeta?.[id])};}
 return{reasons,localDate,migrate,makePlan,planStatus,reviewStats,reasoningFor};
});
