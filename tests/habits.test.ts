import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeAlg, stageOf, results, top } from '../src/habits/model.ts';
import { DEFAULTS } from '../src/lib/types.ts';

test('алгоритмді жаңарту қолмен жазылғанды сақтайды', () => {
  const r = mergeAlg({ do: 'қолмен', result: 'ескі', extra: 'x' }, { do: 'ескі', result: 'ескі' }, { do: 'жаңа', result: 'жаңа', when: 'кеш' });
  assert.deepEqual(r.fields, { do: 'қолмен', result: 'жаңа', extra: 'x', when: 'кеш' });
  assert.deepEqual(r.kept, ['do']);
});
test('кезең дерекпен анықталады, «сигнал болмады» пайызға кірмейді', () => {
  assert.equal(stageOf(DEFAULTS.hstudy, [true, false, false, true, false]), 4);
  assert.equal(results(['new', 'none'].map((outcome) => ({ studyId: 'a', date: '', fields: { outcome } }))).pct, 100);
  assert.deepEqual(top(['Ас үй', 'ас  үй.']), [['Ас үй', 2]]);
});
