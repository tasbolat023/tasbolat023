// Қаржы модулінің есептеулері. Сомалар тиынмен қосылады, сондықтан дөңгелектеу қатесі жиналмайды.
import type { Money, Account } from './types';

export type M = Money & { id: string };
export type A = Account & { id: string };
export const ACC_KINDS: [string, string][] = [['bank', 'Банк шоты'], ['cash', 'Қолма-қол'], ['deposit', 'Депозит'], ['saving', 'Жинақ'], ['debt', 'Қарыз шоты'], ['other', 'Басқа']];
export const tiyn = (n: number) => Math.round(n * 100);
export const sum = (l: M[]) => l.reduce((a, t) => a + tiyn(t.amount), 0) / 100;
export const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU').replace(/\u00a0/g, ' ') + ' ₸';
// «4,100,000», «4.100.000», «4 100 000 ₸», «14,5» — бәрі дұрыс оқылады; түсініксіз болса NaN
// decimal: пайыз сияқты бөлшек сан, «14.125» мыңдық деп оқылмайды
export const toNumber = (s: string, decimal = false) => {
  let v = String(s).replace(/[\s\u00a0\u202f₸%]/g, '');
  if (decimal) v = v.replace(',', '.');
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(v)) v = v.replace(/,/g, '');
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(v)) v = v.replace(/\./g, '').replace(',', '.');
  else v = v.replace(',', '.');
  return v ? Number(v) : NaN;
};
export const parseAmount = (s: string) => { const n = toNumber(s); return Number.isFinite(n) && n > 0 ? tiyn(n) / 100 : 0; };
export const catName = (c: string) => c.trim() || 'Санатсыз';

// Кез келген күннің соңындағы қалдық. Енгізілген қалдықтан кейінгі операциялар қосылады, алдыңғылары кері есептеледі.
// Қалдық енгізілмесе, белгісіз (null).
export function balanceOf(a: A, list: M[], date = '9999-12-31'): number | null {
  if (!a.balanceDate) return null;
  let v = tiyn(a.balance);
  for (const t of list) {
    const n = tiyn(t.amount);
    let e = 0;
    if (t.account === a.id) e += t.type === 'income' ? n : -n;
    if (t.type === 'transfer' && t.toAccount === a.id) e += n;
    if (!e) continue;
    const after = t.date > a.balanceDate || (t.date === a.balanceDate && t.created > a.balanceAt);
    if (after && t.date <= date) v += e;
    if (!after && t.date > date) v -= e;
  }
  return v / 100;
}

export function csvRows(text: string): string[][] {
  const s = text.replace(/^\ufeff/, ''), first = s.slice(0, s.indexOf('\n') + 1 || s.length);
  const sep = first.split(';').length > first.split(',').length ? ';' : ',';
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

export interface Parsed { items: M[]; accounts: { id: string; name: string; kind: string }[]; errors: string[]; total: number; lookalike: number }
const NEED = ['date', 'categoryName', 'comment', 'outcomeAccountName', 'outcome', 'outcomeCurrencyShortTitle', 'incomeAccountName', 'income', 'incomeCurrencyShortTitle'];
const num = (s: string) => (s.trim() ? Number(s.replace(/\s/g, '').replace(',', '.')) : 0);
export const accKind = (name: string) => (/долг|қарыз/i.test(name) ? 'debt' : /налич|қолма/i.test(name) ? 'cash' : 'bank');

// Дзен-мани CSV-ін оқиды. Түсініксіз жолды болжап өзгертпейді: қате тізіміне жазады.
export function parseZenmoney(text: string): Parsed {
  const rows = csvRows(text), head = (rows[0] ?? []).map((h) => h.trim());
  const miss = NEED.filter((k) => !head.includes(k));
  if (miss.length) throw new Error('Бұл Дзен-мани файлы емес: ' + miss.join(', ') + ' бағаны жоқ.');
  const items: M[] = [], errors: string[] = [], accounts = new Map<string, { id: string; name: string; kind: string }>(), seen = new Map<string, number>(), looks = new Map<string, number>();
  const acc = (name: string) => { const id = 'account:' + name; accounts.set(id, { id, name, kind: accKind(name) }); return id; };
  rows.slice(1).forEach((r, i) => {
    const x = (k: string) => (r[head.indexOf(k)] ?? '').trim();
    const bad = (why: string) => errors.push(`${i + 2}-жол: ${why}`);
    const date = x('date'), out = num(x('outcome')), inc = num(x('income'));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad('күні түсініксіз');
    if (!Number.isFinite(out) || !Number.isFinite(inc) || out < 0 || inc < 0 || (!out && !inc)) return bad('сомасы түсініксіз');
    if ((out && x('outcomeCurrencyShortTitle') !== 'KZT') || (inc && x('incomeCurrencyShortTitle') !== 'KZT')) return bad('теңгеден басқа валюта (әзірге қабылданбайды)');
    const outAcc = x('outcomeAccountName'), inAcc = x('incomeAccountName');
    let type: Money['type'] = out ? 'expense' : 'income';
    if (out && inc) { if (outAcc === inAcc || tiyn(out) !== tiyn(inc)) return bad('аударымның сомасы не шоты сәйкес емес'); type = 'transfer'; }
    const main = type === 'income' ? inAcc : outAcc;
    if (!main) return bad('шоты жоқ');
    const key = [x('createdDate'), date, out, inc, outAcc, inAcc].join('|'), n = seen.get(key) ?? 0;
    seen.set(key, n + 1);
    const look = [date, x('categoryName'), out, inc].join('|'); looks.set(look, (looks.get(look) ?? 0) + 1);
    const created = Date.parse(x('createdDate').replace(' ', 'T') + 'Z');
    items.push({ id: `money:zm:${key}${n ? '#' + n : ''}`, date, type, amount: tiyn(out || inc) / 100, category: r[head.indexOf('categoryName')] ?? '', account: acc(main), toAccount: type === 'transfer' ? acc(inAcc) : '', note: x('comment'), payee: x('payee'), source: 'zenmoney', created: Number.isFinite(created) ? created : 0 });
  });
  return { items, accounts: [...accounts.values()], errors, total: rows.length - 1, lookalike: [...looks.values()].reduce((a, v) => a + v - 1, 0) };
}

// Кезең кілті: '2026' (жыл), '2026-Q4' (тоқсан), '2026-12' (ай)
export type Span = 1 | 3 | 12;
export const periodKey = (month: string, span: Span) => (span === 12 ? month.slice(0, 4) : span === 3 ? `${month.slice(0, 4)}-Q${Math.ceil(+month.slice(5, 7) / 3)}` : month.slice(0, 7));
export const inPeriod = (date: string, key: string) => (key.includes('..') ? date >= key.slice(0, 10) && date <= key.slice(12) : key[5] === 'Q' ? date.startsWith(key.slice(0, 4)) && Math.ceil(+date.slice(5, 7) / 3) === +key[6] : date.startsWith(key));
