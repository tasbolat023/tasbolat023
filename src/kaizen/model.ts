import { rank } from '../components/Priority';
// Kaizen Hour: сұрақтар, статистика, қайталанған проблеманы тану. Бәрі тек сақталған деректерден есептеледі.
import { diffDays, isDate, longDate, shortDate } from '../lib/dates';
import { fold, detect } from '../reflect/themes';
import { periodStats } from '../reflect/stats';
import type { Problem, Resource, Session, Algorithm, Improve, Idea, Task } from '../lib/types';

export const KQ: [string, string][] = [
  ['k1', 'Кеше қандай маңызды оқиғалар болды?'], ['k2', 'Қай жерде уақытымды жоғалттым?'], ['k3', 'Қай жерде энергиямды босқа жұмсадым?'],
  ['k4', 'Не мені мазалады немесе ренжітті?'], ['k5', 'Қандай жағдай мені қанағаттандырмады?'], ['k6', 'Қандай қателік жібердім?'], ['k7', 'Не жақсы нәтиже берді?'],
];
export const ANALYSIS: [keyof Problem, string][] = [['what', 'Не болды?'], ['why', 'Неліктен болды?'], ['root', 'Негізгі себебі'], ['effect', 'Оның маған әсері']];
export const DECISIONS: [keyof Problem, string][] = [
  ['solution', 'Бұл жағдайды қалай шешуге болады?'], ['prevent', 'Қайталанбауы үшін не істеу керек?'], ['ifAgain', 'Қайта кездессе, қалай әрекет етемін?'],
  ['precaution', 'Алдын ала қандай шара қолдануға болады?'], ['stop', 'Қандай әрекетті тоқтатуым керек?'],
];
export const CHANCE: [string, string][] = [['', 'Белгісіз'], ['low', 'Төмен'], ['mid', 'Орташа'], ['high', 'Жоғары']];
export const CATS = ['Денсаулық', 'Жұмыс', 'Қаржы', 'Тәртіп', 'Уақыт', 'Адамдармен қарым-қатынас', 'Өзін-өзі дамыту', 'Басқа'];
export const PSTATUS: [string, string][] = [['new', 'Жаңа'], ['analysis', 'Талдауда'], ['decided', 'Шешім қабылданды'], ['algorithm', 'Алгоритм жасалды'], ['solved', 'Шешілді'], ['repeated', 'Қайталанды']];
export const RTYPES: [string, string][] = [['rule', 'Ереже'], ['habit', 'Әдет'], ['standard', 'Стандарт'], ['checklist', 'Чек-лист'], ['decision', 'Шешім'], ['insight', 'Сабақ / инсайт'], ['knowledge', 'Білім']];
export const label = (list: [string, string][], v: string) => list.find((x) => x[0] === v)?.[1] ?? v;

const CAT_OF: Record<string, string> = { Денсаулық: 'Денсаулық', Энергия: 'Денсаулық', 'Ұйқы жетіспеу': 'Денсаулық', 'Жұмыс және мансап': 'Жұмыс', Қаржы: 'Қаржы', 'Тәртіп және дисциплина': 'Тәртіп', Әдеттер: 'Тәртіп', 'Уақытты басқару': 'Уақыт', 'Істі кейінге қалдыру': 'Уақыт', 'Телефонға уақыт кету': 'Уақыт', 'Қарым-қатынас': 'Адамдармен қарым-қатынас', Отбасы: 'Адамдармен қарым-қатынас', 'Жеке даму': 'Өзін-өзі дамыту' };
// шешілгендері соңында; қалғаны маңыздылығы бойынша, одан кейін жаңасынан ескісіне
export const byPriority = (a: Problem, b: Problem) => Number(a.status === 'solved') - Number(b.status === 'solved') || rank(a.priority) - rank(b.priority) || b.date.localeCompare(a.date);
export const guessCategory = (text: string) => detect(text).map((f) => CAT_OF[f.topic]).find(Boolean) ?? 'Басқа';

const STOP = new Set(['таги', 'кеин', 'ушин', 'жане', 'болды', 'еди']);
// қазақша жалғаулар соңында тұрады, сондықтан сөздің басы салыстырылады
const words = (s: string) => new Set(fold(s).split(/[^a-zа-я0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.slice(0, Math.max(3, Math.min(5, w.length - 2)))));
export function similar(title: string, other: string) {
  const a = words(title), b = words(other);
  if (!a.size || !b.size) return false;
  const same = [...a].filter((w) => b.has(w)).length;
  return same / Math.min(a.size, b.size) >= 0.6 && (same >= 2 || Math.max(a.size, b.size) === 1);
}
export type P = Problem & { id: string };
// алғашқы жазба: байланыс тізбегінің басы
export function rootId(p: P, byId: Map<string, P>) { let cur = p; const seen = new Set<string>(); while (cur.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) { seen.add(cur.id); cur = byId.get(cur.parentId)!; } return cur.id; }
export function groups(all: P[]) {
  const byId = new Map(all.map((p) => [p.id, p])), g = new Map<string, P[]>();
  for (const p of [...all].sort((a, b) => a.date.localeCompare(b.date))) { const r = rootId(p, byId); g.set(r, [...(g.get(r) ?? []), p]); }
  return [...g.values()];
}
export const isSolved = (p: Problem) => p.status === 'solved';
export function problemStats(all: P[], from: string, to: string) {
  const mine = all.filter((p) => p.date >= from && p.date <= to);
  const g = groups(all), repeated = g.filter((list) => list.length > 1 && list.slice(1).some((p) => p.date >= from && p.date <= to));
  const byCat = (l: P[]) => CATS.map((c) => [c, l.filter((p) => p.category === c).length] as [string, number]).filter((r) => r[1]).sort((a, b) => b[1] - a[1]);
  return { mine, solved: mine.filter(isSolved), open: mine.filter((p) => !isSolved(p)), withSolution: mine.filter((p) => p.solution.trim()), repeated, byCat: byCat(mine), solvedByCat: byCat(mine.filter(isSolved)),
    // бір рет шешіліп, кейін қайта тіркелмегендер
    gone: g.filter((list) => isSolved(list[list.length - 1]) && list[list.length - 1].date >= from && list[list.length - 1].date <= to).map((list) => list[list.length - 1]) };
}
export type S = Session & { id: string };
export function sessionStats(all: S[], from: string, to: string, today: string) {
  const done = all.filter((s) => s.status === 'done');
  const st = periodStats(done.map((s) => ({ date: s.date })), from, to, today);
  const minutes = done.filter((s) => s.date >= from && s.date <= to && s.date <= today).reduce((a, s) => a + s.minutes, 0);
  return { planned: st.elapsed, total: st.total, done: st.has, missed: st.elapsed - st.has, pct: st.pct, minutes, avg: st.has ? Math.round(minutes / st.has) : 0 };
}
// Проблемамен қай күні жұмыс істелгені (log): a — талдау, d — шешім, s — шешілді. Ескі проблема да бүгінгі сессияға есептеледі.
export const logOf = (p: Problem, date: string) => (typeof p.log?.[date] === 'string' ? p.log[date] : '');
export const addLog = (p: Problem, date: string, flags: string) => ({ ...(p.log ?? {}), [date]: [...new Set(logOf(p, date) + 'a' + flags)].sort().join('') });
export const workedOn = (p: Problem, date: string) => p.date === date || !!logOf(p, date);
export const decidedOn = (p: Problem, date: string) => DECISIONS.some(([k]) => String(p[k]).trim()) && (logOf(p, date).includes('d') || (p.date === date && !!p.solution.trim()));
// шешім мен нәтиже бір-ақ сессияға жазылады, екі рет саналмайды: соңғы жұмыс күні, ондай сессия болмаса құрылған күні
export const dayFor = (p: Problem, flag: string, has: (date: string) => boolean) => Object.keys(p.log ?? {}).filter((d) => logOf(p, d).includes(flag) && has(d)).sort().pop() ?? p.date;
// ── негізгі проблема ── біреу ғана; нүкте қойылғанша (шешілді) келесі күндерге өзі көшеді
export const focusOf = (all: P[]) => all.filter((p) => (p.focus ?? 0) > 0 && !isSolved(p)).sort((a, b) => b.focus! - a.focus! || a.id.localeCompare(b.id))[0] as P | undefined;
export const focusOn = (p: P, date: string) => !p.from || p.from <= date;
const str = (o: Record<string, string> | undefined, d: string) => (typeof o?.[d] === 'string' ? o[d].trim() : '');
export const notesOf = (p: Problem) => [...new Set([...Object.keys(p.days ?? {}), ...Object.keys(p.nexts ?? {})])].filter(isDate).map((date) => ({ date, day: str(p.days, date), next: str(p.nexts, date) })).filter((n) => n.day || n.next).sort((a, b) => b.date.localeCompare(a.date));
export const nextStep = (p: Problem, date: string) => { const n = notesOf(p).find((x) => x.date < date); return n?.next ? { date: n.date, text: n.next } : null; };
export const dayNo = (p: Problem, date: string) => (p.from && p.from <= date ? diffDays(p.from, date) + 1 : 1);
export const workDays = (p: Problem) => new Set([...notesOf(p).map((n) => n.date), ...Object.keys(p.log ?? {}).filter((d) => logOf(p, d) && (!p.from || d >= p.from))]).size;
export function startFocus(all: P[], id: string, date: string, at: number): [string, Partial<P>][] {
  const p = all.find((x) => x.id === id); if (!p) return [];
  return [...all.filter((x) => x.id !== id && (x.focus ?? 0) > 0).map((x) => [x.id, { focus: 0 }] as [string, Partial<P>]), [id, { focus: at, from: p.from && p.from <= date ? p.from : date, ...(p.status === 'new' && { status: 'analysis' }) }]];
}
export const madeOn = (a: Algorithm, date: string) => (a.sessionDate || a.date) === date;
export const answered = (s: Session) => KQ.filter(([k]) => s.fields[k]?.trim()).length;
export function dayCounts(date: string, s: Session, problems: P[], algorithms: Algorithm[], resources: Resource[]) {
  const mine = problems.filter((p) => workedOn(p, date)), res = resources.filter((r) => r.date === date);
  return { answers: answered(s), problems: mine.length, decisions: mine.filter((p) => decidedOn(p, date)).length, algorithms: algorithms.filter((a) => madeOn(a, date)).length,
    rules: res.filter((r) => r.type !== 'insight').length, insights: res.filter((r) => r.type === 'insight').length };
}
export function daySummary(date: string, s: Session, problems: P[], algorithms: Algorithm[], resources: Resource[]) {
  const c = dayCounts(date, s, problems, algorithms, resources), mine = problems.filter((p) => workedOn(p, date));
  const top = CATS.map((k) => [k, mine.filter((p) => p.category === k).length] as [string, number]).filter((r) => r[1]).sort((a, b) => b[1] - a[1])[0];
  return [c.answers ? `Талдауда ${c.answers} сұраққа жауап берілді.` : '', `Бұл сессияда ${c.problems} проблема қаралды, ${c.decisions} проблемаға шешім қабылданды.`, `Жаңа алгоритм: ${c.algorithms}, ереже: ${c.rules}, инсайт: ${c.insights}.`,
    top ? `Негізгі бағыт: ${top[0]} (${top[1]}).` : '', mine.length ? `Проблемалар: ${mine.map((p) => p.title).join('; ')}.` : ''].filter(Boolean).join(' ');
}
// өзі құралған (қолмен өзгертілмеген) мәтін: сандары ескірсе, қайта есептеледі
export const isAuto = (t = '') => /^(Талдауда \d+ сұраққа жауап берілді\. )?Бұл сессияда \d+ проблема (анықталды|қаралды), \d+ проблемаға шешім қабылданды\. Жаңа алгоритм: \d+, ереже: \d+, инсайт: \d+\.( Негізгі бағыт: [^.\n]*\.)?( Проблемалар: [^.\n]*\.)?$/.test(t.trim());
export function claudeText(title: string, sessions: S[], problems: P[]) {
  return `Төменде менің Kaizen жазбаларым (${title}). Тек осы фактілерге сүйен, қазақша жаз, жалпылама мотивация жазба. Негізгі проблемаларды, қайталанатын жағдайларды, себеп-салдарды көрсет, практикалық шешім және «Как…» деп басталатын алгоритм ұсын. Шешімді өзім қабылдаймын.\n\n`
    + sessions.map((s) => `## ${longDate(s.date)}\n` + KQ.filter(([k]) => s.fields[k]?.trim()).map(([k, q]) => `${q} ${s.fields[k].trim()}`).join('\n')).join('\n\n')
    + (problems.length ? '\n\n## Проблемалар\n' + problems.map((p) => `- ${longDate(p.date)}: ${p.title} [${label(PSTATUS, p.status)}]. ${[...ANALYSIS, ...DECISIONS].filter(([k]) => String(p[k]).trim()).map(([k, q]) => `${q} ${p[k]}`).join(' ')}${notesOf(p).reverse().map((n) => ` ${shortDate(n.date)}: ${n.day}${n.next ? ` Келесі қадам: ${n.next}` : ''}`).join('')}${p.outcome?.trim() ? ` Нәтижесі: ${p.outcome.trim()}` : ''}`).join('\n') : '');
}

// ---- Екі бағыт бір «Кайдзен сағатына» есептеледі ----
export const STAGE: [string, string][] = [['plan', 'Жоспарда'], ['progress', 'Орындалуда'], ['done', 'Енгізілді'], ['stopped', 'Тоқтатылды']];
type Held = { date: string; status: string; minutes: number };
export function heldStats(problem: Held[], opt: Held[], from: string, to: string, today: string) {
  const end = to < today ? to : today;
  const done = (l: Held[]) => l.filter((s) => s.status === 'done' && s.date >= from && s.date <= end);
  const P = done(problem), O = done(opt);
  const part = (x: Held[]) => ({ count: x.length, minutes: x.reduce((a, s) => a + s.minutes, 0) });
  const p = part(P), o = part(O);
  // бір күндегі екі бағыт — бір Кайдзен сессиясы (уақыты қосылады)
  return { problem: p, opt: o, count: new Set([...P, ...O].map((s) => s.date)).size, minutes: p.minutes + o.minutes };
}
export const hours = (minutes: number) => +(minutes / 60).toFixed(1);
// өзгеріс: бір сессияда орындалған ұсыныстар саны; ұсыныс белгіленбесе, бірақ сессия «Енгізілді» болса — 1 (екі рет саналмайды)
export function changes(opt: (Improve & { id: string })[], ideas: Idea[], from: string, to: string) {
  const dates = new Set([...opt, ...ideas].map((x) => x.date).filter((d) => d >= from && d <= to));
  return [...dates].reduce((a, d) => a + Math.max(ideas.filter((i) => i.date === d && i.done).length, opt.some((s) => s.date === d && s.stage === 'done') ? 1 : 0), 0);
}
// тапсырмалар: проблема пункттері мен оптимизация жоспары, кезеңі — ата жазбаның күні
export function workTasks(tasks: Task[], parents: { id: string; date: string }[], from: string, to: string) {
  const ids = new Set(parents.filter((x) => x.date >= from && x.date <= to).map((x) => x.id));
  const mine = tasks.filter((t) => t.goalId && ids.has(t.goalId));
  return { done: mine.filter((t) => t.done).length, open: mine.filter((t) => !t.done).length };
}
