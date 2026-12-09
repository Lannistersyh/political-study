/* Political study scoring and progress. No DOM or storage dependencies. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.StudyScore = api;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const SUBJECTS = ['theory', 'china', 'history', 'ethics', 'current'];
  let idCounter = 0;
  const array = value => Array.isArray(value) ? value : [];
  const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const percent = (part, total) => total ? Math.round(part / total * 1000) / 10 : 0;
  function date(value) {
    const result = value === undefined ? new Date() : new Date(value);
    if (!Number.isFinite(result.getTime())) throw new Error('时间格式无效，请重新开始测验。');
    return result;
  }
  function localDate(value) {
    const d = date(value);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function addDays(value, count) {
    const d = date(value);
    d.setDate(d.getDate() + count);
    return d.toISOString();
  }
  function validDate(value) { return value !== undefined && value !== null && Number.isFinite(new Date(value).getTime()); }
  function subjectFor(q) { return q.subject || (String(q.relatedLesson || '').startsWith('marx-') ? 'theory' : 'history'); }
  function selectionKeys(selected) { return [...new Set(array(selected).map(String))].sort(); }
  function pointsFor(q) {
    if (!q || !['single', 'multi'].includes(q.type)) throw new Error('仅支持已核验的单项或多项选择题。');
    return q.type === 'multi' ? 2 : 1;
  }
  function grade(q, selected) {
    const maxPoints = pointsFor(q);
    const expected = selectionKeys(q.answer);
    if (!expected.length) throw new Error('这道题尚未录入可核验的答案。');
    const chosen = selectionKeys(selected);
    const correct = chosen.length > 0 && chosen.join('\u0000') === expected.join('\u0000');
    return { correct, points: correct ? maxPoints : 0, maxPoints };
  }
  function migrateState(raw, questions) {
    raw = object(raw);
    const state = { ...raw, version: 2,
      read: [...array(raw.read)], historyRead: [...array(raw.historyRead)], courseRead: [...array(raw.courseRead)],
      notes: array(raw.notes).map(n => ({ ...n })), daily: { ...object(raw.daily) },
      answers: Object.fromEntries(Object.entries(object(raw.answers)).map(([id, a]) => [id, { ...object(a), selected: [...array(a && a.selected)] }])),
      attempts: array(raw.attempts).filter(a => a && a.questionId).map(a => ({ ...a, selected: [...array(a.selected)] })),
      sessions: array(raw.sessions).map(s => ({ ...s, questionIds: [...array(s.questionIds)], answers: Object.fromEntries(Object.entries(object(s.answers)).map(([id, a]) => [id, [...array(a)]])) })),
      goal: { objective: 40, total: 80, dailyMinutes: 45, ...object(raw.goal) }, lastUnit: raw.lastUnit || null
    };
    const known = new Map(array(questions).map(q => [q.id, q]));
    const attempted = new Set(state.attempts.map(a => a.questionId));
    Object.entries(state.answers).forEach(([id, answer]) => {
      const q = known.get(id);
      if (!q || attempted.has(id)) return;
      const uncertainDate = !validDate(answer.answeredAt);
      const at = uncertainDate ? new Date().toISOString() : date(answer.answeredAt).toISOString();
      const scored = grade(q, answer.selected);
      const attempt = { id: 'legacy-' + id, questionId: id, selected: selectionKeys(answer.selected), ...scored, at, mode: 'practice', subject: subjectFor(q), migrated: true };
      if (uncertainDate) attempt.migratedUnknownDate = true;
      state.attempts.push(attempt);
      state.answers[id] = { ...answer, ...scored, selected: attempt.selected, answeredAt: at,
        reviewStreak: scored.correct ? 1 : 0,
        nextReviewAt: answer.nextReviewAt || addDays(at, 1) };
    });
    return state;
  }
  function recordAttempt(state, q, selected, options = {}) {
    if (!q || !q.id) throw new Error('题目缺少标识，无法保存记录。');
    state.answers = object(state.answers);
    state.attempts = array(state.attempts);
    const scored = grade(q, selected);
    const at = date(options.at).toISOString();
    const prior = object(state.answers[q.id]);
    const previousStreak = Math.max(0, Number(prior.reviewStreak) || 0);
    const earlyCorrect = scored.correct && prior.correct && previousStreak > 0 && validDate(prior.nextReviewAt) && date(at) < date(prior.nextReviewAt);
    const reviewStreak = scored.correct ? (earlyCorrect ? previousStreak : previousStreak + 1) : 0;
    const intervals = [1, 3, 7, 14, 30];
    const delay = scored.correct ? intervals[Math.min(reviewStreak - 1, intervals.length - 1)] : 1;
    const attempt = { id: 'attempt-' + date(at).getTime().toString(36) + '-' + (++idCounter).toString(36),
      questionId: q.id, selected: selectionKeys(selected), ...scored, at,
      mode: options.mode === 'exam' ? 'exam' : 'practice', subject: subjectFor(q) };
    if (options.sessionId) attempt.sessionId = options.sessionId;
    state.attempts.push(attempt);
    state.answers[q.id] = { ...prior, selected: [...attempt.selected], ...scored, answeredAt: at,
      reviewStreak, nextReviewAt: earlyCorrect ? prior.nextReviewAt : addDays(at, delay) };
    return attempt;
  }
  function summarize(state, questions, now) {
    const current = date(now);
    const bank = array(questions);
    const known = new Map(bank.map(q => [q.id, q]));
    const attempts = array(state.attempts).filter(a => known.has(a.questionId));
    // Sorting ensures imports and older migrations cannot overwrite what "first" means.
    const ordered = attempts.map((a, i) => ({ ...a, _order: i })).sort((a, b) => {
      const aTime = validDate(a.at) ? date(a.at).getTime() : 0;
      const bTime = validDate(b.at) ? date(b.at).getTime() : 0;
      return aTime - bTime || a._order - b._order;
    });
    const first = new Map(), latest = new Map();
    ordered.forEach(a => { if (!first.has(a.questionId)) first.set(a.questionId, a); latest.set(a.questionId, a); });
    // State.answers may contain a newer record from the existing app; use its selection for latest only.
    Object.entries(object(state.answers)).forEach(([id, answer]) => {
      if (!known.has(id)) return;
      const prev = latest.get(id);
      if (!prev || !validDate(prev.at) || (validDate(answer.answeredAt) && date(answer.answeredAt) >= date(prev.at))) latest.set(id, { questionId: id, selected: answer.selected, at: answer.answeredAt });
    });
    const correct = a => grade(known.get(a.questionId), a.selected).correct;
    const firstCorrect = [...first.values()].filter(correct).length;
    const latestCorrect = [...latest.values()].filter(correct).length;
    const weighted = [...latest.values()].reduce((sum, a) => sum + grade(known.get(a.questionId), a.selected).points, 0);
    const weightedMax = [...latest.keys()].reduce((sum, id) => sum + pointsFor(known.get(id)), 0);
    const subjectIds = [...new Set([...SUBJECTS, ...bank.map(subjectFor)])];
    const subjects = subjectIds.map(id => {
      const qs = bank.filter(q => subjectFor(q) === id);
      const ids = new Set(qs.map(q => q.id));
      const recent = [...latest.values()].filter(a => ids.has(a.questionId));
      const initial = [...first.values()].filter(a => ids.has(a.questionId));
      const recentCorrect = recent.filter(correct).length;
      return { id, total: qs.length, done: recent.length, correct: recentCorrect,
        latestAccuracy: percent(recentCorrect, recent.length), firstAccuracy: percent(initial.filter(correct).length, initial.length),
        earned: recent.reduce((s, a) => s + grade(known.get(a.questionId), a.selected).points, 0),
        maxPoints: recent.reduce((s, a) => s + pointsFor(known.get(a.questionId)), 0),
        coverage: percent(recent.length, qs.length) };
    });
    const dueQuestionIds = bank.filter(q => {
      const answer = object(state.answers)[q.id];
      return answer && validDate(answer.nextReviewAt) && date(answer.nextReviewAt) <= current;
    }).sort((a, b) => {
      const aa = state.answers[a.id], bb = state.answers[b.id];
      return Number(aa.correct) - Number(bb.correct) || date(aa.nextReviewAt) - date(bb.nextReviewAt);
    }).map(q => q.id);
    const days = new Map();
    attempts.filter(a => !a.migratedUnknownDate && validDate(a.at) && date(a.at) <= current).forEach(a => {
      const key = localDate(a.at);
      const item = days.get(key) || { count: 0, correct: 0 };
      item.count++; if (correct(a)) item.correct++;
      days.set(key, item);
    });
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const key = localDate(addDays(current, i - 6));
      return { date: key, ...(days.get(key) || { count: 0, correct: 0 }) };
    });
    let cursor = date(current), streakDays = 0;
    // A streak remains alive before today's first answer if yesterday had practice.
    if (!days.has(localDate(cursor))) cursor.setDate(cursor.getDate() - 1);
    while (days.has(localDate(cursor))) { streakDays++; cursor.setDate(cursor.getDate() - 1); }
    return { attemptCount: attempts.length, uniqueDone: latest.size, totalQuestions: bank.length,
      firstAccuracy: percent(firstCorrect, first.size), latestAccuracy: percent(latestCorrect, latest.size),
      weightedEarned: weighted, weightedMax, firstWeightedEarned: [...first.values()].reduce((s, a) => s + grade(known.get(a.questionId), a.selected).points, 0),
      firstWeightedMax: [...first.keys()].reduce((s, id) => s + pointsFor(known.get(id)), 0),
      coverage: percent(latest.size, bank.length), subjects, dueQuestionIds, last7Days, streakDays };
  }
  function uniqueBank(questions) {
    const result = new Map();
    array(questions).forEach(q => {
      const key = q.year != null && Number.isInteger(Number(q.originalNumber)) && Number(q.originalNumber) > 0 ? String(q.year) + ':' + Number(q.originalNumber) : 'id:' + q.id;
      const prior = result.get(key);
      // Prefer the newly transcribed full paper over an older excerpt of the same question.
      if (!prior || (!String(prior.id).startsWith('y') && String(q.id).startsWith('y'))) result.set(key, q);
    });
    return [...result.values()];
  }
  function shuffle(items, random) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const value = Number(random());
      if (!(value >= 0 && value < 1)) throw new Error('随机抽题函数必须返回0到1之间的数。');
      const j = Math.floor(value * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  function createSession(questions, options = {}) {
    const type = options.type === 'objective' ? 'objective' : 'mini';
    const subject = options.subject || 'all';
    const year = options.year === undefined || options.year === null || options.year === 'all' || options.year === '' ? null : Number(options.year);
    const bank = uniqueBank(questions).filter(q => ['single', 'multi'].includes(q.type) && (subject === 'all' || subjectFor(q) === subject) && (year === null || Number(q.year) === year));
    const random = typeof options.random === 'function' ? options.random : Math.random;
    let chosen;
    if (type === 'objective') {
      const singles = bank.filter(q => q.type === 'single');
      const multis = bank.filter(q => q.type === 'multi');
      if (singles.length < 16 || multis.length < 17) throw new Error('当前筛选条件不足16道单选和17道多选，请选择完整年份或取消分科筛选。');
      if (year !== null) {
        chosen = [...singles.sort((a, b) => Number(a.originalNumber) - Number(b.originalNumber)).slice(0, 16), ...multis.sort((a, b) => Number(a.originalNumber) - Number(b.originalNumber)).slice(0, 17)];
      } else chosen = [...shuffle(singles, random).slice(0, 16), ...shuffle(multis, random).slice(0, 17)];
    } else {
      const count = Number(options.count === undefined ? 10 : options.count);
      if (!Number.isInteger(count) || count < 1 || count > 100) throw new Error('阶段测验题量须为1到100之间的整数。');
      if (bank.length < count) throw new Error('当前筛选条件只有' + bank.length + '道可用题，请减少题量或放宽筛选。');
      chosen = shuffle(bank, random).slice(0, count);
    }
    const started = date(options.now);
    const minutes = Number(options.minutes === undefined ? (type === 'objective' ? 60 : 15) : options.minutes);
    if (!(minutes >= 1 && minutes <= 1440)) throw new Error('测验时间须在1分钟至24小时之间。');
    return { id: 'session-' + started.getTime().toString(36) + '-' + (++idCounter).toString(36), type,
      questionIds: chosen.map(q => q.id), answers: {}, startedAt: started.toISOString(), deadlineAt: new Date(started.getTime() + minutes * 60000).toISOString(),
      status: 'active', result: null, maxScore: chosen.reduce((s, q) => s + pointsFor(q), 0),
      settings: { subject, year, count: chosen.length, minutes } };
  }
  function remainingSeconds(session, now) {
    if (!session || session.status === 'finished') return 0;
    return Math.max(0, Math.ceil((date(session.deadlineAt).getTime() - date(now).getTime()) / 1000));
  }
  function finishSession(state, session, questions, options = {}) {
    if (!session || !session.id) throw new Error('未找到这次测验。');
    state.sessions = array(state.sessions);
    const saved = state.sessions.find(s => s.id === session.id);
    if (saved && saved.status === 'finished' && saved.result) return saved.result;
    if (session.status === 'finished' && session.result) return session.result;
    const known = new Map(array(questions).map(q => [q.id, q]));
    const ids = [...new Set(array(session.questionIds))];
    if (!ids.length || ids.some(id => !known.has(id))) throw new Error('测验题目已变动，请保留记录并重新开始测验。');
    const finished = date(options.now);
    const bySubject = new Map();
    let score = 0, maxScore = 0, correctCount = 0, unanswered = 0;
    ids.forEach(id => {
      const q = known.get(id), selected = selectionKeys(object(session.answers)[id]);
      const scored = grade(q, selected);
      const subject = subjectFor(q);
      const item = bySubject.get(subject) || { id: subject, score: 0, maxScore: 0, correct: 0, total: 0, unanswered: 0 };
      score += scored.points; maxScore += scored.maxPoints; if (scored.correct) correctCount++; if (!selected.length) unanswered++;
      item.score += scored.points; item.maxScore += scored.maxPoints; item.total++; if (scored.correct) item.correct++; if (!selected.length) item.unanswered++;
      bySubject.set(subject, item);
      // This also prevents duplicate writes if a previous finish was partially interrupted.
      if (!array(state.attempts).some(a => a.sessionId === session.id && a.questionId === id)) recordAttempt(state, q, selected, { mode: 'exam', at: finished, sessionId: session.id });
    });
    const startMs = date(session.startedAt).getTime(), deadlineMs = date(session.deadlineAt).getTime();
    const durationSeconds = Math.max(0, Math.round((Math.min(finished.getTime(), deadlineMs) - startMs) / 1000));
    const result = { score, maxScore, correctCount, unanswered, questionCount: ids.length, durationSeconds,
      accuracy: percent(correctCount, ids.length), scoreRate: percent(score, maxScore), subjects: [...bySubject.values()],
      finishedAt: finished.toISOString(), reason: options.reason || (finished.getTime() >= deadlineMs ? 'timeout' : 'submitted') };
    session.status = 'finished'; session.result = result; session.finishedAt = result.finishedAt;
    if (saved && saved !== session) Object.assign(saved, session);
    if (!saved) state.sessions.push(session);
    return result;
  }
  return { pointsFor, grade, recordAttempt, migrateState, summarize, createSession, finishSession, remainingSeconds, localDate, subjectFor };
});
