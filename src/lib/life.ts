// Жеке аналитика: барлық модульдің көрсеткіші бір кезеңге. Ештеңе сақтамайды, тек бар жазбалардан есептейді.
// null = «Дерек жоқ» (жазба жоқ), 0 = жазба бар, бірақ нәтиже нөл.
import { KINDS, LEVELS, byTime, levelOf, nameOf, sum as sum_, type M as FM } from '../food/model';
import { PLAN as SELF } from '../self/content';
import { lifeSelf } from '../self/model';
import type { NCheck, NDay, NLog, NSess, Meal, Entry, Goal, Idea, Improve, Mark, Reflect, Resource, Session, Summary, Task, Track, Workout, Algorithm } from './types';
import { addDays, diffDays, longDate, shortDate } from './dates';
import { periodLabel, periodOf, shiftPeriod, type Unit } from './period';
import { balanceOf, sum, type A, type M } from './money';
import { parentOf } from './category';
import { stats, type Marks, type Status } from './track';
import { baseOf, clean, show, unitOf } from './amount';
import { byPart, partKind, partsSum, partsText, readParts, skillName, type Part } from './parts';
import { ANALYSIS, DECISIONS, KQ, dayFor, heldStats, isSolved, notesOf, workedOn, type P } from '../kaizen/model';
import { DKEYS, entries as sessionsOf } from '../kaizen/results';
import { answers, periodStats, rank, PROBLEMS, QUESTIONS, type Day } from '../reflect/stats';
import { spentOf, PLAN as ENGLISH } from './english';
import { FROM_HABIT, reps, best } from './pullup';

export type LifeUnit = 'd' | Exclude<Unit, 'c'>;
export interface Span { unit: LifeUnit; from: string; to: string }
export const UNITS: [LifeUnit, string][] = [['d', 'Бүгін'], ['w', 'Апталық'], ['m', 'Айлық'], ['q', 'Тоқсандық'], ['y', 'Жылдық']];
export const lifeSpan = (unit: LifeUnit, date: string): Span => (unit === 'd' ? { unit, from: date, to: date } : { ...periodOf(unit, date), unit });
export const shiftSpan = (s: Span, n: number): Span => (s.unit === 'd' ? lifeSpan('d', addDays(s.from, n)) : { ...shiftPeriod({ unit: s.unit, from: s.from, to: s.to }, n), unit: s.unit });
export const lifeLabel = (s: Span) => (s.unit === 'd' ? longDate(s.from) : periodLabel({ unit: s.unit, from: s.from, to: s.to }));
const BEFORE: Record<LifeUnit, string> = { d: 'алдыңғы күн', w: 'өткен апта', m: 'өткен ай', q: 'өткен тоқсан', y: 'өткен жыл' };

// Аяқталмаған кезең өткеннің дәл сондай күн санымен салыстырылады, әйтпесе «төмендеді» деген жалған белгі шығады
export function pair(span: Span, today: string) {
  const prev = shiftSpan(span, -1), partial = span.from <= today && today < span.to;
  const end = today < span.to ? today : span.to;
  const cut = partial ? addDays(prev.from, diffDays(span.from, today)) : prev.to;
  return { now: [span.from, end] as [string, string], before: [prev.from, cut < prev.to ? cut : prev.to] as [string, string], partial,
    name: BEFORE[span.unit] };
}

type Id<T> = T & { id: string };
export interface LifeData {
  money: M[]; accounts: A[]; tracks: Id<Track>[]; marks: Mark[]; sessions: Id<Session>[]; opt: Id<Improve>[]; ideas: Id<Idea>[]; problems: P[]; resources: Id<Resource>[]; algorithms: Id<Algorithm>[];
  entries: Entry[]; fixes: Map<string, string>; workouts: Id<Workout>[]; goals: Id<Goal>[]; tasks: Id<Task>[]; days: Day[]; reflects: Reflect[]; summaries: Id<Summary>[]; meals?: Meal[]; self?: { days: NDay[]; logs: NLog[]; sess: NSess[]; checks: NCheck[] };
}

// Әдеттің қай бөлімге жататыны атауынан танылады; экранда қай әдеттер саналғаны жазылып тұрады
const KIND = {
  sport: /турник|спорт|жүгір|(^|[^а-яё])бег|дорожк|трениров|жатты[ғг]у|плав|жүзу|бассейн|присед|отжим|упражнен|прогулк|жаяу|зарядк|қадам|шагов/i,
  english: /ағылшын|английск|english/i,
  read: /кітап|книг|чтени|читат|reading/i,
  food: /тамақ|питани|(^|[^а-яё])еда|диет|калори|тәтті|сладк|қант|сахар|кола|фастфуд|фаст-фуд/i,
  other: /домбыр|курс|навык|программир|жаңа сөз|тіл үйрен/i,
} as const;
export type HabitKind = keyof typeof KIND;
export const SPHERES: [string, string][] = [['', 'Атауынан танылсын'], ['sport', 'Спорт'], ['english', 'Ағылшын'], ['read', 'Кітап оқу'], ['food', 'Тамақтану'], ['other', 'Басқа даму'], ['none', 'Бұлардың ешқайсысы']];
export const kindOf = (title: string, sphere = ''): HabitKind | null => (sphere === 'none' ? null : sphere in KIND ? (sphere as HabitKind) : (Object.keys(KIND) as HabitKind[]).find((k) => KIND[k].test(title)) ?? null);
// «Чтение 30 минут в день» → 30
export const minutesIn = (title: string) => Number(title.match(/(\d{1,3})\s*(?:мин|min)/i)?.[1] ?? 0);

// unit/total: шын жазылған сан; blank: орындалған, бірақ саны жазылмаған күн (атауындағы сан шын нәтиже ретінде көрсетілмейді)
export interface HabitRow { id: string; title: string; done: number; skip: number; fail: number; pct: number | null; unit: string; base: number; total: number | null; blank: number; detail: string; sphere?: string }
const some = (n: number, has: boolean) => (has ? n : null);
const total = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);

// бір рет дайындалатын бөлік: кезең ауысқанда қайта есептелмейді
export function prepareLife(d: LifeData) {
  const marks = new Map<string, Marks>();
  for (const m of d.marks) { if (!marks.has(m.habit)) marks.set(m.habit, new Map()); marks.get(m.habit)!.set(m.date, m.status as Status); }
  const amounts = new Map(d.marks.filter((m) => m.status === 'done' && clean(m.amount) > 0).map((m) => [m.habit + '|' + m.date, clean(m.amount)]));
  const parts = new Map(d.marks.filter((m) => m.status === 'done' && m.parts).map((m) => [m.habit + '|' + m.date, readParts(m.parts)]));
  const goal = new Map(d.goals.map((g) => [g.id, g]));
  const english = (t: Task) => { if (t.skill) return true; let g = t.goalId ? goal.get(t.goalId) : undefined; for (let i = 0; g && i < 6; i++) { if (g.plan?.startsWith(ENGLISH) || KIND.english.test(g.title)) return true; g = g.parentId ? goal.get(g.parentId) : undefined; } return KIND.english.test(t.title); };
  const learning = (t: Task) => { let g = t.goalId ? goal.get(t.goalId) : undefined; for (let i = 0; g && i < 6; i++) { if (/білім|даму|развити|обучен|оқу/i.test(g.category)) return true; g = g.parentId ? goal.get(g.parentId) : undefined; } return false; };
  const done = d.tasks.filter((t) => t.done && (t.doneAt || t.due)).map((t) => { const en = english(t), read = !en && KIND.read.test(t.title); return { date: t.doneAt || t.due, title: t.title, minutes: spentOf(t), en, read, learn: !en && !read && learning(t) }; });
  const kaizen = sessionsOf(d);
  // күн -> сол күннің барлық жазбасы
  const byDate = new Map<string, DayAll>();
  const on = (date: string) => { let x = byDate.get(date); if (!x) byDate.set(date, x = { date, income: 0, expense: 0, ops: [], fix: '', answers: [], habits: [], kaizen: [], problems: [], tasks: [], workouts: [], meals: [], self: [] }); return x; };
  for (const t of d.money) if (t.type !== 'transfer') { const x = on(t.date); x.ops.push(t); x[t.type] = Math.round((x[t.type] + t.amount) * 100) / 100; }
  for (const [date, text] of d.fixes) if (text.trim()) on(date).fix = text.trim();
  for (const r of d.days) on(r.date).answers = QUESTIONS.filter(([q]) => r.fields[q]?.trim()).map(([q, title]) => ({ title, text: r.fields[q].trim() }));
  for (const h of [...d.tracks].sort((a, b) => a.order - b.order)) for (const [date, status] of marks.get(h.id) ?? []) on(date).habits.push({ title: h.title, status, amount: status === 'done' && unitOf(h) && amounts.has(h.id + '|' + date) ? `${show(amounts.get(h.id + '|' + date)!)} ${unitOf(h)}${parts.has(h.id + '|' + date) ? ` (${partsText(partKind(h), parts.get(h.id + '|' + date)!)})` : ''}` : '' });
  for (const e of kaizen) on(e.date).kaizen.push({ title: e.d.title, text: e.d.summary, minutes: e.finished ? e.minutes : 0 });
  for (const p of d.problems) if (!kaizen.some((e) => e.date === p.date && e.dir === 'problem')) on(p.date).problems.push(p.title);
  for (const t of done) on(t.date).tasks.push(t.title);
  for (const w of d.workouts) if (!w.id.startsWith(FROM_HABIT)) on(w.date).workouts.push(`${w.band ? 'резинкамен ' : ''}${w.sets}`);
  for (const m of [...(d.meals ?? [])].sort(byTime)) { const l = levelOf(m); on(m.date).meals.push([m.time, m.food || nameOf(KINDS, m.kind), m.hunger && `аштық ${m.hunger}`, m.full && `тоқтық ${m.full}`, l && nameOf(LEVELS.map((x) => [x[0], x[1]]), l.level).toLowerCase()].filter(Boolean).join(' · ')); }
  for (const x of d.self?.days ?? []) if (x.doneAt) { const t = Date.parse(x.doneAt); if (!Number.isNaN(t)) on(new Date(t + 5 * 3600000).toISOString().slice(0, 10)).self.push(`${x.n}-күн аяқталды: ${SELF[x.n - 1].title}`); }
  for (const x of d.self?.sess ?? []) on(x.date).self.push(`Медитация: ${x.title}, ${x.minutes} мин`);
  for (const x of [...(d.self?.logs ?? [])].sort((a, b) => a.time.localeCompare(b.time))) on(x.date).self.push([x.time, x.emotion || 'Меняю!', x.fields.auto?.trim(), x.took && (x.took === 'new' ? 'жаңаша' : 'ескіше')].filter(Boolean).join(' · '));
  return { ...d, byHabit: marks, amounts, parts, done, kaizen, byDate };
}
export interface DayAll { date: string; income: number; expense: number; ops: M[]; fix: string; answers: { title: string; text: string }[]; habits: { title: string; status: Status; amount: string }[]; kaizen: { title: string; text: string; minutes: number }[]; problems: string[]; meals: string[]; self: string[]; tasks: string[]; workouts: string[] }
export const daysIn = (d: Ready, from: string, to: string) => [...d.byDate.values()].filter((x) => x.date >= from && x.date <= to).sort((a, b) => b.date.localeCompare(a.date));
export type Ready = ReturnType<typeof prepareLife>;

export interface Topic { date: string; text: string; parts?: { label: string; text: string }[] }
export function collect(d: Ready, from: string, to: string) {
  const at = <T extends { date: string }>(l: T[]) => l.filter((x) => x.date >= from && x.date <= to);

  // ҚАРЖЫ
  const rows = at(d.money), inc = rows.filter((t) => t.type === 'income'), out = rows.filter((t) => t.type === 'expense');
  const income = some(sum(inc), inc.length > 0), expense = some(sum(out), out.length > 0);
  const split = (l: M[]) => { const m = new Map<string, M[]>(); l.forEach((t) => { const k = parentOf(t.category), x = m.get(k); if (x) x.push(t); else m.set(k, [t]); }); return [...m].map(([k, v]) => [k, sum(v)] as [string, number]).sort((a, b) => b[1] - a[1]); };
  const deposits = d.accounts.filter((a) => (a.kind === 'deposit' || a.kind === 'saving') && a.balanceDate);
  const saved = (date: string) => Math.round(deposits.reduce((a, x) => a + (balanceOf(x, d.money, date) ?? 0), 0) * 100) / 100;
  // депозит туралы алғашқы дерек: одан бұрынғы күнге қалдық ойдан шығарылмайды
  const known = deposits.map((a) => d.money.reduce((m, t) => ((t.account === a.id || t.toAccount === a.id) && t.date < m ? t.date : m), a.balanceDate)).sort().pop() ?? '';
  const deposit = deposits.length && known <= to ? saved(to) : null;
  const money = { income, expense, net: income === null && expense === null ? null : (Math.round((income ?? 0) * 100) - Math.round((expense ?? 0) * 100)) / 100,
    cats: split(out), sources: split(inc),
    deposit, depositDiff: deposit !== null && known < from ? Math.round((deposit - saved(addDays(from, -1))) * 100) / 100 : null };

  // ӘДЕТТЕР
  const partsIn = (h: Id<Track>): Part[] => [...d.byHabit.get(h.id) ?? []].filter(([x]) => x >= from && x <= to).flatMap(([x]) => d.parts.get(h.id + '|' + x) ?? []);
  const counted = (h: Id<Track>) => {
    const unit = unitOf(h); let n = 0, got = 0, blank = 0; if (!unit) return { unit, base: 0, total: null, blank, detail: '' };
    for (const [date, s] of d.byHabit.get(h.id) ?? []) if (s === 'done' && date >= from && date <= to) { const v = d.amounts.get(h.id + '|' + date); if (v) { n += v; got++; } else blank++; }
    return { unit, base: baseOf(h), total: got ? Math.round(n * 100) / 100 : null, blank, detail: partsSum(partKind(h), partsIn(h)) };
  };
  const list: HabitRow[] = d.tracks.map((h) => ({ id: h.id, title: h.title, sphere: h.sphere, ...stats(d.byHabit.get(h.id) ?? new Map(), from, to), ...counted(h) })).filter((r) => r.pct !== null).sort((a, b) => b.pct! - a.pct! || a.title.localeCompare(b.title));
  const add = (k: 'done' | 'skip' | 'fail') => some(list.reduce((a, r) => a + r[k], 0), list.length > 0);
  const hd = add('done'), hs = add('skip'), hf = add('fail');
  const habits = { done: hd, skip: hs, fail: hf, pct: hd === null ? null : Math.round((hd / (hd + hs! + hf!)) * 100), list };

  // күн -> минут; бір күннің уақыты екі жерден екі рет қосылмайды (үлкені алынады)
  const mine = (k: HabitKind) => d.tracks.filter((h) => kindOf(h.title, h.sphere) === k);
  const daysOf = (k: HabitKind) => {
    const m = new Map<string, number>(); let marked = false;
    for (const h of mine(k)) for (const [date, s] of d.byHabit.get(h.id) ?? []) if (date >= from && date <= to) { marked = true; if (s === 'done') m.set(date, (m.get(date) ?? 0) + (unitOf(h) === 'мин' ? d.amounts.get(h.id + '|' + date) || baseOf(h) : minutesIn(h.title))); }
    return { m, marked, names: mine(k).filter((h) => !h.archived).map((h) => h.title) };
  };
  const merge = (m: Map<string, number>, tasks: { date: string; minutes: number }[]) => {
    const t = new Map<string, number>(); tasks.forEach((x) => t.set(x.date, (t.get(x.date) ?? 0) + x.minutes));
    for (const [date, n] of t) m.set(date, Math.max(m.get(date) ?? 0, n));
    return m;
  };

  // КАЙДЗЕН
  const held = heldStats(d.sessions, d.opt, from, to, to), kz = at(d.kaizen);
  // проблема құрылған күні де, кейін онымен жұмыс істелген күні де есепке кіреді
  const inside = (x: string) => x >= from && x <= to;
  const seen = d.problems.filter((p) => inside(p.date) || Object.keys(p.log ?? {}).some(inside)), born = seen.filter((p) => inside(p.date)).length;
  const closed = seen.filter((p) => isSolved(p) && inside(dayFor(p, 's', () => true)));
  const lastDay = (p: P) => [p.date, ...Object.keys(p.log ?? {})].filter(inside).sort().pop()!;
  const named = (l: P[]) => l.map((p) => ({ date: lastDay(p), text: p.title })).sort((a, b) => b.date.localeCompare(a.date));
  // Кайдзенде қаралған тақырыптың бәрі: проблемалар, оптимизация және проблемасы жазылмаған талдау
  const BLANK = ['Оптимизация сессиясы', 'Проблеманы шешу сессиясы'];
  // мәтін ешқайда қысқартылмайды: әр тақырыптың барлық жазылғаны parts ішінде
  const filled = (l: [string, string | undefined][]) => l.filter(([, t]) => t?.trim()).map(([label, t]) => ({ label, text: t!.trim() }));
  const answersOf = (e: (typeof kz)[number]) => filled(KQ.map(([k, l]) => [l, d.sessions.find((s) => s.id === e.id)?.fields[k]]));
  const better = kz.filter((e) => e.dir !== 'problem' && !BLANK.includes(e.d.title)), talks = kz.filter((e) => e.dir === 'problem' && (answersOf(e).length > 0 || (e.d.title !== e.auto.title && !BLANK.includes(e.d.title))));
  // проблемасы бар сессияның талдауы тізімде көрінеді, бірақ бөлек тақырып болып саналмайды
  const talk = talks.filter((e) => !seen.some((p) => workedOn(p, e.date)));
  const topics: Topic[] = [
    ...seen.map((p) => ({ date: lastDay(p), text: 'Проблема: ' + p.title, parts: filled([...notesOf(p).filter((n) => inside(n.date)).reverse().map((n): [string, string] => [`${shortDate(n.date)}, не істедім`, [n.day, n.next && `Келесі қадам: ${n.next}`].filter(Boolean).join('\n')]), ...[...ANALYSIS, ...DECISIONS].map(([k, l]): [string, string] => [l, String(p[k])]), ['Немен бітті', p.outcome]]) })),
    ...better.map((e) => { const o = d.opt.find((x) => x.id === e.id); return { date: e.date, text: 'Оптимизация: ' + (e.d.title === e.auto.title && o?.title.trim() ? o.title.trim() : e.d.title), parts: filled(DKEYS.slice(2).map(([k, l]) => [l, e.d[k]])) }; }),
    ...talks.map((e) => ({ date: e.date, text: 'Талдау' + (e.d.title !== e.auto.title ? ': ' + e.d.title : ''), parts: answersOf(e) })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  // әр проблеманың шешімі бөлек саналады; сессия қорытындысы қолмен өзгертілсе, сол мәтін алынады
  const own = kz.filter((e) => e.d.decision && (e.dir !== 'problem' || e.d.decision !== e.auto.decision)), ownDays = new Set(own.filter((e) => e.dir === 'problem').map((e) => e.date));
  const decisions = own.map((e) => ({ date: e.date, text: e.d.decision }));
  const alone = seen.filter((p) => p.solution.trim()).map((p) => ({ date: dayFor(p, 'd', () => true), text: `${p.title}: ${p.solution.trim()}` })).filter((x) => inside(x.date) && !ownDays.has(x.date));
  const insights = [...at(d.resources).filter((r) => r.type === 'insight').map((r) => ({ date: r.date, text: r.title || r.text })), ...at(d.entries).filter((e) => e.type === 'Инсайт' && e.text.trim()).map((e) => ({ date: e.date, text: e.text.trim() }))].filter((x) => x.text.trim());
  const fixes = [...d.fixes].filter(([date, t]) => date >= from && date <= to && t.trim()).length;
  const kaizen = { minutes: some(held.minutes, held.count > 0), sessions: some(held.count, held.count > 0), fixes: some(fixes, fixes > 0),
    problems: some(seen.length, seen.length > 0), born, solved: some(closed.length, seen.length > 0), topics, topicCount: some(seen.length + better.length + talk.length, seen.length + better.length + talk.length > 0), better: better.length, talk: talk.length, decisions: [...decisions, ...alone].sort((a, b) => b.date.localeCompare(a.date)), insights, open: named(seen.filter((p) => !isSolved(p))) };

  // ДЕНСАУЛЫҚ
  const w = at(d.workouts), sport = daysOf('sport'), food = daysOf('food');
  w.forEach((x) => { if (!sport.m.has(x.date)) sport.m.set(x.date, 0); });
  const clean = w.filter((x) => !x.band && reps(x).length), band = w.filter((x) => x.band && reps(x).length);
  const health = { sportDays: some(sport.m.size, sport.marked || w.length > 0), sportNames: sport.names, sportList: list.filter((h) => kindOf(h.title, h.sphere) === 'sport'), workouts: some(new Set(w.map((x) => x.date)).size, w.length > 0),
    pull: clean.length ? best(clean, false) : null, pullBand: band.length ? best(band, true) : null, food: some(food.m.size, food.marked), foodNames: food.names };

  // ТАМАҚТАНУ: күнделіктегі есеппен бірдей функция
  const eat = sum_((d.meals ?? []) as FM[], from, to);
  const meals = { count: some(eat.total, eat.total > 0), good: some(eat.good, eat.rated > 0), extra: some(eat.extra, eat.rated > 0), extraPct: eat.rated >= 5 ? Math.round((eat.extra / eat.rated) * 100) : null, emotional: some(eat.emotional, eat.reasons > 0) };

  // ДАМУ
  const tasks = at(d.done), en = daysOf('english'), read = daysOf('read'), other = daysOf('other');
  const enT = tasks.filter((t) => t.en), readT = tasks.filter((t) => t.read), learn = tasks.filter((t) => t.learn);
  merge(en.m, enT); merge(read.m, readT);
  const minutes = (m: Map<string, number>) => { const n = total(m); return n || null; };
  const enSkills = [...byPart(mine('english').filter((h) => partKind(h) === 'en').flatMap(partsIn))].map(([k, x]): [string, number] => [skillName(k), x.n]).sort((a, b) => b[1] - a[1]);
  const growth = { enSkills, enDays: some(en.m.size, en.marked || enT.length > 0), enMinutes: minutes(en.m), readDays: some(read.m.size, read.marked || readT.length > 0), readMinutes: minutes(read.m),
    other: some(other.m.size, other.marked), otherNames: other.names, enNames: en.names, readNames: read.names, learn: some(learn.length, learn.length > 0), learnList: learn.map((t) => ({ date: t.date, text: t.title })) };

  // РЕФЛЕКСИЯ
  const days = at(d.days), ref = periodStats(d.days, from, to, to);
  const saidIn = d.summaries.filter((s) => { const [, p, kind, start] = s.id.split(':'); return p === 'ref' && kind === 'week' && s.text.trim() && start >= addDays(from, -6) && start <= to && addDays(start, 6) >= from; });
  const reflect = { days: some(days.length, days.length > 0), pct: days.length ? ref.pct : null, closed: some(days.filter((x) => x.done).length, days.length > 0),
    weeks: some(saidIn.length, saidIn.length > 0), weekList: saidIn.map((s) => ({ date: s.id.split(':')[3], text: s.text.trim() })).sort((a, b) => b.date.localeCompare(a.date)),
    topics: rank(days, PROBLEMS).filter(([, n]) => n > 1), lessons: answers(days, 'q6').reverse(), daily: answers(days, 'q7').reverse() };

  const s0 = d.self ?? { days: [], logs: [], sess: [], checks: [] }, me = lifeSelf(s0.days, s0.logs, s0.sess, s0.checks, from, to), self = { days: some(me.days, me.any), meds: some(me.meds, me.any), minutes: some(me.minutes, me.any), logs: some(me.logs, me.any), fresh: some(me.fresh, me.fresh + me.old > 0), old: some(me.old, me.fresh + me.old > 0) };
  return { self, meals, money, habits, kaizen, health, growth, reflect, tasks: some(tasks.length, tasks.length > 0) };
}
export type Life = ReturnType<typeof collect>;

// Өзгеріс: нақты сан және пайыз. Екі жақтың бірінде дерек жоқ болса, салыстырылмайды.
export function delta(now: number | null, before: number | null) {
  if (now === null || before === null) return null;
  const diff = Math.round((now - before) * 100) / 100;
  return { diff, pct: before ? Math.round((diff / Math.abs(before)) * 100) : null };
}

// Қорытынды: тек есептелген сандардан, ойдан ештеңе қосылмайды
export function verdict(now: Life, before: Life) {
  const good: string[] = [], bad: string[] = [], watch: string[] = [], empty: string[] = [];
  const rows: [string, number | null, number | null, 1 | -1, string][] = [
    ['Таза қалдық', now.money.net, before.money.net, 1, ''], ['Шығыс', now.money.expense, before.money.expense, -1, ''], ['Депозит', now.money.deposit, before.money.deposit, 1, ''],
    ['Әдеттердің орындалуы', now.habits.pct, before.habits.pct, 1, '%'], ['Кайдзен уақыты', now.kaizen.minutes, before.kaizen.minutes, 1, ''],
    ['Артық тоқтық үлесі', now.meals.extraPct, before.meals.extraPct, -1, '%'], ['Спорт күндері', now.health.sportDays, before.health.sportDays, 1, ''], ['Ағылшын уақыты', now.growth.enMinutes, before.growth.enMinutes, 1, ''], ['Кітап оқу', now.growth.readDays, before.growth.readDays, 1, ''],
    ['Рефлексия күндері', now.reflect.days, before.reflect.days, 1, ''], ['Орындалған істер', now.tasks, before.tasks, 1, ''],
  ];
  for (const [name, a, b, sign, unit] of rows) {
    const x = delta(a, b); if (!x || !x.diff) continue;
    const text = unit === '%' ? `${name}: ${b}% → ${a}%` : `${name}: ${x.diff > 0 ? '+' : '−'}${x.pct === null ? Math.abs(x.diff) : `${Math.abs(x.pct)}%`}`;
    (x.diff * sign > 0 ? good : bad).push(text);
  }
  const weak = [...now.habits.list].filter((h) => h.pct! < 50).sort((a, b) => a.pct! - b.pct!).slice(0, 3);
  if (weak.length) watch.push(`Ең аз орындалған әдеттер: ${weak.map((h) => `${h.title} (${h.pct}%)`).join(', ')}`);
  const top = now.money.cats[0];
  if (top && now.money.expense) watch.push(`Ең көп шығын: ${top[0]}, барлық шығыстың ${Math.round((top[1] / now.money.expense) * 100)}%-ы`);
  if (now.kaizen.open.length) watch.push(`Шешілмеген проблема: ${now.kaizen.open.length}`);
  if (now.reflect.topics.length) watch.push(`Рефлексияда жиі қайталанғаны: ${now.reflect.topics.slice(0, 3).map(([t, n]) => `${t} (${n} күн)`).join(', ')}`);
  const has: [string, boolean][] = [['Қаржы', now.money.net !== null], ['Әдеттер', now.habits.pct !== null], ['Кайдзен', now.kaizen.minutes !== null || now.kaizen.problems !== null], ['Спорт', now.health.sportDays !== null], ['Даму', now.growth.enDays !== null || now.growth.readDays !== null], ['Рефлексия', now.reflect.days !== null]];
  has.forEach(([n, ok]) => { if (!ok) empty.push(n); });
  return { good, bad, watch, empty };
}
