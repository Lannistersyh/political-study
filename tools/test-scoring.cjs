'use strict';
const assert = require('node:assert/strict');
const S = require('../dist/scoring.js');
const single = { id: 's1', type: 'single', subject: 'theory', answer: ['B'], year: 2024, originalNumber: 1 };
const multi = { id: 'm1', type: 'multi', subject: 'history', answer: ['A', 'C'], year: 2024, originalNumber: 17 };
const at = '2026-11-13T12:00:00';
let passed = 0;
const test = (label, fn) => { fn(); passed++; console.log('PASS ' + label); };
function state() { return S.migrateState({}, [single, multi]); }
function paper(year = 2024) { return Array.from({ length: 33 }, (_, i) => ({ id: 'y' + year + '-q' + (i + 1), type: i < 16 ? 'single' : 'multi', subject: ['theory', 'china', 'history', 'ethics', 'current'][i % 5], answer: i < 16 ? ['A'] : ['B', 'D'], year, originalNumber: i + 1 })); }
test('single/multi use one/two points and exact answer set', () => {
  assert.deepEqual(S.grade(single, ['B']), { correct: true, points: 1, maxPoints: 1 });
  assert.deepEqual(S.grade(multi, ['C', 'A']), { correct: true, points: 2, maxPoints: 2 });
  for (const choices of [[], ['A'], ['A', 'B', 'C'], ['B']]) assert.equal(S.grade(multi, choices).points, 0);
  assert.equal(S.grade(single, ['A', 'B']).points, 0);
});
test('legacy state migration preserves notes/read/extra fields and is idempotent', () => {
  const raw = { read: ['marx-01'], notes: [{ id: 'n', title: 'Hello', body: '考点' }], extra: { keep: true }, answers: { s1: { selected: ['B'], correct: true, answeredAt: at } } };
  const result = S.migrateState(raw, [single]);
  assert.deepEqual(result.read, raw.read); assert.deepEqual(result.notes, raw.notes); assert.deepEqual(result.extra, raw.extra);
  assert.equal(result.attempts.length, 1); assert.equal(result.attempts[0].at, new Date(at).toISOString());
  assert.equal(S.migrateState(result, [single]).attempts.length, 1);
  assert.equal(raw.version, undefined); assert.equal(result.goal.objective, 40);
});
test('undated migration does not fabricate activity streaks', () => {
  const migrated = S.migrateState({ answers: { s1: { selected: ['B'], correct: true } } }, [single]);
  const summary = S.summarize(migrated, [single]);
  assert.equal(summary.attemptCount, 1); assert.equal(summary.streakDays, 0); assert.equal(summary.last7Days.reduce((s, d) => s + d.count, 0), 0);
  assert.equal(migrated.attempts[0].migratedUnknownDate, true);
});
test('old answer IDs missing from bank are preserved but excluded from scores', () => {
  const migrated = S.migrateState({ answers: { absent: { selected: ['A'], correct: true } } }, [single]);
  assert(migrated.answers.absent); assert.equal(S.summarize(migrated, [single]).uniqueDone, 0);
});
test('first attempt is retained while latest changes, with weighted denominator', () => {
  const st = state();
  S.recordAttempt(st, single, ['A'], { at });
  S.recordAttempt(st, single, ['B'], { at: '2026-11-14T12:00:00' });
  S.recordAttempt(st, multi, ['C', 'A'], { at: '2026-11-14T12:00:00' });
  const result = S.summarize(st, [single, multi], '2026-11-14T13:00:00');
  assert.equal(result.attemptCount, 3); assert.equal(result.uniqueDone, 2); assert.equal(result.firstAccuracy, 50); assert.equal(result.latestAccuracy, 100);
  assert.equal(result.weightedEarned, 3); assert.equal(result.weightedMax, 3); assert.equal(result.firstWeightedEarned, 2); assert.equal(result.firstWeightedMax, 3);
  assert.equal(result.subjects.find(s => s.id === 'theory').firstAccuracy, 0); assert.equal(result.coverage, 100);
});
test('coverage differs from accuracy and unattempted subjects are zero', () => {
  const st = state(); S.recordAttempt(st, single, ['B'], { at });
  const result = S.summarize(st, [single, multi], at);
  assert.equal(result.coverage, 50); assert.equal(result.latestAccuracy, 100); assert.equal(result.weightedMax, 1);
  assert.equal(result.subjects.find(s => s.id === 'history').latestAccuracy, 0);
});
test('wrong attempts schedule tomorrow; spaced corrections follow 1/3/7 days', () => {
  const st = state();
  S.recordAttempt(st, single, ['A'], { at });
  assert.equal(st.answers.s1.reviewStreak, 0); assert.equal(S.localDate(st.answers.s1.nextReviewAt), '2026-11-14');
  S.recordAttempt(st, single, ['B'], { at: '2026-11-14T12:00:00' });
  assert.equal(st.answers.s1.reviewStreak, 1); assert.equal(S.localDate(st.answers.s1.nextReviewAt), '2026-11-15');
  S.recordAttempt(st, single, ['B'], { at: '2026-11-15T12:00:00' });
  assert.equal(st.answers.s1.reviewStreak, 2); assert.equal(S.localDate(st.answers.s1.nextReviewAt), '2026-11-18');
  S.recordAttempt(st, single, ['B'], { at: '2026-11-18T12:00:00' });
  assert.equal(st.answers.s1.reviewStreak, 3); assert.equal(S.localDate(st.answers.s1.nextReviewAt), '2026-11-25');
});
test('repeating a correct answer early does not game spacing intervals', () => {
  const st = state(); S.recordAttempt(st, single, ['B'], { at }); const next = st.answers.s1.nextReviewAt;
  S.recordAttempt(st, single, ['B'], { at: '2026-11-13T12:02:00' });
  assert.equal(st.answers.s1.reviewStreak, 1); assert.equal(st.answers.s1.nextReviewAt, next);
});
test('due queue uses the absolute next-review time', () => {
  const st = state(); S.recordAttempt(st, single, ['A'], { at });
  assert.equal(S.summarize(st, [single], '2026-11-14T11:59:59').dueQuestionIds.length, 0);
  assert.deepEqual(S.summarize(st, [single], '2026-11-14T12:00:00').dueQuestionIds, ['s1']);
});
test('activity dates use local calendar rather than UTC', () => {
  const late = '2026-11-13T23:45:00';
  assert.equal(S.localDate(late), '2026-11-13');
  const st = state(); S.recordAttempt(st, single, ['A'], { at: late });
  const summary = S.summarize(st, [single], '2026-11-14T00:10:00');
  assert.equal(summary.last7Days.find(d => d.date === '2026-11-13').count, 1);
  assert.equal(summary.last7Days.find(d => d.date === '2026-11-14').count, 0);
  assert.equal(summary.streakDays, 1);
});
test('33-question objective paper is exactly 16 single +17 multi, 50 points', () => {
  const qs = paper(), exam = S.createSession(qs, { type: 'objective', year: 2024, now: at, minutes: 70 });
  assert.equal(exam.questionIds.length, 33); assert.equal(new Set(exam.questionIds).size, 33); assert.equal(exam.maxScore, 50);
  assert.deepEqual(exam.questionIds, qs.map(q => q.id)); assert.equal(S.remainingSeconds(exam, at), 4200);
});
test('objective selector prefers full paper over duplicate old excerpts', () => {
  const qs = paper(); const old = { ...qs[9], id: 'hq01' };
  const exam = S.createSession([old, ...qs], { type: 'objective', year: 2024, now: at });
  assert.equal(exam.questionIds.includes('hq01'), false); assert.equal(exam.questionIds.filter(id => id === qs[9].id).length, 1);
});
test('incomplete objective paper throws instead of faking a score out of 50', () => {
  assert.throws(() => S.createSession([single, multi], { type: 'objective', now: at }), /不足16道单选和17道多选/);
});
test('mini session respects subject/year and is reproducible with supplied random', () => {
  const qs = [...paper(), ...paper(2025)]; const options = { type: 'mini', subject: 'theory', year: 2025, count: 5, random: () => 0.2, now: at };
  const first = S.createSession(qs, options); const second = S.createSession(qs, options);
  assert.deepEqual(first.questionIds, second.questionIds);
  assert(first.questionIds.every(id => qs.find(q => q.id === id).subject === 'theory' && id.startsWith('y2025')));
  assert.throws(() => S.createSession(qs, { type: 'mini', subject: 'theory', year: 2025, count: 20, now: at }), /只有/);
});
test('unanswered questions score zero and finish is idempotent across reloads', () => {
  const st = state(), exam = S.createSession([single, multi], { type: 'mini', count: 2, now: at, random: () => 0.5 });
  exam.answers.s1 = ['B']; st.sessions.push(exam);
  const result = S.finishSession(st, exam, [single, multi], { now: '2026-11-13T12:05:00' });
  assert.equal(result.score, 1); assert.equal(result.maxScore, 3); assert.equal(result.unanswered, 1); assert.equal(result.correctCount, 1); assert.equal(result.durationSeconds, 300);
  assert.equal(st.attempts.length, 2); assert.equal(st.attempts[1].mode, 'exam'); assert.equal(st.answers.m1.points, 0);
  const reloaded = JSON.parse(JSON.stringify(st));
  assert.deepEqual(S.finishSession(reloaded, JSON.parse(JSON.stringify(exam)), [single, multi], { now: at }), result);
  assert.equal(reloaded.attempts.length, 2);
});
test('absolute timer survives JSON restore and expired duration is capped', () => {
  const st = state(), exam = S.createSession([single], { type: 'mini', count: 1, now: at, minutes: 10 });
  const restored = JSON.parse(JSON.stringify(exam));
  assert.equal(S.remainingSeconds(restored, '2026-11-13T12:07:00'), 180);
  assert.equal(S.remainingSeconds(restored, '2026-11-13T12:12:00'), 0);
  const result = S.finishSession(st, restored, [single], { now: '2026-11-13T12:12:00' });
  assert.equal(result.reason, 'timeout'); assert.equal(result.durationSeconds, 600); assert.equal(S.remainingSeconds(restored, at), 0);
});
test('subject result totals equal whole paper score and maximum', () => {
  const qs = paper(), st = S.migrateState({}, qs), exam = S.createSession(qs, { type: 'objective', year: 2024, now: at });
  qs.forEach((q, i) => { if (i % 2 === 0) exam.answers[q.id] = q.answer; });
  const result = S.finishSession(st, exam, qs, { now: at });
  assert.equal(result.subjects.reduce((s, x) => s + x.score, 0), result.score); assert.equal(result.subjects.reduce((s, x) => s + x.maxScore, 0), 50);
  assert(result.score < 50); assert.equal(result.maxScore, 50); assert.equal(st.attempts.length, 33);
});
test('missing session question aborts before recording any score', () => {
  const st = state(), exam = S.createSession([single], { type: 'mini', count: 1, now: at });
  assert.throws(() => S.finishSession(st, exam, [], { now: at }), /题目已变动/); assert.equal(st.attempts.length, 0); assert.equal(exam.status, 'active');
});
console.log('Completed ' + passed + ' scoring checks.');
