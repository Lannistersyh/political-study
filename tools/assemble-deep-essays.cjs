const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dataPath = path.join(root, 'dist/data.js');
const marker = '\nwindow.STUDY_DATA.essayDeepNotes = ';
const base = readFileSync(dataPath, 'utf8').split(marker)[0];
const committed = execFileSync('git', ['show', 'HEAD:dist/data.js'], { cwd: root, encoding: 'utf8' });
assert.equal(base, committed.split(marker)[0], 'Original exam data, answer keys and notes must stay intact.');
const scope = { window: {} };
runInNewContext(base, scope);
const essays = scope.window.STUDY_DATA.essays;
const deep = Object.create(null);
for (const key of ['2022-23', '2024', '2025', '2026']) {
  const file = path.join(root, 'reference', 'essay-deep-' + key + '.json');
  for (const [id, guide] of Object.entries(JSON.parse(readFileSync(file, 'utf8')))) {
    assert(!deep[id], id + ' duplicate');
    deep[id] = guide;
  }
}
assert.equal(essays.length, 25);
assert.equal(Object.keys(deep).length, essays.length);
const unique = new Set();
for (const essay of essays) {
  const note = deep[essay.id];
  assert.equal(note?.parts?.length, 2, essay.id + ' part count');
  assert.equal(typeof note.transfer, 'string', essay.id + ' transfer');
  assert(note.transfer.length >= 22, essay.id + ' incomplete transfer');
  note.parts.forEach((part, index) => {
    for (const [field, minimum] of Object.entries({ focus: 5, evidence: 60, reasoning: 120, answer: 90, trap: 25 })) {
      assert(typeof part[field] === 'string' && part[field].trim().length >= minimum, essay.id + '/' + (index + 1) + '/' + field);
      assert(!unique.has(part[field]), essay.id + ' duplicate content');
      unique.add(part[field]);
    }
  });
}
writeFileSync(dataPath, base + marker + JSON.stringify(deep, null, 2) + ';\n');
console.log('Validated 25 essays × 2 original-source analyses, with the question data and rubrics unchanged.');
