// «Тиімділік» деректері. Жоспардағы іс — бар task жазбасының өзі, сондықтан бағасы мен уақыты сол жерге жазылады.
// Жаңа жазба тек үшеу: act (жоспардан тыс әрекет), proc (процесс), effset (баптау).
import { useMemo } from 'react';
import * as store from '../lib/store';
import { DEFAULTS, type Act, type Eff, type EffSet, type Proc, type Task } from '../lib/types';
import { todayKZ } from '../lib/dates';
import { isTurnik, withHabits } from '../lib/pullup';
import { isSecret, useHide } from '../lib/secret';
import { guessCategory } from '../kaizen/model';
import { prepare } from '../reflect/stats';
import { before, collectActs, findings, goalRow, readEff, summary, type Finding, type Span } from './model';

export const SET = 'effset:main';
export const useSet = (): EffSet => store.useRec<'effset'>(SET) ?? DEFAULTS.effset;
export const saveSet = (p: Partial<EffSet>) => store.patch('effset', SET, p);
export const setAutoWeight = (key: string, w: number | null) => { const { [key]: _old, ...rest } = store.get<'effset'>(SET)?.w ?? {}; saveSet({ w: w ? { ...rest, [key]: w } : rest }); };

// «Жасыру» қосулы болса, жеке әдеттер мұнда да көрінбейді
export function useTracks() { const all = store.useList('track'), hide = useHide(); return useMemo(() => (hide ? all.filter((x) => !isSecret(x)) : all), [all, hide]); }
export function useActs() {
  const tasks = store.useList('task'), acts = store.useList('act'), goals = store.useList('goal'), money = store.useList('money'), sessions = store.useList('session'), opt = store.useList('improve'), meds = store.useList('nsess'), reads = store.useList('bookread'), tracks = useTracks(), marks = store.useList('mark'), { w } = useSet();
  return useMemo(() => collectActs({ tasks, acts, goals, money, sessions, opt, meds, reads, tracks, marks, weights: w }), [tasks, acts, goals, money, sessions, opt, meds, reads, tracks, marks, w]);
}
// мақсат кестесі: турник мақсатына жаттығу күндері де қадам болып саналады
export function useGoalRows(today: string) {
  const acts = useActs(), goals = store.useList('goal'), tasks = store.useList('task'), manual = store.useList('workout'), tracks = useTracks(), marks = store.useList('mark');
  return useMemo(() => {
    const train = withHabits(manual, tracks, marks).map((x) => x.date);
    return goals.filter((g) => g.title.trim() && ['year', 'quarter', 'month'].includes(g.level)).map((g) => goalRow(g, goals, tasks, acts, today, isTurnik(g) ? train : []));
  }, [acts, goals, tasks, manual, tracks, marks, today]);
}
export function useReport(span: Span, today: string) {
  const acts = useActs(), rows = useGoalRows(today), reflects = store.useList('reflect'), procs = store.useList('proc'), tracks = useTracks(), marks = store.useList('mark'), goals = store.useList('goal');
  return useMemo(() => {
    const now = summary(acts, span.from, span.to, today), p = before(span, today), prev = summary(acts, p.from, p.to, today);
    // жеке әдет Kaizen-ге атымен көшіп кетпеуі үшін ұсынысқа ешқашан шықпайды
    const bad = new Map(tracks.filter((t) => t.negative && !t.archived && !isSecret(t)).map((t) => [t.id, t.title])), count = new Map<string, number>(), at = (d: string) => d >= span.from && d <= span.to && d <= today;
    for (const m of marks) if (m.status === 'fail' && bad.has(m.habit) && at(m.date)) count.set(bad.get(m.habit)!, (count.get(bad.get(m.habit)!) ?? 0) + 1);
    // орнында тұрған мақсат туралы тек қазіргі кезеңде айтылады; ай мен тоқсан мақсаты мерзімі ішінде ғана
    const year = +today.slice(0, 4), live = new Set(goals.filter((g) => g.year === year).map((g) => g.id)), current = span.from <= today && today <= span.to;
    const f = findings(now, { days: prepare(reflects.filter((r) => at(r.date))), rows: current ? rows.filter((r) => live.has(r.id)) : [], procs: procs.filter((x) => !x.archived), fails: [...count].sort((a, b) => b[1] - a[1]), prev: prev.timed ? prev : null });
    return { acts, now, prev, partial: p.partial, before: p, ...f };
  }, [acts, rows, reflects, procs, tracks, marks, goals, span.from, span.to, span.unit, today]);
}
export type Report = ReturnType<typeof useReport>;

// ── жазу ──
const tidy = (e: Eff): Eff => Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false && !(Array.isArray(v) && !v.length)));
export const cleanMins = (v: unknown) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(1440, n) : 0; };
export function patchEff(id: string, p: Eff) {
  const r = store.rawRecord(id); if (!r?.data || r.deleted) return;
  const eff = tidy({ ...((r.data as Task).eff ?? {}), ...p });
  if (r.kind === 'task') store.patch('task', id, { eff }); else if (r.kind === 'act') store.patch('act', id, { eff });
}
export function setMins(id: string, n: number) {
  const r = store.rawRecord(id); if (!r || r.deleted) return;
  // уақытты адам өзі жазса, әдеттен келген автоматты белгі оны енді өзгертпейді
  if (r.kind === 'task') store.patch('task', id, { spent: cleanMins(n), auto: '' }); else if (r.kind === 'act') store.patch('act', id, { mins: cleanMins(n) });
}
// store.put бітірген күнін «бүгін» деп қояды; кешегі күн толтырылса, сол күні сақталуы керек
const putTask = (id: string, t: Task) => store.putMany('task', [[id, t]]);
export interface Draft { title: string; date: string; planned: boolean; done: boolean; plan: number; mins: number; goalId: string | null; eff: Eff }
export function saveDraft(id: string, d: Draft): string {
  const eff = tidy(d.eff), title = d.title.trim(), old = id ? store.rawRecord(id) : undefined;
  if (old && !old.deleted && old.kind === 'task') {
    const was = old.data as Task, done = d.done, doneAt = done ? (was.done ? was.doneAt ?? '' : d.date) : '';
    putTask(id, { ...was, title, minutes: cleanMins(d.plan), spent: cleanMins(d.mins), goalId: d.goalId, done, doneAt, eff, ...((cleanMins(d.mins) !== (was.spent || 0) || done !== was.done) && { auto: '' }) });
    return id;
  }
  if (old && !old.deleted) { store.patch('act', id, { title, date: d.date, mins: cleanMins(d.mins), goalId: d.goalId, eff }); return id; }
  if (!d.planned) { const nid = store.newId('act'); store.put('act', nid, { title, date: d.date, mins: cleanMins(d.mins), goalId: d.goalId, eff, created: Date.now() } as Act); return nid; }
  const nid = store.newId('task'); putTask(nid, { ...DEFAULTS.task, title, due: d.date, done: d.done, doneAt: d.done ? d.date : '', minutes: cleanMins(d.plan), spent: cleanMins(d.mins), goalId: d.goalId, eff }); return nid;
}
// Күннің басты ісі біреу ғана
export function setMain(date: string, id: string) {
  for (const k of ['task', 'act'] as const) for (const x of store.list(k)) {
    const on = k === 'task' ? ((x as Task).done ? (x as Task).doneAt || (x as Task).due : (x as Task).due) : (x as Act).date;
    if (on === date && x.id !== id && readEff(x.eff).main) patchEff(x.id, { main: false });
  }
  if (!id) return;
  finish(id, date); patchEff(id, { main: true });
}
export function finish(id: string, date: string) { const r = store.rawRecord(id), t = r?.kind === 'task' && !r.deleted ? (r.data as Task) : null; if (t && !t.done) putTask(id, { ...t, done: true, doneAt: date, auto: '' }); }

// ── Kaizen-ге жіберу ── id тұжырымнан шығады: бір мәселе бір кезеңде екі рет түспейді
const hash = (s: string) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)!) >>> 0; return h.toString(36); };
export const kaizenId = (f: Finding, span: Span) => `problem:eff-${hash(f.key)}-${span.from.slice(0, 7)}`;
export function sendKaizen(f: Finding, span: Span) {
  const id = kaizenId(f, span); if (store.get<'problem'>(id)) return;
  store.put('problem', id, { ...DEFAULTS.problem, title: f.title, date: todayKZ(), category: guessCategory(f.title) === 'Басқа' ? 'Уақыт' : guessCategory(f.title), what: `${f.data}\nБолжам: ${f.cause}\nҰсыныс: ${f.tip}\nТексеру: ${f.check}` });
}

// ── процестер ──
export const newProc = (title: string): string => { const id = store.newId('proc'); store.put('proc', id, { ...DEFAULTS.proc, title: title.trim(), created: Date.now() }); return id; };
export function measure(id: string, date: string, mins: number, q: number | null) {
  const p = store.get<'proc'>(id); if (!p) return;
  const put = (m: Record<string, number>, v: number) => { const { [date]: _old, ...rest } = m; return v ? { ...rest, [date]: v } : rest; };
  store.patch('proc', id, { mins: put(p.mins, cleanMins(mins)), qual: put(p.qual, q ?? 0) });
}
export function addChange(id: string, date: string, what: string) { const p = store.get<'proc'>(id); if (p && what.trim()) store.patch('proc', id, { changes: { ...p.changes, [date]: what.trim() } }); }
export function dropChange(id: string, date: string) { const p = store.get<'proc'>(id); if (!p) return; const { [date]: _old, ...changes } = p.changes; store.patch('proc', id, { changes }); }
export type P = Proc & { id: string };

