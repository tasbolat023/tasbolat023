import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeRemote } from '../src/lib/merge';
import type { Rec } from '../src/lib/types';
const r = (at: number, fields: Record<string, string>, o: object = {}) => ({ id: 'reflect:2027-01-02', kind: 'reflect', data: { date: '2027-01-02', fields, done: false, doneAt: '', add: [], drop: [] }, deleted: false, updatedAt: at, dirty: false, ...o }) as Rec;
const f = (x: Rec | null) => (x?.data as any)?.fields;
const base = r(1, { q1: 'а' }).data;
test('екі құрылғы әртүрлі сұраққа жазса, екеуі де қалады', () => {
  for (const at of [5, 20]) { const m = mergeRemote(r(10, { q1: 'а', q2: 'телефон' }, { dirty: true, base }), r(at, { q1: 'а', q5: 'ноутбук' }), true); assert.deepEqual(f(m.take), { q1: 'а', q2: 'телефон', q5: 'ноутбук' }); assert.equal(m.conflict, null); assert.equal(m.take!.dirty, true); assert.ok(m.take!.updatedAt > Math.max(10, at)); }
});
test('екеуі де жаңадан ашқан күн (негізі жоқ) біріктіріледі', () => { const m = mergeRemote(r(10, { q2: 'бір' }, { dirty: true }), r(9, { q5: 'екі' }), true); assert.deepEqual(f(m.take), { q2: 'бір', q5: 'екі' }); assert.equal(m.conflict, null); });
test('бір сұраққа екі мәтін: кейінгісі қалады, алдыңғысы сақталады', () => {
  const a = mergeRemote(r(10, { q1: 'біздікі', q2: 'б' }, { dirty: true, base }), r(20, { q1: 'олардікі' }), true); assert.deepEqual(f(a.take), { q1: 'олардікі', q2: 'б' }); assert.equal(f(a.conflict).q1, 'біздікі');
  const b = mergeRemote(r(30, { q1: 'біздікі' }, { dirty: true, base }), r(20, { q1: 'олардікі', q5: 'е' }), true); assert.deepEqual(f(b.take), { q1: 'біздікі', q5: 'е' }); assert.equal(f(b.conflict).q1, 'олардікі');
});
test('өз жібергеніміз қайтып келсе, жалған қақтығыс шықпайды', () => assert.deepEqual(mergeRemote(r(10, { q1: 'аб' }, { dirty: true, base }), r(5, { q1: 'а' }), true), { take: null, conflict: null }));
test('өшірілген мәтін қайта тірілмейді', () => { const m = mergeRemote(r(10, { q1: '', q2: 'жаңа' }, { dirty: true, base }), r(20, { q1: 'а', q5: 'е' }), true); assert.deepEqual(f(m.take), { q1: '', q2: 'жаңа', q5: 'е' }); });
test('фото кілті ешқашан бөлшектеп біріктірілмейді', () => { const k = (at: number, kid: string, o = {}) => ({ id: 'body:key', kind: 'bodykey', data: { kid, salt: kid, iv: kid, wrapped: kid, rounds: 1 }, deleted: false, updatedAt: at, dirty: false, ...o }) as Rec; const m = mergeRemote(k(5, 'a', { dirty: true }), k(9, 'b'), true); assert.deepEqual(m.take!.data, k(9, 'b').data); });
