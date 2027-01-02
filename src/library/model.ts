// «Менің кітапханам»: есептеу логикасы. Қағидасы: бәрін жинама, сүз, ойлан, қолдан.
import type { Book, BookCard, BookRead, BookSet, BookThink } from '../lib/types';
import { addDays, isDate, weekday } from '../lib/dates';

export type B = Book & { id: string };
export type R = BookRead & { id: string };
export type C = BookCard & { id: string };
export type T = BookThink & { id: string };

// ── кітап күйі оқу кезеңдерінен шығады, бөлек сақталмайды ──
export const BSTATUS: [string, string][] = [['reading', 'Оқып жатырмын'], ['again', 'Қайта оқимын'], ['plan', 'Оқуды жоспарлап жүрмін'], ['done', 'Аяқталды']];
export const byStart = (a: R, b: R) => (a.start || a.end || '').localeCompare(b.start || b.end || '') || a.created - b.created || a.id.localeCompare(b.id);
export const runsOf = (reads: R[], book: string) => reads.filter((r) => r.book === book && !r.back).sort(byStart);
export const backsOf = (reads: R[], book: string) => reads.filter((r) => r.book === book && r.back).sort(byStart);
export const openRun = (runs: R[]) => [...runs].reverse().find((r) => !r.done);
export function statusOf(runs: R[]) {
  if (openRun(runs)) return runs.length > 1 ? 'again' : 'reading';
  return runs.length ? 'done' : 'plan';
}
export const timesRead = (runs: R[]) => runs.filter((r) => r.done).length;
export const lastRead = (runs: R[]) => runs.filter((r) => r.done && r.end).map((r) => r.end).sort().pop() ?? '';
export const minutesOf = (r: BookRead, from = '', to = '9999-12-31') => Object.entries(r.mins).reduce((n, [d, m]) => (d >= from && d <= to ? n + (Number(m) || 0) : n), 0);
export const pctRead = (b: Book, r?: BookRead) => (r && b.pages > 0 ? Math.min(100, Math.round(((r.done ? b.pages : r.page) / b.pages) * 100)) : null);
export const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const sameBook = (all: B[], title: string, author: string, self = '') => all.find((b) => b.id !== self && !!norm(title) && norm(b.title) === norm(title) && (!norm(author) || !norm(b.author) || norm(b.author) === norm(author)));

// ── ақуыз ──
export const PSTATUS: [string, string][] = [['new', 'Жаңа идея'], ['todo', 'Жасау керек'], ['planned', 'Жоспарланған'], ['using', 'Қолданылып жатыр'], ['done', 'Орындалды'], ['refused', 'Қолданудан бас тарттым']];
const PATH = ['new', 'todo', 'planned', 'using', 'done'];
export const FRESH = 7; // «Жаңа қосылғандар»: соңғы неше күн
// күйге қай күні өткені жазылады. Артқа қайтарылса, кейінгі күйлердің күні алынады: статистика жалған өспейді
export function setStatus(c: Pick<BookCard, 'status' | 'log'>, status: string, today: string): Pick<BookCard, 'status' | 'log'> {
  const at = PATH.indexOf(status), log = Object.fromEntries(Object.entries(c.log).filter(([k]) => { const i = PATH.indexOf(k); return at < 0 ? i >= 0 && k !== 'done' : i >= 0 && i < at; }));
  return { status, log: { ...log, [status]: c.status === status ? c.log[status] ?? today : today } };
}
export const PFILTERS: [string, string][] = [['all', 'Барлығы'], ['fresh', 'Жаңа қосылғандар'], ['todo', 'Жасау керек'], ['planned', 'Жоспарланған'], ['using', 'Қолданылып жатқандар'], ['done', 'Орындалғандар'], ['refused', 'Бас тартылғандар']];
export const passP = (c: BookCard, f: string, today: string) => f === 'all' || (f === 'fresh' ? c.status === 'new' || c.date > addDays(today, -FRESH) : c.status === f);

// Қолданылып жатыр деген белгі аз: өзі растағанда не нақты нәтижесін жазғанда ғана өмірге енді деп саналады
export const proven = (c: BookCard) => c.status === 'done' || (c.status === 'using' && (!!c.actual.trim() || (!!c.seen && c.seen >= (c.log.using ?? ''))));
export const CHECK = 7; // неше күннен кейін «қолдандыңыз ба?» деп сұралады
// Жоспарланғаннан тек нақты күні бары сұралады: айлық, жылдық мақсаттың өз бөлімі бар
export function checkDate(c: BookCard): string {
  const from = c.status === 'using' ? c.log.using ?? c.date : c.status === 'planned' ? c.planned : '';
  if (c.type !== 'p' || !isDate(from) || proven(c)) return '';
  const d = addDays(from, CHECK); return c.again > d ? c.again : d;
}
export const checks = (cards: C[], today: string) => cards.filter((c) => { const d = checkDate(c); return d && d <= today; }).sort((a, b) => checkDate(a).localeCompare(checkDate(b)) || a.created - b.created);
// шешім күткен ақуыздар: алдымен маңыздысы, сосын ең ескісі. Бүгін қосылғаны бүгін сұралмайды
export const undecided = (cards: C[], today: string) => cards.filter((c) => c.type === 'p' && (c.status === 'new' || c.status === 'todo') && c.date < today && c.again <= today && c.planned <= today).sort((a, b) => Number(b.star) - Number(a.star) || a.date.localeCompare(b.date) || a.created - b.created);

// ── көмірсу ──
export const CSTATUS: [string, string][] = [['wait', 'Ойлануды күтіп тұр'], ['started', 'Ойлану басталды'], ['thought', 'Ойланылды'], ['return', 'Қайта оралу керек'], ['fresh', 'Жаңа қорытынды жасалды']];
export const ASK: [string, string][] = [
  ['q1', 'Автор нақты не айтқысы келді?'], ['q2', 'Бұл ойдың астарында қандай мағына бар?'], ['q3', 'Бұл оймен келісемін бе? Неліктен?'],
  ['q4', 'Бұл ойдың себеп-салдары қандай?'], ['q5', 'Бұған дейін мен бұл мәселені қалай түсінетін едім?'], ['q6', 'Қазір қандай жаңа көзқарас пайда болды?'],
  ['q7', 'Бұл ой менің өміріме қалай әсер етуі мүмкін?'], ['q8', 'Осы ойдан қандай жаңа идея шығаруға болады?'], ['q9', 'Қандай нақты қорытынды жасадым?'],
];
export const statusName = (c: BookCard) => (c.type === 'c' ? CSTATUS : PSTATUS).find((x) => x[0] === c.status)?.[1] ?? c.status;
export const newCard = (type: string, book: string, today: string): Partial<BookCard> => ({ type, book, date: today, status: type === 'c' ? 'wait' : 'todo', log: { [type === 'c' ? 'wait' : 'todo']: today }, created: Date.now() });
export const cardEmpty = (c: BookCard) => !c.links.length && ![c.text, c.action, c.solves, c.expected, c.actual, c.why, c.question, c.thought].some((x) => x.trim());
// ескісінен жаңасына: қорытындылар тарихы
export const thinksOf = (all: T[], card: string) => all.filter((t) => t.card === card && t.done).sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);
export const conclusionsOf = (all: T[], card: string) => thinksOf(all, card).filter((t) => t.text.trim());

// ── қайталау: алғашқы ойланудан кейін басталады, әр аралық соңғы қайталаудан саналады ──
export const GAPS = [7, 30, 90, 180, 365];
export function readGaps(s?: Pick<BookSet, 'gaps'>): number[] {
  const l = (s?.gaps ?? '').split(/[^\d]+/).filter(Boolean).map(Number).filter((n) => n >= 1 && n <= 3650);
  return l.length ? l : GAPS;
}
export const gapAt = (gaps: number[], step: number) => gaps[Math.min(Math.max(0, step), gaps.length - 1)];
export const nextDate = (c: BookCard, gaps: number[]) => (isDate(c.again) ? c.again : isDate(c.seen) ? addDays(c.seen, gapAt(gaps, c.step)) : '');
// тізім көшірме емес: карточканың өз күнінен сол сәтте есептеледі
export const dueCards = (cards: C[], gaps: number[], today: string) => cards.filter((c) => c.type === 'c' && c.seen && nextDate(c, gaps) <= today).sort((a, b) => nextDate(a, gaps).localeCompare(nextDate(b, gaps)) || a.created - b.created);
export const dueBooks = (books: B[], reads: R[], today: string) => books.filter((b) => b.again && b.again <= today && !openRun(runsOf(reads, b.id))).sort((a, b) => a.again.localeCompare(b.again));
export const afterRecall = (c: BookCard, gaps: number[], today: string): Partial<BookCard> => ({ seen: today, step: Math.min(c.step + 1, gaps.length - 1), again: '' });
// ойлану сессиясы: біріншісі қайталауды бастайды, мерзімі келген кездегісі қайталау болып та саналады
export function afterThink(c: BookCard, gaps: number[], today: string, text: string, back: string): Partial<BookCard> {
  const status = back ? 'return' : text.trim() ? 'fresh' : 'thought', due = !!c.seen && nextDate(c, gaps) <= today;
  return { ...setStatusC(c, status, today), ...(!c.seen ? { seen: today, step: 0 } : due ? afterRecall(c, gaps, today) : {}), again: back };
}
export const setStatusC = (c: Pick<BookCard, 'log'>, status: string, today: string) => ({ status, log: { ...c.log, [status]: today } });

// ── бүгінгі бір ой ──
export const thinkDay = (s: Pick<BookSet, 'days'>, date: string) => !s.days.length || s.days.includes(weekday(date));
export function nextThinkDay(s: Pick<BookSet, 'days'>, today: string) { for (let i = 1; i < 8; i++) if (thinkDay(s, addDays(today, i))) return addDays(today, i); return addDays(today, 1); }
// кезек: күні қойылғандар, сосын ең ескі күтіп тұрғаны. Күні болашаққа қойылған ой кезекке ерте шықпайды
export const queue = (cards: C[], today: string) => cards.filter((c) => c.type === 'c' && !c.seen && (!c.again || c.again <= today)).sort((a, b) => Number(!a.again) - Number(!b.again) || a.again.localeCompare(b.again) || a.date.localeCompare(b.date) || a.created - b.created);
export const todayCard = (cards: C[], s: Pick<BookSet, 'pick' | 'pickDate'>, today: string) => (s.pickDate === today && cards.find((c) => c.id === s.pick && c.type === 'c')) || queue(cards, today)[0];

// ── басты беттегі күндік бір карточка ──
export type Daily = { kind: 'check' | 'decide' | 'think'; c: C };
export function daily(cards: C[], thinks: T[], s: Pick<BookSet, 'days' | 'dash'>, today: string): Daily | null {
  if (s.dash === today) return null;
  const check = checks(cards, today)[0]; if (check) return { kind: 'check', c: check };
  if (thinks.some((t) => t.done && t.kind !== 'note' && t.date === today)) return null;
  const p = undecided(cards, today)[0], c = thinkDay(s, today) ? queue(cards, today).find((x) => x.status === 'wait' && x.date < today) : undefined;
  // екеуі де болса, күнара кезектеседі
  if (p && (!c || Math.round(Date.parse(today) / 864e5) % 2 === 0)) return { kind: 'decide', c: p };
  return c ? { kind: 'think', c } : null;
}

// ── статистика ──
export function stats(books: B[], reads: R[], cards: C[], thinks: T[], from: string, to: string, today: string) {
  const inside = (d?: string) => !!d && d >= from && d <= to, alive = new Set(books.map((b) => b.id)), at = to < today ? to : today;
  const all = books.map((b) => runsOf(reads, b.id)), runs = all.flat(), closed = runs.filter((r) => r.done && inside(r.end));
  const again = all.flatMap((l) => l.slice(1)).filter((r) => r.done && inside(r.end));
  const active = new Set(runs.filter((r) => inside(r.start) || inside(r.end) || minutesOf(r, from, to) > 0).map((r) => r.book));
  const p = cards.filter((c) => c.type === 'p'), c = cards.filter((x) => x.type === 'c'), reached = (k: string) => p.filter((x) => inside(x.log[k])).length, t = thinks.filter((x) => x.done && inside(x.date));
  const mins = (f: string | null) => runs.filter((r) => f === null || (r.format === 'audio') === (f === 'audio')).reduce((n, r) => n + minutesOf(r, from, to), 0);
  return {
    books: { active: active.size, reading: runs.filter((r) => r.start && r.start <= at && (!r.done || (r.end && r.end > at))).length, done: closed.length, again: again.length, back: reads.filter((r) => r.back && alive.has(r.book) && inside(r.end)).length, minutes: mins(null), audio: mins('audio') },
    protein: { saved: p.filter((x) => inside(x.date)).length, planned: reached('planned'), using: reached('using'), done: reached('done'), refused: reached('refused') },
    carb: { saved: c.filter((x) => inside(x.date)).length, sessions: t.filter((x) => x.kind === 'think').length, minutes: Math.round(t.reduce((n, x) => n + x.secs, 0) / 60), conclusions: t.filter((x) => x.text.trim()).length, recalled: new Set(t.filter((x) => x.kind === 'recall').map((x) => x.card)).size },
    // қазіргі күй: сақталғанның қаншасы шынымен өмірде
    life: { total: p.length, used: p.filter(proven).length, unproven: p.filter((x) => x.status === 'using' && !proven(x)).length, waiting: p.filter((x) => x.status === 'new' || x.status === 'todo').length, thoughts: c.length, thought: c.filter((x) => x.seen).length },
  };
}
export const hm = (min: number) => (min < 60 ? `${min} мин` : `${Math.floor(min / 60)} сағ${min % 60 ? ` ${min % 60} мин` : ''}`);
export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
