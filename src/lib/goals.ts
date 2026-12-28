// Мақсаттардың бір-бірімен байланысы: апта шегі, сәйкес ата-мақсат, мерзім жылжыту
import { addDays, daysInMonth, diffDays, iso, isDate, weekday } from './dates';
import type { Goal, Task } from './types';
type G = Goal & { id: string }; type T = Task & { id: string };

export const sunday = (d: string) => addDays(d, 6 - weekday(d));
// айға жататын апталар — сол айда аяқталатын апталар
export function sundaysOf(year: number, month: number): string[] {
  const out: string[] = [];
  for (let d = sunday(iso(year, month, 1)); +d.slice(5, 7) === month; d = addDays(d, 7)) out.push(d);
  return out;
}
// жаңа жылдың алдындағы жылдан басталатын апта жоспарға ұсынылмайды
export const weeksIn = (year: number, month: number) => sundaysOf(year, month).filter((d) => addDays(d, -6) >= iso(year, 1, 1));
export const UP: Record<Goal['level'], Goal['level'][]> = { year: [], quarter: ['year'], month: ['quarter', 'year'], week: ['month', 'quarter'], day: ['week'] };
const monthOf = (g: Goal) => (g.level === 'week' && isDate(g.deadline) ? +sunday(g.deadline).slice(5, 7) : g.month);

// бала мақсаттың кезеңі ата мақсаттың кезеңіне сәйкес пе
export function fits(c: Goal, p: Goal): boolean {
  if (p.year !== c.year || !UP[c.level].includes(p.level)) return false;
  if (p.level === 'year') return true;
  if (c.level === 'day') return !isDate(c.deadline) || !isDate(p.deadline) || sunday(c.deadline) === sunday(p.deadline);
  if (p.level === 'quarter') return p.quarter === Math.ceil(monthOf(c) / 3);
  return p.month === monthOf(c);
}

export interface Shift { goals: [string, Partial<Goal>][]; tasks: [string, Partial<Task>][] }
// мақсаттың кезеңі өзгерсе, астындағы орындалмағандар қайда жылжуы керек
export function planShift(g: G, p: Partial<Goal>, goals: G[], tasks: T[]): Shift {
  const out: Shift = { goals: [], tasks: [] };
  const kids = (id: string) => goals.filter((x) => x.parentId === id && x.status !== 'done');
  const byDays = (id: string, days: number) => {
    if (!days) return;
    tasks.filter((t) => t.goalId === id && !t.done && isDate(t.due)).forEach((t) => out.tasks.push([t.id, { due: addDays(t.due, days) }]));
    kids(id).filter((k) => k.level === 'day' && isDate(k.deadline)).forEach((k) => { const d = addDays(k.deadline, days); out.goals.push([k.id, { deadline: d, year: +d.slice(0, 4), month: +d.slice(5, 7) }]); });
  };
  const week = (w: G, dm: number) => {
    if (!isDate(w.deadline)) return;
    const end = sunday(w.deadline), y = +end.slice(0, 4), m = +end.slice(5, 7), to = m + dm;
    if (to < 1 || to > 12) return;
    const list = sundaysOf(y, to), next = list[Math.min(sundaysOf(y, m).indexOf(end), list.length - 1)];
    out.goals.push([w.id, { deadline: next, year: y, month: to, start: '' }]);
    byDays(w.id, diffDays(end, next));
  };
  const under = (id: string, dm: number) => kids(id).forEach((k) => {
    if (k.level === 'week') week(k, dm);
    else if (k.level === 'month') {
      const m = k.month + dm;
      if (m < 1 || m > 12) return;
      out.goals.push([k.id, { month: m, deadline: iso(k.year, m, daysInMonth(k.year, m)), start: '' }]);
      under(k.id, dm);
    }
  });
  if (g.level === 'quarter' && p.quarter !== undefined && p.quarter !== g.quarter) under(g.id, 3 * (p.quarter - g.quarter));
  if (g.level === 'month' && p.month !== undefined && p.month !== g.month) under(g.id, p.month - g.month);
  if (g.level === 'week' && isDate(g.deadline) && p.deadline && isDate(p.deadline)) byDays(g.id, diffDays(sunday(g.deadline), sunday(p.deadline)));
  return out;
}
