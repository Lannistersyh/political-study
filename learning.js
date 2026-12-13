'use strict';
const SUBJECTS={theory:'马克思主义基本原理',china:'毛中特与习近平思想',history:'中国近现代史纲要',ethics:'思想道德与法治',current:'形势与政策'};
const SHORT_SUBJECTS={theory:'马原',china:'毛中特·习思想',history:'史纲',ethics:'思修法治',current:'时政'};
let selectedExamResult=null,essayId=null;
function pct(n){return Number.isFinite(n)?Math.round(n):0;}
function activeExam(){return (state.sessions||[]).find(s=>s.status==='active');}
function currentEssay(){return (D.essays||[]).find(e=>e.id===essayId)||(D.essays||[])[0];}
function finishLearningExam(reason='manual'){
 const session=activeExam();if(!session)return;
 if(window.StudyScore.remainingSeconds(session,Date.now())<=0)reason='timeout';
 window.StudyScore.finishSession(state,session,questions,{now:Date.now(),reason});
 selectedExamResult=session.id;examReviewFilter='all';save();$('#modal').close();if(currentRoute==='assessment')render();else toast('计时测验已交卷，可在阶段测评查看成绩');
}
function tickExam(){const session=activeExam();if(!session)return;const remaining=window.StudyScore.remainingSeconds(session,Date.now());const n=$('#examClock');if(n)n.textContent=formatSeconds(remaining);document.querySelectorAll('[data-exam-clock]').forEach(x=>x.textContent=formatSeconds(remaining));if(remaining<=0)finishLearningExam('timeout');}
function formatSeconds(s){s=Math.max(0,Math.floor(s));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function scoreSummary(){return window.StudyScore.summarize(state,questions,Date.now());}
function examYears(){return [...new Set(questions.map(q=>Number(q.year)).filter(Number.isInteger))].filter(year=>{const paper=questions.filter(q=>Number(q.year)===year),byNumber=new Map(paper.map(q=>[Number(q.originalNumber),q]));return Array.from({length:33},(_,i)=>i+1).every(n=>{const q=byNumber.get(n);return q&&q.type===(n<=16?'single':'multi')&&Array.isArray(q.answer)&&q.answer.length>0;});}).sort((a,b)=>b-a);}
function essayYears(){return [...new Set((D.essays||[]).map(e=>Number(e.year)))].sort((a,b)=>b-a);}
function subjectOptions(selected='all'){return '<option value="all">全部科目</option>'+Object.entries(SHORT_SUBJECTS).map(([id,t])=>`<option value="${id}" ${selected===id?'selected':''}>${t}</option>`).join('');}
function studyDashboard(){
 const s=scoreSummary(),finished=(state.sessions||[]).filter(x=>x.status==='finished'),lastObjective=[...finished].reverse().find(x=>x.type==='objective'),due=s.dueQuestionIds||[];
 const readCount=state.read.length+state.historyRead.length+state.courseRead.length,totalRead=units.length+events.length+(D.courses||[]).length;
 const weak=s.subjects.filter(x=>x.done).sort((a,b)=>a.latestAccuracy-b.latestAccuracy)[0];
 return heading('PROGRESS · KNOW WHERE YOU STAND','把进度看清，把分数练实。','阅读、题库覆盖、首答表现和计时成绩分别记录，复习更有方向。',`<a class="button primary" href="#assessment">开始阶段测评 →</a>`)+`
 <div class="score-metrics"><article><small>近一次整卷选择题</small><strong>${lastObjective?lastObjective.result.score:'—'}<em>/ 50</em></strong><p>${lastObjective?'来自已完成的33题计时测验':'完成整卷选择题后生成成绩'}</p></article><article><small>首答正确率</small><strong>${pct(s.firstAccuracy)}<em>%</em></strong><p>每题仅取首次记录，测验未答按错计</p></article><article><small>题库覆盖</small><strong>${s.uniqueDone}<em>/ ${questions.length}</em></strong><p>最近正确率 ${pct(s.latestAccuracy)}%，含测验未答题</p></article><article><small>到期复习</small><strong>${due.length}<em>题</em></strong><p>错题与巩固题按复习间隔回到清单</p></article></div>
 <div class="reading-track-row">${[["1844年原典",units,state.read,'philosophy'],["历史脉络",events,state.historyRead,'history'],["考点专题",D.courses||[],state.courseRead,'courses']].map(([title,items,read,route])=>{const done=items.filter(u=>read.includes(u.id)).length;return `<a href="#${route}" class="reading-track"><div><b>${title}</b><span>${done} / ${items.length} 已读 →</span></div><div class="subject-bar"><span style="width:${items.length?done/items.length*100:0}%"></span></div></a>`;}).join('')}</div>
 <div class="progress-layout"><section class="paper-panel"><div class="section-heading"><h2>五科，逐一补齐</h2><span class="subtle">覆盖率 / 最近正确率</span></div><div class="subject-rows">${Object.entries(SUBJECTS).map(([id,name])=>{const x=s.subjects.find(x=>x.id===id)||{total:0,done:0,latestAccuracy:0,firstAccuracy:0};return `<div class="subject-row"><div><b>${name}</b><span>${x.done} / ${x.total} 题 · 首答 ${pct(x.firstAccuracy)}%</span></div><div class="subject-bar"><span style="width:${x.total?Math.round(x.done/x.total*100):0}%"></span></div><div><small>最近正确率 ${pct(x.latestAccuracy)}%</small><button class="text-link" data-action="subject-practice" data-subject="${id}">专项练习 →</button></div></div>`;}).join('')}</div></section>
 <section class="paper-panel warm"><div class="section-heading"><h2>我的冲分目标</h2><small class="muted">可随时调整</small></div><form id="goalForm"><label class="field-label">选择题目标（满分50）<input type="number" id="goalObjective" min="0" max="50" step="1" value="${state.goal.objective}" required></label><label class="field-label">总分目标（满分100）<input type="number" id="goalTotal" min="0" max="100" step="1" value="${state.goal.total}" required></label><label class="field-label">每日计划（分钟）<input type="number" id="goalMinutes" min="5" max="300" step="5" value="${state.goal.dailyMinutes}" required></label><button class="button primary" type="submit">保存目标</button></form><p class="fine-print">总分目标用于复习规划。本站不根据题库正确率预测考研成绩；材料题自评分独立保存。</p>${lastObjective?`<div class="goal-gap">选择题距目标 ${Math.max(0,state.goal.objective-lastObjective.result.score)} 分</div>`:''}</section></div>
 <div class="progress-layout"><section class="paper-panel"><div class="section-heading"><h2>最近七天，持续积累</h2><span class="subtle">累计 ${s.attemptCount} 条判题记录</span></div><div class="activity-chart">${s.last7Days.map(d=>{const max=Math.max(1,...s.last7Days.map(x=>x.count));return `<div class="activity-day"><b>${d.count}</b><div class="activity-track"><span style="height:${Math.max(2,d.count/max*90)}px"></span></div><small>${esc(d.date.slice(5))}</small></div>`;}).join('')}</div><p class="fine-print">按判题发生的本地日期统计，含测验未答题；重复练习计入记录量，覆盖率按不同题目计算。</p></section><section class="paper-panel"><div class="section-heading"><h2>下一步，先做这些</h2></div><div class="recommendations">${due.length?`<button data-action="review-due"><b>复习 ${due.length} 道到期题</b><span>先检验是否真的记住，再增加新题 →</span></button>`:'<a href="#practice"><b>保持练习节奏</b><span>当前暂无到期题，可以进入新题练习 →</span></a>'}${weak?`<button data-action="subject-practice" data-subject="${weak.id}"><b>巩固${SHORT_SUBJECTS[weak.id]}</b><span>最近正确率 ${pct(weak.latestAccuracy)}%，优先补薄弱科目 →</span></button>`:'<a href="#assessment"><b>先做一次基线测验</b><span>用计时成绩确定当前起点 →</span></a>'}<a href="#courses"><b>原理、史料与答题方法</b><span>阅读 ${readCount}/${totalRead} 项；已读和掌握程度分别统计 →</span></a></div></section></div>
 <section class="paper-panel" style="margin-top:24px"><div class="section-heading"><h2>成绩档案</h2><span class="subtle">计时测验，保留每次得分</span></div>${finished.length?`<div class="table-scroll"><table class="results-table"><thead><tr><th>时间</th><th>测验</th><th>得分</th><th>用时</th><th>复盘</th></tr></thead><tbody>${[...finished].reverse().slice(0,20).map(x=>`<tr><td>${new Date(x.result.finishedAt).toLocaleDateString('zh-CN')}</td><td>${x.type==='objective'?(x.year||'混合')+' 整卷选择题':'阶段小测'}</td><td><b>${x.result.score} / ${x.result.maxScore}</b></td><td>${Math.ceil(x.result.durationSeconds/60)} 分钟</td><td><button class="text-link" data-action="exam-result" data-id="${x.id}">看报告 →</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">完成一次计时测验后，这里会保留得分、用时和分科表现。</p>'}</section>
 <div class="backup-panel"><div><b>旧进度已保留，新记录可备份</b><p>所有记录保存在当前浏览器。导入备份会合并做题和学习记录。重复作答只计一次。</p></div><button class="button" id="dashboardExport" data-action="backup-export">导出记录</button><label class="button file-button">导入备份<input type="file" id="backupImport" accept="application/json,.json"></label></div>`;
}
function assessment(){
 const previous=(state.sessions||[]).find(s=>s.id===selectedExamResult&&s.status==='finished');if(previous)return examReport(previous);
 const session=activeExam();if(session)return examRunning(session);
 const complete=(state.sessions||[]).filter(s=>s.status==='finished');
 return heading('ASSESSMENT · PRACTISE UNDER TIME','让每一次测验，都指向提分。','先独立完成，再统一交卷。刷新或离开页面，倒计时仍按原截止时间继续。')+`
 <div class="assessment-grid"><section class="paper-panel exam-start"><span class="eyebrow">33 QUESTIONS · 50 POINTS</span><h2>整卷选择题训练</h2><p>16 道单选，每题 1 分；17 道多选，每题 2 分。多选少选、错选均不得分，未答记 0 分。</p><label class="field-label">选择试卷<select id="objectiveYear">${examYears().map(y=>`<option value="${y}">${y} 年真题 · 选择题部分</option>`).join('')}</select></label><label class="field-label">计时（分钟）<input id="objectiveMinutes" type="number" min="5" max="180" value="55" step="1"></label><button class="button primary" data-action="exam-start" data-type="objective">开始 50 分训练 →</button><small class="fine-print">这是选择题部分的专项计时，不是完整100分试卷。材料分析题在下方单独训练。</small></section>
 <section class="paper-panel exam-start warm"><span class="eyebrow">A SMALL TEST · A CLEAR NEXT STEP</span><h2>按科目，做阶段小测</h2><p>题目从所选范围随机抽取，按实际单、多选题的分值计分。分母显示本次真实满分。</p><label class="field-label">考察范围<select id="miniSubject">${subjectOptions()}</select></label><div class="field-pair"><label class="field-label">题量<select id="miniCount"><option value="5">5 题</option><option value="10" selected>10 题</option><option value="20">20 题</option></select></label><label class="field-label">计时（分钟）<input id="miniMinutes" type="number" min="3" max="120" value="15"></label></div><p class="fine-print" id="miniAvailable">当前题库 ${questions.length} 道题，按所选科目抽取。</p><button class="button primary" data-action="exam-start" data-type="mini">开始阶段小测 →</button><small class="fine-print">练习不提前展示解析，交卷后查看每题依据和分科差距。</small></section></div>
 <section class="paper-panel" style="margin-top:24px"><div class="section-heading"><h2>材料分析题：从会背到会用</h2><a class="text-link" href="#essays">进入材料题训练 →</a></div><p class="muted">先读材料、写答题提纲，再对照参考要点逐项自评。客观题自动成绩与主观题自评成绩分别记录。</p><div class="essay-previews">${essayYears().map(year=>{const list=D.essays.filter(e=>e.year===year),done=list.filter(e=>state.essayResponses?.[e.id]?.selfScore!=null).length;return '<button data-action="paper-essays" data-year="'+year+'"><span>'+year+' 年 · 材料分析题</span><b>'+list.length+' 道题 · 每题 10 分</b><small>已自评 '+done+' / '+list.length+' 题 · 按年进入 →</small></button>';}).join('')}</div></section>
 ${complete.length?`<section class="lower-section"><div class="section-heading"><h2>最近一次，从复盘开始</h2></div><button class="button" data-action="exam-result" data-id="${complete[complete.length-1].id}">打开最近成绩报告 →</button></section>`:''}`;
}
function examRunning(s){
 const list=s.questionIds.map(id=>questions.find(q=>q.id===id)).filter(Boolean);s.cursor=Math.max(0,Math.min(list.length-1,s.cursor||0));const q=list[s.cursor],selected=s.answers[q.id]||[];const done=Object.values(s.answers).filter(a=>a.length).length;
 return heading('IN SESSION · THINK BEFORE YOU CHOOSE',s.type==='objective'?`${s.year||s.settings?.year||''} 年整卷选择题训练`:'阶段计时小测','答案自动保存；可标记待检查的题目。刷新或离开页面，倒计时仍会继续。',`<div class="exam-clock">${icon('clock')} <strong id="examClock" data-exam-clock>${formatSeconds(window.StudyScore.remainingSeconds(s,Date.now()))}</strong></div>`)+`
 <div class="exam-session-strip"><span>已作答 ${done} / ${list.length} 题</span><span>满分 ${list.reduce((n,q)=>n+window.StudyScore.pointsFor(q),0)} 分</span><span class="compact-exam-clock" data-exam-clock>${formatSeconds(window.StudyScore.remainingSeconds(s,Date.now()))}</span><button class="text-link" data-action="exam-confirm">交卷并评分 →</button></div>
 <div class="quiz-layout"><section class="quiz-card"><div class="quiz-meta"><span>${SHORT_SUBJECTS[q.subject]||'综合'} · ${q.year||'专题练习'} · 原题 ${q.originalNumber||'自编'}</span><span>${s.cursor+1} / ${list.length}</span></div><div class="question-tool-row"><button class="quiet" data-action="exam-clear" ${selected.length?'':'disabled'}>清空本题选择</button>${examFlagButton(s,q)}</div><h2 class="question"><span class="question-type">${q.type==='multi'?'多选 · 2分':'单选 · 1分'}</span>${formatPrompt(q.prompt)}</h2><div class="options">${q.options.map(o=>`<button class="option ${selected.includes(o.key)?'selected':''}" data-action="exam-option" data-key="${o.key}" aria-pressed="${selected.includes(o.key)}"><span class="letter">${o.key}</span><span>${esc(o.text)}</span></button>`).join('')}</div><div class="quiz-actions"><button class="button" data-action="exam-move" data-step="-1" ${s.cursor===0?'disabled':''}>上一题</button>${s.cursor===list.length-1?'<button class="button primary" data-action="exam-confirm">检查并交卷 →</button>':'<button class="button primary" data-action="exam-move" data-step="1">下一题 →</button>'}</div></section>
 <aside class="quiz-side"><h3>答题卡</h3><p>实心为已作答，金色圆点为待检查。</p><details class="number-navigation" ${typeof matchMedia==='function'&&matchMedia('(min-width:951px)').matches?'open':''}><summary>题号导航 · 已答 ${done}/${list.length} · 待检查 ${(s.flaggedIds||[]).length}</summary><div class="question-map">${list.map((q,i)=>`<button class="question-number ${s.cursor===i?'active':''} ${(s.answers[q.id]||[]).length?'answered':''} ${(s.flaggedIds||[]).includes(q.id)?'flagged':''}" data-action="exam-index" data-index="${i}" aria-label="测验第 ${i+1} 题${(s.flaggedIds||[]).includes(q.id)?'，待检查':''}">${i+1}</button>`).join('')}</div></details><div class="plan-footer">先判断每个选项，再核对题干限定。<br>交卷前会列出未答和待检查的题号。</div></aside></div>`;
}
function examReport(session){return enhancedExamReport(session);}
function courses(){const lessons=D.courses||[];return heading('HIGH-SCORE STUDY · CONNECT THE IDEAS','不只记答案，也练出分析方法。','结合历年真题整理考点与易混项；哲学仍以1844年手稿为阅读主线。')+`<div class="page-intro"><h2>读原典 → 抓考点 → 独立作答 → 间隔复习</h2><p>原典帮助理解问题，考点专题帮助识别设问。时政题按原试卷年份学习，不能把旧卷材料当作当年最新时事。每个专题均附核对页码。</p></div><div class="unit-grid">${lessons.map((u,i)=>`<button class="unit-card" data-action="course" data-id="${u.id}"><div class="unit-top"><span>${SHORT_SUBJECTS[u.subject]||'答题方法'}</span><span class="read-badge">${state.courseRead.includes(u.id)?'✓ 已读':(u.readingMinutes||8)+' 分钟'}</span></div><h3>${esc(u.title)}</h3><p>${esc(u.subtitle)}</p><div class="card-bottom"><span>专题 ${String(i+1).padStart(2,'0')}</span><span>进入精读 →</span></div></button>`).join('')}</div><div class="lower-section"><a class="button" href="#philosophy">回到1844年原典精读 →</a> <a class="button" href="#history">沿历史脉络复习 →</a> <button class="button" data-action="glossary-open">政治专业术语总表 ↗</button></div>`;}
function openCourse(id){const u=(D.courses||[]).find(u=>u.id===id);if(!u)return;openModal(toolbar('考研高分专题 / '+(SHORT_SUBJECTS[u.subject]||'方法'))+`<article class="article"><div class="eyebrow">READ · APPLY · REVIEW</div><h1>${esc(u.title)}</h1><p class="subtitle">${esc(u.subtitle)} · 依据试卷整理的教学导读</p>${u.sections.map(s=>`<h2>${esc(s.heading)}</h2><p>${esc(s.text)}</p>`).join('')}<div class="takeaway">${esc(u.takeaway)}</div><div class="think"><b>试着自己回答</b><br>${esc(u.question)}</div><div class="source-box">资料核对${sourceButton(u.sourceFile,u.sourcePages)}</div><div class="quiz-actions"><button class="button primary" data-action="course-read" data-id="${u.id}">${state.courseRead.includes(u.id)?'✓ 已完成阅读':'标记已读'}</button><button class="text-link" data-action="subject-practice" data-subject="${u.subject||'theory'}">做对应科目练习 →</button></div></article>`);}
function essays(){const essay=currentEssay();if(!essay)return heading('ESSAY PRACTICE','材料题训练','材料题正在整理中。');const response=state.essayResponses?.[essay.id]||{text:'',checks:[],selfScore:null};const points=essay.referencePoints||[];return heading('ESSAY · WRITE BEFORE YOU LOOK','先写出逻辑，再对照要点。','保留你的答题提纲与自评分。下列分项权重为教学自评量表，不能替代正式阅卷。')+`
 <div class="essay-year-filter"><label class="field-label">选择真题年份<select id="essayYear">${essayYears().map(y=>`<option value="${y}" ${y===essay.year?'selected':''}>${y} 年 · ${D.essays.filter(e=>e.year===y).length} 道材料题</option>`).join('')}</select></label><div class="essay-filter-actions"><button class="button" data-action="glossary-open" data-source="essay" data-subject="${esc(essay.subject)}">政治专业术语总表 ↗</button><a class="text-link" href="#assessment">选择题计时训练 →</a></div></div><div class="essay-tabs">${D.essays.filter(e=>e.year===essay.year).map(e=>`<button class="chip ${e.id===essay.id?'active':''}" data-action="essay-select" data-id="${e.id}">${SHORT_SUBJECTS[e.subject]||'综合'} · ${e.number||e.originalNumber} 题</button>`).join('')}</div><div class="essay-layout"><section class="paper-panel essay-question-panel"><div class="eyebrow">${essay.year} 年 · 第 ${essay.number||essay.originalNumber} 题 · 10 分</div><h2 class="essay-title">${esc(essay.title)}</h2><div class="essay-materials"><h3>材料${essay.materialsNote?' · '+esc(essay.materialsNote):' · 学习节录或摘要'}</h3><p>${esc(Array.isArray(essay.materials)?essay.materials.map(x=>typeof x==='string'?x:((x.title||'')+'\n'+(x.text||''))).join('\n\n'):essay.materials||'请先阅读原卷材料，再独立作答。')}</p></div><div class="essay-prompt">${esc(essay.prompt)}</div>${essay.transcriptionNote?`<p class="fine-print">${esc(essay.transcriptionNote)}</p>`:''}<div class="source-box">先核对完整材料与设问${questionSources(essay)}</div>${essayWritingNote(essay)}<label class="field-label" style="margin-top:22px">我的答题提纲<textarea id="essayAnswer" data-essay="${essay.id}" placeholder="按“所用原理—结合材料—论证结论”组织答案。先写再展开参考要点。">${esc(response.text)}</textarea></label><span class="muted" id="essaySaveStatus">输入后自动保存</span></section><section class="paper-panel warm essay-rubric-panel"><h2 class="essay-title">参考要点与自评</h2>${essay.referenceNote?`<p class="fine-print">${esc(essay.referenceNote)}</p>`:''}<p class="fine-print">先完成左侧提纲，再逐项核对。选中表示“我的答案覆盖此点”；这是自评，不是自动阅卷。</p><details class="rubric-details" ${response.selfScore!=null?'open':''}><summary>展开参考解析与自评清单</summary><h3 class="essay-reference-title">参考解析</h3><div>${points.map((p,i)=>`<label class="rubric-item"><input type="checkbox" data-essay-check="${i}" data-essay="${essay.id}" ${response.checks.includes(i)?'checked':''}><span><b>${esc(p.label)} <small>${p.maxPoints} 分</small></b><p>${esc(p.text)}</p></span></label>`).join('')}</div><div class="self-score">自评 <b id="essaySelfScore">${response.selfScore??0}</b> / 10</div><div class="source-box">参考要点依据${questionSources(essay,'answer')}</div><p class="fine-print">自评结果独立保存，不合并为客观题自动成绩。正式得分还取决于材料结合、论证完整与表达。</p></details>${essayReflection(essay)}</section><section class="paper-panel essay-deep-panel" aria-label="我的理解与政治术语精读">${detailedEssayUnderstanding(essay)}</section></div>`;}
function createLearningSession(type){
 try{const year=type==='objective'?Number($('#objectiveYear').value):undefined,subject=type==='mini'?$('#miniSubject').value:'all';const minutes=Number($(type==='objective'?'#objectiveMinutes':'#miniMinutes').value),count=type==='mini'?Number($('#miniCount').value):33;if(!Number.isFinite(minutes)||minutes<(type==='objective'?5:3)||minutes>180){toast('请输入有效的计时分钟数');return;}
 const session=window.StudyScore.createSession(questions,{type,subject,year,count,minutes,now:Date.now()});session.year=year;session.cursor=0;state.sessions.push(session);selectedExamResult=null;save();render();
 }catch(error){toast(error.message||'当前范围题量不足，请改选范围');}
}
function saveEssayResponse(id){state.essayResponses??={};state.essayResponses[id]??={text:'',checks:[],selfScore:null};return state.essayResponses[id];}
function handleLearningAction(b){if(handleWorkflowAction(b))return true;const a=b.dataset.action,{id,key,subject,type,index,step}=b.dataset;
 if(a==='paper-practice'){quizYear=String(b.dataset.year);quizSubject='all';quizFilter='all';quizMode='all';wrongSessionIds=[];quizIndex=0;resetQuestion();$('#modal').close();go('practice');return true;}
 if(a==='paper-essays'){const first=(D.essays||[]).find(e=>e.year===Number(b.dataset.year));if(first){essayId=first.id;go('essays');}return true;}
 if(a==='course'){openCourse(id);return true;}
 if(a==='course-read'){if(!state.courseRead.includes(id)){state.courseRead.push(id);recordStudyRead(id);}save();b.textContent='✓ 已完成阅读';toast('专题阅读进度已保存');return true;}
 if(a==='history-read'){if(!state.historyRead.includes(id)){state.historyRead.push(id);recordStudyRead(id);}save();b.textContent='✓ 已完成阅读';toast('历史节点阅读进度已保存');return true;}
 if(a==='subject-practice'){quizYear='all';quizSubject=subject||'all';quizFilter='all';quizMode='all';quizIndex=0;resetQuestion();$('#modal').close();go('practice');return true;}
 if(a==='review-due'){quizYear='all';quizSubject='all';quizFilter='all';quizMode='due';wrongSessionIds=scoreSummary().dueQuestionIds;quizIndex=0;resetQuestion();go('practice');return true;}
 if(a==='exam-start'){createLearningSession(type);return true;}
 if(a==='exam-option'){const s=activeExam();if(!s)return true;if(window.StudyScore.remainingSeconds(s,Date.now())<=0){finishLearningExam('timeout');return true;}const q=questions.find(q=>q.id===s.questionIds[s.cursor||0]),v=s.answers[q.id]||[];s.answers[q.id]=q.type==='single'?[key]:(v.includes(key)?v.filter(x=>x!==key):[...v,key]);save();render();return true;}
 if(a==='exam-move'||a==='exam-index'){const s=activeExam();if(s){s.cursor=a==='exam-index'?Number(index):s.cursor+Number(step);save();render();scrollToStudyQuestion();}return true;}
 if(a==='exam-confirm'){const s=activeExam();if(s)examConfirmDialog(s);return true;}
 if(a==='exam-finish'){finishLearningExam();return true;}
 if(a==='exam-result'){selectedExamResult=id;examReviewFilter='all';go('assessment');return true;}
 if(a==='exam-new'){selectedExamResult=null;render();return true;}
 if(a==='essay-open'||a==='essay-select'){essayId=id;$('#modal').close();go('essays');return true;}
 if(a==='backup-export'){downloadState();return true;}
 if(a==='backup-restore'){mergePendingBackup();return true;}
 return false;
}
let pendingImport=null;
let backupSelection=0;
function validateLearningBackup(obj){
 const fail=message=>{throw Error(message||'备份格式不正确，当前记录未更改');};
 const isObject=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const validDate=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
 if(!isObject(obj)||obj.app!=='原理与时代'||!Array.isArray(obj.read)||!isObject(obj.answers)||!Array.isArray(obj.notes))fail('请选择本站导出的有效备份');
 for(const key of ['read','historyRead','courseRead'])if(obj[key]&&(!Array.isArray(obj[key])||obj[key].some(x=>typeof x!=='string')))fail('阅读记录格式不正确');
 if(obj.notes.some(n=>!isObject(n)||typeof n.id!=='string'||typeof n.body!=='string'||typeof n.title!=='string'))fail('札记格式不正确');
 const known=new Map(questions.map(q=>[q.id,q]));
 const validSelection=(q,a)=>Array.isArray(a)&&a.every(k=>typeof k==='string'&&(!q||q.options.some(o=>o.key===k)))&&new Set(a).size===a.length&&(!q||q.type!=='single'||a.length<=1);
 for(const [id,a] of Object.entries(obj.answers))if(!isObject(a)||!validSelection(known.get(id),a.selected))fail('答题记录格式不正确');
 if(obj.sessions!==undefined&&!Array.isArray(obj.sessions))fail('测验记录格式不正确');
 const ids=new Set();let active=0;
 for(const s of obj.sessions||[]){
  if(!isObject(s)||typeof s.id!=='string'||ids.has(s.id)||!['active','finished'].includes(s.status)||!['mini','objective'].includes(s.type)||!Array.isArray(s.questionIds)||!s.questionIds.length||s.questionIds.length>100||new Set(s.questionIds).size!==s.questionIds.length||s.questionIds.some(id=>!known.has(id))||!isObject(s.answers)||!validDate(s.startedAt)||!validDate(s.deadlineAt)||Date.parse(s.deadlineAt)<=Date.parse(s.startedAt))fail('测验记录不完整或题目不匹配，请使用有效备份');
  ids.add(s.id);if(s.status==='active'&&++active>1)fail('备份含多个未交卷测验，请核对后重试');
  for(const [id,a] of Object.entries(s.answers))if(!s.questionIds.includes(id)||!validSelection(known.get(id),a))fail('测验答案格式不正确');
  if(s.status==='finished'){
   const r=s.result;if(!isObject(r)||!validDate(r.finishedAt)||!Number.isFinite(r.score)||!Number.isFinite(r.maxScore)||!Number.isFinite(r.durationSeconds)||r.score<0||r.durationSeconds<0)fail('成绩记录格式不正确');
   const earned=s.questionIds.reduce((n,id)=>n+window.StudyScore.grade(known.get(id),s.answers[id]||[]).points,0),max=s.questionIds.reduce((n,id)=>n+window.StudyScore.pointsFor(known.get(id)),0);
   if(r.score!==earned||r.maxScore!==max)fail('成绩与所存答案不一致，请核对备份');
  }
 }
 if(obj.attempts!==undefined&&(!Array.isArray(obj.attempts)||obj.attempts.some(a=>!isObject(a)||typeof a.questionId!=='string'||!validSelection(known.get(a.questionId),a.selected))))fail('作答历史格式不正确');
 if(obj.goal&&(!isObject(obj.goal)||!Number.isInteger(obj.goal.objective)||obj.goal.objective<0||obj.goal.objective>50||!Number.isInteger(obj.goal.total)||obj.goal.total<0||obj.goal.total>100||!Number.isFinite(obj.goal.dailyMinutes)||obj.goal.dailyMinutes<5||obj.goal.dailyMinutes>300))fail('目标设置超出有效范围');
 if(obj.essayResponses){if(!isObject(obj.essayResponses))fail('材料题记录格式不正确');for(const [id,r] of Object.entries(obj.essayResponses)){const e=(D.essays||[]).find(e=>e.id===id);if(!isObject(r)||typeof r.text!=='string'||!Array.isArray(r.checks)||new Set(r.checks).size!==r.checks.length||r.checks.some(x=>!Number.isInteger(x)||x<0||(e&&x>=e.referencePoints.length)))fail('材料题记录格式不正确');if(e&&r.selfScore!=null&&r.selfScore!==e.referencePoints.reduce((sum,p,j)=>sum+(r.checks.includes(j)?p.maxPoints:0),0))fail('材料题自评分与所选要点不一致');}}
 return obj;
}
function combineRecords(current, incoming, key) {
  const records = new Map(current.map(record => [key(record), record]));
  for (const record of incoming) {
    const id = key(record);
    if (!records.has(id)) records.set(id, record);
  }
  return [...records.values()];
}

function answerTime(record) {
  const time = Date.parse(record?.answeredAt);
  return Number.isFinite(time) ? time : -Infinity;
}

function attemptIdentity(attempt) {
  return JSON.stringify([
    attempt.id, attempt.questionId, [...attempt.selected].sort(),
    attempt.migratedUnknownDate ? null : attempt.at, attempt.mode, attempt.sessionId
  ]);
}

function mergeStudyBackup(current, backup) {
  const incoming = window.StudyCoach.migrate(window.StudyScore.migrateState(backup, questions), questions);
  const combined = { ...incoming, ...current };
  for (const field of ['read', 'historyRead', 'courseRead']) {
    combined[field] = [...new Set([...current[field], ...incoming[field]])];
  }
  for (const field of ['daily', 'dailyPlans', 'questionMeta', 'essayResponses']) {
    combined[field] = { ...incoming[field], ...current[field] };
  }
  combined.notes = combineRecords(current.notes, incoming.notes, note => note.id);
  combined.attempts = combineRecords(current.attempts, incoming.attempts, attemptIdentity);
  combined.sessions = combineRecords(current.sessions, incoming.sessions, session => session.id);
  combined.studyLog = combineRecords(current.studyLog, incoming.studyLog,
    item => JSON.stringify([item.kind, item.itemId, item.at]));
  combined.answers = { ...incoming.answers, ...current.answers };
  for (const [id, answer] of Object.entries(current.answers)) {
    if (answerTime(backup.answers[id]) > answerTime(answer)) combined.answers[id] = incoming.answers[id];
  }
  combined.practiceResume = current.practiceResume || incoming.practiceResume;
  combined.lastUnit = current.lastUnit || incoming.lastUnit;
  return combined;
}

function mergePendingBackup() {
  if (!pendingImport) return;
  const combined = mergeStudyBackup(state, pendingImport);
  if (combined.sessions.filter(session => session.status === 'active').length > 1) {
    toast('请先交卷，再合并备份中的测验记录。');
    return;
  }
  if (!save(combined)) return;
  pendingImport = null;
  restorePractice();
  $('#modal').close();
  render();
  toast('已合并备份，本机做题记录已保留');
}

async function prepareBackupImport(file) {
  if (!file) return;
  const selection = ++backupSelection;
  pendingImport = null;
  if (file.size > 15 * 1024 * 1024) {
    toast('备份文件过大，请选择本站导出的JSON');
    return;
  }
  try {
    const content = await file.text();
    if (selection !== backupSelection) return;
    const backup = validateLearningBackup(JSON.parse(content));
    pendingImport = backup;
    openModal(toolbar('导入学习备份')+`<article class="article">
      <h1>合并学习记录</h1>
      <p>导入后保留本机做题记录，重复作答记录只计一次。两边都有同一篇札记、收藏或答题提纲时，沿用本机版本。</p>
      <p>这份备份含 ${Object.keys(backup.answers).length} 道答题记录和 ${backup.notes.length} 则札记。</p>
      <div class="quiz-actions">
        <button class="button" data-action="backup-export">先导出本机记录</button>
        <button class="button primary" data-action="backup-restore">合并备份</button>
      </div>
    </article>`);
  } catch (error) {
    if (selection === backupSelection) toast(error.message || '无法读取备份文件');
  }
}
function handleLearningInput(e){
 if(e.target.id==='essayAnswer'){const r=saveEssayResponse(e.target.dataset.essay);r.text=e.target.value;r.updatedAt=new Date().toISOString();save();$('#essaySaveStatus').textContent='已自动保存';}
}
function handleLearningChange(e){
 if(e.target.id==='essayYear'){const first=(D.essays||[]).find(x=>x.year===Number(e.target.value));if(first){essayId=first.id;render();}return;}
 if(e.target.id==='miniSubject'){const available=questions.filter(q=>e.target.value==='all'||q.subject===e.target.value).length;$('#miniAvailable').textContent='当前范围 '+available+' 道题，按可用题量选择小测。';const previous=Number($('#miniCount').value);$('#miniCount').innerHTML=[5,10,20].filter(n=>n<=available).map(n=>'<option value="'+n+'" '+(n===previous?'selected':'')+'>'+n+' 题</option>').join('');}

 if(e.target.id==='practiceSubject'){quizSubject=e.target.value;quizIndex=0;resetQuestion();render();}
 if(e.target.id==='practiceYear'){quizYear=e.target.value;quizIndex=0;resetQuestion();render();}
 if(e.target.id==='backupImport'){
  prepareBackupImport(e.target.files?.[0]);
  e.target.value='';
 }
 if(e.target.dataset.essayCheck!==undefined){const essay=(D.essays||[]).find(x=>x.id===e.target.dataset.essay);if(!essay)return;const r=saveEssayResponse(essay.id),i=Number(e.target.dataset.essayCheck);r.checks=e.target.checked?[...new Set([...r.checks,i])]:r.checks.filter(x=>x!==i);r.selfScore=essay.referencePoints.reduce((sum,p,j)=>sum+(r.checks.includes(j)?p.maxPoints:0),0);r.updatedAt=new Date().toISOString();save();$('#essaySelfScore').textContent=r.selfScore;}
}
function handleLearningSubmit(e){if(e.target.id!=='goalForm')return;e.preventDefault();const objective=Number($('#goalObjective').value),total=Number($('#goalTotal').value),minutes=Number($('#goalMinutes').value);if(!Number.isInteger(objective)||objective<0||objective>50||!Number.isInteger(total)||total<0||total>100||!Number.isFinite(minutes)||minutes<5||minutes>300){toast('请检查目标分数和每日分钟数范围');return;}state.goal={objective,total,dailyMinutes:minutes};save();render();toast('冲分目标已保存');}
window.addEventListener('load',()=>{tickExam();setInterval(tickExam,1000);});
const primaryReadings = [
  {
    title: '做出了产品，谁能支配它？',
    source: '马克思《1844年经济学哲学手稿》· 异化劳动',
    excerpt: '劳动的现实化就是劳动的对象化。',
    file: 'marx1844',
    pages: [65, 68],
    context: '马克思从工人创造财富却不能支配劳动成果这一经济事实出发，追问劳动者与产品、与生产活动的关系。',
    material: '设想两家工坊生产同样的椅子。甲由工人共同决定工序和成果如何分配。乙由出资者决定工序、节奏和产品用途，工人按要求操作。',
    question: '两家工坊里，哪些现象都能用“对象化”来解释？要判断乙是否体现劳动异化，你还会查哪些事实？',
    interpretation: '把技能变成可使用的椅子，两家都发生了对象化。分析异化时，要另问谁支配劳动过程和成果，以及成果是否反过来成为支配劳动者的力量。仅知道工作辛苦或产品卖给别人，还不足以作出判断。',
    reflection: '如果乙提高了工资，但工人仍无法影响工序和劳动节奏，哪些处境变了，哪些关系还需要考察？'
  },
  {
    title: '同一段音乐，为什么听出了不同的东西？',
    source: '马克思《1844年经济学哲学手稿》· 私有财产和共产主义',
    excerpt: '五官感觉的形成是迄今为止全部世界历史的产物。',
    file: 'marx1844',
    pages: [101, 102],
    context: '原文用音乐感讨论人与对象的关系，并以饥饿者和矿物商人为例，考察生活条件怎样影响人所能感受的东西。',
    material: '两位听力相近的人听同一段曲子。一位平时练过合奏，能听出声部之间的呼应。另一位第一次接触这类音乐。',
    question: '如果只比较两人的听力，会漏掉哪些解释？哪些活动和条件让一种感受能力逐渐形成？',
    interpretation: '耳朵提供听觉的生理条件。听出声部关系还依赖接触音乐、参与练习和获得反馈的机会。用原理写成一句话，可以说人的感受能力在与对象的实际接触和社会生活中发展。',
    reflection: '如果只增加音乐资源，却不给人接触和练习的时间，感受能力一定会随之提高吗？'
  },
  {
    title: '从马克思到卢卡奇，问题怎样变了？',
    source: '马克思《1844年经济学哲学手稿》· 异化劳动',
    excerpt: '异化不仅表现在结果上，而且表现在生产行为中，表现在生产活动本身中。',
    file: 'marx1844',
    pages: [68],
    context: '把这段青年马克思的文字，与衣俊卿对卢卡奇物化理论的介绍并读。前者追问工人怎样失去对劳动的自主支配，后者提供了比较视角，讨论商品关系和可计算性怎样影响人的活动。',
    material: '设想一个工作场所只用每小时处理件数评价劳动。咨询同事和帮助新人同样需要时间，但这些活动没有进入统计。',
    question: '如果分别从“活动由谁支配”和“指标使哪些活动变得可见”切入，你会问管理者什么，又会问劳动者什么？',
    interpretation: '第一条线可以追问谁能决定劳动节奏、劳动者有没有参与制定规则。第二条线可以追问计量方式怎样改变了人们对劳动价值的理解。把两个问题分别问清，可以看到思想史中的延续与转向。',
    reflection: '如果指标由劳动者共同制定，可以公开讨论和修订，可计算性会产生什么不同的后果？',
    related: {file: 'western-marxism', pages: [31], label: '联读：衣俊卿对卢卡奇物化理论的介绍'}
  },
  {
    title: '从寻乌调查到真题，怎样从事实推出判断？',
    source: '毛泽东《反对本本主义》（1930 年）',
    excerpt: '没有调查，没有发言权。',
    url: 'https://qdx.songjiang.gov.cn/llzt/016002/20250228/02f01cb0-2701-41e3-adfd-fd37ad589e13.html',
    context: '结合寻乌调查的历史背景读这句话。文章要求了解具体问题的现状和历史，为判断和行动建立事实依据。',
    material: '2024 年第 34 题围绕调查研究提出两个问题：掌握情况怎样才能形成正确认识？解决一个问题怎样推动解决一类问题？',
    question: '把两问分别写成一个“从什么到什么”的句子。它们需要解释的两次转变有什么区别？',
    interpretation: '第一问从具体事实到原理性判断，要交代分析材料、辨明原因的过程。第二问从个案到同类问题，要交代怎样识别共同条件、提炼方法，再结合新情况运用。',
    reflection: '只调查了一个地方、只听了一种声音时，哪些结论有依据，哪些判断还需要补证？',
    essayId: 'y2024-e34'
  }
];

function primaryReadingSeries() {
  return `<section class="primary-readings" aria-labelledby="primaryReadingTitle">
    <h2 id="primaryReadingTitle">原文与材料联读</h2>
    <p>记住核心概念和它们之间的关系。每篇先读原文，试着用自己的话回答，再对照分析和变式。</p>
    <div class="primary-reading-list">${primaryReadings.map(reading => {
      const source = reading.file
        ? sourceButton(reading.file, reading.pages, '阅读原文')
        : externalSource(reading.url, '阅读原文');
      const related = reading.related;
      return `<details class="primary-reading">
        <summary><h3>${esc(reading.title)}</h3><span>${esc(reading.source)}</span></summary>
        <div class="primary-reading-body">
          <blockquote>“${esc(reading.excerpt)}”</blockquote>
          <div class="reading-sources">${source}${related ? sourceButton(related.file, related.pages, related.label) : ''}</div>
          <p>${esc(reading.context)}</p>
          <h4>分析材料</h4><p>${esc(reading.material)}</p>
          <h4>先想一想</h4><p>${esc(reading.question)}</p>
          <details class="study-disclosure">
            <summary>对照分析与变式</summary>
            <p>${esc(reading.interpretation)}</p>
            <p><strong>换个条件</strong> ${esc(reading.reflection)}</p>
          </details>
          ${reading.essayId ? `<button class="text-link" data-action="essay-open" data-id="${esc(reading.essayId)}">练习 2024 年第 34 题</button>` : ''}
        </div>
      </details>`;
    }).join('')}</div>
  </section>`;
}

const essayReadingCues = {
  theory: '圈出题目要求解释的关系，再找能说明这层关系的原理。',
  history: '把事件放回当时的处境，说明它解决了什么问题、怎样产生影响。',
  china: '找出材料里的具体做法，说明它用什么办法解决了什么问题。',
  ethics: '先找清楚情境中的价值冲突或权责关系，再说明所用原则如何指导选择。',
  current: '先说清材料中的形势或变化，再结合当年语境解释原因、影响或应对。'
};

function essayWritingNote(essay) {
  const cue = essayReadingCues[essay.subject] || '圈出设问里的动作和对象，再找材料里能直接支撑回答的事实。';
  return `<details class="essay-writing-note study-disclosure">
    <summary>先达标，后反思</summary>
    <div class="essay-writing-note-body">
      <p>${esc(cue)}</p>
      <ol>
        <li><strong>先看设问。</strong>“为什么”要写出原因或成立条件，“如何理解”要说清题目中容易被误解的判断。</li>
        <li><strong>先给结论，再解释。</strong>每小问写出所用原理或史实，指出材料中的一个具体细节，再写一句这个细节为什么支持结论。</li>
        <li><strong>对照自己的答案。</strong>展开参考要点后，每一项都在答案里找一句对应的话。缺哪一步，就补哪一步。</li>
        <li><strong>考完再换一个条件。</strong>问自己换一个案例、对象或时点，原来的结论还能成立吗？为什么？</li>
      </ol>
      <a class="text-link" href="#philosophy">用原文与材料联读练习</a>
    </div>
  </details>`;
}

function essayReflection(essay) {
  const question = essay.id === 'y2024-e34'
    ? '如果访谈对象都来自同一类群体，分析能弥补哪些不足？如果两个问题表面相似、成因不同，同一种办法还能推广吗？'
    : '替换材料中的一个条件。你的结论在哪一步需要调整？用两三句话说明理由。';
  return `<details class="study-disclosure essay-reflection"><summary>做完再反思</summary>
    <p>${esc(question)}</p>
    <a class="text-link" href="#notes">写进学习札记</a>
  </details>`;
}

function essayTermsBlock(terms) {
  if (!Array.isArray(terms) || !terms.length) return '';
  return `<section class="essay-terms-block" aria-label="政治专业术语总结与解释">
    <div class="essay-terms-header">
      <h4>政治专业术语总结与解释</h4>
      <span>${terms.length} 个核心术语</span>
    </div>
    <dl class="essay-terms-list">${terms.map(item => `
      <div class="essay-term-card">
        <dt><span>${esc(item.term)}</span>${item.tag ? `<em>${esc(item.tag)}</em>` : ''}</dt>
        <dd class="essay-term-meaning">${esc(item.meaning || item.analysis || '')}</dd>
        ${item.bridge ? `<dd class="essay-term-bridge"><strong>哲学转换 · 考场衔接</strong>${esc(item.bridge)}</dd>` : ''}
      </div>`).join('')}
    </dl>
  </section>`;
}

function essayChainVisual(chain, index) {
  if (!Array.isArray(chain) || !chain.length) return '';
  const arrow = '<span class="chain-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 12h16m-5-5 5 5-5 5"></path></svg></span>';
  return `<section class="essay-chain-visual" aria-label="第 ${index + 1} 问哲学思维链条图解">
    <div class="chain-visual-header">
      <h4>哲学思维链条图解 <small>第 ${index + 1} 问 · 一眼理清推演脉络</small></h4>
      <span class="chain-count">${chain.length} 步概念推演</span>
    </div>
    <div class="chain-flow" role="list">${chain.map((node, i) => `${i > 0 ? arrow : ''}<div class="chain-node ${i === 0 ? 'is-start' : i === chain.length - 1 ? 'is-end' : 'is-mid'}" role="listitem"><span class="chain-stage">${esc(node.stage)}</span><strong class="chain-title">${esc(node.title)}</strong><p class="chain-detail">${esc(node.detail)}</p></div>`).join('')}</div>
  </section>`;
}

function detailedEssayUnderstanding(essay) {
  const guide = D.essayDeepNotes?.[essay.id];
  if (!guide) return personalUnderstanding(essay);
  const original = essay.sourceUrl
    ? externalSource(essay.sourceUrl, '核对原卷材料', essay.questionPages?.[0])
    : sourceButton(essay.sourceFile, essay.questionPages, '核对原卷材料');
  const termCount = guide.parts.reduce((sum, part) => sum + (part.terms?.length || 0), 0);
  return `<section class="original-understanding essay-deep-analysis" aria-label="我的理解">
    <div class="essay-deep-header">
      <div>
        <h3>我的理解 · 逐问精读</h3>
        <p class="essay-deep-subtitle">哲学思维链条 · 原卷文本肌理 · 政治专业术语总结与解释</p>
      </div>
      <div class="essay-deep-actions">
        <div class="reading-sources">${original}</div>
        <button class="button" data-action="glossary-open" data-source="essay" data-subject="${esc(essay.subject)}">政治专业术语总表${termCount ? ' · 本题 ' + termCount + ' 词' : ''} ↗</button>
      </div>
    </div>
    <details class="essay-deep-disclosure" open>
      <summary>展开或收起逐问精读（共 ${guide.parts.length} 问 · 点按切换）</summary>
      <div class="essay-deep-parts">
        ${guide.parts.map((part, index) => `
          <details class="essay-analysis-part" ${index === 0 ? 'open' : ''}>
            <summary>第 ${index + 1} 问 · ${esc(part.focus)}</summary>
            <div class="essay-analysis-body">
              <div class="essay-analysis-grid">
                <div class="essay-analysis-main">
                  <section class="essay-block essay-block-evidence">
                    <h4>材料给了什么 <small>原卷细节与文本结构</small></h4>
                    <p class="essay-prose">${esc(part.evidence)}</p>
                  </section>
                  <section class="essay-block essay-block-reasoning">
                    <h4>这一步怎样推出答案 <small>哲学思维链条</small></h4>
                    <p class="essay-prose">${esc(part.reasoning)}</p>
                  </section>
                </div>
                <aside class="essay-analysis-aside">
                  ${essayTermsBlock(part.terms)}
                  <section class="essay-model-answer">
                    <h4>考场写法示例</h4>
                    <p class="essay-prose">${esc(part.answer)}</p>
                  </section>
                  <section class="essay-block essay-block-trap">
                    <h4>常见失分点</h4>
                    <p class="essay-prose">${esc(part.trap)}</p>
                  </section>
                </aside>
              </div>
              ${essayChainVisual(part.chain, index)}
            </div>
          </details>`).join('')}
      </div>
      <p class="understanding-transfer"><strong>换个角度练</strong> ${esc(guide.transfer)}</p>
    </details>
  </section>`;
}
