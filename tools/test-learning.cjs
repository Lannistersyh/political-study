'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root='/Users/admin/Projects/political-study';
class Element {
  constructor(id=''){this.id=id;this.dataset={};this.innerHTML='';this.textContent='';this.value='';this.open=false;this.events={};this.className='';this.checked=false;const set=new Set();this.classList={add:x=>set.add(x),remove:x=>set.delete(x),toggle:(x,v)=>{if(v===undefined)v=!set.has(x);v?set.add(x):set.delete(x);return v;},contains:x=>set.has(x)};}
  addEventListener(type,fn){this.events[type]=fn;}showModal(){this.open=true;}close(){this.open=false;}focus(){}click(){this.events.click?.({target:this});}closest(){return this;}matches(sel){return sel==='[data-daily]'&&'daily'in this.dataset;}
}
function environment(snapshot){
 const nodes=new Map(),handlers={},windowHandlers={},stored=new Map(snapshot?[['principles-times-v1',JSON.stringify(snapshot)]]:[]),blobs=[];
 const get=s=>{if(!nodes.has(s))nodes.set(s,new Element(s.replace(/^#/,'')));return nodes.get(s);};
 const clock={now:new Date('2026-11-13T12:00:00').getTime()};
 class TestDate extends Date{constructor(...args){super(...(args.length?args:[clock.now]));}static now(){return clock.now;}}
 let hash='';const location={};Object.defineProperty(location,'hash',{get:()=>hash,set:v=>{const old=hash;hash=v.startsWith('#')?v:'#'+v;if(hash!==old)windowHandlers.hashchange?.();}});
 const document={querySelector:get,querySelectorAll:()=>[],addEventListener:(t,f)=>handlers[t]=f,createElement:()=>new Element(),title:'',baseURI:'http://localhost:4173/'};
 const intervals=[];
 const ctx={window:{addEventListener:(t,f)=>windowHandlers[t]=f,scrollTo(){}},document,location,localStorage:{getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v)},Blob,URL:{createObjectURL:blob=>{blobs.push(blob);return'blob:mock';},revokeObjectURL(){}},setTimeout:()=>1,clearTimeout(){},setInterval:fn=>{intervals.push(fn);return intervals.length;},console,Date:TestDate};
 vm.createContext(ctx);for(const file of ['data.js','history-insights.js','choice-philosophy.js','scoring.js','coach.js','learning.js','workflow.js','app.js'])vm.runInContext(fs.readFileSync(root+'/dist/'+file,'utf8'),ctx,{filename:file});
 const read=s=>JSON.parse(vm.runInContext('JSON.stringify('+s+')',ctx));
 const run=s=>vm.runInContext(s,ctx);
 const click=(action,data={})=>{const target=new Element();target.dataset={action,...data};handlers.click({target});};
 const change=(id,value,extra={})=>{const target=get('#'+id);target.value=value;Object.assign(target,extra);handlers.change({target});};
 return{get,handlers,windowHandlers,stored,ctx,clock,location,read,run,click,change,intervals,blobs};
}
let passed=0,failed=0;
async function test(label,fn){try{await fn();passed++;console.log('PASS '+label);}catch(e){failed++;console.error('FAIL '+label+': '+e.message);}}
(async()=>{
 await test('all 11 routes render with actual data and scoring/learning modules',()=>{const e=environment();for(const route of ['home','philosophy','history','practice','review','notes','library','progress','assessment','courses','essays']){e.location.hash=route;assert(e.get('#app').innerHTML.length>100,route);assert(e.get('#pageTitle').textContent,route);}});
 await test('legacy answers migrate once and preserve first/latest statistics',()=>{const probe=environment();const q=probe.ctx.window.STUDY_DATA.history.exercises.find(q=>q.type==='single');const bad=q.options.find(o=>!q.answer.includes(o.key)).key;const old={read:['marx-01'],notes:[{id:'n',title:'旧笔记',body:'保留',updated:'2026-11-12'}],answers:{[q.id]:{selected:[bad],correct:false,answeredAt:'2026-11-12T12:00:00'}},daily:{}};const e=environment(old);assert.equal(e.read('state.attempts.length'),1);e.click('go-question',{id:q.id});e.click('option',{key:q.answer[0]});e.click('submit');assert.equal(e.read('scoreSummary().firstAccuracy'),0);assert.equal(e.read('scoreSummary().latestAccuracy'),100);assert.equal(e.read('state.notes[0].body'),'保留');const reloaded=environment(JSON.parse(e.stored.get('principles-times-v1')));assert.equal(reloaded.read('state.attempts.length'),2);assert.equal(reloaded.read('scoreSummary().firstAccuracy'),0);});
 await test('objective session has 33 questions/50 points and reveals no analysis before finish',()=>{const e=environment();e.location.hash='assessment';e.get('#objectiveYear').value='2025';e.get('#objectiveMinutes').value='55';e.click('exam-start',{type:'objective'});assert.equal(e.read('activeExam().questionIds.length'),33);assert.equal(e.read('activeExam().maxScore'),50);assert(!e.get('#app').innerHTML.includes('参考答案'));assert(!e.get('#app').innerHTML.includes('exam-review-body'));});
 await test('exam selections survive reload and deadline does not reset',()=>{const e=environment();e.location.hash='assessment';e.get('#objectiveYear').value='2024';e.get('#objectiveMinutes').value='55';e.click('exam-start',{type:'objective'});const q=e.read('questions.find(q=>q.id===activeExam().questionIds[0])');e.click('exam-option',{key:q.answer[0]});const originalDeadline=e.read('activeExam().deadlineAt');const saved=JSON.parse(e.stored.get('principles-times-v1'));const again=environment(saved);again.clock.now+=5*60000;again.location.hash='assessment';assert.equal(again.read('activeExam().deadlineAt'),originalDeadline);assert.deepEqual(again.read('activeExam().answers['+JSON.stringify(q.id)+']'),[q.answer[0]]);assert.equal(again.read('window.StudyScore.remainingSeconds(activeExam(),Date.now())'),50*60);});
 await test('deadline auto-finishes on load, counts unanswered zero, persists one result',()=>{const e=environment();e.location.hash='assessment';e.get('#miniSubject').value='all';e.get('#miniCount').value='10';e.get('#miniMinutes').value='3';e.click('exam-start',{type:'mini'});const first=e.read('questions.find(q=>q.id===activeExam().questionIds[0])');for(const key of first.answer)e.click('exam-option',{key});const snapshot=JSON.parse(e.stored.get('principles-times-v1'));const reload=environment(snapshot);reload.clock.now+=4*60000;reload.location.hash='assessment';reload.windowHandlers.load();assert.equal(reload.read('state.sessions[0].status'),'finished');assert.equal(reload.read('state.sessions[0].result.unanswered'),9);assert.equal(reload.read('state.sessions[0].result.score'),first.type==='multi'?2:1);assert.equal(reload.read('state.sessions[0].result.durationSeconds'),180);assert.equal(reload.read('state.sessions[0].result.reason'),'timeout');assert.equal(reload.read('state.attempts.length'),10);reload.intervals.forEach(fn=>fn());assert.equal(reload.read('state.attempts.length'),10);assert.equal(JSON.parse(reload.stored.get('principles-times-v1')).sessions[0].status,'finished');});
 await test('late option clicks cannot change expired saved answers',()=>{const e=environment();e.location.hash='assessment';e.get('#miniSubject').value='all';e.get('#miniCount').value='10';e.get('#miniMinutes').value='3';e.click('exam-start',{type:'mini'});e.clock.now+=181000;e.click('exam-option',{key:'A'});assert.equal(e.read('state.sessions[0].status'),'finished');assert.equal(e.read('state.sessions[0].result.unanswered'),10);assert.deepEqual(e.read('state.sessions[0].answers'),{});});
 await test('manual finish uses exact earned points and repeats are idempotent',()=>{const e=environment();e.location.hash='assessment';e.get('#miniSubject').value='all';e.get('#miniCount').value='10';e.get('#miniMinutes').value='15';e.click('exam-start',{type:'mini'});const q=e.read('questions.find(q=>q.id===activeExam().questionIds[0])');for(const key of q.answer)e.click('exam-option',{key});e.clock.now+=60000;e.click('exam-confirm');assert(e.get('#modalContent').innerHTML.includes('确认提交'));e.click('exam-finish');assert.equal(e.read('state.sessions[0].result.score'),q.type==='multi'?2:1);assert.equal(e.read('state.attempts.length'),10);assert(e.get('#app').innerHTML.includes('逐题回看'));e.click('exam-finish');assert.equal(e.read('state.attempts.length'),10);});
 await test('dashboard subject-practice clears stale year/type/mode filters',()=>{const e=environment();e.run("quizYear='2024';quizFilter='multi';quizMode='wrong';");e.location.hash='progress';e.click('subject-practice',{subject:'china'});assert.equal(e.read('quizSubject'),'china');assert.equal(e.read('quizYear'),'all');assert.equal(e.read('quizFilter'),'all');assert.equal(e.read('quizMode'),'all');assert(e.read('getQuizPool()').every(q=>q.subject==='china'));});
 await test('due-review includes due questions despite old practice-year filter',()=>{const e=environment();const q=e.ctx.window.STUDY_DATA.history.exercises.find(q=>q.year===2025);e.run(`window.StudyScore.recordAttempt(state,questions.find(q=>q.id===${JSON.stringify(q.id)}),[],{at:'2026-11-11T12:00:00'});quizYear='2024';`);e.location.hash='progress';e.click('review-due');assert.equal(e.read('quizYear'),'all');assert(e.read('getQuizPool()').some(x=>x.id===q.id));});
 await test('essays save typed outline and self-check score independently of objective attempts',()=>{const e=environment();const essay=e.ctx.window.STUDY_DATA.essays[0];e.location.hash='essays';const input=e.get('#essayAnswer');input.dataset.essay=essay.id;input.value='先解释概念，再联系材料。';e.handlers.input({target:input});const check=new Element();check.dataset={essay:essay.id,essayCheck:'0'};check.checked=true;e.handlers.change({target:check});assert.equal(e.read('state.essayResponses['+JSON.stringify(essay.id)+'].text'),input.value);assert.equal(e.read('state.essayResponses['+JSON.stringify(essay.id)+'].selfScore'),essay.referencePoints[0].maxPoints);assert.equal(e.read('state.attempts.length'),0);const loaded=environment(JSON.parse(e.stored.get('principles-times-v1')));loaded.location.hash='essays';assert(loaded.get('#app').innerHTML.includes('先解释概念'));assert.equal(loaded.read('state.essayResponses['+JSON.stringify(essay.id)+'].selfScore'),essay.referencePoints[0].maxPoints);});
 await test('course and history read statuses save without duplicate counts',()=>{const e=environment();const course=e.ctx.window.STUDY_DATA.courses[0],event=e.ctx.window.STUDY_DATA.history.timeline[0];e.click('course-read',{id:course.id});e.click('course-read',{id:course.id});e.click('history-read',{id:event.id});e.click('history-read',{id:event.id});assert.deepEqual(e.read('state.courseRead'),[course.id]);assert.deepEqual(e.read('state.historyRead'),[event.id]);});
 await test('export backup carries results, essay self-scores, and state version',async()=>{const e=environment();e.run("state.essayResponses={sample:{text:'保留',checks:[0],selfScore:2}};");e.click('backup-export');const backup=JSON.parse(await e.blobs[0].text());assert.equal(backup.app,'原理与时代');assert.equal(backup.version,2);assert.equal(backup.essayResponses.sample.selfScore,2);assert(Array.isArray(backup.sessions));assert(Array.isArray(backup.attempts));});
 await test('valid legacy backup restores via preview and keeps source answers',async()=>{const e=environment();const q=e.ctx.window.STUDY_DATA.history.exercises[0];const backup={app:'原理与时代',version:1,read:['marx-02'],answers:{[q.id]:{selected:q.answer,correct:true,answeredAt:'2026-11-11T12:00:00'}},notes:[{id:'back',title:'旧札记',body:'旧内容',updated:'2026-11-11'}],daily:{}};e.ctx.testFile={size:JSON.stringify(backup).length,text:async()=>JSON.stringify(backup)};e.run('prepareBackupImport(testFile)');await new Promise(setImmediate);assert(e.get('#modalContent').innerHTML.includes('合并学习记录'));e.click('backup-restore');assert.deepEqual(e.read('state.read'),['marx-02']);assert.equal(e.read('state.notes[0].body'),'旧内容');assert.equal(e.read('state.attempts.length'),1);assert.equal(e.read('state.answers['+JSON.stringify(q.id)+'].correct'),true);
 });
 await test('malformed active session in backup is rejected before replacing usable state',async()=>{const e=environment();e.location.hash='assessment';const backup={app:'原理与时代',version:2,read:[],answers:{},notes:[],sessions:[{id:'broken',status:'active',questionIds:[],answers:{},startedAt:'invalid',deadlineAt:'invalid'}]};e.ctx.testFile={size:400,text:async()=>JSON.stringify(backup)};e.run('prepareBackupImport(testFile)');await new Promise(setImmediate);assert.equal(e.read('pendingImport'),null,'invalid session was accepted for restoration');assert.equal(e.read('state.sessions.length'),0);});

 await test('import accumulates phone answers and scores, keeps local drafts, and survives reload',async()=>{
  const phone=environment();
  const [first,second]=phone.read('questions.filter(q=>q.type==="single").slice(0,2)');
  const submit=(device,q,keys)=>{
   device.click('go-question',{id:q.id});
   for(const key of keys)device.click('option',{key});
   device.click('submit');
  };
  const essay=phone.read('D.essays[0]');
  phone.location.hash='essays';
  const input=phone.get('#essayAnswer');
  input.dataset.essay=essay.id;
  input.value='手机原有提纲';
  phone.handlers.input({target:input});
  submit(phone,first,[first.options.find(o=>!first.answer.includes(o.key)).key]);
  phone.click('question-save',{id:first.id});
  const before=phone.read('state');
  const backupDevice=environment(before);
  backupDevice.clock.now+=60000;
  submit(backupDevice,first,first.answer);
  submit(backupDevice,second,second.answer);
  backupDevice.location.hash='assessment';
  backupDevice.get('#miniSubject').value='all';
  backupDevice.get('#miniCount').value='5';
  backupDevice.get('#miniMinutes').value='15';
  backupDevice.click('exam-start',{type:'mini'});
  backupDevice.click('exam-finish');
  backupDevice.click('backup-export');
  const backup=JSON.parse(await backupDevice.blobs[0].text());
  backup.essayResponses[essay.id].text='备份中的不同提纲';
  const backupText=JSON.stringify(backup);
  phone.ctx.mergeFile={size:backupText.length,text:async()=>backupText};
  await phone.run('prepareBackupImport(mergeFile)');
  const setItem=phone.ctx.localStorage.setItem;
  phone.ctx.localStorage.setItem=()=>{throw new Error('quota');};
  phone.click('backup-restore');
  assert.deepEqual(phone.read('state.attempts'),before.attempts);
  assert.equal(phone.get('#modal').open,true);
  phone.ctx.localStorage.setItem=setItem;
  phone.click('backup-restore');
  const count=phone.read('state.attempts.length');
  assert.equal(count,backup.attempts.length);
  await phone.run('prepareBackupImport(mergeFile)');
  phone.click('backup-restore');
  const reload=environment(JSON.parse(phone.stored.get('principles-times-v1')));
  const after=reload.read('state');
  assert.equal(after.attempts.length,count);
  assert(after.attempts.some(a=>a.id===before.attempts[0].id&&!a.correct));
  assert(after.attempts.some(a=>a.questionId===second.id&&a.correct));
  assert.equal(after.sessions[0].result.score,backup.sessions[0].result.score);
  assert.equal(after.essayResponses[essay.id].text,'手机原有提纲');
  assert.equal(after.questionMeta[first.id].saved,true);
 });

 await test('daily plan remains fixed after practice and completion advances automatically',()=>{const e=environment();const plan=e.read('ensureDailyPlan()');assert.equal(plan.questionIds.length,10);assert.equal(new Set(plan.questionIds).size,10);const q=e.read('questions.find(q=>q.id==='+JSON.stringify(plan.questionIds[0])+')');e.click('go-question',{id:q.id});for(const key of q.answer)e.click('option',{key});e.click('submit');const after=e.read('ensureDailyPlan()');assert.deepEqual(after.questionIds,plan.questionIds);e.click('daily-practice',{kind:'all'});assert.equal(e.read('getQuizPool()[0].id'),plan.questionIds[1]);assert.equal(e.read('window.StudyCoach.planStatus(ensureDailyPlan(),state,Date.now()).done'),1);e.click('mark-read',{id:plan.readingId});assert.equal(e.read('window.StudyCoach.planStatus(ensureDailyPlan(),state,Date.now()).readingDone'),true);const reload=environment(JSON.parse(e.stored.get('principles-times-v1')));assert.deepEqual(reload.read('ensureDailyPlan().questionIds'),plan.questionIds);});
 await test('practice draft survives refresh without creating a grade',()=>{const e=environment(),q=e.ctx.window.STUDY_DATA.history.exercises.find(q=>q.type==='multi');e.click('go-question',{id:q.id});e.click('option',{key:q.options[1].key});assert.equal(e.read('state.attempts.length'),0);const snapshot=JSON.parse(e.stored.get('principles-times-v1'));const loaded=environment(snapshot);loaded.location.hash='practice';assert.equal(loaded.read('getQuizPool()[quizIndex].id'),q.id);assert.deepEqual(loaded.read('selection'),[q.options[1].key]);assert.equal(loaded.read('revealed'),false);assert.equal(loaded.read('state.attempts.length'),0);});
 await test('revealed practice restores analysis and submitting again cannot fabricate an answer history',()=>{const e=environment(),q=e.ctx.window.STUDY_DATA.history.exercises[0];e.click('go-question',{id:q.id});for(const key of q.answer)e.click('option',{key});e.click('submit');const loaded=environment(JSON.parse(e.stored.get('principles-times-v1')));loaded.location.hash='practice';assert.equal(loaded.read('revealed'),true);assert(loaded.get('#app').innerHTML.includes('参考答案'));loaded.click('submit');assert.equal(loaded.read('state.attempts.length'),1);});
 await test('bookmark, error reason and reflection notes survive reload and backup restoration',async()=>{const e=environment(),q=e.ctx.window.STUDY_DATA.history.exercises[0];e.click('question-save',{id:q.id});const reason=new Element();reason.dataset={reflectionReason:q.id};reason.value='reading';e.handlers.change({target:reason});const note=new Element();note.dataset={reflectionNote:q.id};note.value='先检查题干的时间限制，<script>不能作为HTML执行</script>';e.handlers.input({target:note});const snapshot=JSON.parse(e.stored.get('principles-times-v1'));const loaded=environment(snapshot);assert.equal(loaded.read('questionMeta('+JSON.stringify(q.id)+').saved'),true);assert.equal(loaded.read('questionMeta('+JSON.stringify(q.id)+').reason'),'reading');loaded.location.hash='review';loaded.click('review-view',{view:'saved'});assert(loaded.get('#app').innerHTML.includes('&lt;script&gt;'));assert(!loaded.get('#app').innerHTML.includes('<script>'));const backup={app:'原理与时代',...snapshot};const target=environment();target.ctx.coachBackup={size:JSON.stringify(backup).length,text:async()=>JSON.stringify(backup)};target.run('prepareBackupImport(coachBackup)');await new Promise(setImmediate);target.click('backup-restore');assert.equal(target.read('questionMeta('+JSON.stringify(q.id)+').saved'),true);assert.equal(target.read('questionMeta('+JSON.stringify(q.id)+').reason'),'reading');assert.equal(target.read('questionMeta('+JSON.stringify(q.id)+').note'),note.value);});
 await test('new-question set stays stable when current answer is submitted',()=>{const e=environment();e.click('practice-scope',{mode:'new'});const q=e.read('getQuizPool()[quizIndex]'),count=e.read('getQuizPool().length');for(const key of q.answer)e.click('option',{key});e.click('submit');assert.equal(e.read('getQuizPool()[quizIndex].id'),q.id);assert.equal(e.read('getQuizPool().length'),count);assert.equal(e.read('revealed'),true);});
 await test('saved question scope ignores stale subject and year filters',()=>{const e=environment(),q=e.ctx.window.STUDY_DATA.history.exercises.find(q=>q.year===2025);e.click('question-save',{id:q.id});e.run("quizYear='2024';quizSubject='ethics';");e.click('practice-scope',{mode:'saved'});assert.deepEqual(e.read('getQuizPool().map(q=>q.id)'),[q.id]);});
 await test('exam flags and clear-answer state survive refresh without changing grading history',()=>{const e=environment();e.location.hash='assessment';e.get('#objectiveYear').value='2024';e.get('#objectiveMinutes').value='55';e.click('exam-start',{type:'objective'});const q=e.read('questions.find(q=>q.id===activeExam().questionIds[0])');e.click('exam-option',{key:q.answer[0]});e.click('exam-flag');e.click('exam-clear');assert.deepEqual(e.read('activeExam().answers['+JSON.stringify(q.id)+']'),[]);assert.deepEqual(e.read('activeExam().flaggedIds'),[q.id]);const loaded=environment(JSON.parse(e.stored.get('principles-times-v1')));assert.deepEqual(loaded.read('activeExam().flaggedIds'),[q.id]);assert.equal(loaded.read('state.attempts.length'),0);loaded.click('exam-confirm');assert(loaded.get('#modalContent').innerHTML.includes('标为待检查'));assert(loaded.get('#modalContent').innerHTML.includes('尚未作答'));});
 await test('old result can be read while another exam keeps the same running deadline',()=>{const e=environment();e.location.hash='assessment';e.get('#miniSubject').value='all';e.get('#miniCount').value='5';e.get('#miniMinutes').value='15';e.click('exam-start',{type:'mini'});e.click('exam-finish');const finished=e.read('state.sessions[0]');e.click('exam-new');e.get('#miniSubject').value='all';e.get('#miniCount').value='5';e.get('#miniMinutes').value='15';e.click('exam-start',{type:'mini'});const deadline=e.read('activeExam().deadlineAt');e.click('exam-result',{id:finished.id});assert(e.get('#app').innerHTML.includes('逐题回看'));assert(e.get('#app').innerHTML.includes('返回当前测验'));assert.equal(e.read('activeExam().deadlineAt'),deadline);e.click('exam-resume');assert(e.get('#app').innerHTML.includes('IN SESSION'));});
 await test('result filtering and lost-question retry use only this exam',()=>{const e=environment();e.location.hash='assessment';e.get('#miniSubject').value='all';e.get('#miniCount').value='5';e.get('#miniMinutes').value='15';e.click('exam-start',{type:'mini'});const q=e.read('questions.find(q=>q.id===activeExam().questionIds[0])');for(const key of q.answer)e.click('exam-option',{key});e.click('exam-finish');e.click('exam-review-filter',{filter:'unanswered'});assert(!e.get('#app').innerHTML.includes('data-action="question-save" data-id="'+q.id+'"'));const id=e.read('state.sessions[0].id');e.click('exam-retry-lost',{id});assert.equal(e.read('getQuizPool().length'),4);assert(!e.read('getQuizPool().map(q=>q.id)').includes(q.id));});
 await test('new reference book appears with chapter navigation and keeps the original twelve units',()=>{const e=environment(),d=e.ctx.window.STUDY_DATA;assert.equal(d.sources.length,5);assert.equal(d.philosophy.units.length,12);e.location.hash='library';const library=e.get('#app').innerHTML;assert(library.includes('西方马克思主义概论（第二版）'));assert(library.includes('衣俊卿'));assert(library.includes('导论与十章'));assert(!library.includes('undefined'));e.location.hash='philosophy';assert(e.get('#app').innerHTML.includes('与《1844手稿》对读'));e.click('unit',{id:'marx-02'});assert(e.get('#modalContent').innerHTML.includes('物化和物化意识'));assert(e.get('#modalContent').innerHTML.includes('data-source="western-marxism" data-page="23"'));});
 await test('large reference book covers every page once and maps all segment boundaries to local PDF pages',()=>{const e=environment(),s=e.ctx.window.STUDY_DATA.sources.find(s=>s.id==='western-marxism');for(let page=1;page<=424;page++){const part=e.run('pdfPart(D.sources.find(s=>s.id==="western-marxism"),'+page+')');assert.equal(s.parts.filter(p=>page>=p.startPage&&page<=p.endPage).length,1);assert(page-part.startPage+1>=1&&page-part.startPage+1<=part.endPage-part.startPage+1);}for(const [page,file,local] of [[176,'1',176],[177,'2',1],[313,'2',137],[314,'3',1],[424,'3',111]]){const part=e.run('pdfPart(D.sources.find(s=>s.id==="western-marxism"),'+page+')');assert(part.file.endsWith('-'+file+'.pdf'));assert.equal(page-part.startPage+1,local);}const old=e.run('pdfPart(D.sources[0],65)');assert.equal(old.file,'docs/marx1844.pdf');assert.equal(old.startPage,1);});
 await test('reference chapters are searchable and point to the book rather than a question ID',()=>{const e=environment();e.run('openSearch("卢卡奇")');const results=e.get('#searchResults').innerHTML;assert(results.includes('data-id="western-01" data-source="western-marxism" data-page="21"'));assert(results.includes('卢卡奇的物化理论和辩证法思想'));});
 await test('history and historical-context questions have individual reasoning, memory cues, distinctions and valid references',()=>{const e=environment(),d=e.ctx.window.STUDY_DATA,qs=d.history.exercises.filter(q=>q.insight);assert(qs.length>=40);assert(d.history.exercises.filter(q=>q.subject==='history').every(q=>q.insight));const references=new Set(d.history.insightSources.map(s=>s.id));for(const field of ['understanding','memory','trap']){assert.equal(new Set(qs.map(q=>q.insight[field])).size,qs.length);for(const q of qs)assert(typeof q.insight[field]==='string'&&q.insight[field].trim().length>0,q.id+' '+field);}for(const q of qs){assert(q.insight.sourceIds.length>0,q.id);for(const source of q.insight.sourceIds)assert(references.has(source),q.id+' '+source);}assert(d.history.exercises.filter(q=>q.subject==='history').every(q=>q.insight));});
 await test('history learning supplements stay hidden until submitting and match the current question after reload',()=>{const e=environment();e.click('go-question',{id:'hq04'});assert(!e.get('#app').innerHTML.includes('class="history-insight"'));e.click('option',{key:'B'});e.click('submit');let html=e.get('#app').innerHTML;assert(html.includes('两张清单可以同时成立'));assert(html.includes('皇帝退场，帝制结束'));assert(html.indexOf('class="history-insight"')>html.indexOf('参考答案 B'));const loaded=environment(JSON.parse(e.stored.get('principles-times-v1')));loaded.location.hash='practice';assert(loaded.get('#app').innerHTML.includes('皇帝退场，帝制结束'));loaded.click('go-question',{id:'hq08'});assert(!loaded.get('#app').innerHTML.includes('皇帝退场'));for(const key of ['B','C','D'])loaded.click('option',{key});loaded.click('submit');assert(loaded.get('#app').innerHTML.includes('军事问题、组织问题是当时最迫切的两件事'));assert(!loaded.get('#app').innerHTML.includes('皇帝退场'));assert.equal(loaded.read('state.attempts.length'),2);});
 await test('timed history exams conceal supplements until finished, then show the same question-specific memory cues',()=>{const e=environment();e.location.hash='assessment';e.get('#miniSubject').value='history';e.get('#miniCount').value='5';e.get('#miniMinutes').value='15';e.click('exam-start',{type:'mini'});assert(e.read('activeExam().questionIds.length')>0);assert(!e.get('#app').innerHTML.includes('class="history-insight"'));const ids=e.read('activeExam().questionIds');e.click('exam-finish');const html=e.get('#app').innerHTML;for(const id of ids){const q=e.ctx.window.STUDY_DATA.history.exercises.find(q=>q.id===id);assert(html.includes(q.insight.memory),id);}assert(html.includes('rel="noopener noreferrer"'));});
 await test('original notes cover all questions and appear after the retained explanations',()=>{
  const e=environment(),d=e.ctx.window.STUDY_DATA;
  assert.equal(d.history.exercises.length,171);
  assert.equal(d.essays.length,25);
  for(const q of d.history.exercises)assert(q.insight?.understanding||d.reviewNotes[q.id]?.explanation,q.id);
  for(const essay of d.essays){
   const deep=d.essayDeepNotes[essay.id];
   assert.equal(deep.parts.length,2,essay.id);
   for(const part of deep.parts){
    assert(part.evidence.length>=200&&part.reasoning.length>=400,essay.id);
    assert(part.answer.length>=90&&part.trap.length>=25,essay.id);
    assert(Array.isArray(part.terms)&&part.terms.length>=3,essay.id+' terms');
    for(const term of part.terms)assert(term.term.length>=2&&term.tag.length>=4&&term.meaning.length>=50&&term.bridge.length>=35,essay.id+' term '+term.term);
    assert(Array.isArray(part.chain)&&part.chain.length>=4,essay.id+' chain');
    for(const node of part.chain)assert(node.stage.length>=4&&node.title.length>=4&&node.detail.length>=8,essay.id+' chain node');
   }
  }
  const q=d.history.exercises.find(q=>q.subject==='theory');
  e.click('go-question',{id:q.id});
  assert(!e.get('#app').innerHTML.includes('我的理解'));
  for(const k of q.answer)e.click('option',{key:k});
  e.click('submit');
  const html=e.get('#app').innerHTML;
  assert(html.includes(q.explanation));
  assert(html.includes(d.reviewNotes[q.id].explanation));
  assert(html.indexOf('参考解析')<html.indexOf('我的理解'));
  e.location.hash='essays';
  const essayHtml=e.get('#app').innerHTML;
  assert(essayHtml.indexOf('参考解析')<essayHtml.indexOf('我的理解'));
  assert(essayHtml.includes('essay-deep-panel')&&essayHtml.includes('政治专业术语总结与解释')&&essayHtml.includes('哲学思维链条图解'));
  const essay=d.essays[0],deep=d.essayDeepNotes[essay.id];
  assert(essayHtml.includes(essay.referencePoints[0].text));
  for(const part of deep.parts){
   assert(essayHtml.includes(part.evidence));
   assert(essayHtml.includes(part.answer));
   assert(essayHtml.includes(part.terms[0].term));
   assert(essayHtml.includes(part.chain[0].title));
  }
  assert(essayHtml.includes(deep.transfer));
  e.click('glossary-open',{source:'essay',subject:'all'});
  assert(e.get('#glossaryResults').innerHTML.includes(deep.parts[0].terms[0].term));
  const gSearch=e.get('#glossarySearch');
  gSearch.value='有机构成';
  e.handlers.input({target:gSearch});
  assert(e.get('#glossaryResults').innerHTML.includes('资本有机构成'));
 });

 await test('all five recent papers contain exactly 33 unique choice questions and score fifty points',()=>{const e=environment();assert.deepEqual(e.read('examYears()'),[2026,2025,2024,2023,2022]);for(const year of [2022,2023,2024,2025,2026]){e.click('paper-practice',{year:String(year)});assert.equal(e.read('getQuizPool().length'),33);assert.deepEqual(e.read('getQuizPool().map(q=>q.originalNumber).sort((a,b)=>a-b)'),Array.from({length:33},(_,i)=>i+1));e.location.hash='assessment';e.get('#objectiveYear').value=String(year);e.get('#objectiveMinutes').value='55';e.click('exam-start',{type:'objective'});assert.equal(e.read('activeExam().maxScore'),50);for(let i=0;i<33;i++){const q=e.read('questions.find(q=>q.id===activeExam().questionIds[activeExam().cursor||0])');for(const key of q.answer)e.click('exam-option',{key});if(i<32)e.click('exam-move',{step:'1'});}e.click('exam-finish');assert.equal(e.read('state.sessions[state.sessions.length-1].result.score'),50);e.click('exam-new');}});
 await test('all five years have five essay prompts and switching years preserves independent outlines and self-scores',()=>{const e=environment();assert.deepEqual(e.read('essayYears()'),[2026,2025,2024,2023,2022]);for(const year of [2022,2023,2024,2025,2026]){e.click('paper-essays',{year:String(year)});const essay=e.read('currentEssay()');assert.equal(essay.year,year);assert.equal(e.ctx.window.STUDY_DATA.essays.filter(x=>x.year===year).length,5);const field=e.get('#essayAnswer');field.dataset={essay:essay.id};field.value=year+'年的独立提纲';e.handlers.input({target:field});const checkbox=new Element();checkbox.dataset={essayCheck:'0',essay:essay.id};checkbox.checked=true;e.handlers.change({target:checkbox});}const again=environment(JSON.parse(e.stored.get('principles-times-v1')));for(const year of [2022,2023,2024,2025,2026]){again.click('paper-essays',{year:String(year)});const essay=again.read('currentEssay()');assert.equal(again.read('state.essayResponses['+JSON.stringify(essay.id)+'].text'),year+'年的独立提纲');assert(again.read('state.essayResponses['+JSON.stringify(essay.id)+'].selfScore')>0);}});
 await test('provided answers and teaching reference points use actual sources without a fabricated default PDF page',()=>{const e=environment();assert.equal(e.run('sourceButton("unknown.pdf",[1])'),'');assert.equal(e.run('sourceButton(undefined,[1])'),'');e.click('paper-essays',{year:'2026'});const sources=e.run('questionSources(currentEssay(),"answer")');assert(!sources.includes('data-page="1"'));assert(sources.includes('https://'));e.click('paper-essays',{year:'2025'});assert(e.run('questionSources(currentEssay(),"answer")').includes('data-source="recent-exams" data-page="27"'));e.click('paper-essays',{year:'2022'});assert(e.run('questionSources(currentEssay())').includes('https://www.yanxian.org/'));});
 await test('all 171 choice questions include philosophical term dissections and reasoning chains hidden until submit',()=>{const e=environment(),d=e.ctx.window.STUDY_DATA,phil=d.choicePhilosophy;assert(phil&&Object.keys(phil).length===171);for(const q of d.history.exercises){const item=phil[q.id];assert(item&&Array.isArray(item.terms)&&item.terms.length>=2&&item.chain.length>=75,q.id);}const sample=d.history.exercises.find(q=>q.subject==='china');e.click('go-question',{id:sample.id});assert(!e.get('#app').innerHTML.includes('class="philosophy-analysis"'));for(const k of sample.answer)e.click('option',{key:k});e.click('submit');const html=e.get('#app').innerHTML;assert(html.includes('术语拆解与哲学思维链'));assert(html.includes(phil[sample.id].terms[0].term));assert(html.includes(phil[sample.id].chain));assert(html.indexOf('参考解析')<html.indexOf('术语拆解与哲学思维链'));assert(html.indexOf('术语拆解与哲学思维链')<html.indexOf('我的理解'));});
 console.log('Completed '+passed+' learning checks; '+failed+' failed.');if(failed)process.exitCode=1;
})();
