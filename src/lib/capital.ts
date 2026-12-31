// Капитал = активтер − міндеттемелер. Бәрі тиынмен есептеледі, ештеңе екі рет саналмайды:
// банк, қолма-қол, депозит тек «шоттардан», мүлік пен кредит тек қолмен енгізілген тізімнен алынады.
import type { Asset, AssetValue } from './types';
import { addDays, addMonths } from './dates';
import { balanceOf, tiyn, type A, type M } from './money';

export type Item = Asset & { id: string };
export type Value = AssetValue & { id: string };
export const GROUPS: [string, string, boolean][] = [
  ['invest', 'Инвестициялар', false], ['property', 'Жылжымайтын мүлік', false], ['car', 'Көлік', false], ['other', 'Басқа активтер', false],
  ['loan', 'Қарыздар', true], ['credit', 'Кредиттер', true], ['liability', 'Басқа міндеттемелер', true],
  ['tracked', 'Кредит (капиталдан азайтылмайды)', true],
];
export const isDebt = (g: string) => !!GROUPS.find((x) => x[0] === g)?.[2];

export function valueAt(item: string, values: Value[], date: string): number | null {
  let best: Value | null = null;
  for (const v of values) if (v.asset === item && v.date <= date && (!best || v.date > best.date || (v.date === best.date && v.at > best.at))) best = v;
  return best ? best.value : null;
}

// Қолмен қойылған капитал: күні бар жазбалар, соңғысы күшінде
export const MANUAL = 'capital:manual';
export const manualAt = (values: Value[], date: string) => values.filter((v) => v.asset === MANUAL && v.date <= date).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at)[0] as Value | undefined;
export function withManual(points: Point[], values: Value[], today: string): Point[] {
  const first = values.filter((v) => v.asset === MANUAL).map((v) => v.date).sort()[0]?.slice(0, 7), now = today.slice(0, 7);
  if (!first) return points;
  const out = points.filter((p) => p.month < first);
  for (let m = first; m <= now && out.length < 600; m = addMonths(m + '-01', 1).slice(0, 7)) out.push({ month: m, net: manualAt(values, m === now ? today : monthEnd(m))!.value });
  return out;
}

export interface Line { group: string; name: string; value: number }
export interface Snap { assets: Line[]; debts: Line[]; A: number; L: number; net: number; missing: string[]; tracked: Line[] }
const ACC_GROUP: Record<string, string> = { bank: 'Банктегі ақша', cash: 'Қолма-қол ақша', deposit: 'Депозиттер', saving: 'Жинақ шоттары', debt: 'Маған қарыз', other: 'Басқа шоттар' };

export function snapshot(accounts: A[], list: M[], items: Item[], values: Value[], date: string, minus = true): Snap {
  const assets: Line[] = [], debts: Line[] = [], tracked: Line[] = [], missing: string[] = [];
  for (const a of accounts) {
    const b = balanceOf(a, list, date);
    if (b === null) missing.push(a.name);
    else if (b > 0) assets.push({ group: ACC_GROUP[a.kind] ?? 'Басқа шоттар', name: a.name, value: b });
    else if (b < 0) debts.push({ group: a.kind === 'debt' ? 'Қарыздар' : 'Басқа міндеттемелер', name: a.name, value: -b });
  }
  for (const it of items) {
    const v = valueAt(it.id, values, date);
    if (v) (it.group === 'tracked' ? tracked : isDebt(it.group) ? debts : assets).push({ group: GROUPS.find((x) => x[0] === it.group)?.[1] ?? 'Басқа', name: it.name, value: v });
  }
  const total = (l: Line[]) => l.reduce((s, x) => s + tiyn(x.value), 0);
  return { assets, debts, A: total(assets) / 100, L: total(debts) / 100, net: (total(assets) - (minus ? total(debts) : 0)) / 100, missing, tracked };
}

export const monthEnd = (month: string) => addDays(addMonths(month + '-01', 1), -1);
export interface Point { month: string; net: number }

// Тарих барлық бөлігі белгілі айдан ғана басталады: бағасы белгісіз мүлікті 0 деп алып, жалған өсім көрсетпейміз.
export function history(accounts: A[], list: M[], items: Item[], values: Value[], today: string, minus = true): { points: Point[]; from: string } {
  if ((!accounts.length && !items.length) || accounts.some((a) => !a.balanceDate)) return { points: [], from: '' };
  const starts: string[] = [];
  const firstTx = list.reduce((m, t) => (!m || t.date < m ? t.date : m), '');
  if (accounts.length) starts.push(firstTx || accounts.reduce((m, a) => (a.balanceDate > m ? a.balanceDate : m), ''));
  for (const it of items) {
    if (it.group === 'tracked' || (!minus && isDebt(it.group))) continue;
    const first = values.filter((v) => v.asset === it.id).reduce((m, v) => (!m || v.date < m ? v.date : m), '');
    if (first) starts.push(first);
  }
  if (!starts.length) return { points: [], from: '' };
  const from = starts.sort()[starts.length - 1].slice(0, 7), now = today.slice(0, 7), points: Point[] = [];
  for (let m = from; m <= now && points.length < 600; m = addMonths(m + '-01', 1).slice(0, 7)) {
    points.push({ month: m, net: snapshot(accounts, list, items, values, m === now ? today : monthEnd(m), minus).net });
  }
  return { points, from };
}

const span = (a: string, b: string) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7);
export function change(points: Point[], month: string) {
  const now = points[points.length - 1], base = points.find((p) => p.month === month);
  return now && base && base !== now ? { diff: (tiyn(now.net) - tiyn(base.net)) / 100, pct: base.net > 0 ? ((now.net - base.net) / base.net) * 100 : null } : null;
}

// Мақсат болжамы: соңғы 12 айдағы (немесе бар тарихтағы, кемінде 3 ай) орташа айлық өсім.
export function forecast(points: Point[], target: number, today: string) {
  const now = points[points.length - 1];
  if (!now) return null;
  const year = addMonths(today, -12).slice(0, 7), base = points.find((p) => p.month >= year)!;
  const months = span(base.month, now.month);
  const growth = (tiyn(now.net) - tiyn(base.net)) / 100;
  const left = Math.max(0, (tiyn(target) - tiyn(now.net)) / 100);
  const pace = months > 0 ? growth / months : 0;
  const need = months >= 3 && pace > 0 && left > 0 ? Math.ceil(left / pace) : null;
  return { base: base.month, months, growth, left, pct: target > 0 ? Math.max(0, (now.net / target) * 100) : 0, pace, need, when: need !== null && need <= 600 ? addMonths(today, need).slice(0, 7) : '' };
}
