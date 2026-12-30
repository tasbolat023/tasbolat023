// Депозит калькуляторы. Пайыз күн сайын есептеледі (жылдық номиналды мөлшерлеме / 365), төлеу күні тиынға дейін дөңгелектеледі.
import { addDays, addMonths, daysInMonth } from './dates';

export interface DepInput { initial: number; rate: number; months: number; topup: number; topupDay: number; capitalize: boolean; every: number; start: string }
export interface DepRow { n: number; date: string; topup: number; interest: number; balance: number }
export interface DepResult { rows: DepRow[]; topups: number; interest: number; balance: number; effective: number }

export function calcDeposit(p: DepInput): DepResult {
  const cents = (n: number) => Math.round(n * 100);
  let body = cents(p.initial), paid = 0, accrued = 0, added = 0, interest = 0, mTop = 0, mInt = 0, n = 1;
  const rows: DepRow[] = [], top = cents(p.topup);
  let day = p.start, border = addMonths(p.start, 1);
  while (n <= p.months) {
    const y = +day.slice(0, 4), m = +day.slice(5, 7);
    if (top && day > p.start && +day.slice(8) === Math.min(p.topupDay, daysInMonth(y, m))) { body += top; added += top; mTop += top; }
    accrued += (body * p.rate) / 100 / 365;
    day = addDays(day, 1);
    if (day < border) continue;
    if ((p.every > 0 && n % p.every === 0) || n === p.months) {
      const x = Math.round(accrued);
      accrued = 0; interest += x; mInt += x;
      if (p.capitalize) body += x; else paid += x;
    }
    rows.push({ n, date: day, topup: mTop / 100, interest: mInt / 100, balance: (body + paid) / 100 });
    mTop = 0; mInt = 0; n++;
    border = addMonths(p.start, n);
  }
  const r = p.rate / 100;
  const effective = p.capitalize && p.every > 0 ? (Math.pow(1 + (r * p.every) / 12, 12 / p.every) - 1) * 100 : p.rate;
  return { rows, topups: added / 100, interest: interest / 100, balance: (body + paid) / 100, effective };
}
