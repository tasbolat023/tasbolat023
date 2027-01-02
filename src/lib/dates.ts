// Күн = "YYYY-MM-DD". Есеп UTC түн ортасында жүреді, белдеу әсер етпейді.
const DAY = 86400000;
export const KZ_OFFSET = 5 * 3600000; // Қазақстан UTC+5
export const MONTHS = ['Қаңтар','Ақпан','Наурыз','Сәуір','Мамыр','Маусым','Шілде','Тамыз','Қыркүйек','Қазан','Қараша','Желтоқсан'];
export const WEEKDAYS = ['Дүйсенбі','Сейсенбі','Сәрсенбі','Бейсенбі','Жұма','Сенбі','Жексенбі'];
export const WD = ['Дс','Сс','Ср','Бс','Жм','Сб','Жс'];
const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; };
export const toDate = (s: string) => { const { y, m, d } = parse(s); return new Date(Date.UTC(y, m - 1, d)); };
export const fromDate = (t: Date) => iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
export const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fromDate(toDate(s)) === s;
export const todayKZ = (now = Date.now()) => fromDate(new Date(now + KZ_OFFSET));
export const addDays = (s: string, n: number) => fromDate(new Date(toDate(s).getTime() + n * DAY));
export const diffDays = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY);
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const daysInYear = (y: number) => (daysInMonth(y, 2) === 29 ? 366 : 365);
export const weekday = (s: string) => (toDate(s).getUTCDay() + 6) % 7; // Дс = 0
export const dayOfYear = (s: string) => diffDays(iso(parse(s).y, 1, 1), s) + 1;
export function addMonths(s: string, n: number) {
  const { y, m, d } = parse(s);
  const t = y * 12 + m - 1 + n, ny = Math.floor(t / 12), nm = t - ny * 12 + 1;
  return iso(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}
export function ymd(a: string, b: string) {
  const A = parse(a), B = parse(b);
  let months = (B.y - A.y) * 12 + B.m - A.m;
  if (addMonths(a, months) > b) months--;
  return `${Math.floor(months / 12)} жыл ${months % 12} ай ${diffDays(addMonths(a, months), b)} күн`;
}
export function termStats(start: string, end: string, date: string) {
  const total = diffDays(start, end);
  const at = date < start ? start : date > end ? end : date;
  const passed = diffDays(start, at);
  return { total, passed, left: total - passed, pct: (passed / total) * 100, done: date >= end,
    passedYMD: ymd(start, at), leftYMD: ymd(at, end) };
}
export function yearStats(today: string) {
  const total = daysInYear(parse(today).y), passed = dayOfYear(today);
  return { total, passed, left: total - passed, pct: (passed / total) * 100 };
}
export const fmtPct = (p: number) => p.toFixed(1).replace('.', ',') + '%';
export const longDate = (s: string) => { if (!isDate(s)) return 'күні қойылмаған'; const { y, m, d } = parse(s); return `${d} ${MONTHS[m - 1].toLowerCase()} ${y}`; };
export const shortDate = (s: string) => { if (!isDate(s)) return '—'; const { y, m, d } = parse(s); return `${pad(d)}.${pad(m)}.${y}`; };

// 12+1 жүйесі: жылдың алғашқы дүйсенбісінен бастап 4 × 13 апта
export function cycles(year = 2027) {
  const first = addDays(iso(year, 1, 1), (7 - weekday(iso(year, 1, 1))) % 7);
  return [1, 2, 3, 4].map((q) => {
    const start = addDays(first, (q - 1) * 91);
    const weeks = Array.from({ length: 13 }, (_, i) => ({ n: i + 1, start: addDays(start, i * 7), end: addDays(start, i * 7 + 6), rest: i === 12 }));
    return { q, start, end: addDays(start, 90), workEnd: addDays(start, 83), weeks };
  });
}
export const calQuarter = (s: string) => Math.ceil(parse(s).m / 3);

export type Period = 'week' | 'month' | 'quarter' | 'year';
export function periodRange(p: Period, anchor: string): [string, string] {
  const { y, m } = parse(anchor);
  if (p === 'week') { const s = addDays(anchor, -weekday(anchor)); return [s, addDays(s, 6)]; }
  if (p === 'month') return [iso(y, m, 1), iso(y, m, daysInMonth(y, m))];
  if (p === 'quarter') { const a = Math.floor((m - 1) / 3) * 3 + 1; return [iso(y, a, 1), iso(y, a + 2, daysInMonth(y, a + 2))]; }
  return [iso(y, 1, 1), iso(y, 12, 31)];
}
export const shiftPeriod = (p: Period, a: string, n: number) =>
  p === 'week' ? addDays(a, 7 * n) : addMonths(a, n * (p === 'month' ? 1 : p === 'quarter' ? 3 : 12));
