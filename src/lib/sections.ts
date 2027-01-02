// Бөлім бойынша CSV және Markdown экспорты
import { DIAG, PATTERN, PLAN as SELF, PROFILE } from '../self/content';
import { WAS, dayText, logText } from '../self/model';
import { clean, unitOf } from './amount';
import { partKind, partsText, readParts } from './parts';
import * as store from './store';
import { ALG_FIELDS, ENTRY_FIELDS, OLD_ENTRY_FIELDS, STAGES, STATUS, type DataMap, type Kind } from './types';
import { DEFAULT_SECTIONS } from './strategy';
import { csv } from './export';
import { CLS, EASY, catName, classify, collectActs, phases } from '../effect/model';
import { statusName } from '../library/model';
import { ASKS, STATE, placeName, setPlan } from '../plan/model';
import { KQ, PSTATUS, label } from '../kaizen/model';
import { QUESTIONS } from '../reflect/stats';
import { sideName } from '../body/model';
import { KINDS, LEVELS, SIZES, WHY, byTime, levelOf, nameOf } from '../food/model';
import { PRIORITY } from '../components/Priority';
import { TYPES, SPHERES, STATUSES } from './constitution';

const REFLECT_NAMES: Record<string, string> = Object.fromEntries([['fix', 'Фиксация дня'], ...QUESTIONS.map(([k, l]) => [k, l])]);
const list = <K extends Kind>(k: K) => store.allRecords().filter((r) => r.kind === k && !r.deleted).map((r) => ({ ...(r.data as DataMap[K]), id: r.id }));
export const SECTIONS = { notes: 'Заметки', kaizen: 'Kaizen', algorithms: 'Алгоритмдер', goals: 'Мақсаттар', habits: 'Қайталанатын әрекеттер', plan: 'Стратегия', self: 'Жаңа мен', strategy: 'Ескі стратегия беті', constitution: 'Жеке Конституция', food: 'Тамақтану', body: 'Дене динамикасы', tracker: 'Күнделікті әдеттер', problems: 'Проблемалар', reflect: 'Рефлексия', library: 'Кітаптан алынған ойлар', effect: 'Тиімділік: әрекеттер', process: 'Тиімділік: процестер', paths: 'Тиімділік: тақырыптар' } as const;
export type SectionKey = keyof typeof SECTIONS;

function table(key: SectionKey): { head: string[]; rows: unknown[][] } {
  if (key === 'notes') {
    const f = [...ENTRY_FIELDS, ...OLD_ENTRY_FIELDS];
    return { head: ['Күні', 'Түрі', 'Мәтін', ...f.map((x) => x[1])], rows: list('entry').sort((a, b) => a.date.localeCompare(b.date)).map((e) => [e.date, e.type, e.text, ...f.map(([k]) => e.fields[k])]) };
  }
  if (key === 'kaizen') {
    const f: [string, string, boolean?][] = [...KQ, ['summary', 'Қорытынды'], ['next', 'Келесі әрекеттер'], ...STAGES.flatMap((s) => s.fields)];
    return { head: ['Күні', 'Күйі', 'Минут', ...f.map((x) => x[1])], rows: list('session').sort((a, b) => a.date.localeCompare(b.date)).map((s) => [s.date, STATUS[s.status], s.minutes, ...f.map(([k]) => s.fields[k])]) };
  }
  if (key === 'algorithms') return { head: ['Атауы', 'Санаты', 'Күні', ...ALG_FIELDS.map((x) => x[1])], rows: list('algorithm').map((a) => [a.title, a.category, a.date, ...ALG_FIELDS.map(([k]) => a.fields[k])]) };
  if (key === 'goals') return { head: ['Деңгей', 'Атауы', 'Жыл', 'Тоқсан', 'Ай', 'Күйі', 'Мерзімі', 'Сипаттама', 'Неге маңызды', 'Нәтиже'], rows: list('goal').map((g) => [g.level, g.title, g.year, g.level === 'quarter' ? g.quarter : '', g.level === 'month' ? g.month : '', STATUS[g.status], g.deadline, g.description, g.why, g.result]) };
  if (key === 'constitution') return { head: ['Атауы', 'Түрі', 'Салалары', 'Күйі', 'Күні', 'Сипаттама', 'Мәселе', 'Қашан', 'Мақсаты', 'Мәтін', 'Қадамдар', 'Әрекеттер', 'Болмайды', 'Нәтиже', 'Қорытынды', 'Тегтер'], rows: list('material').map((m) => [m.title, TYPES.find((x) => x[0] === m.type)?.[1] ?? m.type,
    [...new Set([m.category, ...m.spheres])].map((id) => SPHERES.find((x) => x[0] === id)?.[1]).filter(Boolean).join(', '), STATUSES.find((x) => x[0] === m.status)?.[1] ?? m.status, m.createdAt, m.description, m.problem, m.when, m.goal, m.text, m.steps.map((s, i) => `${i + 1}. ${s}`).join('\n'), m.actions, m.forbidden, m.result, m.conclusion, m.tags.join(', ')]) };
  if (key === 'habits') { const h = new Map(list('habit').map((x) => [x.id, x.title])); return { head: ['Әрекет', 'Орындалған күн'], rows: list('check').filter((c) => h.has(c.habitId)).sort((a, b) => a.date.localeCompare(b.date)).map((c) => [h.get(c.habitId), c.date]) }; }
  if (key === 'body') { const pics = list('bodyphoto'); const days = [...new Set([...list('body').map((b) => b.date), ...pics.map((p) => p.date)])].sort(), rec = new Map(list('body').map((b) => [b.date, b])); return { head: ['Күні', 'Салмақ, кг', 'Түсініктеме', 'Фото'], rows: days.map((d) => [d, rec.get(d)?.weight || '', rec.get(d)?.note ?? '', pics.filter((p) => p.date === d).map((p) => sideName(p.side)).join(', ')]) }; }
  if (key === 'food') return { head: ['Күні', 'Уақыты', 'Түрі', 'Тамақ', 'Аштық', 'Себебі', 'Тоқтық', 'Бағасы', 'Мөлшері', 'Түсініктеме'], rows: list('meal').sort(byTime).map((m) => [m.date, m.time, nameOf(KINDS, m.kind), m.food, m.hunger, m.why.map((w) => nameOf(WHY, w)).join(', '), m.full, LEVELS.find((l) => l[0] === levelOf(m)?.level)?.[1] ?? '', nameOf(SIZES, m.size), m.note]) };
  if (key === 'self') {
    const runs = new Map(list('nprog').map((r) => [r.id, r])), rows: unknown[][] = [], put = (date: string, type: string, title: string, text: string) => { if (text.trim()) rows.push([date, type, title, text]); };
    for (const r of runs.values()) { DIAG.forEach(([k, q]) => put(r.start, 'Диагностика', q, r.fields[k] ?? '')); PROFILE.forEach(([k, l]) => put(r.start, 'Жаңа тұлғам', l, r.me[k] ?? '')); }
    for (const x of list('nday')) put(x.date, `${x.n}-күн`, SELF[x.n - 1].title, dayText(x.n, x));
    for (const x of list('npattern')) put(runs.get(x.run)?.start ?? '', 'Ескі үлгі', x.title, [...PATTERN, ['replace', 'Жаңа балама']].filter(([k]) => x.fields[k]?.trim()).map(([k, l]) => `${l}: ${x.fields[k].trim()}`).join('\n') || '—');
    for (const x of list('nlog')) put(x.date, 'Бақылау', x.emotion || 'Меняю!', logText(x));
    for (const x of list('nsess')) put(x.date, 'Медитация', x.title, [`${x.minutes} мин`, ...Object.values(x.fields).filter((v) => v.trim())].join('\n'));
    for (const x of list('npair')) { put(x.start, 'Қасиет', x.title, [x.fresh && `Жаңа мен: ${x.fresh}`, x.old && `Ескі мен: ${x.old}`].filter(Boolean).join('\n') || '—'); for (const d of new Set([...Object.keys(x.marks), ...Object.keys(x.notes)])) put(d, 'Қасиет күні', x.title, [x.marks[d] === 'new' ? 'жаңа мен' : x.marks[d] ? 'ескі мен' : '', x.notes[d]].filter(Boolean).join(': ')); }
    for (const x of list('ncheck')) put(x.date, 'Кешкі жауап', WAS[x.was] ?? '', x.evening || WAS[x.was] || '');
    return { head: ['Күні', 'Түрі', 'Атауы', 'Мәтін'], rows: rows.sort((a, b) => String(a[0]).localeCompare(String(b[0]))) };
  }
  if (key === 'tracker') {
    const h = new Map(list('track').map((x) => [x.id, x.title])), units = new Map(list('track').map((x) => [x.id, unitOf(x)])), amount = new Map(list('mark').filter((m) => m.status === 'done' && clean(m.amount) > 0).map((m) => [m.habit + m.date, clean(m.amount)])), notes = new Map(list('daynote').map((n) => [n.habit + n.date, n.text]));
    const kinds = new Map(list('track').map((x) => [x.id, partKind(x)])), parts = new Map(list('mark').filter((m) => m.status === 'done' && m.parts).map((m) => [m.habit + m.date, partsText(kinds.get(m.habit) ?? '', readParts(m.parts))]));
    const marks = list('mark'), have = new Set(marks.map((m) => m.habit + m.date));
    const rows = [...marks.map((m) => [m.habit, m.date, m.status]), ...list('daynote').filter((n) => !have.has(n.habit + n.date)).map((n) => [n.habit, n.date, ''])];
    return { head: ['Әдет', 'Күні', 'Белгі', 'Комментарий', 'Саны', 'Өлшемі', 'Құрамы'], rows: rows.filter((r) => h.has(r[0])).sort((a, b) => a[1].localeCompare(b[1])).map(([id, date, st]) => [h.get(id), date, st, notes.get(id + date) ?? '', amount.get(id + date) ?? '', amount.has(id + date) ? units.get(id) ?? '' : '', parts.get(id + date) ?? '']) };
  }
  if (key === 'problems') return { head: ['Проблема', 'Күні', 'Күйі', 'Маңыздылығы', 'Санаты', 'Не болды', 'Себебі', 'Түп себеп', 'Шешім'], rows: list('problem').sort((a, b) => a.date.localeCompare(b.date)).map((p) => [p.title, p.date, label(PSTATUS, p.status), PRIORITY.find((x) => x[0] === p.priority)?.[1] ?? '', p.category, p.what, p.why, p.root, p.solution]) };
  if (key === 'reflect') {
    const all = list('reflect').sort((a, b) => a.date.localeCompare(b.date)), keys = [...new Set(all.flatMap((r) => Object.keys(r.fields)))];
    return { head: ['Күні', ...keys.map((k) => REFLECT_NAMES[k] ?? k)], rows: all.map((r) => [r.date, ...keys.map((k) => r.fields[k])]) };
  }
  if (key === 'library') {
    const books = new Map(list('book').map((b) => [b.id, b])), ends = list('bookthink').filter((t) => t.done && t.text.trim()).sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);
    return { head: ['Ой', 'Түрі', 'Кітап', 'Автор', 'Беті', 'Мәртебесі', 'Күні', 'Әрекет', 'Мәселе', 'Күтілетін нәтиже', 'Нақты нәтиже', 'Неге белгіледім', 'Сұрақ', 'Өз ойым', 'Қорытындылар'], rows: list('bookcard').sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created).map((c) => [c.text, c.type === 'c' ? 'Көмірсу' : 'Ақуыз', books.get(c.book)?.title ?? (c.book || c.author ? '' : 'Еркін идея'), books.get(c.book)?.author ?? c.author, c.page, statusName(c), c.date, c.action, c.solves, c.expected, c.actual, c.why, c.question, c.thought, ends.filter((t) => t.card === c.id).map((t) => `${t.date}: ${t.text}`).join('\n')]) };
  }
  if (key === 'effect') {
    const goals = list('goal'), name = new Map(goals.map((g) => [g.id, g.title]));
    const acts = collectActs({ tasks: list('task'), acts: list('act'), goals, money: list('money'), sessions: list('session'), opt: list('improve'), meds: list('nsess'), reads: list('bookread'), tracks: list('track'), marks: list('mark'), weights: list('effset')[0]?.w ?? {} });
    return { head: ['Күні', 'Әрекет', 'Түрі', 'Санаты', 'Жоспар, мин', 'Нақты, мин', 'Орындалды', 'Маңызы', 'Сапасы', 'Мақсатқа жақындатуы', 'Кеткен күш', 'Шығын, ₸', 'Оңайырақ жолы', 'Сыныбы', 'Нәтиже', 'Мақсат'], rows: acts.filter((a) => a.mins !== null || a.value !== null || a.result.trim() || a.plan !== null).sort((a, b) => a.date.localeCompare(b.date)).map((a) => [a.date, a.title, a.src === 'task' ? 'Жоспардағы іс' : a.src === 'act' ? 'Жоспардан тыс' : 'Басқа бөлімнен', catName(a.cat), a.plan ?? '', a.mins ?? '', a.done ? 'иә' : 'жоқ', a.w ?? '', a.q ?? '', a.n ?? '', a.e ?? '', a.cost ?? '', EASY.find((e) => e[0] === a.easy)?.[1] ?? '', CLS[classify(a)?.cls as 'high'] ?? '', a.result, name.get(a.goalId ?? '') ?? '']) };
  }
  if (key === 'paths') return { head: ['Тақырып', 'А нүктесі', 'Б нүктесі', 'Түрі', 'Күні', 'Не', 'Мәні'], rows: list('path').flatMap((p) => [...Object.entries(p.marks).map(([d, n]) => [d, 'Деңгей', p.unit || '10-нан', n]), ...Object.values(p.acts).flatMap((x) => Object.entries(x.log).map(([d, n]) => [d, 'Әрекет', x.title, n]))].sort((a, b) => String(a[0]).localeCompare(String(b[0]))).map(([d, k, t, n]) => [p.title, p.a, p.b, k, d, t, n])) };
  if (key === 'process') return { head: ['Процесс', 'Кезеңі', 'Басталған күні', 'Өлшем саны', 'Орташа уақыты, мин', 'Орташа сапасы', 'Қазір қалай', 'Қиындығы', 'Не өзгертуге болады', 'Күтілетін нәтиже'], rows: list('proc').flatMap((p) => phases(p).map((x) => [p.title, x.what, x.from, x.n, x.mins === null ? '' : Math.round(x.mins * 10) / 10, x.q === null ? '' : Math.round(x.q * 10) / 10, p.now, p.hard, p.idea, p.expect])) };
  if (key === 'plan') { setPlan(list('strat')[0]); const all = list('sitem'), name = new Map(all.map((x) => [x.id, x.title])); return { head: ['Атауы', 'Орны', 'Сұрақ', 'Бағыты', 'Күйі', 'Мерзімі', 'Сипаттама', 'Нәтиже', 'Жазба', 'Негізгі карточка'], rows: all.sort((a, b) => a.order - b.order).map((x) => [x.title, x.places.map(placeName).join(', ') || 'Жылсыз', ASKS.find((q) => q[0] === x.ask)?.[1] ?? '', x.areas.join(', '), STATE.find((q) => q[0] === x.status)?.[1] ?? '', x.due, x.desc, x.result, x.note, x.parentId ? name.get(x.parentId) ?? '' : '']) }; }
  const saved = new Map(list('strategy').map((s) => [s.id.slice(9), s]));
  return { head: ['Бөлім', 'Тармақ', 'Мәтін'], rows: DEFAULT_SECTIONS.flatMap((d) => (saved.get(d.id)?.items ?? []).filter((i) => i.text).map((i) => [saved.get(d.id)!.title || d.title, i.label, i.text])) };
}
export const sectionCSV = (key: SectionKey) => { const t = table(key); return csv([t.head, ...t.rows]); };
export function sectionMarkdown(key: SectionKey) {
  const t = table(key);
  const body = t.rows.map((r) => `## ${r[0]}${['algorithms', 'kaizen', 'constitution', 'reflect'].includes(key) ? '' : ' · ' + r[1]}\n` + r.map((v, i) => (v !== '' && v != null ? `- **${t.head[i]}:** ${String(v).replace(/\n/g, '\n  ')}` : '')).filter(Boolean).join('\n'));
  return `# ${SECTIONS[key]}\n\n${body.join('\n\n') || 'Дерек жоқ.'}\n`;
}
