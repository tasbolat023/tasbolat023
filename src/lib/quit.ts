// «Зиянды әдеттер» есебі. Бәрі сақталған сәттер мен қазіргі уақыттан шығады.
import { iso } from './dates';
import type { Quit, QuitCost, QuitRelapse } from './types';

export const DAY = 86400000;
export const localDate = (ms: number) => { const d = new Date(ms); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
export const localTime = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const toMs = (date: string, time: string) => new Date(`${date}T${time || '00:00'}`).getTime();

export interface Period { from: number; to: number; open: boolean; reason: string; relapseId: string | null }
// Әр қайта бастау алдыңғы кезеңді жауып, жаңасын ашады; ештеңе өшпейді
export function periods(q: Quit, relapses: (QuitRelapse & { id: string })[], now: number): Period[] {
  let from = Date.parse(q.start);
  const out: Period[] = [];
  for (const r of [...relapses].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    const at = Math.max(from, Date.parse(r.at));
    out.push({ from, to: at, open: false, reason: r.reason, relapseId: r.id });
    from = at;
  }
  out.push({ from, to: Math.max(from, now), open: true, reason: '', relapseId: null });
  return out;
}
export const length = (p: Period) => p.to - p.from;
export const fullDays = (ms: number) => Math.floor(Math.max(0, ms) / DAY);
export const split = (ms: number) => { const s = Math.floor(Math.max(0, ms) / 1000); return { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 }; };

// Сол күні күшінде болған күндік шығын
export function costOn(costs: QuitCost[], date: string) {
  let best: QuitCost | undefined;
  for (const c of costs) if (c.from <= date && (!best || c.from > best.from)) best = c;
  return best?.amount ?? 0;
}
// Үнем әр толық тәулік біткен сәтте қосылады
export function savings(ps: Period[], costs: QuitCost[]) {
  const out: { at: number; amount: number }[] = [];
  if (!costs.length) return out;
  for (const p of ps) for (let i = 0; i < fullDays(length(p)); i++) out.push({ at: p.from + (i + 1) * DAY, amount: costOn(costs, localDate(p.from + i * DAY)) });
  return out;
}
export const sum = (xs: { amount: number }[]) => xs.reduce((a, x) => a + x.amount, 0);

export type Span = 'month' | 'quarter' | 'year';
export function span(kind: Span, offset: number, now: number) {
  const d = new Date(now), y = d.getFullYear(), step = kind === 'month' ? 1 : kind === 'quarter' ? 3 : 12;
  const first = Math.floor(d.getMonth() / step) * step + offset * step;
  const from = new Date(y, first, 1), to = new Date(y, first + step, 1);
  return { from: from.getTime(), to: to.getTime(), year: from.getFullYear(), month: from.getMonth() };
}
export function inSpan(ps: Period[], money: { at: number; amount: number }[], from: number, to: number) {
  return {
    time: ps.reduce((a, p) => a + Math.max(0, Math.min(p.to, to) - Math.max(p.from, from)), 0),
    saved: sum(money.filter((x) => x.at >= from && x.at < to)),
    relapses: ps.filter((p) => !p.open && p.to >= from && p.to < to).length,
  };
}

// Сусын ба: белгішесінен немесе атауынан танылады. «Школа», «шоколад» сияқты сөздер қате танылмайды.
const DRINK = ['cola', 'coca', 'pepsi', 'fanta', 'sprite', 'coffee', 'energy', 'juice', 'beer', 'кола', 'колу', 'пепси', 'фанта', 'спрайт', 'напит', 'сусын', 'сода', 'газир', 'газдалған', 'кофе', 'энергетик', 'лимонад', 'шырын', 'пиво', 'алкоголь', 'арақ', 'шарап', 'квас', 'компот'], SHORT = ['чай', 'шай', 'сок', 'сыра', 'tea', 'вино', 'водка', 'вода', 'су'];
export const isDrink = (title: string, icon = '') => ['🥤', '🍺', '☕'].includes(icon) || title.toLowerCase().split(/[^\p{L}]+/u).some((w) => DRINK.some((d) => w.startsWith(d)) || SHORT.includes(w));
