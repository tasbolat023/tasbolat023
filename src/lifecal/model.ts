// Өмір күнтізбесінің есебі. Барлығы туған күннен шығады, ойдан қосылған дерек жоқ.
import { KZ_OFFSET, addDays, addMonths, diffDays, isDate, parse, todayKZ, weekday, ymd } from '../lib/dates';

export type Who = 'me' | 'dad' | 'mom';
export const PEOPLE: [Who, string][] = [['me', 'Менің өмірім'], ['dad', 'Әкем'], ['mom', 'Анам']];
export const profId = (w: Who) => `life:${w}`;
export const AGES = [30, 40, 50, 60];
export const QUESTIONS = (n: number): [string, string][] => [['who', `${n} жасымда кім болғым келеді?`], ['money', 'Қандай капиталым болғанын қалаймын?'], ['health', 'Қандай денсаулық деңгейіне жеткім келеді?'], ['work', 'Қандай кәсіби деңгейде болғым келеді?'], ['family', 'Отбасым мен қарым-қатынасым қандай болғанын қалаймын?'], ['skills', 'Қандай дағдыларды меңгергім келеді?']];
export const STATS: [string, string][] = [['age', 'Қазіргі жасы'], ['lived', 'Өмір сүрген күндері'], ['left', 'Болжамды жасқа дейінгі күндер'], ['pct', 'Өткен пайызы'], ['next', 'Келесі туған күн']];
export type Design = 'weeks' | 'months' | 'years';
export const DESIGNS: [Design, string][] = [['weeks', 'Апталар'], ['months', 'Айлар'], ['years', 'Жылдар']];
export const COLORS: ['past' | 'left' | 'today' | 'event', string, string][] = [['past', 'Өткен күндер', 'var(--past)'], ['left', 'Алдағы күндер', 'var(--line)'], ['today', 'Бүгін', 'var(--accent)'], ['event', 'Маңызды оқиға', 'var(--ink)']];
export const hex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);
export const okSpan = (n: number) => Number.isInteger(n) && n >= 1 && n <= 130;
export const okBirth = (s: string, today: string) => isDate(s) && s >= '1900-01-01' && s <= today;

// n жасқа толатын күн. 29 ақпанда туғандар кібісе емес жылы 28 ақпанда толады.
export const birthday = (birth: string, n: number) => addMonths(birth, 12 * n);
export function ageAt(birth: string, d: string) { const n = parse(d).y - parse(birth).y; return birthday(birth, n) <= d ? n : n - 1; }
export function stats(birth: string, span: number, day: string) {
  const age = ageAt(birth, day), end = birthday(birth, span), lived = diffDays(birth, day), total = diffDays(birth, end), next = birthday(birth, birthday(birth, age) === day ? age : age + 1);
  return { age, text: ymd(birth, day), lived, end, over: day > end, left: Math.max(0, diffDays(day, end)), pct: Math.min(100, (lived / total) * 100), next, nextIn: diffDays(day, next), turns: ageAt(birth, next) };
}
export function until(birth: string, age: number, today: string) {
  const date = birthday(birth, age), done = date <= today, days = Math.abs(diffDays(today, date)), text = done ? ymd(date, today) : ymd(today, date), [years, months, rest] = text.match(/\d+/g)!.map(Number);
  return { date, done, days, years, months, rest, allMonths: years * 12 + months, now: ymd(birth, today) };
}

// ── тор ── әр қатар туған күннен туған күнге дейінгі бір жыл; күндер туған күннен бастап саналады
export interface Cell { row: number; col: number; from: number; to: number; state: 'past' | 'today' | 'left'; event: boolean }
export function grid(birth: string, span: number, today: string, design: Design, events: string[] = []) {
  const now = diffDays(birth, today), rows = Math.max(span, ageAt(birth, today) + 1), at = events.map((e) => diffDays(birth, e)), cells: Cell[] = [];
  const push = (row: number, col: number, from: number, to: number) => cells.push({ row, col, from, to, state: to < now ? 'past' : from <= now ? 'today' : 'left', event: at.some((e) => e >= from && e <= to) });
  const start = (m: number) => diffDays(birth, addMonths(birth, m));
  if (design === 'years') { for (let y = 0; y < rows; y++) push(Math.floor(y / 10), y % 10, start(12 * y), start(12 * y + 12) - 1); return { cells, cols: 10, rows: Math.ceil(rows / 10) }; }
  for (let y = 0; y < rows; y++) {
    if (design === 'months') for (let m = 0; m < 12; m++) push(y, m, start(12 * y + m), start(12 * y + m + 1) - 1);
    else { const a = start(12 * y), b = start(12 * y + 12); for (let c = 0; a + 7 * c < b; c++) push(y, c, a + 7 * c, Math.min(a + 7 * c + 6, b - 1)); }
  }
  return { cells, cols: design === 'months' ? 12 : 53, rows };
}
export const dateAt = (birth: string, n: number) => addDays(birth, n);

// «Әлі қанша рет?»: қазіргі жиілік сақталса, болжамды жасқа дейін неше рет болады
export const PERS: [string, string, number][] = [['week', 'Аптасына', 7], ['month', 'Айына', 30.436875], ['year', 'Жылына', 365.2425]];
export const perOf = (v: string) => PERS.find((p) => p[0] === v) ?? PERS[1];
export const okTimes = (n: number) => Number.isFinite(n) && n > 0 && n <= 1000;
export const timesLeft = (n: number, per: string, days: number) => (okTimes(n) && days > 0 ? Math.floor((days / perOf(per)[2]) * n + 1e-9) : 0);

// ── апта бағасы ── тор шаршысы туған күннен, апта дүйсенбіден басталады: шаршының ортаңғы күні қай аптада болса, сол аптаныкі
export type Rate = 'good' | 'mid' | 'bad';
export const mondayOf = (d: string) => addDays(d, -weekday(d));
export const weekOf = (from: string, to: string) => mondayOf(addDays(from, Math.floor(diffDays(from, to) / 2)));
// жексенбі түн ортасына дейінгі толық сағат (Қазақстан уақыты)
export const hoursLeft = (now: number) => { const d = todayKZ(now), end = Date.parse(addDays(mondayOf(d), 7) + 'T00:00:00Z') - KZ_OFFSET; return Math.floor((end - now) / 3600000); };
