// Тамақтану күнделігінің есебі. Тек тіркелген жазбадан шығады; бос өріс 0 болып саналмайды, есептен тыс қалады.
import type { Meal } from '../lib/types';
import { addDays, diffDays, weekday } from '../lib/dates';

export type M = Meal & { id: string };
export const KINDS: [string, string][] = [['breakfast', 'Таңғы ас'], ['lunch', 'Түскі ас'], ['dinner', 'Кешкі ас'], ['snack', 'Тіскебасар']];
export const SIZES: [string, string][] = [['small', 'Аз'], ['mid', 'Орташа'], ['big', 'Көп']];
export const WHY: [string, string][] = [['hunger', 'Физикалық аштық'], ['habit', 'Әдет бойынша'], ['bored', 'Іш пысу'], ['stress', 'Стресс'], ['tired', 'Шаршау'], ['sad', 'Көңілсіздік'], ['lonely', 'Жалғыздық'], ['seen', 'Тамақ көріп қалдым'], ['social', 'Қонақта, адамдармен'], ['other', 'Басқа']];
export const EMOTION = ['bored', 'stress', 'tired', 'sad', 'lonely'];
export const FEEL: [string, string][] = [['light', 'Жеңіл'], ['ok', 'Жақсы'], ['heavy', 'Ауыр, жайсыз']];
export const ENERGY: [string, string][] = [['low', 'Аз'], ['mid', 'Қалыпты'], ['high', 'Көп']];
export const YESNO: [string, string][] = [['yes', 'Иә'], ['no', 'Жоқ']];
export const nameOf = (l: [string, string][], k: string) => l.find((x) => x[0] === k)?.[1] ?? '';
export const num = (s: string) => (/^(10|\d)$/.test(s) ? Number(s) : null);
const text = (l: [number, string][], n: number | null) => (n === null ? '' : l.find(([max]) => n <= max)![1]);
export const hungerText = (n: number | null) => text([[0, 'мүлдем аш емеспін'], [2, 'өте аз аштық'], [4, 'жеңіл аштық'], [6, 'қалыпты аштық'], [8, 'қатты аштық'], [10, 'өте қатты аштық']], n);
export const fullText = (n: number | null) => text([[0, 'мүлдем тоқ емеспін'], [2, 'аздап қана тойдым'], [4, 'әлі ашпын'], [6, 'жайлы, қалыпты тоқтық'], [7, 'жақсы тойдым'], [8, 'шамадан тыс тоқтық'], [9, 'өте қатты тойдым'], [10, 'шектен тыс, жайсыз']], n);

// ── деңгей ── негізі тоқтық; қалған белгілер бірге тұрғанда ғана бір саты жоғарылатады. 7 балл жалғыз өзі артық емес.
export type Level = 'low' | 'normal' | 'comfort' | 'extra' | 'over';
export const LEVELS: [Level, string, string][] = [['low', 'Толық тоймадым', 'var(--mute)'], ['normal', 'Қалыпты тамақтану', 'var(--ok)'], ['comfort', 'Жайлы тоқтық', 'var(--accent)'], ['extra', 'Артық тоқтық', 'var(--warn)'], ['over', 'Шамадан тыс тамақтану', 'var(--bad)']];
export function levelOf(m: Meal): { level: Level; why: string[]; own: boolean } | null {
  const f = num(m.full), h = num(m.hunger); if (f === null) return null;
  const signs = [m.more === 'yes' && 'жоспардан артық жедім', m.feel === 'heavy' && 'тамақтан кейін ауыр болды', m.size === 'big' && 'мөлшері көп', h !== null && h <= 2 && 'аштықсыз бастадым'].filter(Boolean) as string[];
  const order = LEVELS.map((l) => l[0]), base: Level = f <= 4 ? 'low' : f <= 6 ? 'normal' : f === 7 ? 'comfort' : f === 8 ? 'extra' : 'over';
  // өз сезімі (артық жедім / ауыр) және тағы бір белгі бірге болуы керек
  const up = f >= 5 && signs.length >= 2 && (m.more === 'yes' || m.feel === 'heavy');
  const auto: Level = !up ? base : f <= 7 ? 'extra' : order[Math.min(4, order.indexOf(base) + 1)];
  const own = order.includes(m.own as Level);
  return { level: own ? (m.own as Level) : auto, own, why: own ? ['өз бағаңыз'] : [`тоқтық ${f}`, ...(up || base === 'extra' || base === 'over' ? signs : [])] };
}
export const isExtra = (m: Meal) => { const l = levelOf(m)?.level; return l === 'extra' || l === 'over'; };
export const isGood = (m: Meal) => { const l = levelOf(m)?.level; return l === 'normal' || l === 'comfort'; };
export const isEmotional = (m: Meal) => m.why.some((w) => EMOTION.includes(w));
export const noHunger = (m: Meal) => { const h = num(m.hunger); return h !== null && h <= 2; };
export const hourOf = (m: Meal) => Number(m.time.slice(0, 2));
export const byTime = (a: Meal, b: Meal) => (a.date + a.time).localeCompare(b.date + b.time);
export const PARTS: [string, string, (h: number) => boolean][] = [['morning', 'Таңертең (05–11)', (h) => h >= 5 && h < 11], ['day', 'Күндіз (11–17)', (h) => h >= 11 && h < 17], ['evening', 'Кешке (17–22)', (h) => h >= 17 && h < 22], ['night', 'Түнде (22–05)', (h) => h >= 22 || h < 5]];
export const partOf = (m: Meal) => PARTS.find((p) => p[2](hourOf(m)))![0];

// уақытына қарай болжам: сол күні негізгі ас жазылып қойса, тіскебасар
export function guessKind(time: string, day: Meal[]) {
  const h = Number(time.slice(0, 2)), k = h >= 5 && h < 11 ? 'breakfast' : h >= 11 && h < 16 ? 'lunch' : h >= 17 && h < 22 ? 'dinner' : 'snack';
  return day.some((m) => m.kind === k) ? 'snack' : k;
}
// бұрын жазылған тамақтар: осы түрдегілері бірінші, жиілігі мен соңғы уақыты бойынша
export function recentFoods(all: Meal[], kind: string, n = 6) {
  const m = new Map<string, { name: string; score: number; last: string }>();
  for (const x of [...all].sort(byTime)) { const t = x.food.trim(); if (!t || t.length > 60) continue; const k = t.toLowerCase(), o = m.get(k); m.set(k, { name: t, last: x.date + x.time, score: (o?.score ?? 0) + (x.kind === kind ? 3 : 1) }); }
  return [...m.values()].sort((a, b) => b.score - a.score || b.last.localeCompare(a.last)).slice(0, n).map((x) => x.name);
}

// ── санақ ──
const mean = (l: (number | null)[]) => { const x = l.filter((v): v is number => v !== null); return x.length ? Math.round((x.reduce((a, b) => a + b, 0) / x.length) * 10) / 10 : null; };
export const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : null);
export function sum(all: M[], from: string, to: string) {
  const l = all.filter((m) => m.date >= from && m.date <= to).sort(byTime), rated = l.filter((m) => levelOf(m)), hungry = l.filter((m) => num(m.hunger) !== null), reasons = l.filter((m) => m.why.length);
  const levels = Object.fromEntries(LEVELS.map(([k]) => [k, rated.filter((m) => levelOf(m)!.level === k).length])) as Record<Level, number>;
  const days = new Set(l.map((m) => m.date)).size, count = (f: (m: M) => boolean) => l.filter(f).length;
  return { list: l, total: l.length, days, perDay: days ? Math.round((l.length / days) * 10) / 10 : null, kinds: Object.fromEntries(KINDS.map(([k]) => [k, count((m) => m.kind === k)])) as Record<string, number>,
    hunger: mean(l.map((m) => num(m.hunger))), full: mean(l.map((m) => num(m.full))), rated: rated.length, hungry: hungry.length, reasons: reasons.length, levels,
    good: levels.normal + levels.comfort, extra: levels.extra + levels.over, none: count(noHunger), emotional: count(isEmotional), why: Object.fromEntries(WHY.map(([k]) => [k, count((m) => m.why.includes(k))])) as Record<string, number>,
    phone: count((m) => m.phone === 'yes'), phoneOf: count((m) => !!m.phone), fast: count((m) => m.slow === 'no'), slowOf: count((m) => !!m.slow), evening: count((m) => hourOf(m) >= 18 || hourOf(m) < 5) };
}
export type Sum = ReturnType<typeof sum>;

export const MIN = 5; // топта осыдан аз жазба болса, салыстырылмайды
export interface Rate { key: string; name: string; n: number; of: number; pct: number }
const rate = (key: string, name: string, l: M[]): Rate => { const r = l.filter((m) => levelOf(m)), n = r.filter(isExtra).length; return { key, name, n, of: r.length, pct: pct(n, r.length) ?? 0 }; };
export const byPart = (l: M[]) => PARTS.map(([k, name]) => rate(k, name, l.filter((m) => partOf(m) === k)));
const WD = ['Дүйсенбі', 'Сейсенбі', 'Сәрсенбі', 'Бейсенбі', 'Жұма', 'Сенбі', 'Жексенбі'];
export const byWeekday = (l: M[]) => WD.map((name, i) => rate(String(i), name, l.filter((m) => weekday(m.date) === i)));
export const hungryAt = (l: M[]) => PARTS.map(([k, name]) => { const x = l.filter((m) => partOf(m) === k && num(m.hunger) !== null); return { key: k, name, n: x.filter((m) => num(m.hunger)! >= 7).length, of: x.length }; });
// ең жиісі: саны жеткілікті және басқалардан анық көп болғанда ғана
export function peak(l: Rate[]) { const x = l.filter((r) => r.of >= MIN && r.n > 0).sort((a, b) => b.pct - a.pct), rest = l.filter((r) => r.of >= MIN); return x.length && rest.length > 1 && x[0].pct > rest.filter((r) => r !== x[0]).reduce((a, r) => Math.max(a, r.pct), 0) ? x[0] : null; }

// ── заңдылықтар ── бір жағдай бар және жоқ жазбалар салыстырылады: екі топта да кемі 5 жазба, айырмасы кемі 20 пайыздық тармақ
export interface Pattern { key: string; name: string; a: Rate; b: Rate; diff: number; tip: string }
export function patterns(l: M[], sport: Set<string> = new Set()): { enough: boolean; found: Pattern[]; checked: string[]; waiting: string[] } {
  const lunch = new Map<string, boolean>(); l.forEach((m) => lunch.set(m.date, (lunch.get(m.date) ?? false) || m.kind === 'lunch'));
  const days = new Set(l.map((m) => m.date)), sported = [...sport].some((d) => days.has(d));
  const F: [string, string, (m: M) => boolean | null, string][] = [
    ['phone', 'Телефон қарап жегенде', (m) => (m.phone ? m.phone === 'yes' : null), 'Күніне бір негізгі асты телефонсыз жеп, айырмасын байқап көріңіз.'],
    ['fast', 'Асығып жегенде', (m) => (m.slow ? m.slow === 'no' : null), 'Бір асты әдейі баяу жеп, тоқтық қалай өзгеретінін белгілеңіз.'],
    ['tired', 'Шаршағанда', (m) => (m.why.length ? m.why.includes('tired') : null), 'Шаршағанда тамақтан бұрын 10 минут демалып көріп, аштықты содан кейін белгілеңіз.'],
    ['stress', 'Стресс кезінде', (m) => (m.why.length ? m.why.includes('stress') : null), 'Стресс сезілгенде бірінші аштықты белгілеп, себебін бір сөзбен жазыңыз.'],
    ['bored', 'Іш пысқанда', (m) => (m.why.length ? m.why.includes('bored') : null), 'Іш пысқанда жасайтын екі-үш басқа істі алдын ала жазып қойыңыз.'],
    ['sad', 'Көңілсіз кезде', (m) => (m.why.length ? m.why.includes('sad') : null), 'Көңілсіз кезде жақын адамға жазу не серуен көмектесе ме, соны байқаңыз.'],
    ['none', 'Аштықсыз бастағанда', (m) => (num(m.hunger) === null ? null : noHunger(m)), 'Тамақ алдында аштықты белгілеп алыңыз, сол бір сәт таңдауға уақыт береді.'],
    ['starving', 'Қатты ашыққанда (7–10)', (m) => (num(m.hunger) === null ? null : num(m.hunger)! >= 7), 'Аштық қаттылана бастайтын уақытты қарап, тамақты сәл ертерек жеп көріңіз.'],
    ['evening', 'Сағат 18-ден кейін', (m) => hourOf(m) >= 18 || hourOf(m) < 5, 'Кешкі астың алдында аштық пен шаршауды бөлек белгілеп көріңіз.'],
    ['weekend', 'Демалыс күндері', (m) => weekday(m.date) >= 5, 'Демалыс күні негізгі астардың уақытын жұмыс күніндегіге жақындатып көріңіз.'],
    ['nolunch', 'Түскі ас жазылмаған күні', (m) => (m.kind === 'lunch' ? null : !lunch.get(m.date)), 'Бірнеше күн түскі асты өткізбей, кеште айырма бола ма, соны қараңыз.'],
    ['sport', 'Спорт болған күні', (m) => (sported ? sport.has(m.date) : null), 'Спорт күндері тамақтан бұрын аштықты белгілеп отырыңыз.'],
  ];
  const rated = l.filter((m) => levelOf(m)), found: Pattern[] = [], checked: string[] = [], waiting: string[] = [];
  for (const [key, name, f, tip] of F) {
    const a = rate(key, name, rated.filter((m) => f(m) === true)), b = rate('!' + key, 'қалған кезде', rated.filter((m) => f(m) === false));
    if (a.of < MIN || b.of < MIN) { waiting.push(name); continue; }
    checked.push(name); if (Math.abs(a.pct - b.pct) >= 20) found.push({ key, name, a, b, diff: a.pct - b.pct, tip });
  }
  return { enough: checked.length > 0, found: found.sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff)), checked, waiting };
}
export const patternText = (p: Pattern) => `${p.name} артық тоқтық ${p.a.of} жазбаның ${p.a.n}-інде (${p.a.pct}%), қалған кезде ${p.b.of} жазбаның ${p.b.n}-інде (${p.b.pct}%).`;

// ── сөзбен қорытынды ── әр сөйлем бір есептелген санға сүйенеді
export function story(s: Sum, unit: 'd' | 'w' | 'm' | 'q' | 'y'): string[] {
  if (!s.total) return [];
  const when = { d: 'Бұл күні', w: 'Бұл аптада', m: 'Бұл айда', q: 'Бұл тоқсанда', y: 'Бұл жылы' }[unit], out = [`${when} ${s.total} рет тамақтандыңыз${unit === 'd' ? '' : `, жазба ${s.days} күнде бар`}.`];
  if (s.rated) out.push(`Тоқтық белгіленген ${s.rated} жазбаның ${s.good}-інде қалыпты не жайлы тоқтық${s.extra ? `, ${s.extra}-інде артық тоқтық` : ', артық тоқтық болған жоқ'}.`);
  else out.push('Тоқтық белгіленбеген, сондықтан артық тоқтық туралы айту мүмкін емес.');
  if (s.extra >= 2) { const at = byPart(s.list).filter((p) => p.n).sort((a, b) => b.n - a.n); if (at.length && at[0].n > s.extra / 2) out.push(`Артық тоқтықтың көбі (${at[0].n}/${s.extra}): ${at[0].name.toLowerCase()}.`); }
  if (s.none) out.push(`${s.none} рет аштық өте аз кезде (0–2) басталды.`);
  if (s.emotional) { const top = EMOTION.map((k) => [k, s.why[k]] as const).sort((a, b) => b[1] - a[1])[0]; out.push(`${s.emotional} рет себебі ретінде көңіл күй белгіленді, жиісі: ${nameOf(WHY, top[0]).toLowerCase()} (${top[1]}).`); }
  return out;
}
// күннің бір негізгі байқауы
export function dayNote(s: Sum): string {
  if (!s.rated && !s.hungry) return 'Аштық пен тоқтық белгіленсе, осы жерде күннің ерекшелігі шығады.';
  const worst = s.list.filter(isExtra).sort((a, b) => Number(b.full) - Number(a.full))[0];
  if (worst) return `${worst.time} кезінде тоқтық ${worst.full} болды: аштық ${worst.hunger || 'белгіленбеген'}${worst.why.length ? `, себебі ${worst.why.map((w) => nameOf(WHY, w).toLowerCase()).join(', ')}` : ''}.`;
  if (s.emotional) return 'Көңіл күйге байланысты тамақтану болды, бірақ артық тоқтыққа жетпеді.';
  if (s.rated === s.total && s.good === s.rated) return 'Белгіленген тамақтың бәрі қалыпты не жайлы тоқтықпен аяқталды.';
  const gap = s.list.slice(1).map((m, i) => ({ m, h: mins(m) - mins(s.list[i]) })).sort((a, b) => b.h - a.h)[0];
  return gap && gap.h >= 360 ? `Ең ұзақ аралық ${Math.floor(gap.h / 60)} сағат${gap.h % 60 ? ` ${gap.h % 60} минут` : ''}, содан кейінгі аштық ${gap.m.hunger || 'белгіленбеген'}.` : 'Бұл күні ерекше ауытқу байқалмайды.';
}
const mins = (m: Meal) => Number(m.time.slice(0, 2)) * 60 + Number(m.time.slice(3));

// ── салыстыру ── үлес пайызбен, екі кезеңде де кемі 5 бағаланған жазба болса ғана
export interface Change { name: string; now: number; before: number; unit: string; good: boolean | null }
export function changes(a: Sum, b: Sum): Change[] {
  const row = (name: string, n1: number, d1: number, n2: number, d2: number, up: 1 | -1): Change | null => { if (d1 < MIN || d2 < MIN) return null; const now = pct(n1, d1)!, before = pct(n2, d2)!; return { name, now, before, unit: '%', good: now === before ? null : (now - before) * up > 0 }; };
  return [row('Артық тоқтық үлесі', a.extra, a.rated, b.extra, b.rated, -1), row('Қалыпты және жайлы тоқтық үлесі', a.good, a.rated, b.good, b.rated, 1), row('Көңіл күйге байланысты тамақтану', a.emotional, a.reasons, b.emotional, b.reasons, -1), row('Аштықсыз тамақтану', a.none, a.hungry, b.none, b.hungry, -1), row('Телефон қарап тамақтану', a.phone, a.phoneOf, b.phone, b.phoneOf, -1), row('Асығып тамақтану', a.fast, a.slowOf, b.fast, b.slowOf, -1), row('Аштығы белгіленген жазба', a.hungry, a.total, b.hungry, b.total, 1)].filter(Boolean) as Change[];
}
export const daysFrom = (from: string, to: string) => Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i));
