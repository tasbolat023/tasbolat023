// Тақырып: А нүктесінен Б нүктесіне. Тек есеп. Дерек жетпесе null не түсіндірме қайтады, ойдан мерзім шығарылмайды
import { addDays, diffDays, isDate, longDate } from '../lib/dates';
import type { PAct, Path } from '../lib/types';

export type X = PAct & { id: string; total: number };
export const FIT: [string, string][] = [['yes', 'Иә, тікелей'], ['half', 'Жанама көмектеседі'], ['no', 'Жоқ']];
export const MIN_DAYS = 14;
const num = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',').replace('-', '−');
export const level = (p: Path, n: number) => (p.unit ? `${num(n)} ${p.unit}` : `${num(n)}/10`);
// бастапқы деңгей де өлшем: start күні from мәнімен
export function points(p: Path, weights: { date: string; weight: number }[] = []): [string, number][] {
  const m = new Map<string, number>(); if (isDate(p.start)) m.set(p.start, p.from);
  if (p.body) for (const w of weights) if (w.weight > 0 && w.date >= p.start) m.set(w.date, w.weight);
  for (const [d, n] of Object.entries(p.marks)) m.set(d, n);
  return [...m].sort((a, b) => a[0].localeCompare(b[0]));
}
export const share = (p: Path, now: number) => (p.to === p.from ? 0 : Math.min(100, Math.max(0, ((now - p.from) / (p.to - p.from)) * 100)));
export interface Eta { kind: 'done' | 'wait' | 'still' | 'back' | 'date'; text: string; date?: string; days?: number; late?: number }
export function eta(p: Path, pts: [string, number][], today: string): Eta {
  const seen = pts.filter(([d]) => d <= today), first = seen[0], last = seen[seen.length - 1];
  if (!last) return { kind: 'wait', text: 'Қазіргі деңгейіңізді белгілеңіз.' };
  const dir = Math.sign(p.to - p.from);
  if ((last[1] - p.to) * dir >= 0) return { kind: 'done', text: 'Б нүктесіне жеттіңіз!' };
  const span = diffDays(first[0], last[0]);
  if (seen.length < 2 || span < MIN_DAYS) { const next = addDays(first[0], MIN_DAYS); return { kind: 'wait', text: next <= today ? 'Қазіргі деңгейіңізді белгілеңіз, сонда мерзім шығады.' : `Әлі ерте. ${longDate(next)} күні деңгейіңізді қайта белгілеңіз, сонда мерзім шығады.` }; }
  const speed = ((last[1] - first[1]) * dir) / span;
  if (speed < 0) return { kind: 'back', text: `Керісінше алыстап барасыз: ${level(p, first[1])} → ${level(p, last[1])}. Әрекетті өзгерту керек.` };
  if (speed === 0) return { kind: 'still', text: `${span} күнде өзгеріс жоқ. Осы әрекеттермен Б нүктесіне жетпейсіз, бір нәрсені өзгерту керек.` };
  const days = Math.ceil(((p.to - last[1]) * dir) / speed); if (days > 3650) return { kind: 'still', text: 'Өзгеріс өте баяу: осы қарқынмен 10 жылдан көп уақыт керек.' };
  const date = addDays(last[0], days), late = isDate(p.due) ? diffDays(p.due, date) : undefined;
  return { kind: 'date', date, days: Math.max(0, diffDays(today, date)), late, text: `Осы қарқынмен шамамен ${longDate(date)}.` };
}
export function acts(p: Path, habit: (track: string) => Map<string, number> = () => new Map()): X[] {
  return Object.entries(p.acts).map(([id, x]) => { const log = x.track ? Object.fromEntries([...habit(x.track)].filter(([d]) => d >= x.from)) : x.log; return { ...x, id, log, total: Object.values(log).reduce((a, b) => a + b, 0) }; }).sort((a, b) => a.order - b.order);
}
export const doneIn = (x: X, from: string, to: string) => Object.entries(x.log).reduce((n, [d, c]) => (d >= from && d <= to ? n + c : n), 0);
// соңғы 28 күндегі орындалуы, %; бір апта толмаса не жоспары жоқ болса белгісіз
export function pace(x: X, today: string): number | null {
  if (x.per === 'total' || !x.n || !isDate(x.from)) return null;
  const from = [x.from, addDays(today, -27)].sort()[1], days = diffDays(from, today) + 1; if (days < 7) return null;
  return (doneIn(x, from, today) / ((x.n * days) / 7)) * 100;
}
export type Tone = 'ok' | 'mid' | 'bad' | 'none';
export function verdict(x: X, today: string): { tone: Tone; text: string } {
  const r = pace(x, today), rare = r !== null && r < 70;
  if (!x.fit) return { tone: 'none', text: 'Бағаланбаған' };
  if (x.fit === 'no') return { tone: 'bad', text: 'Б нүктесіне апармайды' };
  if (x.per === 'total' && x.n && x.total >= x.n) return { tone: 'ok', text: 'Жоспар орындалды' };
  if (x.fit === 'half') return { tone: 'mid', text: rare ? 'Жанама әрі сирек' : 'Көмектеседі, бірақ бұл ғана жеткіліксіз' };
  return rare ? { tone: 'mid', text: 'Дұрыс әрекет, бірақ сирек' } : { tone: 'ok', text: r === null ? 'Дұрыс әрекет' : 'Тиімді' };
}
// «барлығы N рет» әрекеті қашан бітеді
export function finishOf(x: X, today: string): string {
  if (x.per !== 'total' || !x.n || !isDate(x.from) || x.total >= x.n || !x.total) return '';
  const days = diffDays(x.from, today) + 1; return days < 7 ? '' : addDays(today, Math.ceil(((x.n - x.total) * days) / x.total));
}
export function advice(p: Path, l: X[], e: Eta, today: string): string[] {
  const out: string[] = [], q = (x: X) => `«${x.title}»`, rated = l.filter((x) => x.fit), direct = l.filter((x) => x.fit === 'yes');
  if (e.kind === 'done') return ['Мақсат орындалды. Жаңа Б нүктесін қойыңыз не тақырыпты архивке салыңыз.'];
  if (!l.length) return ['Б нүктесіне апаратын бір әрекет қосыңыз.'];
  const blank = l.filter((x) => !x.fit); if (blank.length) out.push(`${q(blank[0])} әрекетін бағалаңыз: ол сізді Б нүктесіне тікелей жақындата ма?`);
  if (rated.length && !direct.length) out.push(`Қазіргі әрекеттеріңіздің ешқайсысы «${p.b || 'Б нүктесіне'}» тікелей апармайды. Аптасына 2–3 рет дәл сол нәрсенің өзін жасайтын бір әрекет қосыңыз.`);
  const no = l.find((x) => x.fit === 'no'); if (no) out.push(`${q(no)} орнына тікелей апаратын әрекет жасаңыз, уақыты соған кетсін.`);
  const rare = direct.map((x) => [x, pace(x, today)] as const).filter((y): y is readonly [X, number] => y[1] !== null && y[1] < 70).sort((a, b) => a[1] - b[1])[0];
  if (rare) out.push(`${q(rare[0])} жоспардың ${Math.round(rare[1])}%-ы ғана орындалды. Санын азайтыңыз не нақты күні мен сағатын белгілеңіз.`);
  if ((e.kind === 'still' || e.kind === 'back') && !rare && direct.length) out.push('Әрекеттер орындалып жүр, бірақ деңгей өспеді. Біреуін күрделендіріңіз не басқасына ауыстырып, 2 аптадан кейін қайта өлшеңіз.');
  if (e.kind === 'date' && e.late !== undefined && e.late > 0) out.push(`Өзіңіз қойған мерзімнен ${e.late} күн кешігесіз. Тікелей әрекетті жиілетіңіз не мерзімін жылжытыңыз.`);
  if (!out.length) out.push(e.kind === 'date' ? 'Бәрі дұрыс келе жатыр. Осылай жалғастырыңыз.' : 'Әрекеттер дұрыс таңдалған. Жасаған сайын белгілеп отырыңыз.');
  return out.slice(0, 3);
}
export function claudeText(p: Path, l: X[], e: Eta, now: number, today: string) {
  return `Менің тақырыбым: ${p.title}\nА нүктесі (қазір): ${p.a || '—'}\nБ нүктесі (қалағаным): ${p.b || '—'}\nДеңгейім: ${level(p, p.from)} → қазір ${level(p, now)} → керегі ${level(p, p.to)}${p.due ? `\nҚалаған мерзімім: ${longDate(p.due)}` : ''}\nБолжам: ${e.text}\n\nӘрекеттерім:\n${l.map((x) => `- ${x.title}: ${x.per === 'total' ? `барлығы ${x.total}/${x.n || '?'} рет` : `жоспар аптасына ${x.n || '?'} рет, соңғы 28 күнде ${doneIn(x, addDays(today, -27), today)} рет`}${x.mins ? `, ${x.mins} минуттан` : ''}. ${FIT.find((f) => f[0] === x.fit) ? `Б-ға апара ма: ${FIT.find((f) => f[0] === x.fit)![1]}` : ''}`).join('\n') || '- әлі жоқ'}\n\nСұрағым: осы әрекеттерім тиімді ме? Қайсысын қалдырамын, қайсысын ауыстырамын, не қосамын? Қысқа әрі қарапайым қазақша жауап бер. Дерек жетпесе, болжамыңның болжам екенін айт.`;
}
