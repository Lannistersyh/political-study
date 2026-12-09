'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root='/Users/admin/开发项目/political-study';
const read=file=>JSON.parse(fs.readFileSync(root+'/reference/'+file,'utf8'));
const context={window:{}};vm.runInNewContext(fs.readFileSync(root+'/dist/data.js','utf8'),context);
const data=context.window.STUDY_DATA,original=JSON.parse(JSON.stringify(data.history.exercises));
const books=JSON.parse(JSON.stringify(data.sources)),byExam=new Map(data.history.exercises.map(q=>[q.year+'-'+q.originalNumber,q]));
const sources=new Map((data.history.insightSources||[]).map(s=>[s.id,s]));
const clean=value=>JSON.parse(JSON.stringify(value,(key,v)=>/^(absolutePath|localPath|archivePath)$/.test(key)?undefined:v));
const inputs=[read('fiveyear-2022.json'),read('fiveyear-2023.json')];
for(const input of inputs){
 const questions=input.exercises;assert.equal(questions.length,33);
 assert.deepEqual(questions.map(q=>q.originalNumber).sort((a,b)=>a-b),Array.from({length:33},(_,i)=>i+1));
 for(const q of questions){
  assert.equal(q.year,input.year);assert.equal(q.type,q.originalNumber<=16?'single':'multi');
  assert.deepEqual(q.options.map(o=>o.key),['A','B','C','D']);assert(q.options.every(o=>o.text.trim()));
  assert(q.answer.length>0&&q.answer.every(a=>['A','B','C','D'].includes(a)));
  if(q.type==='single')assert.equal(q.answer.length,1);else assert(q.answer.length>=2);
  assert(q.prompt&&q.explanation&&q.topic&&q.subject);
  const old=byExam.get(q.year+'-'+q.originalNumber);
  if(old){assert.deepEqual([...old.answer].sort(),[...q.answer].sort(),'Answer differs for '+old.id);continue;}
  data.history.exercises.push(clean(q));byExam.set(q.year+'-'+q.originalNumber,q);
 }
 for(const s of input.bibliography||[])sources.set(s.id,clean(s));
 data.contentVerification??={};data.contentVerification[input.year]=clean(input.verification);
}
const essays=read('fiveyear-essays.json');assert.equal(essays.length,20);
for(const essay of essays){
 assert([2022,2023,2025,2026].includes(essay.year));assert(essay.number>=34&&essay.number<=38);
 assert.equal(essay.referencePoints.reduce((n,p)=>n+p.maxPoints,0),10,essay.id);
 assert(essay.materials&&essay.prompt&&essay.referencePoints.every(p=>p.label&&p.text));
 if(essay.referenceKind==='teaching'){assert(essay.referenceSources.length);assert.equal(essay.sourcePages.length,0);}
 if(!data.essays.some(e=>e.id===essay.id))data.essays.push(clean(essay));
}
data.history.insightSources=[...sources.values()];
for(const year of [2022,2023,2024,2025,2026]){
 const qs=data.history.exercises.filter(q=>q.year===year),es=data.essays.filter(e=>e.year===year);
 assert.equal(qs.length,33,year+' choices');assert.equal(es.length,5,year+' essays');
 assert.equal(qs.filter(q=>q.type==='single').length,16);assert.equal(qs.filter(q=>q.type==='multi').length,17);
 assert.deepEqual(Array.from(es,e=>e.number).sort((a,b)=>a-b),[34,35,36,37,38]);
}
data.examPapers=[2026,2025,2024,2023,2022].map(year=>({
 year,choiceCount:33,choiceMax:50,essayCount:5,essayMax:50,
 ...(year===2022?{sourceUrl:'https://hdwlpx.com/upload/default/20240713/bf3a13a4484da4f7a691fcd913699db8.pdf',sourceTitle:'2022 年原卷与机构参考资料'}:year===2023?{sourceUrl:'https://31202860.s21i.faiusr.com/61/ABUIABA9GAAg0OyMvQYo6OiH2QQ.pdf',sourceTitle:'2023 年原卷与机构参考资料'}:{sourceFile:'政治近3年试卷.pdf',questionPages:[{2024:3,2025:17,2026:29}[year]],answerPages:[{2024:15,2025:27,2026:40}[year]]}),
 verificationNote:'选择题按原题号核验；教学解析、自评要点与原卷答案分开标注；时政题保留考试当年语境。'
}));
for(const old of original){assert.deepEqual(JSON.parse(JSON.stringify(data.history.exercises.find(q=>q.id===old.id))),old,'Existing question changed: '+old.id);}
assert.deepEqual(JSON.parse(JSON.stringify(data.sources)),books);
assert.equal(new Set(data.history.exercises.map(q=>q.id)).size,data.history.exercises.length);
fs.writeFileSync(root+'/dist/data.js','window.STUDY_DATA='+JSON.stringify(data)+';\n');
fs.writeFileSync(root+'/reference/fiveyear-merge-receipt.json',JSON.stringify({years:[2022,2023,2024,2025,2026],choices:165,essays:25,bankCount:data.history.exercises.length,originalQuestionIdsPreserved:true,originalEssaysPreserved:true,checkedAt:'2026-11-17'},null,2));
console.log('PASS 2022–2026: 165 choices and 25 essays; '+data.history.exercises.length+' total choices; original IDs and question contents preserved');
