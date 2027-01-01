// Бір мақсаттағы бірнеше меже: «20 рет таза тартылу. Приседанияны 50, отжиманияны 30». Меже атауынан, нәтиже әдеттен алынады.
import * as store from './store';
import { daysInMonth, iso } from './dates';
import { clean } from './amount';
import { readParts } from './parts';
import { allWorkouts, best, isTurnik } from './pullup';
import { plug } from './stats';
import type { Goal } from './types';

export type LiftKey = 'pull' | 'squat' | 'push';
export const LIFT: Record<LiftKey, string> = { pull: 'Таза тартылу', squat: 'Приседание', push: 'Отжимание' };
const HABIT: Record<'squat' | 'push', RegExp> = { squat: /присед/i, push: /отжим|отдж/i };
const FIND: Record<LiftKey, RegExp[]> = {
  pull: [/таза\s*(?:тартыл\p{L}*)?\s*[-–—:]?\s*(\d+)/iu, /(\d+)\s*(?:рет\s+)?(?:\p{L}+\s+){0,2}таза/iu],
  squat: [/присед\p{L}*\s*[-–—:]?\s*(\d+)/iu, /(\d+)\s*(?:рет\s+)?присед/iu],
  push: [/(?:отжим|отдж)\p{L}*\s*[-–—:]?\s*(\d+)/iu, /(\d+)\s*(?:рет\s+)?(?:отжим|отдж)/iu],
};
export function targetsIn(title: string): [LiftKey, number][] {
  return (Object.keys(FIND) as LiftKey[]).map((k): [LiftKey, number] => { for (const r of FIND[k]) { const n = Number(title.match(r)?.[1] ?? 0); if (n) return [k, n]; } return [k, 0]; }).filter(([, n]) => n > 0);
}
const span = (g: Goal): [string, string] | null => g.level === 'year' ? [iso(g.year, 1, 1), iso(g.year, 12, 31)] : g.level === 'quarter' ? [iso(g.year, g.quarter * 3 - 2, 1), iso(g.year, g.quarter * 3, daysInMonth(g.year, g.quarter * 3))] : g.level === 'month' ? [iso(g.year, g.month, 1), iso(g.year, g.month, daysInMonth(g.year, g.month))] : null;

export interface Lift { key: LiftKey; now: number; target: number; pct: number }
// бір подходтағы ең көп сан; подходы жазылмаған күннің саны бір подход деп алынады
function compute(g: Goal): Lift[] {
  const t = isTurnik(g) ? targetsIn(g.title) : [], s = span(g); if (t.length < 2 || !s) return [];
  const tracks = store.list('track'), marks = store.list('mark').filter((m) => m.status === 'done' && m.date >= s[0] && m.date <= s[1]);
  return t.map(([key, target]) => {
    let now = 0;
    if (key === 'pull') now = Math.max(g.current || 0, best(allWorkouts().filter((w) => w.date >= s[0] && w.date <= s[1]), false));
    else { const ids = new Set(tracks.filter((x) => HABIT[key].test(x.title)).map((x) => x.id)); for (const m of marks) if (ids.has(m.habit)) { const p = readParts(m.parts); now = Math.max(now, ...(p.length ? p.map((x) => x.n) : [clean(m.amount)])); } }
    return { key, now, target, pct: Math.min(100, Math.round((now / target) * 100)) };
  });
}
// пайыз бір бетте көп рет сұралады: дерек өзгергенше есте тұрады
let memo = new Map<string, Lift[]>();
store.subscribe(() => { memo = new Map(); });
export function liftsOf(g: Goal & { id: string }): Lift[] { const k = `${g.id}|${g.title}|${g.current}`; let x = memo.get(k); if (!x) memo.set(k, x = compute(g)); return x; }
plug.mix = (g) => { const l = liftsOf(g); return l.length ? Math.round(l.reduce((a, x) => a + x.pct, 0) / l.length) : null; };
