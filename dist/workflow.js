'use strict';
let reviewView='wrong',reviewReason='all',examReviewFilter='all',glossarySource='essay',glossarySubject='all',glossaryQuery='';
function ensureDailyPlan(){
 const key=window.StudyCoach.localDate(Date.now());state.dailyPlans??={};let plan=state.dailyPlans[key];
 const known=new Set(questions.map(q=>q.id));
 if(!plan||!Array.isArray(plan.questionIds)||!Array.isArray(plan.newIds)||!Array.isArray(plan.reviewIds)||plan.questionIds.some(id=>!known.has(id))){plan=window.StudyCoach.makePlan(state,questions,units,Date.now());state.dailyPlans[key]=plan;save();}
 return plan;
}
function dailyPlanCard(){
 const plan=ensureDailyPlan(),status=window.StudyCoach.planStatus(plan,state,Date.now()),reading=units.find(u=>u.id===plan.readingId);
 return `<section class="daily-panel daily-coach"><div class="daily-top"><h3>今天，循序渐进</h3><small>${status.total?status.done+' / '+status.total:'自由复习'}</small></div><div class="daily-progress"><span style="width:${status.percent}%"></span></div><p>按每日 ${plan.minutes} 分钟目标安排，完成情况自动记录。</p>${plan.reviewIds.length?`<button class="daily-step" data-action="daily-practice" data-kind="review"><span class="step-index">01</span><span><b>先复习到期题</b><small>${status.reviewDone}/${plan.reviewIds.length} 题已练习 · 巩固易忘处</small></span><em>→</em></button>`:''}${plan.newIds.length?`<button class="daily-step" data-action="daily-practice" data-kind="new"><span class="step-index">${plan.reviewIds.length?'02':'01'}</span><span><b>再学一组新题</b><small>${status.newDone}/${plan.newIds.length} 题已练习 · 五科轮流推进</small></span><em>→</em></button>`:''}${reading?`<button class="daily-step" data-action="unit" data-id="${reading.id}"><span class="step-index">读</span><span><b>${status.readingDone?'✓ 已读完这一节':'最后，回到原典'}</b><small>${esc(reading.title)}</small></span><em>→</em></button>`:''}<div class="plan-footer">${status.total?'今日清单保持固定；调整每日时长后，明日起采用。提交答案即记练习完成。':'本轮新题与原典已完成，可继续做专项复习。'}</div>${plan.questionIds.length?`<button class="button primary daily-start" data-action="daily-practice" data-kind="all">${status.remainingIds.length?'继续今日练习':'回顾今日练习'} ${icon('arrow')}</button>`:reading?`<button class="button primary daily-start" data-action="unit" data-id="${reading.id}">继续原典阅读 →</button>`:'<a class="button primary daily-start" href="#practice">自由选择练习 →</a>'}</section>`;
}
function questionMeta(id){return window.StudyCoach.reasoningFor(state,id);}
function questionSaveButton(q){const meta=questionMeta(q.id);return `<button class="question-save ${meta.saved?'is-saved':''}" data-action="question-save" data-id="${q.id}" aria-pressed="${meta.saved}" aria-label="${meta.saved?'取消收藏这道题':'收藏这道题'}">${icon('bookmark')} <span>${meta.saved?'已收藏':'收藏'}</span></button>`;}
function historyInsight(q) {
  const note = q.insight;
  if (!note) return '';
  const sources = (note.sourceIds || [])
    .map(id => (D.history.insightSources || []).find(source => source.id === id))
    .filter(source => source && /^https:\/\//.test(source.url));
  return `<section class="history-insight" aria-label="我的理解">
    <div class="insight-heading"><h4>我的理解</h4><span>理解与记忆</span></div>
    <dl>
      <div><dt>换个角度理解</dt><dd>${esc(note.understanding)}</dd></div>
      <div class="insight-memory"><dt>记忆线索</dt><dd>${esc(note.memory)}</dd></div>
      <div><dt>易混辨析</dt><dd>${esc(note.trap)}</dd></div>
    </dl>
    ${sources.length ? `<details class="insight-sources">
      <summary>史实与延伸阅读 · ${sources.length} 份资料</summary>
      <div>${sources.map(source => externalSource(source.url, source.title)).join('')}</div>
    </details>` : ''}
  </section>`;
}

function personalUnderstanding(item) {
  if (item.insight) return historyInsight(item);
  const note = D.reviewNotes?.[item.id];
  if (!note) return '';
  return `<section class="understanding-panel original-understanding" aria-label="我的理解">
    <h4>我的理解</h4>
    ${note.explanation.split('\n').map(paragraph => `<p>${esc(paragraph)}</p>`).join('')}
    <p class="understanding-transfer"><strong>${item.referencePoints ? '换个角度练' : '下次怎么判断'}</strong> ${esc(note.transfer)}</p>
  </section>`;
}

function choicePhilosophyPanel(question) {
  const entry = D.choicePhilosophy?.[question.id];
  if (!entry) return '';
  const termsHtml = (entry.terms || []).map(item =>
    `<div class="phil-term-item"><dt>${esc(item.term)}</dt><dd>${esc(item.analysis)}</dd></div>`
  ).join('');
  return `<section class="philosophy-analysis" aria-label="术语拆解与哲学思维链">
    <div class="phil-heading"><h4>术语拆解与哲学思维链</h4><span>概念界定 · 逻辑推演</span></div>
    ${termsHtml ? `<dl class="phil-terms">${termsHtml}</dl>` : ''}
    <div class="phil-chain"><h5>哲学思维链</h5><p>${esc(entry.chain)}</p></div>
  </section>`;
}

function choiceExplanation(question) {
  const explanation = question.explanation?.trim();
  return `${explanation
    ? `<section class="reference-explanation"><h4>参考解析</h4><p>${esc(question.explanation)}</p></section>`
    : '<p class="muted">这道题目前附有参考答案和原题来源。</p>'}
    ${choicePhilosophyPanel(question)}
    ${personalUnderstanding(question)}`;
}
function questionReflection(q){
 const meta=questionMeta(q.id);
 return `<details class="question-reflection" ${meta.note||meta.reason!=='unassigned'?'open':''}><summary>我的复盘 · ${meta.reason==='unassigned'?'记下失分原因':window.StudyCoach.reasons[meta.reason]}</summary><div><label>这道题，我需要改进什么？<select data-reflection-reason="${q.id}" aria-label="失分原因">${Object.entries(window.StudyCoach.reasons).map(([id,label])=>`<option value="${id}" ${meta.reason===id?'selected':''}>${label}</option>`).join('')}</select></label><label>下次怎样判断？<textarea data-reflection-note="${q.id}" aria-label="这道题的复盘笔记" maxlength="12000" placeholder="例如：先看时间限定，再区分会议的贡献；多选逐项判断。">${esc(meta.note)}</textarea></label><small data-reflection-status="${q.id}">自动保存，仅对你可见</small></div></details>`;
}
function practiceScopeBar(){const unattempted=questions.filter(q=>!state.answers[q.id]?.selected?.length).length,saved=questions.filter(q=>questionMeta(q.id).saved).length,due=scoreSummary().dueQuestionIds.length;return `<div class="practice-scopes" aria-label="练习范围">${[['all','全部题目'],['new','未作答 '+unattempted],['saved','我的收藏 '+saved],['due','到期复习 '+due]].map(([id,t])=>`<button class="chip ${quizMode===id?'active':''}" data-action="practice-scope" data-mode="${id}">${t}</button>`).join('')}</div>`;}
function practiceContext(pool){const names={wrong:'错题复习',saved:'收藏练习',due:'到期复习',new:'新题练习',daily:'今日计划',lost:'测验失分题'};if(quizMode==='all')return '';return `<div class="practice-context"><span>${names[quizMode]||'专项练习'} · 当前 ${pool.length} 题</span><button class="text-link" data-action="practice-scope" data-mode="all">退出本组练习</button></div>`;}
function openPracticeSet(ids,mode='all'){
 quizSubject='all';quizYear='all';quizFilter='all';quizMode=mode;wrongSessionIds=[...new Set(ids)].filter(id=>questions.some(q=>q.id===id));quizIndex=0;resetQuestion();$('#modal').close();go('practice');scrollToStudyQuestion();
}
function scrollToStudyQuestion(){
 const move=()=>{const target=$('.quiz-card .question')||$('#app');if(target?.scrollIntoView)target.scrollIntoView({block:'start',behavior:'instant'});};
 if(typeof requestAnimationFrame==='function')requestAnimationFrame(move);else move();
}
function rememberPractice(){
 if(currentRoute!=='practice')return;const pool=getQuizPool(),q=pool[quizIndex];if(!q)return;
 const snapshot={questionId:q.id,selected:[...selection],revealed,mode:quizMode,subject:quizSubject,year:quizYear,type:quizFilter,ids:[...wrongSessionIds]};
 if(JSON.stringify(state.practiceResume)!==JSON.stringify(snapshot)){state.practiceResume=snapshot;save();}
}
function restorePractice(){
 const r=state.practiceResume;if(!r)return;
 quizMode=['all','new','wrong','saved','due','daily','lost'].includes(r.mode)?r.mode:'all';quizSubject=SUBJECTS[r.subject]?r.subject:'all';quizYear=r.year==='all'||/^\d{4}$/.test(r.year)?r.year:'all';quizFilter=['all','single','multi'].includes(r.type)?r.type:'all';wrongSessionIds=Array.isArray(r.ids)?r.ids.filter(id=>questions.some(q=>q.id===id)):[];
 const pool=getQuizPool();quizIndex=pool.findIndex(q=>q.id===r.questionId);if(quizIndex<0){quizMode='all';quizSubject='all';quizYear='all';quizFilter='all';quizIndex=questions.findIndex(q=>q.id===r.questionId);}
 const q=getQuizPool()[quizIndex];if(!q)return;selection=Array.isArray(r.selected)?[...new Set(r.selected)].filter(k=>q.options.some(o=>o.key===k)):[];if(q.type==='single')selection=selection.slice(0,1);
 const prior=state.answers[q.id];revealed=!!r.revealed&&!!prior&&[...selection].sort().join('')===[...prior.selected].sort().join('');
}
function recordStudyRead(id){state.studyLog??=[];const day=window.StudyCoach.localDate(Date.now());if(!state.studyLog.some(e=>e.kind==='read'&&e.itemId===id&&window.StudyCoach.localDate(e.at)===day))state.studyLog.push({kind:'read',itemId:id,at:new Date().toISOString()});}
function setNavigation(open){
 const wasOpen=$('#sidebar').classList.contains('open'),mobile=typeof matchMedia==='function'&&matchMedia('(max-width:700px)').matches;
 $('#sidebar').classList.toggle('open',open);document.body?.classList.toggle('nav-open',open);$('#menuButton').setAttribute?.('aria-expanded',String(open));$('#navBackdrop')?.setAttribute?.('aria-hidden',String(!open));
 const shell=$('.app-shell'),tabs=$('.mobile-tabs');if(shell)shell.inert=mobile&&open;if(tabs)tabs.inert=mobile&&open;
 if(mobile&&open)$('#sidebar nav a')?.focus();else if(wasOpen&&!open)$('#menuButton')?.focus();
}
function activeExamNotice(){const s=activeExam();return s?`<div class="active-exam-notice">${icon('clock')}<span>有一份测验正在计时，查看复盘不会暂停。</span><button class="text-link" data-action="exam-resume">返回当前测验 →</button></div>`:'';}
function enhancedReview(){
 const stats=window.StudyCoach.reviewStats(state,questions),base=reviewView==='saved'?stats.saved:stats.wrong;
 const list=base.filter(q=>reviewReason==='all'||questionMeta(q.id).reason===reviewReason);
 return heading('REVIEW · LEARN FROM EVERY ERROR','让错题，变成下次的得分点。','给失分归因，留下自己的判断方法。错题与收藏可随时重练。',list.length?`<button class="button primary" data-action="review-list-practice">练习当前 ${list.length} 题 →</button>`:'')+`<div class="review-toolbar"><div class="filters">${[['wrong','待复习错题',stats.wrong.length],['saved','我的收藏',stats.saved.length]].map(([id,t,n])=>`<button class="chip ${reviewView===id?'active':''}" data-action="review-view" data-view="${id}">${t} ${n}</button>`).join('')}</div><label>按原因筛选 <select id="reviewReason"><option value="all">全部原因</option>${Object.entries(window.StudyCoach.reasons).map(([id,t])=>`<option value="${id}" ${reviewReason===id?'selected':''}>${t}</option>`).join('')}</select></label></div>${reviewView==='wrong'&&stats.wrong.length?`<div class="reason-overview">${Object.entries(stats.counts).filter(([,n])=>n).map(([id,n])=>`<button data-action="review-reason" data-reason="${id}"><span>${window.StudyCoach.reasons[id]}</span><b>${n}</b></button>`).join('')}</div>`:''}`+(list.length?`<div class="review-list">${list.map(q=>{const answer=state.answers[q.id],meta=questionMeta(q.id);return `<article class="review-item"><div class="review-card-top"><small>${q.year||''} · ${SHORT_SUBJECTS[q.subject]||'综合'} · ${q.type==='multi'?'多选':'单选'} · ${q.originalNumber?'原题 '+q.originalNumber:''}</small>${questionSaveButton(q)}</div><h3>${esc(q.prompt)}</h3><div><span class="muted">${answer?'最近选择 '+(answer.selected.length?answer.selected.join('、'):'未作答'):'尚未练习'} · ${window.StudyCoach.reasons[meta.reason]}</span><button class="text-link" data-action="go-question" data-id="${q.id}">重新作答 →</button></div>${questionReflection(q)}</article>`;}).join('')}</div>`:`<div class="empty-state">${icon(reviewView==='saved'?'bookmark':'repeat')}<h2>${reviewReason!=='all'?'这个原因下暂时没有题目':reviewView==='saved'?'把值得再想一次的题，留在这里':'当前没有待复习错题'}</h2><p>${reviewView==='saved'?'在练习或成绩复盘中点击“收藏”，可随时回到这里重练。':'答错的题会自动归入错题本。你也可以开始一组新题。'}</p><a href="#practice" class="button primary">进入真题研习 →</a></div>`);
}
function examFlagButton(session,q){const flagged=(session.flaggedIds||[]).includes(q.id);return `<button class="question-save ${flagged?'is-saved':''}" data-action="exam-flag" aria-pressed="${flagged}">${icon('bookmark')} ${flagged?'已标待检查':'标为待检查'}</button>`;}
function enhancedExamReport(s){
 const r=s.result,list=s.questionIds.map(id=>questions.find(q=>q.id===id)).filter(Boolean),wrong=list.filter(q=>!window.StudyScore.grade(q,s.answers[q.id]||[]).correct);
 const shown=list.filter(q=>examReviewFilter==='wrong'?!window.StudyScore.grade(q,s.answers[q.id]||[]).correct:examReviewFilter==='unanswered'?!(s.answers[q.id]||[]).length:examReviewFilter==='saved'?questionMeta(q.id).saved:true);
 return heading('RESULT · REVIEW BEFORE THE NEXT TEST','每一分，都找到来处。',`${s.type==='objective'?(s.year||s.settings?.year||'混合')+' 年整卷选择题':'阶段小测'} · ${new Date(r.finishedAt).toLocaleString('zh-CN')} · ${r.reason==='timeout'?'时间到自动交卷':'主动交卷'}`,`<button class="button" data-action="exam-new">${activeExam()?'继续当前测验':'再做一次测验'} →</button>`)+activeExamNotice()+`
 <div class="result-hero"><div><strong>${r.score}<em>/ ${r.maxScore}</em></strong><p>本次客观题得分</p></div><div><b>${r.correctCount} / ${list.length}</b><p>答对题数 · 未答 ${r.unanswered} 题</p></div><div><b>${formatSeconds(r.durationSeconds)}</b><p>本次作答用时</p></div><div><b>${pct(r.score/r.maxScore*100)}%</b><p>得分率</p></div></div>
 <section class="paper-panel"><div class="section-heading"><h2>按科目复盘</h2><a href="#progress" class="text-link">查看长期进度 →</a></div><div class="report-subjects">${Object.entries(SHORT_SUBJECTS).map(([id,t])=>{const qs=list.filter(q=>q.subject===id);if(!qs.length)return '';const earned=qs.reduce((a,q)=>a+window.StudyScore.grade(q,s.answers[q.id]||[]).points,0),max=qs.reduce((a,q)=>a+window.StudyScore.pointsFor(q),0);return `<div><small>${t}</small><b>${earned} / ${max}</b><span>${qs.length} 题</span></div>`;}).join('')}</div>${wrong.length?`<div class="report-next-step"><p>本次有 <b>${wrong.length}</b> 道失分题。先补判断方法，再重练一遍。</p><button class="button primary" data-action="exam-retry-lost" data-id="${s.id}">只练本次失分题 →</button></div>`:'<p class="fine-print">本次全部答对，可在间隔复习中再次检验记忆。</p>'}</section>
 <section class="lower-section"><div class="section-heading"><h2>逐题回看，补上失分原因</h2><span class="subtle">${shown.length} / ${list.length} 题</span></div><div class="filters">${[['all','全部题目'],['wrong','只看失分'],['unanswered','只看未答'],['saved','已收藏']].map(([id,t])=>`<button class="chip ${examReviewFilter===id?'active':''}" data-action="exam-review-filter" data-filter="${id}">${t}</button>`).join('')}</div><div class="exam-review-list">${shown.map(q=>{const a=s.answers[q.id]||[],g=window.StudyScore.grade(q,a),i=list.findIndex(x=>x.id===q.id);return `<details class="exam-review-item ${g.correct?'is-correct':'is-wrong'}"><summary><span>${String(i+1).padStart(2,'0')}</span><b>${esc(q.prompt)}</b><em>${g.points}/${g.maxPoints}</em></summary><div class="exam-review-body"><div class="review-card-top"><p>你的答案：${a.length?a.join('、'):'未作答'}　参考答案：${q.answer.join('、')}</p>${questionSaveButton(q)}</div>${q.options.map(o=>`<p class="${q.answer.includes(o.key)?'correct-text':''}">${o.key}. ${esc(o.text)}</p>`).join('')}${choiceExplanation(q)}${questionReflection(q)}<div class="source-box">参考答案与原题${questionSources(q)}</div></div></details>`;}).join('')||'<div class="paper-panel"><p class="muted">当前筛选下没有题目。</p></div>'}</div></section>`;
}
function collectGlossaryTerms() {
  const items = [];
  for (const essay of D.essays || []) {
    const guide = D.essayDeepNotes?.[essay.id];
    if (!guide?.parts) continue;
    guide.parts.forEach((part, index) => {
      for (const t of part.terms || []) {
        items.push({
          source: 'essay',
          id: essay.id,
          action: 'essay-open',
          subject: essay.subject,
          year: essay.year,
          location: `${essay.year}年 · 第${essay.number || essay.originalNumber}题 第${index + 1}问`,
          questionTitle: essay.title,
          term: t.term,
          tag: t.tag || `${SHORT_SUBJECTS[essay.subject] || '综合'}专业术语`,
          meaning: t.meaning || t.analysis || '',
          bridge: t.bridge || ''
        });
      }
    });
  }
  for (const q of questions || []) {
    const entry = D.choicePhilosophy?.[q.id];
    if (!entry?.terms) continue;
    for (const t of entry.terms) {
      items.push({
        source: 'choice',
        id: q.id,
        action: 'go-question',
        subject: q.subject,
        year: q.year || '',
        location: `${q.year || '历年'} · ${q.originalNumber ? '第' + q.originalNumber + '题' : q.topic}`,
        questionTitle: q.prompt.slice(0, 48) + (q.prompt.length > 48 ? '…' : ''),
        term: t.term,
        tag: `${SHORT_SUBJECTS[q.subject] || '综合'}概念`,
        meaning: t.analysis || '',
        bridge: ''
      });
    }
  }
  return items;
}

function renderGlossaryList() {
  const all = collectGlossaryTerms();
  const q = glossaryQuery.trim().toLowerCase();
  const filtered = all.filter(item =>
    (glossarySource === 'all' || item.source === glossarySource) &&
    (glossarySubject === 'all' || item.subject === glossarySubject) &&
    (!q || [item.term, item.tag, item.meaning, item.bridge, item.location, item.questionTitle].join('\n').toLowerCase().includes(q))
  );
  const countNode = $('#glossaryCount');
  if (countNode) countNode.textContent = `共收录 ${all.length} 条 · 当前显示 ${filtered.length} 条`;
  const listNode = $('#glossaryResults');
  if (!listNode) return;
  listNode.innerHTML = filtered.length
    ? `<div class="glossary-grid">${filtered.slice(0, 120).map(item => `
      <article class="glossary-card">
        <div class="glossary-card-top">
          <span class="glossary-tag">${esc(item.tag)}</span>
          <small>${esc(SHORT_SUBJECTS[item.subject] || '综合')} · ${esc(item.location)}</small>
        </div>
        <h3>${esc(item.term)}</h3>
        <p class="glossary-meaning">${esc(item.meaning)}</p>
        ${item.bridge ? `<p class="glossary-bridge"><strong>哲学与考场转换</strong>${esc(item.bridge)}</p>` : ''}
        <button class="text-link" data-action="${item.action}" data-id="${esc(item.id)}">查看原题精读 ↗</button>
      </article>`).join('')}</div>${filtered.length > 120 ? `<p class="fine-print">已显示前 120 条，可继续输入关键词或切换科目缩小范围。</p>` : ''}`
    : '<div class="empty-state" style="padding:36px 20px"><h2>未匹配到相关政治术语</h2><p>可以清除搜索词或切换筛选范围查看全部术语。</p></div>';
}

function openGlossary(opts = {}) {
  if (opts.source) glossarySource = ['all', 'essay', 'choice'].includes(opts.source) ? opts.source : 'essay';
  if (opts.subject) glossarySubject = SUBJECTS[opts.subject] || opts.subject === 'all' ? opts.subject : 'all';
  if (typeof opts.query === 'string') glossaryQuery = opts.query;
  openModal(toolbar('政治专业术语总结与解释') + `<article class="glossary-shell">
    <div class="glossary-intro">
      <div class="eyebrow">TERMINOLOGY · CONCEPTUAL GLOSSARY</div>
      <h1>政治专业术语总结与概念词典</h1>
      <p>明确标出考研政治真题中哪些名词属于专业政治话语与学科术语，界定其准确含义，并建立从哲学思维链条到政治表达的转换接口。</p>
    </div>
    <div class="glossary-controls">
      <div class="filters glossary-source-filters">
        ${[['essay', '材料大题核心术语'], ['choice', '选择题高频术语'], ['all', '全部汇总']].map(([id, label]) => `<button class="chip ${glossarySource === id ? 'active' : ''}" data-action="glossary-source" data-source="${id}">${label}</button>`).join('')}
      </div>
      <div class="filters glossary-subject-filters">
        ${[['all', '全部科目'], ...Object.entries(SHORT_SUBJECTS)].map(([id, label]) => `<button class="chip ${glossarySubject === id ? 'active' : ''}" data-action="glossary-subject" data-subject="${id}">${label}</button>`).join('')}
      </div>
      <div class="glossary-search-row">
        <div class="search-input-row">${icon('search')}<input id="glossarySearch" aria-label="检索政治专业术语" placeholder="输入术语名或关键词：如 有机构成、统一大市场、中流砥柱、治理赤字" value="${esc(glossaryQuery)}" autocomplete="off"></div>
        <span class="muted" id="glossaryCount"></span>
      </div>
    </div>
    <div id="glossaryResults"></div>
  </article>`, 'glossary-modal');
  renderGlossaryList();
  setTimeout(() => $('#glossarySearch')?.focus(), 30);
}

function handleWorkflowAction(b){
 const {action,id,kind,mode,view,reason,filter,index,source,subject}=b.dataset;
 if(action==='glossary-open'){openGlossary({source:source||'essay',subject:subject||'all'});return true;}
 if(action==='glossary-source'){glossarySource=source||'essay';openGlossary({source:glossarySource,subject:glossarySubject,query:glossaryQuery});return true;}
 if(action==='glossary-subject'){glossarySubject=subject||'all';openGlossary({source:glossarySource,subject:glossarySubject,query:glossaryQuery});return true;}
 if(action==='daily-practice'){const plan=ensureDailyPlan(),status=window.StudyCoach.planStatus(plan,state,Date.now());const ids=kind==='review'?plan.reviewIds:kind==='new'?plan.newIds:status.remainingIds.length?status.remainingIds:plan.questionIds;if(!ids.length){toast('今日暂无这类题目，可以自由选择练习');return true;}openPracticeSet(ids,'daily');return true;}
 if(action==='practice-resume'){restorePractice();go('practice');scrollToStudyQuestion();return true;}
 if(action==='practice-scope'){let ids=[];if(mode==='new')ids=questions.filter(q=>!state.answers[q.id]?.selected?.length).map(q=>q.id);if(mode==='saved')ids=questions.filter(q=>questionMeta(q.id).saved).map(q=>q.id);if(mode==='due')ids=scoreSummary().dueQuestionIds;openPracticeSet(ids,mode==='all'?'all':mode);return true;}
 if(action==='question-save'){state.questionMeta??={};const meta=questionMeta(id);meta.saved=!meta.saved;meta.updatedAt=new Date().toISOString();state.questionMeta[id]=meta;save();if(currentRoute==='review')render();else{b.setAttribute?.('aria-pressed',String(meta.saved));b.setAttribute?.('aria-label',meta.saved?'取消收藏这道题':'收藏这道题');b.classList.toggle('is-saved',meta.saved);b.innerHTML=icon('bookmark')+' <span>'+(meta.saved?'已收藏':'收藏')+'</span>';}toast(meta.saved?'已加入收藏':'已取消收藏');return true;}
 if(action==='review-view'){reviewView=view;reviewReason='all';render();return true;}
 if(action==='review-reason'){reviewReason=reason;render();return true;}
 if(action==='review-list-practice'){const stats=window.StudyCoach.reviewStats(state,questions),base=reviewView==='saved'?stats.saved:stats.wrong;openPracticeSet(base.filter(q=>reviewReason==='all'||questionMeta(q.id).reason===reviewReason).map(q=>q.id),reviewView==='saved'?'saved':'wrong');return true;}
 if(action==='exam-review-filter'){examReviewFilter=filter;render();return true;}
 if(action==='exam-retry-lost'){const session=state.sessions.find(s=>s.id===id&&s.status==='finished');if(session)openPracticeSet(session.questionIds.filter(id=>{const q=questions.find(q=>q.id===id);return q&&!window.StudyScore.grade(q,session.answers[id]||[]).correct;}),'lost');return true;}
 if(action==='exam-resume'){selectedExamResult=null;go('assessment');scrollToStudyQuestion();return true;}
 if(action==='exam-flag'||action==='exam-clear'){const session=activeExam();if(!session)return true;if(window.StudyScore.remainingSeconds(session,Date.now())<=0){finishLearningExam('timeout');return true;}const qId=session.questionIds[session.cursor||0];if(action==='exam-clear')session.answers[qId]=[];else{session.flaggedIds??=[];session.flaggedIds=session.flaggedIds.includes(qId)?session.flaggedIds.filter(x=>x!==qId):[...session.flaggedIds,qId];}save();render();return true;}
 if(action==='exam-check-index'){const session=activeExam();if(session){session.cursor=Number(index);selectedExamResult=null;$('#modal').close();go('assessment');scrollToStudyQuestion();}return true;}
 if(action==='navigation-close'){setNavigation(false);return true;}
 return false;
}
function handleWorkflowChange(e){
 if(e.target.id==='reviewReason'){reviewReason=e.target.value;render();}
 const id=e.target.dataset?.reflectionReason;if(id){const meta=questionMeta(id);meta.reason=window.StudyCoach.reasons[e.target.value]?e.target.value:'unassigned';const summary=e.target.closest?.('.question-reflection')?.querySelector?.('summary');if(summary)summary.textContent='我的复盘 · '+window.StudyCoach.reasons[meta.reason];meta.updatedAt=new Date().toISOString();state.questionMeta[id]=meta;save();const label=$(`[data-reflection-status="${id}"]`);if(label)label.textContent='已保存失分原因';}
}
function handleWorkflowInput(e){if(e.target.id==='glossarySearch'){glossaryQuery=e.target.value;renderGlossaryList();return;}const id=e.target.dataset?.reflectionNote;if(!id)return;const meta=questionMeta(id);meta.note=e.target.value.slice(0,12000);meta.updatedAt=new Date().toISOString();state.questionMeta[id]=meta;save();const label=$(`[data-reflection-status="${id}"]`);if(label)label.textContent=storageOK?'已自动保存':'保存受限，请导出备份';}
function examConfirmDialog(session){
 const unanswered=session.questionIds.map((id,i)=>({id,index:i})).filter(x=>!(session.answers[x.id]||[]).length),flagged=session.questionIds.map((id,i)=>({id,index:i})).filter(x=>(session.flaggedIds||[]).includes(x.id));
 const links=items=>items.map(x=>`<button class="question-number" data-action="exam-check-index" data-index="${x.index}" aria-label="检查第 ${x.index+1} 题">${x.index+1}</button>`).join('');
 openModal(toolbar('交卷前检查')+`<article class="article"><h1>确认提交本次测验？</h1><p>已作答 ${session.questionIds.length-unanswered.length} / ${session.questionIds.length} 题。交卷后保存成绩，未答题记 0 分。</p>${unanswered.length?`<div class="check-question-group"><b>尚未作答 · ${unanswered.length} 题</b><div class="question-map">${links(unanswered)}</div></div>`:'<p class="fine-print">所有题目均已作答。</p>'}${flagged.length?`<div class="check-question-group"><b>标为待检查 · ${flagged.length} 题</b><div class="question-map">${links(flagged)}</div></div>`:''}<div class="quiz-actions"><button class="button" data-action="close">继续检查</button><button class="button primary" data-action="exam-finish">确认交卷并评分</button></div></article>`);
}
function formatPrompt(text){const safe=esc(text);return /①.{3,}②/s.test(text)?safe.replace(/([①②③④⑤⑥⑦⑧⑨])/g,'<br>$1'):safe;}

document.addEventListener?.('toggle',e=>{if(e.target?.classList?.contains('rubric-details')&&e.target.open){const deep=$('.essay-deep-disclosure');if(deep&&!deep.open)deep.open=true;}},true);
window.addEventListener('resize',()=>{if(typeof matchMedia==='function'&&matchMedia('(min-width:701px)').matches)setNavigation(false);});
