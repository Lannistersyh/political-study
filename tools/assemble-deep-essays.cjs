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
const uniqueTerms = new Set();
const uniqueChains = new Set();
let totalTerms = 0;
let totalChainNodes = 0;
for (const essay of essays) {
  const note = deep[essay.id];
  assert.equal(note?.parts?.length, 2, essay.id + ' part count');
  assert.equal(typeof note.transfer, 'string', essay.id + ' transfer');
  assert(note.transfer.length >= 22, essay.id + ' incomplete transfer');
  note.parts.forEach((part, index) => {
    for (const [field, minimum] of Object.entries({ focus: 5, evidence: 200, reasoning: 400, answer: 90, trap: 25 })) {
      assert(typeof part[field] === 'string' && part[field].trim().length >= minimum, essay.id + '/' + (index + 1) + '/' + field + ' too short');
      assert(!unique.has(part[field]), essay.id + ' duplicate content');
      unique.add(part[field]);
    }
    assert(Array.isArray(part.terms) && part.terms.length >= 3 && part.terms.length <= 5, essay.id + '/' + (index + 1) + ' terms count');
    part.terms.forEach((item, tIdx) => {
      assert(item && typeof item.term === 'string' && item.term.trim().length >= 2, essay.id + '/' + (index + 1) + '/term-' + tIdx);
      assert(typeof item.tag === 'string' && item.tag.trim().length >= 4, essay.id + '/' + (index + 1) + '/tag-' + tIdx);
      assert(typeof item.meaning === 'string' && item.meaning.trim().length >= 50, essay.id + '/' + (index + 1) + '/meaning-' + tIdx);
      assert(typeof item.bridge === 'string' && item.bridge.trim().length >= 35, essay.id + '/' + (index + 1) + '/bridge-' + tIdx);
      assert(!uniqueTerms.has(item.meaning), essay.id + '/' + (index + 1) + ' duplicate term meaning');
      assert(!uniqueTerms.has(item.bridge), essay.id + '/' + (index + 1) + ' duplicate term bridge');
      uniqueTerms.add(item.meaning);
      uniqueTerms.add(item.bridge);
      totalTerms++;
    });
    assert(Array.isArray(part.chain) && part.chain.length >= 4 && part.chain.length <= 5, essay.id + '/' + (index + 1) + ' chain count');
    const sig = JSON.stringify(part.chain);
    assert(!uniqueChains.has(sig), essay.id + '/' + (index + 1) + ' duplicate chain');
    uniqueChains.add(sig);
    part.chain.forEach((node, nIdx) => {
      assert(node && typeof node.stage === 'string' && node.stage.trim().length >= 4, essay.id + '/' + (index + 1) + '/chain-stage-' + nIdx);
      assert(typeof node.title === 'string' && node.title.trim().length >= 4, essay.id + '/' + (index + 1) + '/chain-title-' + nIdx);
      assert(typeof node.detail === 'string' && node.detail.trim().length >= 8, essay.id + '/' + (index + 1) + '/chain-detail-' + nIdx);
      totalChainNodes++;
    });
  });
}
writeFileSync(dataPath, base + marker + JSON.stringify(deep, null, 2) + ';\n');
console.log(`Validated 25 essays × 2 philosophical analyses, ${totalTerms} political terms, and ${totalChainNodes} visual chain nodes.`);
