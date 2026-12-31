import { addDays, diffDays, parse, iso, daysInMonth, weekday, shortDate, longDate, MONTHS } from '../lib/dates';
import type { Reflect } from '../lib/types';
import { detect, fold } from './themes';

export const QUESTIONS: [string, string, string][] = [
  ['q1', 'Что у меня забрало энергию?', 'Бүгін қандай жағдайлар, адамдар, ойлар немесе әрекеттер мені шаршатты? Қай нәрсе психологиялық немесе физикалық энергиямды азайтты?'],
  ['q2', 'Что мне давало энергию?', 'Бүгін маған не күш, мотивация, қуаныш немесе ішкі тыныштық берді? Қандай әрекеттерден кейін өзімді жақсы сезіндім?'],
  ['q3', 'Что я считаю неэффективным?', 'Бүгін уақытымды немесе күшімді тиімсіз жұмсаған жерім қайсы? Қандай әрекеттен бас тартуға немесе оны өзгертуге болады?'],
  ['q4', 'О чём стоит подумать?', 'Бүгін қандай мәселе, жағдай немесе ой менің назарымды аударды? Қандай сұраққа асықпай жауап іздеуім керек?'],
  ['q5', 'Что стоит исправить?', 'Қандай қателік, әрекет немесе әдетімді түзетуім керек? Ертең нені басқаша жасауым қажет?'],
  ['q6', 'Чему я сегодня научился?', 'Бүгін қандай жаңа білім, тәжірибе немесе өмірлік сабақ алдым? Қандай қорытынды жасадым?'],
  ['q7', 'Как сегодняшний день повлиял на мой уровень жизни? Какой вклад он может дать в будущее?', 'Бүгінгі әрекеттерім өмір сапама қалай әсер етті? Денсаулығыма, қаржыма, мансабыма, қарым-қатынасыма немесе жеке дамуыма қандай ықпал жасады?'],
  ['q8', 'Что я сделал сегодня, чтобы приблизиться к своей цели?', 'Негізгі мақсаттарыма жақындау үшін нақты не істедім? Ештеңе жасамасам, оны да шынайы жазамын.'],
];
export const PROBLEMS = ['q1', 'q3', 'q5'];

// «Фиксация дня» (fields.fix) рефлексия санағына кірмейді: тек сұрақтардың жауабы саналады
export const written = (r: Reflect) => QUESTIONS.some(([q]) => r.fields[q]?.trim());
export interface Topic { topic: string; sure: boolean; hits: { q: string; quote: string }[] }

// бір күннің тақырыптары: автоматты табылған + қолмен қосылған − қолмен алынған
export function topicsOf(r: Reflect, find = detect): Topic[] {
  const out = new Map<string, Topic>();
  for (const [q] of QUESTIONS) for (const f of find(r.fields[q] || '')) {
    const t = out.get(f.topic) ?? { topic: f.topic, sure: false, hits: [] };
    t.sure = t.sure || f.sure; t.hits.push({ q, quote: f.quote }); out.set(f.topic, t);
  }
  for (const name of r.add) { const t = out.get(name); if (t) t.sure = true; else out.set(name, { topic: name, sure: true, hits: [] }); }
  r.drop.forEach((n) => out.delete(n));
  return [...out.values()];
}

export type Day = Reflect & { topics: Topic[] };
// Тақырып іздеу ауыр: өзгермеген мәтіннің нәтижесі сақталады, әр әріпте тек жаңа мәтін ізделеді
let seen = new Map<string, ReturnType<typeof detect>>();
export function prepare(all: Reflect[]): Day[] {
  const next: typeof seen = new Map();
  const find: typeof detect = (text) => { const hit = next.get(text) ?? seen.get(text) ?? detect(text); next.set(text, hit); return hit; };
  const days = all.filter(written).map((r) => ({ ...r, topics: topicsOf(r, find) })).sort((a, b) => a.date.localeCompare(b.date));
  seen = next;
  return days;
}
export const between = <T extends { date: string }>(days: T[], from: string, to: string) => days.filter((d) => d.date >= from && d.date <= to);

// тақырып неше күнде кездесті; only берілсе, тек сол сұрақтардың жауаптарынан
export function rank(days: Day[], only?: string[]) {
  const m = new Map<string, number>();
  for (const d of days) for (const t of d.topics) if (!only || t.hits.some((h) => only.includes(h.q))) m.set(t.topic, (m.get(t.topic) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function streak(days: { date: string }[], today: string) {
  const has = new Set(days.map((d) => d.date));
  let d = has.has(today) ? today : addDays(today, -1), n = 0;
  while (has.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
export function longest(days: { date: string }[]) {
  let best = 0, run = 0, prev = '';
  for (const { date } of days) { run = prev && diffDays(prev, date) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = date; }
  return best;
}
// толтыру пайызы = жазылған күн / кезеңнің өткен күндері. Болашақ кірмейді; бүгін тек жазылса ғана есептеледі.
export function periodStats(days: { date: string; done?: boolean }[], from: string, to: string, today: string) {
  const mine = days.filter((d) => d.date >= from && d.date <= to && d.date <= today);
  const last = mine.some((d) => d.date === today) ? today : addDays(today, -1);
  const elapsed = Math.max(0, diffDays(from, to < last ? to : last) + 1);
  return { has: mine.length, total: diffDays(from, to) + 1, elapsed, done: mine.filter((d) => d.done).length, pct: elapsed ? Math.round((mine.length / elapsed) * 100) : 0 };
}
// жалпы көрсеткіш алғашқы жазбадан бастап саналады
export const overall = (days: { date: string }[], today: string) => (days.length ? periodStats(days, days[0].date, today, today).pct : 0);

export type Span = 'week' | 'month' | 'quarter';
export function range(span: Span, anchor: string): [string, string] {
  const { y, m } = parse(anchor);
  if (span === 'week') { const s = addDays(anchor, -weekday(anchor)); return [s, addDays(s, 6)]; }
  if (span === 'month') return [iso(y, m, 1), iso(y, m, daysInMonth(y, m))];
  const a = Math.floor((m - 1) / 3) * 3 + 1; return [iso(y, a, 1), iso(y, a + 2, daysInMonth(y, a + 2))];
}
export function spanLabel(span: Span, from: string) {
  const { y, m } = parse(from);
  if (span === 'week') return `${longDate(from).replace(` ${y}`, '')} – ${longDate(addDays(from, 6))}`;
  if (span === 'month') return `${MONTHS[m - 1]} ${y}`;
  return `${['I', 'II', 'III', 'IV'][Math.floor((m - 1) / 3)]} тоқсан ${y}`;
}

const NOTHING = /^(ештене|ничего|жок|нет|не сделал|-)/;
export const goalStep = (d: Reflect) => { const v = fold((d.fields.q8 || '').trim()); return !!v && !NOTHING.test(v); };
export const answers = (days: Day[], q: string) => days.filter((d) => d.fields[q]?.trim()).map((d) => ({ date: d.date, text: d.fields[q].trim() }));

// алдыңғы кезеңмен салыстыру (мәселе сұрақтары бойынша)
export function compare(now: Day[], before: Day[]) {
  const a = new Map(rank(now, PROBLEMS)), b = new Map(rank(before, PROBLEMS));
  const rows = [...new Set([...a.keys(), ...b.keys()])].map((t) => ({ topic: t, now: a.get(t) ?? 0, before: b.get(t) ?? 0 }));
  return { less: rows.filter((r) => r.now < r.before), more: rows.filter((r) => r.now > r.before), repeat: rows.filter((r) => r.now > 1) };
}

// тек жазылған деректерден құралатын қорытынды: ештеңе ойдан қосылмайды
export function summarize(span: Span, from: string, days: Day[], before: Day[]) {
  if (!days.length) return '';
  const list = (rows: [string, number][]) => rows.slice(0, 5).map(([t, n]) => `• ${t}: ${n} күн`).join('\n') || '• табылмады';
  const quotes = (q: string) => answers(days, q).slice(-7).map((a) => `• ${shortDate(a.date).slice(0, 5)}: ${a.text}`).join('\n') || '• жазылмаған';
  const c = compare(days, before);
  return [
    `${spanLabel(span, from)}: ${days.length} күн жазылды.`,
    `Ең жиі тақырыптар:\n${list(rank(days))}`,
    `Энергия бергені:\n${quotes('q2')}`,
    `Энергияны алғаны:\n${quotes('q1')}`,
    `Сабақтар:\n${quotes('q6')}`,
    `Мақсатқа қадамдар (${days.filter(goalStep).length} күн):\n${quotes('q8')}`,
    ...(before.length ? [`Алдыңғы кезеңмен салыстырғанда азайғаны: ${c.less.map((r) => `${r.topic} (${r.before}→${r.now})`).join(', ') || 'жоқ'}.\nКөбейгені: ${c.more.map((r) => `${r.topic} (${r.before}→${r.now})`).join(', ') || 'жоқ'}.`] : []),
  ].join('\n\n');
}
export const claudePrompt = (span: Span, from: string, days: Day[]) =>
  `Төменде менің ${spanLabel(span, from)} кезеңіндегі күнделікті рефлексияларым. Тек осы жазбаларға сүйеніп, қазақша қысқа қорытынды жаса: қайталанатын мәселелер, энергия берген және алған нәрселер, негізгі сабақтар, мақсатқа қадамдар, алдағы кезеңге 3 ұсыныс. Жазылмаған нәрсені ойдан қоспа.\n\n`
  + days.map((d) => `## ${longDate(d.date)}\n` + QUESTIONS.filter(([q]) => d.fields[q]?.trim()).map(([q, t]) => `${t}\n${d.fields[q].trim()}`).join('\n')).join('\n\n');
