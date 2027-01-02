// «Жұмыс» есебі. Тек таза функциялар: бір тапсырма бір рет саналады, сақталған санауыш жоқ
import { MONTHS, addDays, addMonths, diffDays, iso, isDate, parse, todayKZ, weekday } from '../lib/dates';
import { periodOf, type Period, type Unit } from '../lib/period';
import type { WDay, WGoal, WPlan, WProj, WSet, WTask } from './types';

export type T = WTask & { id: string };
export type P = WProj & { id: string };
export type G = WGoal & { id: string };
export type D = WDay & { id: string };
export type Days = Map<string, WDay>;

export const COLS: [string, string, string][] = [['inbox', '📥', 'Кіріс'], ['plan', '📋', 'Жоспарланған'], ['doing', '🔄', 'Орындалуда'], ['wait', '⏳', 'Күтілуде'], ['done', '✅', 'Аяқталды'], ['cancel', '❌', 'Бас тартылды']];
export const colName = (id: string) => COLS.find((c) => c[0] === id)?.[2] ?? id;
export const IMPS: [string, string, string, number][] = [['top', 'Өте маңызды', 'var(--bad)', 4], ['high', 'Маңызды', 'var(--warn)', 3], ['normal', 'Қалыпты', 'var(--mute)', 2], ['low', 'Маңызы төмен', 'var(--past)', 1]];
export const impOf = (id: string) => IMPS.find((i) => i[0] === id) ?? IMPS[2];
export const PSTAT: [string, string][] = [['plan', 'Жоспарда'], ['active', 'Жүріп жатыр'], ['pause', 'Тоқтатылған'], ['done', 'Аяқталды'], ['cancel', 'Бас тартылды']];
export const REPEATS: [string, string][] = [['', 'Қайталанбайды'], ['day', 'Күн сайын'], ['work', 'Әр жұмыс күні'], ['week', 'Апта сайын'], ['month', 'Ай сайын'], ['year', 'Жыл сайын']];

export const isOpen = (t: WTask) => t.col !== 'done' && t.col !== 'cancel';
export const doneDay = (t: WTask) => (t.col === 'done' && t.doneAt ? todayKZ(t.doneAt) : '');
export const isOver = (t: WTask, today: string) => isOpen(t) && !!t.due && t.due < today;

// ── Эйзенхауэр матрицасы ──
export const isImportant = (t: WTask) => t.imp === 'top' || t.imp === 'high';
export const QUADS: [string, string, string][] = [['iu', 'Маңызды + Шұғыл', 'Дереу орындау'], ['in', 'Маңызды + Шұғыл емес', 'Жоспарлау'], ['nu', 'Маңызды емес + Шұғыл', 'Тапсыру не тез шешу'], ['nn', 'Маңызды емес + Шұғыл емес', 'Қысқарту не алып тастау']];
export const quadOf = (t: WTask) => (isImportant(t) ? 'i' : 'n') + (t.urgent ? 'u' : 'n');
export const toQuad = (t: WTask, q: string): Partial<WTask> => ({ urgent: q[1] === 'u', imp: q[0] === 'i' ? (isImportant(t) ? t.imp : 'high') : isImportant(t) ? 'normal' : t.imp });

// ── кезең кілттері ──
export type Level = 'week' | 'month' | 'quarter' | 'year';
export const LEVELS: [Level, string][] = [['year', 'Жылдық'], ['quarter', 'Тоқсандық'], ['month', 'Айлық'], ['week', 'Апталық']];
const UNIT: Record<Level, Unit> = { week: 'w', month: 'm', quarter: 'q', year: 'y' };
export const ABOVE: Record<Level, Level[]> = { week: ['month', 'quarter', 'year'], month: ['quarter', 'year'], quarter: ['year'], year: [] };
export const BELOW: Record<Level, Level | ''> = { year: 'quarter', quarter: 'month', month: 'week', week: '' };
export const periodFor = (level: Level, date: string) => periodOf(UNIT[level], date);
export const keyOf = (level: Level, date: string) => (level === 'year' ? date.slice(0, 4) : level === 'month' ? date.slice(0, 7) : level === 'quarter' ? `${date.slice(0, 4)}-Q${Math.ceil(parse(date).m / 3)}` : addDays(date, -weekday(date)));
export function rangeOf(level: string, key: string): [string, string] | null {
  const q = /^(\d{4})-Q([1-4])$/.exec(key), at = level === 'quarter' ? q && iso(+q[1], +q[2] * 3 - 2, 1) : level === 'year' ? key + '-01-01' : level === 'month' ? key + '-01' : key;
  if (!at || !isDate(at) || !(level in UNIT)) return null;
  const p = periodFor(level as Level, at); return [p.from, p.to];
}
export const dm = (s: string) => { const { m, d } = parse(s); return `${d} ${MONTHS[m - 1].toLowerCase()}`; };
export const keyLabel = (level: string, key: string) => {
  const r = rangeOf(level, key); if (!r) return key;
  const { y, m } = parse(r[0]);
  return level === 'year' ? `${y} жыл` : level === 'quarter' ? `${y}, ${Math.ceil(m / 3)}-тоқсан` : level === 'month' ? `${MONTHS[m - 1]} ${y}` : `${dm(r[0])} – ${dm(r[1])}`;
};

// ── тапсырманың күні ──
// Статистикада әр тапсырма бір ғана күнге жатады: мерзімі, ол жоқ болса басталуы, ол да жоқ болса аяқталған күні
export const keyDate = (t: WTask) => t.due || t.start || doneDay(t);
export const goalDate = (t: WTask, goals: Map<string, G>): [string, string] | null => {
  const d = keyDate(t); if (d) return [d, d];
  const g = goals.get(t.goal); return g ? rangeOf(g.level, g.key) : null; // күні жоқ, бірақ мақсатқа тіркелген
};
export const byId = <X extends { id: string }>(l: X[]) => new Map(l.map((x) => [x.id, x]));
export function inPeriod(tasks: T[], goals: Map<string, G>, from: string, to: string) {
  return tasks.filter((t) => { const d = goalDate(t, goals); return !!d && d[0] >= from && d[1] <= to; });
}
// күннің тізімі: сол күнге мерзімі не басталуы түскендер
export const onDay = (t: WTask, d: string) => t.due === d || t.start === d;
// бүгінгі тізім: бүгінге түскені, басталып қойғаны және мерзімі өтіп кеткені
export const forToday = (t: WTask, today: string) => onDay(t, today) || (isOpen(t) && ((!!t.start && t.start <= today) || (!!t.due && t.due <= today))) || t.main === today || doneDay(t) === today;
export const byTime = (a: T, b: T) => (a.time || '99').localeCompare(b.time || '99') || impOf(b.imp)[3] - impOf(a.imp)[3] || Number(b.urgent) - Number(a.urgent) || (a.due || '9').localeCompare(b.due || '9') || a.created - b.created;

export interface Metrics { total: number; done: number; doing: number; moved: number; over: number; cancel: number; pct: number | null }
export function metrics(list: T[], today: string): Metrics {
  const real = list.filter((t) => t.col !== 'cancel'), done = real.filter((t) => t.col === 'done').length;
  return { total: real.length, done, doing: real.filter((t) => t.col === 'doing').length, moved: real.filter((t) => isOpen(t) && t.moved > 0).length, over: real.filter((t) => isOver(t, today)).length, cancel: list.length - real.length, pct: real.length ? Math.round((done / real.length) * 100) : null };
}

// ── мақсат прогресі ──
// Жинақ (Set): тапсырма мақсатқа әрі тікелей, әрі жоба арқылы, әрі төменгі мақсат арқылы тіркелсе де бір рет саналады.
// Ешқандай тапсырмасы жоқ төменгі мақсат өзі бір бірлік болып кіреді (қолмен белгіленеді)
export interface GoalProgress { done: number; total: number; pct: number; auto: boolean; tasks: T[] }
export function goalProgress(id: string, tasks: T[], projs: P[], goals: G[]): GoalProgress {
  const seen = new Set<string>(), got = new Map<string, T>(), leaves = new Map<string, boolean>();
  const walk = (g: string): boolean => {
    if (seen.has(g)) return true; seen.add(g);
    const mine = new Set(projs.filter((p) => p.goal === g).map((p) => p.id)); let any = false;
    for (const t of tasks) if (t.col !== 'cancel' && (t.goal === g || (t.project && mine.has(t.project)))) { got.set(t.id, t); any = true; }
    for (const k of goals) if (k.parent === g) { any = true; if (!walk(k.id)) leaves.set(k.id, k.done); }
    return any;
  };
  const auto = walk(id), list = [...got.values()], own = goals.find((g) => g.id === id);
  if (!auto) { const d = own?.done ? 1 : 0; return { done: d, total: 1, pct: d * 100, auto, tasks: [] }; }
  const done = list.filter((t) => t.col === 'done').length + [...leaves.values()].filter(Boolean).length, total = list.length + leaves.size;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0, auto, tasks: list };
}
export const projectProgress = (id: string, tasks: T[]) => { const l = tasks.filter((t) => t.project === id && t.col !== 'cancel'), done = l.filter((t) => t.col === 'done').length; return { done, total: l.length, pct: l.length ? Math.round((done / l.length) * 100) : 0 }; };

// ── жұмыс күнтізбесі ──
export const DAY: Record<string, [string, string, string]> = {
  work: ['Жұмыс күні', 'var(--ok)', '🟢'], off: ['Демалыс күні', 'var(--past)', '⚪'], holiday: ['Мереке күні', 'var(--accent)', '🔵'],
  moved: ['Демалысқа ауыстырылған', 'var(--mid)', '🟡'], extra: ['Ерекше жұмыс күні', 'var(--bad)', '🔴'],
};
export const planAt = (set: WSet, date: string): WPlan | undefined => set.plans.filter((p) => p.from <= date).sort((a, b) => b.from.localeCompare(a.from))[0];
// кесте бойынша күн түрі; кесте әлі басталмаса — бос
export function baseOf(set: WSet, date: string): '' | 'work' | 'off' {
  const p = planAt(set, date); if (!p) return '';
  if (p.mode === 'cycle') return diffDays(p.from, date) % (p.on + p.off) < p.on ? 'work' : 'off';
  return p.days.includes(weekday(date)) ? 'work' : 'off';
}
const mins = (s: string) => +s.slice(0, 2) * 60 + +s.slice(3);
export interface DayInfo { status: string; base: string; works: boolean; from: string; to: string; mins: number; title: string }
export function dayInfo(date: string, set: WSet, days: Days): DayInfo {
  const d = days.get(date), base = baseOf(set, date), status = d?.status || base, works = status === 'work' || status === 'extra', p = planAt(set, date);
  const from = d?.from || p?.start || '', to = d?.to || p?.end || '';
  let m = works && from && to ? mins(to) - mins(from) : 0; if (m < 0) m += 1440; // түнгі ауысым
  return { status, base, works, from: works ? from : '', to: works ? to : '', mins: m > 0 ? Math.max(0, m - (p?.lunch ?? 0)) : 0, title: d?.title ?? '' };
}
export interface CalStats { work: number; off: number; passedWork: number; passedOff: number; leftWork: number; leftOff: number; none: number; mins: number }
// «өтті» — бүгінге дейінгі күндер, «қалды» — бүгінді қоса; екеуінің қосындысы әрқашан жалпыға тең
export function calStats(from: string, to: string, today: string, set: WSet, days: Days): CalStats {
  const s: CalStats = { work: 0, off: 0, passedWork: 0, passedOff: 0, leftWork: 0, leftOff: 0, none: 0, mins: 0 };
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const i = dayInfo(d, set, days);
    if (!i.status) { s.none++; continue; }
    if (i.works) { s.work++; s.mins += i.mins; if (d < today) s.passedWork++; else s.leftWork++; } else { s.off++; if (d < today) s.passedOff++; else s.leftOff++; }
  }
  return s;
}

// Қазақстан мерекелері. 2027 жылдан Конституция күні 15 наурызда (бұрын 30 тамыз). shift: демалысқа түссе, келесі жұмыс күніне ауысады
const KZ: [string, string, boolean][] = [['01-01', 'Жаңа жыл', true], ['01-02', 'Жаңа жыл', true], ['01-07', 'Православиелік Рождество', false], ['03-08', 'Халықаралық әйелдер күні', true], ['03-15', 'Конституция күні', true], ['03-21', 'Наурыз мейрамы', true], ['03-22', 'Наурыз мейрамы', true], ['03-23', 'Наурыз мейрамы', true], ['05-01', 'Қазақстан халқының бірлігі мерекесі', true], ['05-07', 'Отан қорғаушы күні', true], ['05-09', 'Жеңіс күні', true], ['07-06', 'Астана күні', true], ['10-25', 'Республика күні', true], ['12-16', 'Тәуелсіздік күні', true]];
const AIT: Record<string, string> = { 2027: '05-16' }; // Құрбан айттың бірінші күні жыл сайын жылжиды, болжам бойынша
export function holidays(year: number, set: WSet): { date: string; status: 'holiday' | 'moved'; title: string }[] {
  const list = [...KZ, ...(AIT[year] ? [[AIT[year], 'Құрбан айттың бірінші күні', false] as [string, string, boolean]] : [])].map(([d, title, shift]) => ({ date: `${year}-${d}`, title, shift })).sort((a, b) => a.date.localeCompare(b.date));
  const busy = new Set(list.map((h) => h.date)), out: ReturnType<typeof holidays> = list.map((h) => ({ date: h.date, status: 'holiday', title: h.title }));
  for (const h of list) {
    if (!h.shift || planAt(set, h.date)?.mode !== 'week' || baseOf(set, h.date) !== 'off') continue; // ауысымдық кестеде мереке ауыстырылмайды
    for (let d = addDays(h.date, 1), n = 0; n < 14; d = addDays(d, 1), n++) if (baseOf(set, d) === 'work' && !busy.has(d)) { busy.add(d); out.push({ date: d, status: 'moved', title: `${h.title} үшін демалыс` }); break; }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// ── қайталау ──
// Келесі күн бірінші күннен есептеледі: 31-і 28-іне түскеннен кейін де келесі айда 31-іне қайтады. Өтіп кеткен күндерге тапсырма жиналмайды
export function nextDate(rule: string, anchor: string, after: string, today: string, works: (d: string) => boolean): string {
  const min = after >= today ? addDays(after, 1) : today;
  if (rule === 'day') return min;
  if (rule === 'work') { let d = min; for (let i = 0; i < 400 && !works(d); i++) d = addDays(d, 1); return works(d) ? d : min; }
  if (rule === 'week') return addDays(anchor, Math.max(0, Math.ceil(diffDays(anchor, min) / 7)) * 7);
  const step = rule === 'year' ? 12 : 1; let k = 0, d = anchor;
  while (d < min && k < 2400) { k += step; d = addMonths(anchor, k); }
  return d;
}

// ── есеп ──
export interface Report { created: number; planned: number; plannedDone: number; finished: number; open: number; onTime: number; late: number; clean: number; days: number | null; pct: number | null; weighted: number | null; quality: number | null; rated: number; over: number; moved: number }
const ratio = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);
export function report(tasks: T[], goals: Map<string, G>, from: string, to: string, today: string): Report {
  const within = (d: string) => !!d && d >= from && d <= to;
  const plan = inPeriod(tasks, goals, from, to).filter((t) => t.col !== 'cancel'), fin = tasks.filter((t) => within(doneDay(t))), dated = fin.filter((t) => t.due), onTime = dated.filter((t) => doneDay(t) <= t.due);
  const sum = (l: T[]) => l.reduce((a, t) => a + impOf(t.imp)[3], 0), rated = fin.filter((t) => t.quality > 0), did = plan.filter((t) => t.col === 'done'), m = metrics(plan, today);
  return {
    created: tasks.filter((t) => t.created && within(todayKZ(t.created))).length, planned: plan.length, plannedDone: did.length, finished: fin.length, open: plan.length - did.length,
    onTime: onTime.length, late: dated.length - onTime.length, clean: onTime.filter((t) => !t.moved).length,
    days: fin.length ? Math.round((fin.reduce((a, t) => a + Math.max(0, t.doneAt - t.created), 0) / fin.length / 86400000) * 10) / 10 : null,
    pct: ratio(did.length, plan.length), weighted: ratio(sum(did), sum(plan)), quality: rated.length ? Math.round((rated.reduce((a, t) => a + t.quality, 0) / rated.length) * 10) / 10 : null, rated: rated.length, over: m.over, moved: m.moved,
  };
}
export type Span = 'day' | Level;
// графиктің бағандары: күн → соңғы 14 күн, апта мен ай → күндер, тоқсан → апталар, жыл → айлар
export function buckets(span: Span, from: string, to: string): Period[] {
  const out: Period[] = [];
  if (span === 'year') for (let m = 0; m < 12; m++) out.push(periodOf('m', addMonths(from, m)));
  else if (span === 'quarter') for (let d = from; d <= to; d = addDays(periodOf('w', d).to, 1)) { const w = periodOf('w', d); out.push({ unit: 'w', from: d, to: w.to < to ? w.to : to }); }
  else for (let d = span === 'day' ? addDays(from, -13) : from; d <= to; d = addDays(d, 1)) out.push({ unit: 'c', from: d, to: d });
  return out;
}
// апта: жоспар мен факт. Жоспардан тыс істелгені бөлек көрінеді, сондықтан бір тапсырма екі жерде саналмайды
export function planFact(tasks: T[], goals: Map<string, G>, from: string, to: string) {
  const plan = inPeriod(tasks, goals, from, to).filter((t) => t.col !== 'cancel'), ids = new Set(plan.map((t) => t.id));
  const extra = tasks.filter((t) => !ids.has(t.id) && doneDay(t) >= from && doneDay(t) <= to);
  return { plan, done: plan.filter((t) => t.col === 'done'), left: plan.filter(isOpen), extra };
}
export const fold = (s: string) => s.toLocaleLowerCase('kk').normalize('NFKC');
export const textOf = (t: T, project = '') => fold([t.title, t.desc, t.note, t.cat, t.who, project, ...t.tags, ...t.checks.map((c) => c.text)].join('\n'));
