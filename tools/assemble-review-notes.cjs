const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = filename => readFileSync(path.join(root, filename), 'utf8');
const dataPath = path.join(root, 'dist/data.js');
const marker = '\nwindow.STUDY_DATA.reviewNotes = ';
const base = read('dist/data.js').split(marker)[0];
const committed = execFileSync('git', ['show', 'HEAD:dist/data.js'], { cwd: root, encoding: 'utf8' });
assert.equal(base, committed.split(marker)[0], 'Original question and answer data must remain unchanged');
const context = { window: {} };
runInNewContext(base, context);
runInNewContext(read('dist/history-insights.js'), context);
const data = context.window.STUDY_DATA;
const exercises = data.history.exercises;
const records = [
  ['theory', exercises.filter(q => q.subject === 'theory' && !q.insight)],
  ['china', exercises.filter(q => q.subject === 'china' && !q.insight)],
  ['other', exercises.filter(q => ['ethics', 'current'].includes(q.subject) && !q.insight)],
  ['essays', data.essays]
];
const all = Object.create(null);
const texts = new Set();
const transfers = new Set();
for (const [group, questions] of records) {
  const notes = JSON.parse(read('reference/understanding-' + group + '.json'));
  assert.equal(Object.keys(notes).length, questions.length, group + ' coverage');
  for (const q of questions) {
    const note = notes[q.id];
    assert(note && typeof note.explanation === 'string' && typeof note.transfer === 'string', q.id);
    assert(note.explanation.trim().length >= 50 && note.transfer.trim().length >= 15, q.id + ' incomplete');
    assert(!texts.has(note.explanation) && !transfers.has(note.transfer), q.id + ' duplicates a note');
    assert(q.explanation !== note.explanation, q.id + ' repeats reference explanation');
    assert(!all[q.id], q.id + ' duplicate ID');
    texts.add(note.explanation);
    transfers.add(note.transfer);
    all[q.id] = { explanation: note.explanation.trim(), transfer: note.transfer.trim() };
  }
  console.log(group + ': ' + questions.length);
}
assert(exercises.every(q => q.explanation?.trim() && (q.insight || all[q.id])));
assert(data.essays.every(e => e.referencePoints.length && all[e.id]));
writeFileSync(dataPath, base + marker + JSON.stringify(all, null, 2) + ';\n');
console.log('Retained ' + exercises.filter(q => q.insight).length + ' existing insights; authored ' + Object.keys(all).length + ' notes.');
