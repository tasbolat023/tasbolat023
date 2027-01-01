// Сома жолындағы калькулятор: 1200+500×2. Алдымен × ÷, сосын + −. Соңында тұрған белгі еленбейді
import { tiyn, toNumber } from './money';

const OPS = /[+\-−–*×x·/÷:]/i;
const norm = (c: string) => (/[*×x·]/i.test(c) ? '×' : /[/÷:]/.test(c) ? '÷' : c === '+' ? '+' : '−');
export const isOp = (c: string) => !!c && OPS.test(c);
// түсініксіз не теріс болса 0: ондай сома сақталмайды
export function calc(s: string): { value: number; busy: boolean } {
  const nums: string[] = [''], ops: string[] = []; let busy = false;
  for (const c of s.replace(/₸/g, '')) if (isOp(c)) { if (!nums[nums.length - 1].trim()) { if (!ops.length) return { value: 0, busy: true }; ops[ops.length - 1] = norm(c); } else { ops.push(norm(c)); nums.push(''); } busy = true; } else nums[nums.length - 1] += c;
  if (nums.length > 1 && !nums[nums.length - 1].trim()) { nums.pop(); ops.pop(); }
  const v = nums.map((n) => toNumber(n)); if (v.some((n) => !Number.isFinite(n))) return { value: 0, busy };
  const sum = [v[0]], sign = [1];
  ops.forEach((o, i) => { const n = v[i + 1], k = sum.length - 1; if (o === '×') sum[k] *= n; else if (o === '÷') sum[k] = n ? sum[k] / n : NaN; else { sum.push(n); sign.push(o === '+' ? 1 : -1); } });
  const t = sum.reduce((a, n, i) => a + n * sign[i], 0), r = Number.isFinite(t) ? tiyn(t) / 100 : 0; return { value: r > 0 ? r : 0, busy };
}
// белгі қосу: қатар екі белгі тұрмайды, бос жолдың басына қойылмайды
export function addOp(s: string, op: string) { const t = s.trimEnd(); if (!t) return s; return (isOp(t[t.length - 1]) ? t.slice(0, -1) : t) + op; }
export const plain = (n: number) => String(n).replace('.', ',');

// ── бөліп жазу ── жалпы сома жазылса, бос қалған бір жолға қалғаны түседі
export interface Part { category: string; amount: string }
export function split(total: string, parts: Part[]): { rows: { category: string; amount: number; auto: boolean }[]; sum: number; error: string } {
  const all = total.trim() ? calc(total).value : 0, v = parts.map((p) => (p.amount.trim() ? calc(p.amount).value : 0)), blank = parts.filter((p) => !p.amount.trim()).length, given = v.reduce((a, n) => a + tiyn(n), 0) / 100, rest = (tiyn(all) - tiyn(given)) / 100;
  const rows = parts.map((p, i) => ({ category: p.category, amount: p.amount.trim() ? v[i] : blank === 1 && all ? Math.max(0, rest) : 0, auto: !p.amount.trim() && blank === 1 && all > 0 && rest > 0 })), sum = rows.reduce((a, r) => a + tiyn(r.amount), 0) / 100, money = (n: number) => `${Math.round(n * 100) / 100}`.replace('.', ',') + ' ₸';
  const bad = parts.find((p, i) => p.amount.trim() && !v[i]);
  const error = parts.length < 2 ? 'Кемі екі санат таңдаңыз.' : bad ? `«${bad.category}» сомасы дұрыс емес.` : total.trim() && !all ? 'Жалпы сома дұрыс емес.' : all && rest < 0 ? `Бөлінгені жалпысынан ${money(-rest)} көп.` : rows.some((r) => !r.amount) ? 'Әр санаттың сомасын жазыңыз.' : all && tiyn(sum) !== tiyn(all) ? `Жалпысынан ${money(rest)} бөлінбей қалды.` : '';
  return { rows, sum, error };
}
