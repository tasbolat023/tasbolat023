// Күнделікті әдеттер: есептеу және Way of Life CSV файлын оқу.
import { addDays } from './dates';
import { csvRows } from './money';

export type Status = 'done' | 'skip' | 'fail';
export type Marks = Map<string, Status>; // күн -> белгі
export const NEXT: Record<string, Status | ''> = { '': 'done', done: 'skip', skip: 'fail', fail: '' };
export const STATUS_NAME: Record<string, string> = { done: 'орындалды', skip: 'өткізілді', fail: 'орындалмады', '': 'белгіленбеген' };

// Пайыз: жасыл күндер / белгіленген күндер (Way of Life диаграммасындағыдай)
export function stats(marks: Marks, from = '', to = '9999-12-31') {
  const n = { done: 0, skip: 0, fail: 0 };
  for (const [d, s] of marks) if (d >= from && d <= to) n[s]++;
  const all = n.done + n.skip + n.fail;
  return { ...n, pct: all ? Math.round((n.done / all) * 100) : null };
}
// Қатарынан: тек жасыл күндер. Бүгін әлі белгіленбесе, кешегіден саналады.
export function streak(marks: Marks, today: string) {
  let d = marks.has(today) ? today : addDays(today, -1), n = 0;
  while (marks.get(d) === 'done') { n++; d = addDays(d, -1); }
  return n;
}
export function bestStreak(marks: Marks) {
  let best = 0, run = 0, prev = '';
  for (const d of [...marks.keys()].filter((k) => marks.get(k) === 'done').sort()) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    prev = d;
    best = Math.max(best, run);
  }
  return best;
}

const WORDS: Record<string, Status> = { зеленый: 'done', зелёный: 'done', green: 'done', синий: 'skip', голубой: 'skip', blue: 'skip', skip: 'skip', пропуск: 'skip', красный: 'fail', red: 'fail' };
export interface Imported { habits: { title: string; marks: [string, Status][] }[]; days: number; from: string; to: string; errors: string[] }

export function parseWayOfLife(text: string): Imported {
  const rows = csvRows(text), head = rows[0] ?? [];
  if (!/^(дата|date)$/i.test((head[0] ?? '').trim())) throw new Error('Бұл Way of Life файлы емес: бірінші баған «Дата» болуы керек.');
  const columns = head.map((title, i) => ({ title: title.trim(), i })).filter((c) => c.i > 0 && c.title && !/^(заметки|notes)\s*\(/i.test(c.title));
  if (!columns.length) throw new Error('Файлда әдет табылмады.');
  const habits = columns.map((c) => ({ title: c.title, marks: [] as [string, Status][] })), errors: string[] = [], dates: string[] = [];
  rows.slice(1).forEach((r, n) => {
    const m = (r[0] ?? '').trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    if (!m) return void errors.push(`${n + 2}-жол: күні түсініксіз`);
    const date = `${m[3]}-${m[2]}-${m[1]}`;
    dates.push(date);
    columns.forEach((c, k) => {
      const v = (r[c.i] ?? '').trim().toLowerCase();
      if (!v || v === '-') return;
      if (WORDS[v]) habits[k].marks.push([date, WORDS[v]]);
      else errors.push(`${n + 2}-жол, «${c.title}»: белгі түсініксіз`);
    });
  });
  dates.sort();
  return { habits, days: dates.length, from: dates[0] ?? '', to: dates[dates.length - 1] ?? '', errors };
}
