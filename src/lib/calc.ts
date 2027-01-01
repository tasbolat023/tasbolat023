// Сома өрісіндегі калькулятор: «1500+990», «2490×2−500». Алдымен × ÷, сосын + −.
import { parseAmount, tiyn, toNumber } from './money';

export const OPS = ['+', '−', '×', '÷'] as const;
const SIGN: Record<string, string> = { '-': '−', '–': '−', '*': '×', x: '×', X: '×', х: '×', Х: '×', '/': '÷', ':': '÷' };
const norm = (s: string) => s.replace(/[-–*xXхХ/:]/g, (c) => SIGN[c]);
const TAIL = /[\s+−×÷]+$/;
export const isCalc = (s: string) => /[+−×÷]/.test(norm(s));
// соңында амал тұрса, жаңасы оның орнына қойылады; бос өріске амал қойылмайды
export const addOp = (s: string, op: string) => { const v = norm(s).replace(TAIL, ''); return v ? v + op : ''; };
// Дайын сома (тиынға дейін); есептеуге келмесе немесе нөлден аспаса 0
export function calcAmount(s: string): number {
  if (!isCalc(s)) return parseAmount(s);
  const parts = norm(s).replace(TAIL, '').split(/([+−×÷])/);
  const nums = parts.filter((_, i) => i % 2 === 0).map((x) => toNumber(x));
  if (nums.some((n) => !Number.isFinite(n))) return 0;
  let total = 0, term = nums[0];
  for (let i = 1; i < nums.length; i++) {
    const op = parts[i * 2 - 1], n = nums[i];
    if (op === '×') term *= n;
    else if (op === '÷') term /= n;
    else { total += term; term = op === '+' ? n : -n; }
  }
  total += term;
  return Number.isFinite(total) && total > 0 ? tiyn(total) / 100 : 0;
}
// Галочка: формуланың орнына нәтижесі жазылады, қате болса мәтін сол күйі қалады
export const settle = (s: string) => { const n = isCalc(s) ? calcAmount(s) : 0; return n ? String(n).replace('.', ',') : s; };
// Екі санатқа бөлгенде екіншісіне қалатын сома; бірінші бөлік жазылмаса немесе артық болса 0
export const restOf = (total: number, part: number) => (part > 0 && total > part ? (tiyn(total) - tiyn(part)) / 100 : 0);
