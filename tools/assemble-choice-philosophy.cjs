'use strict';
const assert = require('node:assert/strict');
const { readFileSync, writeFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = filename => readFileSync(path.join(root, filename), 'utf8');

const context = { window: {} };
runInNewContext(read('dist/data.js'), context);
runInNewContext(read('dist/history-insights.js'), context);
const exercises = context.window.STUDY_DATA.history.exercises;

const batches = [
  ['theory', exercises.filter(q => q.subject === 'theory')],
  ['china', exercises.filter(q => q.subject === 'china')],
  ['history', exercises.filter(q => q.subject === 'history')],
  ['other', exercises.filter(q => q.subject === 'ethics' || q.subject === 'current')]
];

const all = Object.create(null);
const seenChains = new Set();
const seenAnalyses = new Set();
let totalTerms = 0;

for (const [group, questions] of batches) {
  const file = path.join('reference', `choice-philosophy-${group}.json`);
  const parsed = JSON.parse(read(file));
  assert.equal(Object.keys(parsed).length, questions.length, `${group} count mismatch`);
  for (const q of questions) {
    const entry = parsed[q.id];
    assert(entry && Array.isArray(entry.terms) && typeof entry.chain === 'string', `${q.id} malformed`);
    assert(entry.terms.length >= 2 && entry.terms.length <= 4, `${q.id} must have 2-4 terms`);
    const cleanTerms = entry.terms.map((item, idx) => {
      assert(item && typeof item.term === 'string' && typeof item.analysis === 'string', `${q.id} term ${idx} invalid`);
      const term = item.term.trim();
      const analysis = item.analysis.trim();
      assert(term.length >= 2, `${q.id} term ${idx} too short`);
      assert(analysis.length >= 30, `${q.id} term ${idx} analysis too short (${analysis.length})`);
      assert(!seenAnalyses.has(analysis), `${q.id} duplicate term analysis`);
      seenAnalyses.add(analysis);
      totalTerms++;
      return { term, analysis };
    });
    const chain = entry.chain.trim();
    assert(chain.length >= 75, `${q.id} chain too short (${chain.length})`);
    assert(!seenChains.has(chain), `${q.id} duplicate chain`);
    seenChains.add(chain);
    assert(!all[q.id], `${q.id} duplicate ID`);
    all[q.id] = { terms: cleanTerms, chain };
  }
  console.log(`${group}: ${questions.length} questions validated`);
}

assert.equal(Object.keys(all).length, exercises.length, 'Total coverage mismatch');
const output = `'use strict';\n(function(root){\n  if(!root.STUDY_DATA) return;\n  root.STUDY_DATA.choicePhilosophy = ${JSON.stringify(all, null, 2)};\n})(window);\n`;
writeFileSync(path.join(root, 'dist/choice-philosophy.js'), output);
console.log(`Assembled dist/choice-philosophy.js: ${Object.keys(all).length} questions, ${totalTerms} political/philosophical terms.`);
