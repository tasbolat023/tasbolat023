// «Жаңа мен 2.0»: есептеу ғана. Барлық сан мен байқау сақталған жазбалардан шығады, ойдан ештеңе қосылмайды.
import { addDays, diffDays, shortDate } from '../lib/dates';
import type { Meal, NCheck, NDay, NLog, NPattern, NProg, NSess } from '../lib/types';
import { EMOTION } from '../food/model';
import { DIAG, KEY, MEDS, PATTERN, PLAN, PROFILE, type Block, type Med } from './content';

type Id<T> = T & { id: string };
export type Prog = Id<NProg>; export type Pat = Id<NPattern>; export type Log = Id<NLog>; export type Sess = Id<NSess>;
export interface Data { run: Prog; days: Map<number, NDay>; patterns: Pat[]; logs: Log[]; sess: Sess[]; checks: NCheck[]; meals: Meal[]; habits: { id: string; title: string; done: string[] }[]; today: string }

export const active = (all: Prog[]): Prog | undefined => all.filter((p) => !p.end).sort((a, b) => b.start.localeCompare(a.start) || a.id.localeCompare(b.id))[0];
export const runOn = (all: Prog[], date: string): Prog | undefined => all.filter((p) => p.start <= date && (!p.end || date <= p.end)).sort((a, b) => b.start.localeCompare(a.start) || a.id.localeCompare(b.id))[0];
export const dayId = (run: string, n: number) => `nday:${run.replace(/^nprog:/, '')}:${n}`;
export const lines = (t?: string) => (t ?? '').split('\n').map((x) => x.replace(/^\s*(?:[-•–]|\d+[.)])\s*/, '').trim()).filter(Boolean);
export const has = (t?: string) => !!t?.trim();

// ── күн ── rows жауаптары: «<id>.<жол>.<баған>»
export const rowCount = (b: Extract<Block, { kind: 'rows' }>, f: Record<string, string>) => Math.min(b.max, Math.max(b.min, ...Object.keys(f).filter((k) => k.startsWith(b.id + '.') && has(f[k])).map((k) => Number(k.split('.')[1]) + 1)));
export const rowsOf = (id: string, f: Record<string, string> = {}) => { const m = new Map<number, Record<string, string>>(); for (const [k, v] of Object.entries(f)) { const [a, i, c] = k.split('.'); if (a === id && c && has(v)) m.set(+i, { ...m.get(+i), [c]: v.trim() }); } return [...m].sort((a, b) => a[0] - b[0]).map((x) => x[1]); };
export interface Task { key: 'answers' | 'practice' | 'med' | 'act'; label: string; done: boolean; part?: string }
type Part = Pick<Data, 'days' | 'patterns' | 'sess'> & { run?: NProg };
// күннің өз белгісі бірінші; белгісіз аяқталған күн толық болып қалады; қалғаны жалпы таңдауға қарайды
export const isLite = (n: number, d: Pick<Part, 'days' | 'run'>) => { const x = d.days.get(n); return x?.fields.lite ? x.fields.lite === '1' : !x?.doneAt && d.run?.fields.lite === '1'; };
export function tasksOf(n: number, d: Part): Task[] {
  const p = PLAN[n - 1], f = d.days.get(n)?.fields ?? {}, filled = p.qs.filter(([k]) => has(f[k])).length;
  const extra = (p.blocks ?? []).some((b) => (b.kind === 'rows' && rowsOf(b.id, f).length > 0) || (b.kind === 'patterns' && d.patterns.length > 0) || (b.kind === 'swap' && d.patterns.some((x) => has(x.fields.replace))));
  const med: Task = { key: 'med', label: 'Медитация', done: d.sess.some((s) => s.n === n) }, act: Task = { key: 'act', label: 'Бір нақты әрекет', done: f.done_act === '1' };
  if (isLite(n, d)) return [{ key: 'answers', label: KEY[n] ? 'Бір сұрақ' : 'Кестеден бір жол', done: KEY[n] ? has(f[KEY[n]]) : extra }, med, act];
  return [
    { key: 'answers', label: p.qs.length ? 'Сұрақтарға жауап' : 'Кестені толтыру', done: p.qs.length ? filled === p.qs.length : extra, part: p.qs.length ? `${filled}/${p.qs.length}` : undefined },
    { key: 'practice', label: 'Практика', done: f.done_practice === '1' },
    med, act,
  ];
}
export const isDone = (d?: NDay) => !!d?.doneAt;
export const started = (n: number, d: Part) => tasksOf(n, d).some((t) => t.done) || Object.entries(d.days.get(n)?.fields ?? {}).some(([k, v]) => k !== 'act' && k !== 'lite' && has(v));
export const nextDay = (days: Map<number, NDay>) => PLAN.find((p) => !isDone(days.get(p.n)))?.n ?? 29;
export const weekOf = (n: number) => Math.min(4, Math.ceil(n / 7));
export const doneIn = (days: Map<number, NDay>, w: number) => PLAN.filter((p) => weekOf(p.n) === w && isDone(days.get(p.n))).length;
const kz = (at: string) => { const t = Date.parse(at); return Number.isNaN(t) ? '' : new Date(t + 5 * 3600000).toISOString().slice(0, 10); };
// бүгін бір күн аяқталса, келесісі ертеңге ұсынылады (бірақ жабық емес)
export const doneToday = (days: Map<number, NDay>, today: string) => [...days.values()].some((d) => d.doneAt && kz(d.doneAt) === today);
// аптаның мерзімі: алдыңғы аптаның соңғы күні аяқталғаннан кейін, осы аптаның соңғы күні аяқталғанша
export function weekSpan(d: Data, w: number): [string, string] {
  const end = (n: number) => { const x = d.days.get(n); return x?.doneAt ? kz(x.doneAt) : ''; };
  const from = w === 1 ? d.run.start : end((w - 1) * 7) ? addDays(end((w - 1) * 7), 1) : d.run.start;
  return [from, end(w * 7) || d.run.end || d.today];
}

// ── қайталану ── қазақша жалғау бөлек болса да («үңілу», «үңілдім») бір әрекет деп танылады: сөздің түбірі салыстырылады
const stems = (t: string) => new Set((t.toLowerCase().match(/[\p{L}\d]{3,}/gu) ?? []).map((w) => (w.length > 4 ? w.slice(0, 4) : w)));
export function similar(x: string, y: string) { const a = stems(x), b = stems(y); if (!a.size || !b.size) return false; const same = [...a].filter((w) => b.has(w)).length; return same / Math.min(a.size, b.size) >= 0.6 && same / Math.max(a.size, b.size) >= 0.4 && (same >= 2 || Math.max(a.size, b.size) === 1); }
export const SLOTS = ['таңертең', 'күндіз', 'кешке', 'түнде'];
export const slotOf = (time: string) => { const h = Number(time.slice(0, 2)); return h >= 5 && h < 12 ? 0 : h >= 12 && h < 17 ? 1 : h >= 17 && h < 22 ? 2 : 3; };
const rank = (l: string[]) => { const m = new Map<string, number>(); l.filter(Boolean).forEach((x) => m.set(x, (m.get(x) ?? 0) + 1)); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); };
const only = <T>(r: [T, number][], min = 2) => (r.length && r[0][1] >= min && (r.length === 1 || r[0][1] > r[1][1]) ? r[0][0] : undefined); // тең келсе, «жиі» деп айтылмайды
export interface Scene { text: string; count: number; fresh: number; emotion?: string; slot?: string; logs: Log[] }
export function scenes(logs: Log[]): Scene[] {
  const g: Log[][] = [];
  const key = (l: Log) => l.fields.auto?.trim() || l.fields.situation?.trim() || '';
  for (const l of [...logs].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))) { if (!key(l)) continue; const home = g.find((x) => x.some((y) => key(y).toLowerCase() === key(l).toLowerCase() || similar(key(y), key(l)))); if (home) home.push(l); else g.push([l]); }
  return g.filter((x) => x.length > 1).map((x) => ({ text: key(x[x.length - 1]), count: x.length, fresh: x.filter((y) => y.took === 'new').length, emotion: only(rank(x.map((y) => y.emotion))), slot: only(rank(x.map((y) => SLOTS[slotOf(y.time)]))), logs: x })).sort((a, b) => b.count - a.count);
}
export function numbers(d: Data, from = '', to = '9999') {
  const at = <T extends { date: string }>(l: T[]) => l.filter((x) => x.date >= from && x.date <= to), logs = at(d.logs), sess = at(d.sess), checks = at(d.checks).filter((c) => c.was && c.was !== 'none');
  const emo = rank(logs.map((l) => l.emotion)).map(([name, count]) => { const p = logs.filter((l) => l.emotion === name && l.power > 0).map((l) => l.power); return { name, count, power: p.length ? Math.round((p.reduce((a, b) => a + b, 0) / p.length) * 10) / 10 : 0 }; });
  const all = PLAN.flatMap((p) => tasksOf(p.n, d));
  return { days: PLAN.filter((p) => isDone(d.days.get(p.n))).length, tasks: all.filter((t) => t.done).length, tasksAll: all.length, meds: sess.length, minutes: sess.reduce((a, s) => a + s.minutes, 0), logs: logs.length, old: logs.filter((l) => l.took === 'old').length, fresh: logs.filter((l) => l.took === 'new').length,
    emo, slots: SLOTS.map((_, i) => logs.filter((l) => slotOf(l.time) === i).length), yes: checks.filter((c) => c.was === 'yes').length, checks: checks.length, patterns: d.patterns.length };
}

// ── аптаның басты үлгісі және дайын әрекеттер ──
export const fits = (p: NPattern, t?: string) => has(t) && [p.title, p.fields.action].some((x) => has(x) && (x.trim().toLowerCase() === t!.trim().toLowerCase() || similar(x, t!)));
export function mainOf(d: Pick<Data, 'run' | 'patterns' | 'logs' | 'today'>) {
  const p = d.patterns.find((x) => x.id === d.run.fields.main); if (!p) return undefined;
  const at = d.run.fields.main_at || d.run.start, l = d.logs.filter((x) => x.date >= at && fits(p, x.fields.auto));
  return { p, at, day: diffDays(at, d.today) + 1, count: l.length, fresh: l.filter((x) => x.took === 'new').length };
}
// бұрын жазылған әрекеттер: бірдей мағыналысы бір рет, басты үлгі бірінші, қалғаны жиілігімен
export function actsOf(logs: Log[], patterns: Pat[], main = '', skip = '') {
  const g = patterns.filter((p) => has(p.title)).map((p) => ({ text: p.title.trim(), count: 0, top: p.id === main, is: (t: string) => fits(p, t) }));
  for (const l of [...logs].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))) { const t = l.fields.auto?.trim(); if (!t || l.id === skip) continue; const x = g.find((y) => y.text.toLowerCase() === t.toLowerCase()) ?? g.find((y) => y.is(t)); if (x) x.count++; else g.push({ text: t, count: 1, top: false, is: (y) => similar(t, y) }); }
  return g.sort((a, b) => Number(b.top) - Number(a.top) || b.count - a.count).slice(0, 6).map((x) => x.text);
}

// ── талдаушы ── әр сөйлемнің астында нақты саны бар
export function analyse(d: Data) {
  const n = numbers(d), sc = scenes(d.logs), found: string[] = [], conflicts: string[] = [], ask: string[] = [], advice: string[] = [], ago = (k: number) => addDays(d.today, -k);
  for (const s of sc.slice(0, 5)) found.push(`«${s.text}» ${s.count} рет қайталанған${s.emotion ? `, жиі қатар жүретін эмоция: ${s.emotion.toLowerCase()}` : ''}${s.slot ? `, жиі уақыты: ${s.slot}` : ''}${s.fresh ? `. Соның ${s.fresh} рет жаңа жауап таңдағансыз` : ''}.`);
  if (n.emo[0] && n.emo[0].count >= 2) found.push(`Ең жиі тіркелген эмоция: ${n.emo[0].name.toLowerCase()}, ${n.emo[0].count} рет${n.emo[0].power ? `, орташа күші ${String(n.emo[0].power).replace('.', ',')}/10` : ''}.`);
  const said = d.logs.filter((l) => has(l.fields.thought)), th: [string, number][] = []; for (const l of said) { const t = l.fields.thought.trim(), x = th.find(([y]) => y.toLowerCase() === t.toLowerCase() || similar(y, t)); if (x) x[1]++; else th.push([t, 1]); }
  for (const [t, c] of th.filter((x) => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 3)) found.push(`«${t}» деген ой ${c} рет жазылған.`);
  const em = d.meals.filter((m) => m.date >= d.run.start && m.date <= (d.run.end || d.today) && m.why.some((w) => EMOTION.includes(w)));
  if (em.length >= 2) { const s = only(rank(em.map((m) => SLOTS[slotOf(m.time)]))); found.push(`Тамақтану күнделігінде ${em.length} рет себебі көңіл күй деп белгіленген${s ? `, жиі ${s}` : ''}.`); }
  if (n.old + n.fresh >= 3) found.push(`Тіркелген ${n.old + n.fresh} реакцияның ${n.fresh} жаңаша, ${n.old} ескіше болған.`);

  for (const x of lines(d.run.me.stop)) { const c = d.logs.filter((l) => l.took === 'old' && l.date > ago(14) && has(l.fields.auto) && similar(x, l.fields.auto)).length; if (c) conflicts.push(`«${x}» енді қайталамаймын деп жазғансыз, бірақ соңғы 14 күнде ${c} рет тіркелген.`); }
  for (const c of d.checks.filter((c) => c.was === 'yes')) { const k = d.logs.filter((l) => l.date === c.date && l.took === 'old').length; if (k >= 2) conflicts.push(`${shortDate(c.date)}: кешке «жаңа мен болдым» дегенсіз, ал сол күні ескі реакция ${k} рет тіркелген.`); }
  const planned = [...d.days.values()].filter((x) => has(x.fields.act) && x.date < d.today), acted = planned.filter((x) => x.fields.done_act === '1').length;
  if (planned.length >= 4 && acted * 2 < planned.length) conflicts.push(`${planned.length} нақты әрекет жоспарлап, ${acted} орындағансыз. Ойша жаттығу бар, іс аз.`);
  for (const [q, id] of Object.entries(d.run.links)) { const h = d.habits.find((x) => x.id === id); if (h && diffDays(d.run.start, d.today) >= 6 && !h.done.some((x) => x > ago(7) && x <= d.today)) conflicts.push(`«${q}» қасиеті «${h.title}» әдетіне байланған, бірақ соңғы 7 күнде ол орындалмаған.`); }

  const blank = DIAG.filter(([k]) => !has(d.run.fields[k])).length; if (blank) ask.push(`Диагностикада ${blank} сұраққа жауап жоқ. Қайсысын аттап кеттіңіз және неге?`);
  if (d.logs.length < 5) ask.push(`Бақылау жазбасы ${d.logs.length} ғана. Бүгін ескі реакция қай сәтте шықты, алдында не болды?`);
  const noThought = d.logs.filter((l) => l.emotion && !has(l.fields.thought)).length; if (noThought >= 3) ask.push(`${noThought} жазбада эмоция бар, бірақ ой жоқ. Сол сәтте өзіңізге не айттыңыз?`);
  for (const p of d.patterns.filter((p) => has(p.title) && !has(p.fields.replace)).slice(0, 2)) ask.push(`«${p.title}» үлгісінің орнына нақты не істейсіз? Баламасы жазылмаған.`);
  for (const p of d.patterns.filter((p) => has(p.title) && !has(p.fields.trigger)).slice(0, 2)) ask.push(`«${p.title}» неден басталады? Триггері жазылмаған.`);
  if (sc[0] && !d.patterns.some((p) => similar(p.title, sc[0].text))) ask.push(`«${sc[0].text}» ${sc[0].count} рет қайталанды, бірақ ескі үлгілер тізімінде жоқ. Қосасыз ба?`);

  for (const s of sc.slice(0, 2)) { const p = d.patterns.find((x) => similar(x.title, s.text) && has(x.fields.replace)); if (p) advice.push(`«${s.text}» шыққанда дайын баламаңыз бар: ${p.fields.replace.trim()}. ${s.slot ? `Оны ${s.slot} алдын ала еске салыңыз.` : 'Оны көрінетін жерге жазыңыз.'}`); else advice.push(`«${s.text}» үшін екі минуттан аспайтын бір балама әрекет жазыңыз (12-күн).`); }
  const ok = sc.find((s) => s.fresh > 0); if (ok) { const r = ok.logs.find((l) => l.took === 'new' && has(l.fields.fresh)); if (r) advice.push(`«${ok.text}» кезінде «${r.fields.fresh.trim()}» деген жауабыңыз шықты. Соны қайталаңыз.`); }
  return { enough: d.logs.length >= 5, found, conflicts, ask, advice };
}

// ── жаңа тұлға құжаты: өткен күндердегі жауаптардан ұсыныс ──
export function suggest(key: string, d: Pick<Data, 'days' | 'patterns'>): string[] {
  const f = (n: number) => d.days.get(n)?.fields ?? {}, a = (n: number, ...k: string[]) => k.flatMap((x) => lines(f(n)[x]));
  const all: Record<string, () => string[]> = {
    qualities: () => [...a(15, 'c'), ...rowsOf('drop', f(10)).map((r) => r.new ?? '')], beliefs: () => [...rowsOf('bel', f(5)).map((r) => r.new ?? ''), ...a(16, 'd')], thinking: () => a(16, 'a', 'b'), emotions: () => [...a(17, 'want'), ...a(15, 'e')],
    actions: () => a(18, 'a', 'b', 'c', 'd', 'e', 'f', 'g'), principles: () => a(13, 'e'), stop: () => [...rowsOf('drop', f(10)).map((r) => r.q ?? ''), ...a(4, 'e')] };
  return [...new Set((all[key]?.() ?? []).filter(Boolean))];
}
export const addLines = (old: string | undefined, more: string[]) => { const have = lines(old), low = new Set(have.map((x) => x.toLowerCase())); const fresh = more.filter((x) => !low.has(x.toLowerCase())); return [old?.trim(), ...fresh].filter(Boolean).join('\n'); };
export const profileText = (run: NProg) => PROFILE.filter(([k]) => has(run.me[k])).map(([k, l]) => `${l}:\n${run.me[k].trim()}`).join('\n\n');

// ── медитация ──
export const fromText = (text: string) => text.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).map((x): [number, string] => [Math.max(1, x.length / 120), x]);
export function personal(parts: [number, string][], d?: Data): [number, string][] {
  const old = d?.patterns.find((p) => has(p.title))?.title, rep = d?.patterns.find((p) => has(p.fields.replace))?.fields.replace, if_ = rowsOf('ifthen', d?.days.get(23)?.fields)[0]?.new, quality = lines(d?.run.me.qualities)[0] ?? lines(d?.days.get(15)?.fields.c)[0], fresh = rowsOf('drop', d?.days.get(10)?.fields)[0]?.new ?? quality, plan = if_ ?? rep;
  const val: Record<string, string | undefined> = { old, new: fresh, plan, quality };
  // дерек жоқ болса, белгіні атап тұрған сөйлем ғана алынады, қалған мәтін сақталады
  return parts.map(([w, t]): [number, string] => [w, t.split(/(?<=[.!?»:])\s+/).map((s) => { const m = s.match(/\{(\w+)\}/); if (!m) return s; const v = val[m[1]]?.trim().split('\n')[0]; return v ? s.replace(m[0], v.replace(/[.\s]+$/, '')) + (/[.!?»]$/.test(s.replace(m[0], 'x')) ? '' : '.') : ''; }).filter(Boolean).join(' ')]).filter(([, t]) => t.trim());
}
export const seconds = (parts: [number, string][], min: number) => { const sum = parts.reduce((a, p) => a + p[0], 0) || 1; return parts.map((p) => Math.max(3, Math.round((p[0] / sum) * min * 60))); };
export interface Run { i: number; from: number; spent: number }
// Экран сөнсе де уақыт нақты сағатпен жүреді
export function advance(r: Run, now: number, sec: number[]): Run {
  let { i, from, spent } = r;
  while (i < sec.length && now - from >= sec[i] * 1000) { spent += sec[i] * 1000; from += sec[i] * 1000; i++; }
  return i === r.i ? r : { i, from, spent };
}
export const spentMin = (r: Run, now: number, sec: number[]) => Math.round((r.spent + (r.i < sec.length ? Math.min(Math.max(0, now - r.from), sec[r.i] * 1000) : 0)) / 60000);
export const medOf = (id: string): Med | undefined => MEDS.find((m) => m.id === id);

// ── Claude-қа толық мәтін ──
export function claudeText(d: Data) {
  const n = numbers(d), a = analyse(d), out: string[] = [
    'Мен «Жаңа мен 2.0» деген 28 күндік бағдарлама өтіп жүрмін. Төменде менің шынайы жазбаларым. Мені мақтама. Тек жазбаларға сүйеніп талда: 1) қайталанатын ойлар; 2) эмоция триггерлері; 3) ескі мінез-құлық үлгілері; 4) ескі мен мен жаңа менді салыстыр; 5) қарама-қайшы жауаптар; 6) маған 3 нақты сұрақ қой; 7) келесі аптаға 3 практикалық шешім. Әр қорытындының жанында қай жазбаға сүйенгеніңді көрсет. Дерек жетпесе, ойдан қоспа, сұрақ қой. Қазақша, қарапайым тілмен жаз.',
    ...(oneOf(d.run) ? [`\n# 28 күндік бір өзгеріс\nНені: ${oneOf(d.run)!.what}. Қашан: ${oneOf(d.run)!.when || '—'}. Орнына: ${oneOf(d.run)!.instead}.`] : []),
    `\n# Сандар\nБасталды: ${shortDate(d.run.start)}. Өткен күн: ${n.days}/28. Медитация: ${n.meds} (${n.minutes} мин). Бақылау: ${n.logs}. Ескі реакция: ${n.old}, жаңа: ${n.fresh}. Кешкі «жаңа мен болдым»: ${n.yes}/${n.checks}.` ];
  const diag = DIAG.filter(([k]) => has(d.run.fields[k])).map(([k, q]) => `- ${q} ${d.run.fields[k].trim()}`); if (diag.length) out.push('\n# Бастапқы диагностика\n' + diag.join('\n'));
  for (const p of PLAN) { const x = d.days.get(p.n); if (!x) continue; const t = dayText(p.n, x); if (t) out.push(`\n# ${p.n}-күн. ${p.title}\n${t}`); }
  if (d.patterns.length) out.push('\n# Ескі үлгілер\n' + d.patterns.map((p) => `- ${p.title}: ` + [...PATTERN, ['replace', 'Жаңа балама'] as [string, string]].filter(([k]) => has(p.fields[k])).map(([k, l]) => `${l}: ${p.fields[k].trim()}`).join('; ')).join('\n'));
  const pr = profileText(d.run); if (pr) out.push('\n# Менің жаңа тұлғам\n' + pr);
  if (d.logs.length) out.push('\n# Өзіңді бақыла\n' + [...d.logs].sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time)).map((l) => '- ' + logText(l)).join('\n'));
  const ev = d.checks.filter((c) => c.was || has(c.evening)); if (ev.length) out.push('\n# Кешкі жауап\n' + [...ev].sort((x, y) => x.date.localeCompare(y.date)).map((c) => `- ${shortDate(c.date)}: ${WAS[c.was] ?? '—'}${has(c.evening) ? '. ' + c.evening.trim() : ''}`).join('\n'));
  if (a.found.length || a.conflicts.length) out.push('\n# Қосымша санап тапқаны\n' + [...a.found, ...a.conflicts].map((x) => '- ' + x).join('\n'));
  return out.join('\n');
}
export const WAS: Record<string, string> = { yes: 'жаңа мен болдым', part: 'жартылай', no: 'жоқ', none: 'ондай сәт болған жоқ' };
// бір өзгеріс: нені, қашан, орнына не (айналымның fields өрісінде сақталады)
export const oneOf = (run: NProg) => (run.fields.one ? { what: run.fields.one, when: run.fields.one_when ?? '', instead: run.fields.one_new ?? '', from: run.fields.one_from || run.start } : null);
export const oneStats = (checks: NCheck[], from: string, to: string) => { const l = checks.filter((c) => c.date >= from && c.date <= to), n = (...k: string[]) => l.filter((c) => k.includes(c.was)).length; return { yes: n('yes'), no: n('no', 'part'), none: n('none') }; };
export const LOGF: [string, string][] = [['situation', 'Жағдай'], ['thought', 'Ой'], ['body', 'Денедегі сезім'], ['auto', 'Автоматты әрекет'], ['fresh', 'Таңдалған жаңа әрекет'], ['result', 'Нақты нәтиже']];
export const logText = (l: NLog) => [`${shortDate(l.date)} ${l.time}`, l.emotion && `${l.emotion}${l.power ? ` ${l.power}/10` : ''}`, ...LOGF.filter(([k]) => has(l.fields[k])).map(([k, t]) => `${t.toLowerCase()}: ${l.fields[k].trim()}`), l.took && (l.took === 'new' ? 'жаңаша жауап берді' : 'ескіше жауап берді')].filter(Boolean).join(' · ');
export function dayText(n: number, x: NDay) {
  const p = PLAN[n - 1], f = x.fields, out = p.qs.filter(([k]) => has(f[k])).map(([k, q]) => `- ${q} ${f[k].trim()}`);
  for (const b of p.blocks ?? []) {
    if (b.kind === 'chips' && has(f[b.id])) out.push(`- ${b.title}: ${lines(f[b.id]).join(', ')}`);
    if (b.kind === 'rows') for (let i = 0; i < rowCount(b, f); i++) { const c = b.cols.filter(([k]) => has(f[`${b.id}.${i}.${k}`])).map(([k, l]) => `${l}: ${f[`${b.id}.${i}.${k}`].trim()}`); if (c.length) out.push(`- ${b.names?.[i] ?? b.title}. ${c.join('; ')}`); }
  }
  if (has(f.note_practice)) out.push(`- Практикадан: ${f.note_practice.trim()}`);
  if (has(f.act)) out.push(`- Нақты әрекет: ${f.act.trim()} (${f.done_act === '1' ? 'орындалды' : 'белгіленбеген'})`);
  return out.join('\n');
}
// жалпы аналитикаға
export function lifeSelf(days: NDay[], logs: NLog[], sess: NSess[], checks: NCheck[], from: string, to: string) {
  const at = <T extends { date: string }>(l: T[]) => l.filter((x) => x.date >= from && x.date <= to), l = at(logs), s = at(sess), c = at(checks).filter((x) => x.was), fin = days.filter((d) => d.doneAt && kz(d.doneAt) >= from && kz(d.doneAt) <= to).length;
  return { any: l.length + s.length + c.length + fin > 0, days: fin, meds: s.length, minutes: s.reduce((a, x) => a + x.minutes, 0), logs: l.length, fresh: l.filter((x) => x.took === 'new').length, old: l.filter((x) => x.took === 'old').length, yes: c.filter((x) => x.was === 'yes').length };
}
