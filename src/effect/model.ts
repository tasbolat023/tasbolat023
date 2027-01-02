// «Тиімділік»: тек есеп, ештеңе сақтамайды. Формулалар docs/ARCHITECTURE.md ішінде.
// null = белгісіз. Белгісіз мән ешқашан нөлге айналмайды және орташаға кірмейді.
import { addDays, cycles, daysInMonth, diffDays, iso, isDate, shortDate } from '../lib/dates';
import { periodLabel, periodOf, shiftPeriod, type Period, type Unit } from '../lib/period';
import { kindOf } from '../lib/life';
import { clean, unitOf } from '../lib/amount';
import { metricOf, progressOf } from '../lib/stats';
import { rank, type Day } from '../reflect/stats';
import type { Act as ActRec, BookRead, Eff, Goal, Improve, Mark, Money, NSess, Proc, Session, Task, Track } from '../lib/types';

type Id<T> = T & { id: string };
export type Num = number | null;
export const CATS: [string, string][] = [['work', 'Жұмыс'], ['health', 'Денсаулық'], ['learn', 'Оқу'], ['money', 'Қаржы'], ['family', 'Отбасы және қарым-қатынас'], ['self', 'Жеке даму'], ['rest', 'Демалыс'], ['home', 'Тұрмыстық істер'], ['media', 'Әлеуметтік желі және ойын-сауық'], ['other', 'Басқа']];
export const catName = (c: string) => CATS.find((x) => x[0] === c)?.[1] ?? 'Санатсыз';
export const EASY: [string, string][] = [['no', 'Жоқ'], ['simple', 'Оңайлатуға болады'], ['auto', 'Автоматтандыруға болады'], ['give', 'Біреуге беруге болады'], ['stop', 'Мүлде қажет емес']];
export type Cls = 'high' | 'mid' | 'low' | 'none';
export const CLS: Record<Cls, string> = { high: 'Жоғары тиімділік', mid: 'Орташа тиімділік', low: 'Төмен тиімділік', none: 'Сезілерлік пайдасы жоқ' };
const ORDER: Cls[] = ['none', 'low', 'mid', 'high'];

// ── бір әрекет ──
const mark5 = (v: unknown): Num => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5 ? v : null);
const text = (v: unknown) => (typeof v === 'string' ? v : '');
const mins = (v: unknown): Num => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
export const readEff = (e: unknown): { cat: string; w: Num; q: Num; n: Num; e: Num; easy: string; result: string; pay: string[]; main: boolean; quick: boolean } => {
  const x = (e && typeof e === 'object' ? e : {}) as Eff;
  return { cat: text(x.cat), w: mark5(x.w), q: mark5(x.q), n: mark5(x.n), e: mark5(x.e), easy: EASY.some((o) => o[0] === x.easy) ? x.easy! : '', result: text(x.result), pay: Array.isArray(x.pay) ? x.pay.filter((p) => typeof p === 'string') : [], main: x.main === true, quick: x.quick === true };
};
// Маңызы бағаланбаса, істің бұрыннан бар белгісінен (Эйзенхауэр) алынады; күннің басты ісі маңызды деп саналады
const FROM_PRIORITY: Record<string, number> = { do: 5, plan: 4, delegate: 2, drop: 1 };
export const weightOf = (w: Num, priority = '', main = false): Num => w ?? FROM_PRIORITY[priority] ?? (main ? 4 : null);
export const isImportant = (w: Num) => (w === null ? null : w >= 4);
// Нәтиженің құны: сапа мен мақсатқа жақындатудың орташасы (бағаланғаны ғана)
export const valueOf = (q: Num, n: Num): Num => { const l = [q, n].filter((x): x is number => x !== null); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; };
// Құндылық ұпайы 0–5: 1 баға = нәтиже жоқ = 0
export const pointsOf = (w: Num, value: Num): Num => (w === null || value === null ? null : (w * (value - 1)) / 4);

export interface A { id: string; src: 'task' | 'act' | 'auto'; from: string; title: string; date: string; due: string; plan: Num; mins: Num; done: boolean; cat: string; w: Num; q: Num; n: Num; e: Num; value: Num; easy: string; result: string; cost: Num; pay: string[]; goalId: string | null; main: boolean; quick?: boolean }
// Сынып нәтижеден шығады. Оңайырақ жолы болса не уақыт жоспардан 1,5 есе асса, бір саты төмендейді.
export function classify(a: Pick<A, 'value' | 'easy' | 'plan' | 'mins'>): { cls: Cls; why: string } | null {
  if (a.value === null) return null;
  const base: Cls = a.value >= 4 ? 'high' : a.value >= 3 ? 'mid' : a.value > 1.5 ? 'low' : 'none';
  const why = [`нәтиже ${dec(a.value)}/5`], easier = a.easy !== '' && a.easy !== 'no', over = a.plan !== null && a.mins !== null && a.mins >= a.plan * 1.5;
  if (easier) why.push('оңайырақ жолы бар');
  if (over) why.push(`уақыт жоспардан ${dec(a.mins! / a.plan!)} есе көп`);
  return { cls: (easier || over) && ORDER.indexOf(base) > 1 ? ORDER[ORDER.indexOf(base) - 1] : base, why: why.join(', ') };
}
export const hasResult = (a: A) => a.done && (a.value !== null ? a.value >= 3 : !!a.result.trim());

// ── пішім ──
export const dec = (n: number, d = 1) => String(Math.round(n * 10 ** d) / 10 ** d).replace('.', ',').replace('-', '−');
export const hm = (n: number) => { const r = Math.round(Math.abs(n)), h = Math.floor(r / 60), m = r % 60, s = n < 0 && r ? '−' : ''; return s + (h ? `${h} сағ${m ? ` ${m} мин` : ''}` : `${m} мин`); };
export const pct = (n: Num) => (n === null ? '—' : `${Math.round(n)}%`.replace('-', '−'));
export const ratio = (a: number, b: number): Num => (b > 0 && Number.isFinite(a) ? (a / b) * 100 : null);
// Уақыт үнемі: теріс сан = жоспардан көп кетті. Бұл тиімділік емес.
export const saving = (plan: number, fact: number): Num => ratio(plan - fact, plan);

// ── деректі жинау ──
export interface Source { tasks: Id<Task>[]; acts: Id<ActRec>[]; goals: Id<Goal>[]; money: Id<Money>[]; sessions: Session[]; opt: Improve[]; meds: NSess[]; reads: BookRead[]; tracks: Id<Track>[]; marks: Mark[]; weights: Record<string, unknown> }
const GOAL_CAT: [RegExp, string][] = [[/денсаул|здоров|спорт/i, 'health'], [/қаржы|финанс|ақша/i, 'money'], [/білім|оқу|обуч|тіл/i, 'learn'], [/жұмыс|кәсіп|мансап|работ|карьер/i, 'work'], [/отбас|семь|қарым/i, 'family'], [/даму|развит|дағды/i, 'self']];
const KIND_CAT: Record<string, string> = { sport: 'health', food: 'health', english: 'learn', read: 'learn', other: 'learn' };
const topicOf = (title: string, sphere = '') => (/медитац/i.test(title) ? 'med' : /кайдзен|kaizen/i.test(title) ? 'kaizen' : (['read', 'english'] as (string | null)[]).includes(kindOf(title, sphere)) ? kindOf(title, sphere)! : '');
export const AUTO: Record<string, [string, string]> = { kaizen: ['Kaizen Hour', 'self'], med: ['Медитация', 'health'], read: ['Кітап оқу', 'learn'], english: ['Ағылшын', 'learn'] };

export function collectActs(s: Source): A[] {
  const goal = new Map(s.goals.map((g) => [g.id, g])), price = new Map(s.money.filter((m) => m.type === 'expense').map((m) => [m.id, m.amount]));
  const make = (id: string, src: A['src'], x: { title: string; date: string; due: string; plan: Num; mins: Num; done: boolean; goalId: string | null; eff?: unknown; priority?: string }): A => {
    const e = readEff(x.eff), g = x.goalId ? goal.get(x.goalId) : undefined, paid = e.pay.filter((p) => price.has(p));
    return { id, src, from: '', title: x.title.trim(), date: x.date, due: x.due, plan: x.plan, mins: x.mins, done: x.done, goalId: x.goalId, pay: e.pay, main: e.main, quick: e.quick, easy: e.easy, result: e.result, q: e.q, n: e.n, e: e.e,
      cat: e.cat || GOAL_CAT.find(([r]) => g && r.test(g.category))?.[1] || '', w: weightOf(e.w, x.priority, e.main), value: valueOf(e.q, e.n), cost: paid.length ? Math.round(paid.reduce((a, p) => a + price.get(p)! * 100, 0)) / 100 : null };
  };
  const own = [
    ...s.tasks.filter((t) => t.title.trim()).map((t) => make(t.id, 'task', { ...t, date: t.done ? t.doneAt || t.due : t.due, plan: mins(t.minutes), mins: mins(t.spent) })),
    ...s.acts.map((t) => make(t.id, 'act', { ...t, due: '', plan: null, mins: mins(t.mins), done: true })),
  ].filter((a) => isDate(a.date));
  // Басқа бөлімдерде жазылған уақыт. Бір нәрсе екі жерде жазылса, бір-ақ рет саналады: үлкені алынады, қолмен жазылғаны одан шегеріледі
  const day = new Map<string, Map<string, { mins: number; key: string; title: string; cat: string }>>();
  const add = (date: string, topic: string, source: string, n: number, title: string, cat: string, key = topic) => {
    if (!isDate(date) || !(n > 0)) return;
    const k = date + '|' + topic, m = day.get(k) ?? new Map(); day.set(k, m);
    const was = m.get(source); m.set(source, { mins: (was?.mins ?? 0) + n, key, title, cat });
  };
  const known = (date: string, topic: string, source: string, n: number) => add(date, topic, source, n, ...AUTO[topic]);
  for (const x of [...s.sessions, ...s.opt]) if (x.status === 'done') known(x.date, 'kaizen', 'kaizen', x.minutes);
  for (const x of s.meds) known(x.date, 'med', 'med', x.minutes);
  for (const r of s.reads) for (const [d, n] of Object.entries(r.mins)) known(d, 'read', 'book', Number(n) || 0);
  const track = new Map(s.tracks.filter((t) => unitOf(t) === 'мин').map((t) => [t.id, t]));
  for (const m of s.marks) {
    const t = track.get(m.habit), n = clean(m.amount); if (!t || m.status !== 'done' || !n) continue;
    const topic = topicOf(t.title, t.sphere);
    if (topic) known(m.date, topic, 'habit', n); else add(m.date, t.id, 'habit', n, t.title, KIND_CAT[kindOf(t.title, t.sphere) ?? ''] ?? '', t.id);
  }
  const hand = new Map<string, number>();
  for (const a of own) { const t = topicOf(a.title) || (a.src === 'task' && s.tasks.find((x) => x.id === a.id)?.skill ? 'english' : ''); if (t && a.mins) hand.set(a.date + '|' + t, (hand.get(a.date + '|' + t) ?? 0) + a.mins); }
  const auto: A[] = [];
  for (const [k, m] of day) {
    const best = [...m.values()].sort((a, b) => b.mins - a.mins)[0], rest = best.mins - (hand.get(k) ?? 0); if (rest <= 0) continue;
    auto.push({ id: 'auto:' + k, src: 'auto', from: best.key, title: best.title, date: k.slice(0, 10), due: '', plan: null, mins: rest, done: true, cat: best.cat, w: mark5(s.weights[best.key]), q: null, n: null, e: null, value: null, easy: '', result: '', cost: null, pay: [], goalId: null, main: false });
  }
  return [...own, ...auto];
}

// ── кезең ──
export type SpanUnit = 'd' | Unit;
export interface Span { unit: SpanUnit; from: string; to: string }
export const SPANS: [SpanUnit, string][] = [['d', 'Күн'], ['w', 'Апта'], ['m', 'Ай'], ['q', 'Тоқсан'], ['y', 'Жыл'], ['c', 'Басқа']];
export const spanOf = (unit: SpanUnit, date: string, to = date): Span => (unit === 'd' ? { unit, from: date, to: date } : periodOf(unit, date, to));
export const moveSpan = (s: Span, n: number): Span => (s.unit === 'd' ? spanOf('d', addDays(s.from, n)) : shiftPeriod(s as Period, n));
export const spanLabel = (s: Span) => (s.unit === 'd' ? shortDate(s.from) : periodLabel(s as Period));
// Аяқталмаған кезең өткеннің дәл сондай күн санымен салыстырылады
export function before(s: Span, today: string): { from: string; to: string; partial: boolean } {
  const p = moveSpan(s, -1), partial = s.from <= today && today < s.to, cut = partial ? addDays(p.from, diffDays(s.from, today)) : p.to;
  return { from: p.from, to: cut < p.to ? cut : p.to, partial };
}
const inside = (acts: A[], from: string, to: string, today: string) => acts.filter((a) => a.date >= from && a.date <= to && a.date <= today);
const total = (l: A[], f: (a: A) => Num) => l.reduce((n, a) => n + (f(a) ?? 0), 0);

export function summary(all: A[], from: string, to: string, today: string) {
  const list = inside(all, from, to, today), timed = list.filter((a) => a.mins !== null), both = timed.filter((a) => a.plan !== null);
  const weighed = timed.filter((a) => a.w !== null), imp = weighed.filter((a) => isImportant(a.w)), rated = weighed.filter((a) => a.value !== null), useful = rated.filter((a) => isImportant(a.w) && a.value! >= 3);
  const actual = total(timed, (a) => a.mins), planned = total(list, (a) => a.plan), pairPlan = total(both, (a) => a.plan), pairFact = total(both, (a) => a.mins);
  // жоспардың орындалуы: мерзімі келген істер. Бүгінгі әлі бітпеген іс орындалмады деп саналмайды
  const due = all.filter((a) => a.src === 'task' && isDate(a.due) && a.due >= from && a.due <= to && (a.due < today || (a.due === today && a.done)));
  const weighedMins = total(weighed, (a) => a.mins), ratedMins = total(rated, (a) => a.mins), impMins = total(imp, (a) => a.mins);
  const cats = [...timed.reduce((m, a) => m.set(a.cat, (m.get(a.cat) ?? 0) + a.mins!), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const loose = timed.filter((a) => a.src === 'act' && !a.quick), manual = timed.filter((a) => a.src !== 'auto');
  return { list, actual: timed.length ? actual : null, planned: list.some((a) => a.plan !== null) ? planned : null, timed: timed.length, untimed: list.filter((a) => a.done && a.mins === null).length,
    pairs: both.length, pairPlan, pairFact, saving: saving(pairPlan, pairFact),
    impMins: weighed.length ? impMins : null, secMins: weighed.length ? weighedMins - impMins : null, impPct: ratio(impMins, weighedMins), weighed: weighed.length, weighedMins,
    rated: rated.length, ratedMins, usefulMins: total(useful, (a) => a.mins), usefulPct: ratio(total(useful, (a) => a.mins), ratedMins), cover: ratio(ratedMins, actual),
    results: list.filter(hasResult).length, doneAll: list.filter((a) => a.done && a.src !== 'auto').length, doneImp: list.filter((a) => a.done && a.src !== 'auto' && isImportant(a.w)).length,
    due: due.length, dueDone: due.filter((a) => a.done).length, fulfil: ratio(due.filter((a) => a.done).length, due.length), cats,
    loose: loose.length, looseMins: total(loose, (a) => a.mins), manualMins: total(manual, (a) => a.mins), classes: ORDER.map((c) => [c, list.filter((a) => classify(a)?.cls === c).length] as [Cls, number]).reverse() };
}
export type Sum = ReturnType<typeof summary>;
// екі кезеңнің пайызы пайыздық тармақпен салыстырылады
export const points = (now: Num, was: Num): Num => (now === null || was === null ? null : Math.round(now) - Math.round(was));

export interface Bucket { label: string; from: string; to: string }
const MON = ['Қаң', 'Ақп', 'Нау', 'Сәу', 'Мам', 'Мау', 'Шіл', 'Там', 'Қыр', 'Қаз', 'Қар', 'Жел'];
export function buckets(s: Span): Bucket[] {
  const from = s.unit === 'd' ? addDays(s.to, -6) : s.from, len = diffDays(from, s.to) + 1, out: Bucket[] = [];
  const unit = len <= 14 ? 'd' : len <= 100 ? 'w' : 'm';
  for (let d = from; d <= s.to && out.length < 400;) {
    const end = unit === 'd' ? d : periodOf(unit, d).to, to = end < s.to ? end : s.to;
    out.push({ label: unit === 'm' ? MON[+d.slice(5, 7) - 1] : `${d.slice(8)}.${d.slice(5, 7)}`, from: d, to }); d = addDays(to, 1);
  }
  return out;
}
export const ENOUGH = 5; // осыдан аз бағаланған іспен жалпы қорытынды шығарылмайды
export function trend(all: A[], s: Span, today: string) {
  const rows = buckets(s).filter((b) => b.from <= today).map((b) => ({ ...b, sum: summary(all, b.from, b.to, today) }));
  const firm = rows.filter((r) => r.sum.rated >= 3).sort((a, b) => b.sum.usefulPct! - a.sum.usefulPct! || a.from.localeCompare(b.from));
  const edge = firm.length > 1 && firm[0].sum.usefulPct !== firm[firm.length - 1].sum.usefulPct;
  return { rows, best: edge ? firm[0] : null, worst: edge ? firm[firm.length - 1] : null };
}

// ── бірдей әрекеттер ──
export const keyOf = (title: string) => title.toLowerCase().replace(/[·,(]?\s*\d+\s*(мин|минут|min|сағ|сағат)\S*/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || title.toLowerCase().trim();
export function groupsOf(list: A[]) {
  const m = new Map<string, A[]>(); for (const a of list) if (a.src !== 'auto') m.set(keyOf(a.title), [...(m.get(keyOf(a.title)) ?? []), a]);
  return [...m].map(([key, l]) => {
    const rated = l.filter((a) => a.value !== null), timed = l.filter((a) => a.mins !== null), both = timed.filter((a) => a.plan !== null);
    const pt = (f: (a: A) => Num) => { const x = l.filter((a) => pointsOf(a.w, a.value) !== null && f(a) !== null); return x.length ? total(x, (a) => pointsOf(a.w, a.value)) / total(x, f) : null; };
    const hour = pt((a) => a.mins), cash = pt((a) => a.cost), energy = l.filter((a) => a.e !== null), last = [...l].sort((a, b) => b.date.localeCompare(a.date))[0];
    const value = rated.length ? total(rated, (a) => a.value) / rated.length : null;
    return { key, title: last.title, list: l, n: l.length, mins: timed.length ? total(timed, (a) => a.mins) : null, avg: timed.length ? total(timed, (a) => a.mins) / timed.length : null, rated: rated.length, value,
      // уақыт, ақша, күш бір санға қосылмайды: әр ресурс бөлек
      perHour: hour === null ? null : hour * 60, perCash: cash === null ? null : cash * 1000, energy: energy.length ? total(energy, (a) => a.e) / energy.length : null, cost: l.some((a) => a.cost !== null) ? total(l, (a) => a.cost) : null,
      pairs: both.length, over: both.length ? total(both, (a) => a.mins) / total(both, (a) => a.plan) : null, plan: total(both, (a) => a.plan), fact: total(both, (a) => a.mins),
      easy: EASY.slice(1).map(([k]) => [k, l.filter((a) => a.easy === k).length] as [string, number]).sort((a, b) => b[1] - a[1])[0] };
  }).sort((a, b) => b.n - a.n || a.title.localeCompare(b.title));
}
export type Group = ReturnType<typeof groupsOf>[number];

// ── мақсаттар ──
export type GState = 'done' | 'moving' | 'stuck' | 'new' | 'none' | 'ahead';
export const GSTATE: Record<GState, string> = { done: 'Орындалды', moving: 'Жылжып жатыр', stuck: 'Орнында тұр', new: 'Енді басталды', none: 'Әрекет байланбаған', ahead: 'Мерзімі келмеген' };
export const STILL = 14; // осынша күн қадам болмаса, мақсат орнында тұр деп саналады
export function goalSpan(g: Goal): [string, string] {
  const q = cycles(g.year)[Math.min(3, Math.max(0, g.quarter - 1))];
  const [a, b] = g.level === 'year' ? [iso(g.year, 1, 1), iso(g.year, 12, 31)] : g.level === 'quarter' ? [q.start, q.end] : [iso(g.year, g.month, 1), iso(g.year, g.month, daysInMonth(g.year, g.month))];
  return [isDate(g.start) ? g.start : a, isDate(g.deadline) ? g.deadline : b];
}
export function goalRow(g: Id<Goal>, goals: Id<Goal>[], tasks: Id<Task>[], acts: A[], today: string, extra: string[] = []) {
  const ids = new Set([g.id]); for (let grew = true; grew;) { grew = false; for (const x of goals) if (x.parentId && ids.has(x.parentId) && !ids.has(x.id)) { ids.add(x.id); grew = true; } }
  const mine = acts.filter((a) => a.goalId && ids.has(a.goalId) && a.date <= today), done = mine.filter((a) => a.done), timed = mine.filter((a) => a.mins !== null), rated = mine.filter((a) => a.value !== null);
  const [from, to] = goalSpan(g), progress = progressOf(g, goals, tasks), len = diffDays(from, to), elapsed = Math.min(len, diffDays(from, today)), expected = today < from || len <= 0 ? null : (elapsed / len) * 100;
  const days = [...new Set([...done.map((a) => a.date), ...extra.filter((d) => d >= from && d <= today)])].sort(), last = days[days.length - 1] ?? '';
  const weeks = Math.min(4, Math.max(1, Math.ceil((diffDays(from, today) + 1) / 7))), active = Array.from({ length: weeks }, (_, i) => days.some((d) => d <= addDays(today, -7 * i) && d > addDays(today, -7 * (i + 1)))).filter(Boolean).length;
  const linked = mine.length > 0 || days.length > 0 || tasks.some((t) => t.goalId && ids.has(t.goalId)), age = diffDays(from, today);
  const state: GState = g.status === 'done' || progress >= 100 ? 'done' : last && diffDays(last, today) <= STILL ? 'moving' : today < from ? 'ahead' : !linked ? 'none' : age <= STILL ? 'new' : 'stuck';
  const minutes = timed.length ? total(timed, (a) => a.mins) : null;
  return { id: g.id, title: g.title, level: g.level, plan: g.result.trim() || (g.target > 0 ? `${dec(g.target, 2)} ${g.unit}`.trim() : ''), fact: metricOf(g).length && g.target > 0 ? `${dec(g.current, 2)} ${g.unit}`.trim() : '', progress, expected,
    // мерзімнің басында (5%-ға дейін) қатынас мағынасыз үлкен шығады, сондықтан көрсетілмейді
    rate: expected !== null && expected >= 5 ? ratio(progress, expected) : null, mins: minutes, actions: done.length, weeks, active, last, state, ended: today > to, value: rated.length ? total(rated, (a) => a.value) / rated.length : null,
    perHour: minutes !== null && minutes >= 60 && progress > 0 ? progress / (minutes / 60) : null };
}
export type GRow = ReturnType<typeof goalRow>;

// ── процестер ── өзгеріс енгізілген күндер өлшеулерді кезеңдерге бөледі; ескі кезең өшпейді
export interface Phase { from: string; what: string; n: number; mins: Num; qn: number; q: Num }
export const MEASURES = 3;
const avg = (l: number[]): Num => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
export function phases(p: Proc): Phase[] {
  const at = Object.keys(p.changes).filter(isDate).sort(), edges = ['', ...at];
  return edges.map((from, i) => {
    const end = edges[i + 1] ?? '9999-12-31', take = (m: Record<string, number>, ok: (v: unknown) => Num) => Object.entries(m).filter(([d, v]) => isDate(d) && d >= from && d < end && ok(v) !== null).map(([, v]) => v);
    const m = take(p.mins, mins), q = take(p.qual, mark5);
    return { from, what: from ? p.changes[from] : 'Бастапқы күйі', n: m.length, mins: avg(m), qn: q.length, q: avg(q) };
  });
}
export function effectOf(p: Proc) {
  const l = phases(p), a = l[0], b = l[l.length - 1];
  if (l.length < 2) return { ready: false as const, need: a.n < MEASURES ? `Қазіргі күйін тағы ${MEASURES - a.n} рет өлшеңіз, сосын өзгеріс енгізіңіз` : 'Өлшем жеткілікті. Енді бір өзгеріс енгізіп көріңіз' };
  if (a.n < MEASURES || b.n < MEASURES) return { ready: false as const, need: a.n < MEASURES ? `Өзгеріске дейінгі өлшем аз (${a.n}/${MEASURES}), нақты әсерін айту мүмкін емес` : `Өзгерістен кейін тағы ${MEASURES - b.n} өлшем керек` };
  const q = a.q !== null && b.q !== null && a.qn >= MEASURES && b.qn >= MEASURES ? b.q - a.q : null;
  return { ready: true as const, was: a.mins!, now: b.mins!, save: saving(a.mins!, b.mins!)!, q, perMonth: a.mins! - b.mins! };
}

// ── тұжырымдар ── тек шегі толған ереже шығады; әрқайсысында мәселе, дерек, болжам, ұсыныс, тексеру
export interface Finding { key: string; kind: 'loss' | 'fix' | 'keep'; title: string; data: string; cause: string; tip: string; check: string; size: number }
export interface Extra { days: Day[]; rows: GRow[]; procs: Id<Proc>[]; fails: [string, number][]; prev: Sum | null }
export function findings(sum: Sum, x: Extra): { list: Finding[]; missing: string[] } {
  const out: Finding[] = [], missing: string[] = [], gs = groupsOf(sum.list), put = (f: Finding) => out.push(f), q = (s: string) => `«${s}»`;
  const seen = new Set<string>();
  for (const g of gs) {
    if (g.rated >= 3 && g.value! < 2.5) { seen.add(g.key); put({ key: 'useless:' + g.key, kind: 'loss', title: `${q(g.title)} қайталанып жатыр, бірақ нәтижесі аз`, data: `${g.rated} рет бағаланды, орташа нәтиже ${dec(g.value!)}/5${g.mins !== null ? `, барлығы ${hm(g.mins)}` : ''}`, cause: 'Әдетпен жасалып жүруі не нақты мақсаты болмауы мүмкін', tip: 'Бір апта жасамай көріңіз не жиілігін екі есе азайтыңыз', check: 'Бір аптадан кейін бұл әрекетсіз бір нәрсе нашарлады ма, соны қараңыз', size: g.mins ?? 30 }); }
    if (!seen.has(g.key) && g.easy[1] >= 2) {
      const [k, n] = g.easy; seen.add(g.key);
      const tip = { simple: 'Қадамдарын жазып шығып, біреуін алып тастаңыз', auto: 'Осы апта бір бөлігін автоматтандырып көріңіз: үлгі, автотөлем не еске салғыш', give: 'Кімге беретініңізді және нақты не сұрайтыныңызды жазыңыз', stop: 'Келесі аптаның жоспарынан алып тастаңыз' }[k]!;
      put({ key: 'easy:' + g.key, kind: 'loss', title: `${q(g.title)}: ${EASY.find((e) => e[0] === k)![1].toLowerCase()}`, data: `Өзіңіз ${n} рет солай белгіледіңіз${g.mins !== null ? `, осы кезеңде ${hm(g.mins)} кетті` : ''}`, cause: 'Оңай жолы белгілі, бірақ әлі енгізілмеген', tip, check: `Келесі 3 ретінде уақытын жазыңыз${g.avg !== null ? `. Салыстыратын сан: орташа ${hm(g.avg)}` : ''}`, size: g.mins ?? 30 });
    }
    if (g.pairs >= 3 && g.over! >= 1.25) put({ key: 'over:' + g.key, kind: 'fix', title: `${q(g.title)} жоспардан ұзақ созылады`, data: `${g.pairs} ретінде жоспар ${hm(g.plan)}, нақты ${hm(g.fact)} (${dec(g.over!)} есе)`, cause: 'Уақыты кем бағалануы не іс ортасында бөлінуі мүмкін', tip: `Келесі жолы ${hm(Math.ceil((g.fact / g.pairs) / 5) * 5)} жоспарлаңыз не істі екіге бөліңіз`, check: 'Келесі 3 ретінде айырмасы 25%-дан аз болуы керек', size: g.fact - g.plan });
    if (g.rated >= 3 && g.value! >= 4) put({ key: 'best:' + g.key, kind: 'keep', title: `${q(g.title)} жақсы нәтиже береді`, data: `${g.rated} рет бағаланды, орташа нәтиже ${dec(g.value!)}/5${g.mins !== null ? `, барлығы ${hm(g.mins)}` : ''}`, cause: 'Мақсатқа тікелей қызмет етуі мүмкін', tip: 'Жалғастырыңыз және аптаға алдын ала орын қалдырыңыз', check: 'Келесі кезеңде бағасы 4-тен түспеуі керек', size: g.value! * g.rated });
  }
  if (!gs.some((g) => g.rated >= 3)) missing.push('Қай әрекет ең көп не ең аз нәтиже береді: бір әрекет кемі 3 рет бағалануы керек');
  if (!gs.some((g) => g.pairs >= 3)) missing.push('Не жоспардан ұзақ созылады: бір әрекеттің жоспары мен нақты уақыты кемі 3 рет жазылуы керек');
  const dull = sum.list.filter((a) => classify(a)?.cls === 'none' && !seen.has(keyOf(a.title)) && a.mins !== null);
  if (dull.length >= 2) { const n = total(dull, (a) => a.mins); put({ key: 'dull', kind: 'loss', title: 'Сезілерлік пайдасы болмаған уақыт', data: `${dull.length} әрекет, ${hm(n)}: ${[...new Set(dull.map((a) => a.title))].slice(0, 3).join(', ')}`, cause: 'Нәтижесі алдын ала анықталмаған болуы мүмкін', tip: 'Бастамас бұрын «Бұл не береді?» деп бір сөйлеммен жазыңыз', check: 'Келесі кезеңде мұндай уақыт азаюы керек', size: n }); }
  if (sum.timed >= ENOUGH) {
    const share = ratio(sum.looseMins, sum.manualMins);
    if (sum.loose >= 3 && share !== null && share >= 30) put({ key: 'loose', kind: 'loss', title: 'Жоспардан тыс әрекеттер көп', data: `${sum.loose} әрекет, ${hm(sum.looseMins)}: қолмен жазылған уақыттың ${pct(share)}-ы`, cause: 'Күн жоспарында бос орын қалмауы не бөгеттер көп болуы мүмкін', tip: 'Жоспарға күн сайын 30–60 минут бос уақыт қойыңыз, ең жиі бөгетке бір ереже жазыңыз', check: 'Келесі аптада үлесі 30%-дан төмен түсуі керек', size: sum.looseMins });
  } else missing.push(`Уақыт неге кетеді: кемі ${ENOUGH} әрекеттің уақыты керек (қазір ${sum.timed})`);
  if (sum.weighed >= ENOUGH) {
    if (sum.impPct! < 50) { const top = [...sum.list.filter((a) => a.mins !== null && isImportant(a.w) === false).reduce((m, a) => m.set(a.cat, (m.get(a.cat) ?? 0) + a.mins!), new Map<string, number>())].sort((a, b) => b[1] - a[1])[0]; put({ key: 'minor', kind: 'fix', title: 'Уақыттың көбі маңызды емес іске кетеді', data: `Маңыздыға ${pct(sum.impPct)}, қосалқыға ${hm(sum.secMins!)}${top ? `. Ең көбі: ${catName(top[0])}, ${hm(top[1])}` : ''}`, cause: 'Күн ұсақ істен басталуы мүмкін', tip: 'Ертең бірінші сағатты бір маңызды іске беріңіз', check: 'Келесі аптада маңыздының үлесі 50%-дан асуы керек', size: sum.secMins! }); }
    const d = x.prev && x.prev.weighed >= ENOUGH ? points(sum.impPct, x.prev.impPct) : null;
    if (d !== null && d <= -10) put({ key: 'drop', kind: 'fix', title: 'Маңызды іске кететін уақыт азайды', data: `${pct(x.prev!.impPct)} → ${pct(sum.impPct)} (${dec(d)} пайыздық тармақ)`, cause: 'Жаңа міндет не жоспардан тыс іс қосылған болуы мүмкін', tip: 'Осы кезеңде қосылған бір қосалқы істі алып тастаңыз', check: 'Келесі кезеңде үлесі бұрынғы деңгейге қайтуы керек', size: 60 });
  } else missing.push(`Маңызды мен қосалқы істің үлесі: кемі ${ENOUGH} істің маңызы мен уақыты керек (қазір ${sum.weighed})`);
  const waste = sum.list.filter((a) => a.cost !== null && ['low', 'none'].includes(classify(a)?.cls ?? '')); if (waste.length) { const c = total(waste, (a) => a.cost); put({ key: 'cash', kind: 'loss', title: 'Нәтижесі аз әрекетке ақша кетті', data: `${Math.round(c).toLocaleString('ru-RU')} ₸: ${[...new Set(waste.map((a) => a.title))].slice(0, 3).join(', ')}`, cause: 'Шығын алдын ала бағаланбаған болуы мүмкін', tip: 'Келесі жолы төлемес бұрын бір күн күтіңіз', check: 'Келесі кезеңде мұндай шығын азаюы керек', size: 40 }); }
  for (const [topic, n] of rank(x.days, ['q3']).filter((r) => r[1] >= 3).slice(0, 2)) put({ key: 'reflect:' + topic, kind: 'loss', title: `Рефлексияда қайталанады: ${topic}`, data: `«Что я считаю неэффективным?» сұрағында ${n} күн жазылған`, cause: 'Себебі әлі талданбаған болуы мүмкін', tip: 'Kaizen сессиясында түп себебін тауып, бір ереже жазыңыз', check: 'Келесі кезеңде бұл тақырып азырақ күнде кездесуі керек', size: n * 15 });
  for (const [title, n] of x.fails.filter((r) => r[1] >= 3).slice(0, 2)) put({ key: 'habit:' + title, kind: 'loss', title: `Зиянды әдет қайталанды: ${title}`, data: `${n} күн орындалмады деп белгіленді`, cause: 'Оны бастататын белгі (жер, уақыт, көңіл күй) жойылмаған болуы мүмкін', tip: 'Әдет зерттеуінде сигналын анықтап, орнына басқа әрекет қойыңыз', check: 'Келесі кезеңде мұндай күн азаюы керек', size: n * 15 });
  for (const r of x.rows.filter((r) => r.state === 'stuck' && !r.ended).slice(0, 2)) put({ key: 'goal:' + r.id, kind: 'fix', title: `${q(r.title)} мақсаты орнында тұр`, data: `${r.last ? `Соңғы қадам ${shortDate(r.last)}` : 'Бірде-бір қадам жасалмаған'}, прогресі ${r.progress}%`, cause: 'Келесі қадамы тым үлкен не белгісіз болуы мүмкін', tip: 'Осы мақсатқа 15 минуттық бір іс қосып, нақты күнін қойыңыз', check: `${STILL} күн ішінде кемі бір қадам орындалуы керек`, size: 50 });
  for (const p of x.procs) { const e = effectOf(p); if (e.ready && e.save <= -10) put({ key: 'proc:' + p.id, kind: 'fix', title: `${q(p.title)}: өзгеріс көмектеспеді`, data: `Орташа уақыты ${hm(e.was)} → ${hm(e.now)}`, cause: 'Жаңа тәртіп әлі үйреншікті болмауы не артық қадам қосуы мүмкін', tip: 'Тағы 3 рет өлшеңіз; жақсармаса, ескі тәртіпке қайтыңыз', check: 'Орташа уақыты бастапқыдан аз болуы керек', size: 45 }); }
  return { list: out.sort((a, b) => b.size - a.size || a.key.localeCompare(b.key)), missing };
}
