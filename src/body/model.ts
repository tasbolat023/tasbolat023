// «Дене динамикасы»: есептеу ғана. Дерек жоқ болса null, ойдан сан шықпайды.
import { addDays, diffDays, weekday } from '../lib/dates';
import { periodOf, shiftPeriod, type Unit } from '../lib/period';
import type { Body, BodyPhoto, Goal, Meal } from '../lib/types';
import { isExtra, levelOf } from '../food/model';

export type B = Body & { id: string }; export type P = BodyPhoto & { id: string };
export const SIDES: [string, string][] = [['front', 'Алдынан'], ['side', 'Бүйірінен'], ['back', 'Артынан'], ['other', 'Қосымша']];
export const sideName = (s: string) => SIDES.find((x) => x[0] === s)?.[1] ?? 'Қосымша';
export const bodyId = (date: string) => 'body:' + date;
export const r1 = (n: number) => Math.round(n * 10) / 10;
export const kg = (n: number | null) => (n === null ? '—' : String(r1(n)).replace('.', ','));
export const signed = (n: number | null) => (n === null ? '—' : r1(n) === 0 ? '0' : (n > 0 ? '+' : '−') + kg(Math.abs(n)));
export const parseKg = (s: string) => { const n = Number(s.trim().replace(',', '.')); return s.trim() && Number.isFinite(n) && n >= 20 && n <= 400 ? Math.round(n * 100) / 100 : 0; };
export const weights = (all: B[]) => all.filter((b) => b.weight > 0).sort((a, b) => a.date.localeCompare(b.date));
export const SIDE_ORDER = (p: P) => SIDES.findIndex((s) => s[0] === p.side);
export const byDate = (l: P[]) => { const m = new Map<string, P[]>(); for (const p of l) { const x = m.get(p.date); if (x) x.push(p); else m.set(p.date, [p]); } m.forEach((x) => x.sort((a, b) => SIDE_ORDER(a) - SIDE_ORDER(b) || a.created - b.created)); return m; };

// ── кезең ──
export type Range = Exclude<Unit, 'c'> | 'all';
export interface Sum { list: B[]; n: number; first: number | null; last: number | null; min: number | null; max: number | null; avg: number | null; diff: number | null; pct: number | null }
export function sum(all: B[], from = '', to = '9999'): Sum {
  const l = weights(all).filter((b) => b.date >= from && b.date <= to), w = l.map((b) => b.weight), n = l.length; if (!n) return { list: l, n, first: null, last: null, min: null, max: null, avg: null, diff: null, pct: null };
  // бір ғана өлшеуден «өзгеріс» шықпайды
  const diff = n > 1 ? Math.round((w[n - 1] - w[0]) * 100) / 100 : null;
  return { list: l, n, first: w[0], last: w[n - 1], min: Math.min(...w), max: Math.max(...w), avg: Math.round((w.reduce((a, b) => a + b, 0) / n) * 100) / 100, diff, pct: diff === null ? null : Math.round((diff / w[0]) * 1000) / 10 };
}
// өткен кезеңмен: орташа мен соңғы салмақтың айырмасы, екі кезеңде де өлшеу болса ғана
export function versus(all: B[], unit: Range, anchor: string) { if (unit === 'all') return null; const p = periodOf(unit, anchor), q = shiftPeriod(p, -1), a = sum(all, p.from, p.to), b = sum(all, q.from, q.to); return a.n && b.n ? { avg: r1(a.avg! - b.avg!), last: r1(a.last! - b.last!), before: b } : null; }

// ── мақсат ──
export interface Aim { start: number; now: number; target: number; change: number; left: number; pct: number; done: boolean; down: boolean }
export function aim(start: number, now: number, target: number): Aim | null {
  if (!(start > 0 && now > 0 && target > 0) || start === target) return null;
  const down = target < start, part = (start - now) / (start - target), done = down ? now <= target : now >= target;
  return { start, now, target, change: Math.round((now - start) * 100) / 100, left: done ? 0 : Math.round(Math.abs(now - target) * 100) / 100, pct: Math.max(0, Math.min(100, Math.round(part * 100))), done, down };
}
export const weightGoal = (goals: (Goal & { id: string })[]) => goals.filter((g) => g.status !== 'done' && g.target >= 30 && g.target <= 300 && /салмақ|(^|[^а-яё])вес([^а-яё]|$)|похуд|(^|[^а-яё])кг([^а-яё]|$)/i.test(`${g.title} ${g.unit}`)).sort((a, b) => Number(b.level === 'year') - Number(a.level === 'year'))[0];

// ── апта бойынша тарих ── орташасы өткен өлшенген аптамен салыстырылады
export interface Week { from: string; to: string; list: B[]; avg: number | null; diff: number | null }
export function weeks(all: B[]): Week[] {
  const m = new Map<string, B[]>(); for (const b of [...all].sort((x, y) => x.date.localeCompare(y.date))) { const k = periodOf('w', b.date).from, x = m.get(k); if (x) x.push(b); else m.set(k, [b]); }
  let prev: number | null = null; const out: Week[] = [];
  for (const [from, list] of m) { const avg = sum(list).avg; out.push({ from, to: addDays(from, 6), list: [...list].reverse(), avg, diff: avg !== null && prev !== null ? r1(avg - prev) : null }); if (avg !== null) prev = avg; }
  return out.reverse();
}
export const overdue = (all: B[], today: string) => { const l = weights(all), last = l[l.length - 1]; const d = last ? diffDays(last.date, today) : 0; return last && d >= 7 ? d : 0; };

// ── фото ── әр кезеңнің соңғы фото күні
export function datesBy(dates: string[], unit: Range): string[] { const s = [...new Set(dates)].sort(); if (unit === 'all') return s; const m = new Map<string, string>(); for (const d of s) m.set(periodOf(unit, d).from, d); return [...m.values()]; }
// дайын салыстырулар: фотосы бар күндерден ғана
export function presets(dates: string[], today: string): { key: string; name: string; a: string; b: string }[] {
  const s = [...new Set(dates)].sort(), b = s[s.length - 1]; if (s.length < 2) return [];
  const near = (d: string) => s.filter((x) => x < b).sort((x, y) => Math.abs(diffDays(x, d)) - Math.abs(diffDays(y, d)))[0], year = s.find((x) => x >= today.slice(0, 4) + '-01-01'), month = near(addDays(b, -30)), quarter = near(addDays(b, -91));
  const out = [{ key: 'first', name: 'Алғашқы', a: s[0], b }];
  if (year && year < b && year !== s[0]) out.push({ key: 'year', name: 'Жыл басы', a: year, b });
  if (quarter && Math.abs(diffDays(quarter, addDays(b, -91))) <= 21 && quarter !== s[0]) out.push({ key: 'quarter', name: '3 ай бұрын', a: quarter, b });
  if (month && Math.abs(diffDays(month, addDays(b, -30))) <= 10 && month !== s[0]) out.push({ key: 'month', name: '1 ай бұрын', a: month, b });
  return out;
}
export interface Fit { z: number; x: number; y: number }
export const readFit = (s?: string): Fit => { const [z, x, y] = (s ?? '').split(',').map(Number); const c = (n: number, a: number, b: number, d: number) => (Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d); return s ? { z: c(z, 0.5, 3, 1), x: c(x, -60, 60, 0), y: c(y, -60, 60, 0) } : { z: 1, x: 0, y: 0 }; };

// ── тамақтанумен ── апталық артық тоқтық үлесі мен келесі аптаға дейінгі орташа салмақ өзгерісі. Себеп емес, тек қатар келуі.
export const NEED = 8, EACH = 3, RATED = 5;
export function withFood(all: B[], meals: Meal[]) {
  const avg = new Map(weeks(all).filter((w) => w.avg !== null).map((w) => [w.from, w.avg!])), eat = new Map<string, { n: number; of: number }>();
  for (const m of meals) if (levelOf(m)) { const k = addDays(m.date, -weekday(m.date)), x = eat.get(k) ?? { n: 0, of: 0 }; x.of++; if (isExtra(m)) x.n++; eat.set(k, x); }
  const rows = [...avg].flatMap(([k, w]) => { const next = avg.get(addDays(k, 7)), e = eat.get(k); return next !== undefined && e && e.of >= RATED ? [{ week: k, share: e.n / e.of, diff: next - w }] : []; });
  if (rows.length < NEED) return { weeks: rows.length, more: null, less: null };
  const mid = [...rows].sort((a, b) => a.share - b.share)[Math.floor(rows.length / 2)].share, hi = rows.filter((r) => r.share >= mid && r.share > 0), lo = rows.filter((r) => !hi.includes(r)), mean = (l: typeof rows) => r1(l.reduce((a, x) => a + x.diff, 0) / l.length);
  return hi.length >= EACH && lo.length >= EACH ? { weeks: rows.length, more: { n: hi.length, diff: mean(hi) }, less: { n: lo.length, diff: mean(lo) } } : { weeks: rows.length, more: null, less: null };
}
