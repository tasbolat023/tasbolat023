import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitText } from '../src/trello/split';

test('ұзын мәтін атау, сипаттама, чек-листке бөлінеді', () => {
  const r = splitText('Тапсырма: Сынақ жұмысы Түрі: Ереже Атауы: Үлгі ереже Пункттер: - [ ] Бірінші қадам - [x] Екінші қадам Күтілетін / нақты нәтиже: Күтілетін нәтиже: дайын.');
  assert.equal(r.title, 'Үлгі ереже');
  assert.deepEqual(r.items, [{ text: 'Бірінші қадам', done: false }, { text: 'Екінші қадам', done: true }]);
  assert.match(r.desc, /Тапсырма: Сынақ жұмысы[\s\S]*Түрі: Ереже[\s\S]*дайын/);
});
test('қысқа атау өзгермейді, ұзын бір жол толық сақталады', () => {
  assert.deepEqual(splitText('Жаңа карточка'), { title: 'Жаңа карточка', desc: '', items: [] });
  const long = 'сөз '.repeat(60).trim(), r = splitText(long);
  assert.ok(r.title.length <= 101); assert.equal(r.desc, long);
});
