import { useMemo } from 'react';
import * as store from '../lib/store';
import { DEFAULTS, type NCheck, type NDay, type NLog, type NProg, type NSess } from '../lib/types';
import { clean, unitOf } from '../lib/amount';
import { active, dayId, medOf, fromText, type Data, type Prog } from './model';

export const nowKZ = () => new Date(Date.now() + 5 * 3600000).toISOString();
export const KINDS = ['nprog', 'nday', 'npattern', 'nlog', 'nsess', 'nmed', 'ncheck'] as const;
export function dataOf(run: Prog, today: string): Data {
  const mine = <T extends { run: string }>(l: T[]) => l.filter((x) => x.run === run.id), done = new Map<string, string[]>();
  for (const m of store.list('mark')) if (m.status === 'done') { if (!done.has(m.habit)) done.set(m.habit, []); done.get(m.habit)!.push(m.date); }
  return { run, today, days: new Map(mine(store.list('nday')).map((d) => [d.n, d])), patterns: mine(store.list('npattern')).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)), logs: mine(store.list('nlog')), sess: mine(store.list('nsess')), checks: mine(store.list('ncheck')), meals: store.list('meal'), habits: store.list('track').map((t) => ({ id: t.id, title: t.title, done: done.get(t.id) ?? [] })) };
}
export function useProg(): Prog | undefined { return active(store.useList('nprog') as Prog[]); }
export function useData(run: Prog, today: string): Data { const v = store.useVersion(); return useMemo(() => dataOf(run, today), [v, run.id, today]); }

export const saveProg = (run: string, part: 'fields' | 'me' | 'links', k: string, v: string) => store.patch('nprog', run, { [part]: { ...(store.get<'nprog'>(run) as NProg)[part], [k]: v } });
// күннің жазбасы жазған сәтте сақталады
export const saveDay = (run: string, n: number, today: string, f: Record<string, string>, part: Partial<NDay> = {}) => { const id = dayId(run, n), old = store.get<'nday'>(id) ?? DEFAULTS.nday; store.put('nday', id, { ...old, run, n, date: old.date || today, ...part, fields: { ...old.fields, ...f } }); };
export const setLite = (run: string, n: number, on: boolean) => { saveProg(run, 'fields', 'lite', on ? '1' : ''); const r = store.get<'nday'>(dayId(run, n)); if (r) saveDay(run, n, r.date, { lite: on ? '1' : '0' }); };
export const setMain = (run: string, id: string, date: string) => { const p = store.get<'nprog'>(run)!; store.patch('nprog', run, { fields: { ...p.fields, main: id, main_at: date } }); };
export const addLog = (run: string, part: Partial<NLog> = {}) => { const t = nowKZ(), id = store.newId('nlog'); store.put('nlog', id, { ...DEFAULTS.nlog, run, date: t.slice(0, 10), time: t.slice(11, 16), ...part }); return id; };
export const saveCheck = (run: string, date: string, part: Partial<NCheck>) => { const id = 'ncheck:' + date; store.put('ncheck', id, { ...DEFAULTS.ncheck, ...store.get<'ncheck'>(id), run, date, ...part }); };

const MIND = /мысленн\S*\s+проработк|ментал\S*\s+проработк|медитац/i;
// «Мысленная проработка» әдеті бар болса, өзі белгіленеді; бұрын жазылған минут жоғалмайды
export function markHabit(date: string, min: number) {
  const t = store.list('track').filter((x) => !x.archived && MIND.test(x.title)).sort((a, b) => a.order - b.order)[0]; if (!t) return '';
  const id = `mark:${t.id}:${date}`, m = store.get<'mark'>(id), was = m?.status === 'done' ? clean(m.amount) : 0;
  store.put('mark', id, { habit: t.id, date, status: 'done', amount: unitOf(t) === 'мин' ? was + min : was }); return t.title;
}
export const saveSess = (s: Omit<NSess, 'fields'>) => { const id = store.newId('nsess'); store.put('nsess', id, { ...s, fields: {} }); return id; };
export function loadMed(id: string) {
  const m = medOf(id); if (m) return m;
  const c = store.get<'nmed'>(id); return c ? { id, cat: -1, title: c.title, aim: c.aim, min: c.min, parts: fromText(c.text), after: [['a', 'Не байқадым?'], ['b', 'Бүгін нені басқаша жасаймын?']] as [string, string][] } : undefined;
}
// модульдің барлық дерегі себетке түседі (Баптаулардағы қалпына келтіру жұмыс істейді)
export const wipe = () => KINDS.forEach((k) => store.list(k).forEach((r) => store.remove(r.id)));
