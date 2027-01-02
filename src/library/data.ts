// Кітапхананың жазу әрекеттері. Ақуызды басқа бөлімге енгізу тек пайдаланушы растағанда осы файл арқылы өтеді.
import * as store from '../lib/store';
import { DEFAULTS, type BookCard, type BookRead, type BookSet, type Goal, type Kind } from '../lib/types';
import { addDays, calQuarter, cycles, parse, shortDate, todayKZ } from '../lib/dates';
import { SPHERES } from '../lib/constitution';
import { deadlineFor } from '../pages/Goals';
import { newCard, openRun, runsOf, setStatus, type B, type C, type R, type T } from './model';

export const SET = 'bookset:main';
export const useSet = (): BookSet => store.useRec<'bookset'>(SET) ?? DEFAULTS.bookset;
export const saveSet = (p: Partial<BookSet>) => store.patch('bookset', SET, p);
export const useLib = () => ({ books: store.useList('book') as B[], reads: store.useList('bookread') as R[], cards: store.useList('bookcard') as C[], thinks: store.useList('bookthink') as T[] });
export const photoId = (book: string) => 'bookphoto:' + book;

// ── оқу кезеңдері ──
const reads = (book: string) => runsOf(store.list('bookread') as R[], book);
export function startRead(book: string, start: string, format: string) {
  if (openRun(reads(book))) return; // екі рет басылса да бір кезең
  store.put('bookread', store.newId('bookread'), { ...DEFAULTS.bookread, book, start, format, created: Date.now() });
}
export function finishRead(book: string, p: { end: string; summary: string; again: string }) {
  const r = openRun(reads(book)), b = store.get<'book'>(book); if (!r || !b) return;
  const { id, ...was } = r;
  store.put('bookread', id, { ...was, done: true, end: p.end, summary: p.summary.trim(), page: Math.max(was.page, b.pages) });
  store.patch('book', book, { again: p.again });
}
export function addRead(book: string, p: Partial<BookRead>) { store.put('bookread', store.newId('bookread'), { ...DEFAULTS.bookread, book, created: Date.now(), ...p }); }
export function setMinutes(id: string, date: string, n: number) {
  const r = store.get<'bookread'>(id); if (!r) return;
  const { [date]: _old, ...rest } = r.mins, v = Math.min(1440, Math.max(0, Math.round(n) || 0));
  store.patch('bookread', id, { mins: v ? { ...rest, [date]: v } : rest });
}
// кітаппен бірге оның кезеңдері, ойлары мен сессиялары да себетке түседі және бірге қайтады
export function removeBook(id: string) {
  // ой басқа кітапқа ауыстырылған болса, қорытындылары да сол кітапқа ілеседі: әйтпесе ескі кітаппен бірге өшер еді
  const at = new Map(store.list('bookcard').map((c) => [c.id, c.book]));
  store.list('bookthink').forEach((t) => { const b = at.get(t.card); if (b !== undefined && b !== t.book) store.patch('bookthink', t.id, { book: b }); });
  store.list('bookthink').filter((x) => x.book === id).forEach((x) => store.remove(x.id));
  store.list('bookcard').filter((x) => x.book === id).forEach((x) => store.remove(x.id));
  store.list('bookread').filter((x) => x.book === id).forEach((x) => store.remove(x.id));
  store.remove(photoId(id)); store.remove(id);
}
export function removeCard(id: string) { store.list('bookthink').filter((x) => x.card === id).forEach((x) => store.remove(x.id)); store.remove(id); }

// ── басты беттегі жауаптар ──
const answered = () => saveSet({ dash: todayKZ() });
export function startUsing(id: string) { const c = store.get<'bookcard'>(id); if (!c) return; store.patch('bookcard', id, { ...setStatus(c, 'using', todayKZ()), again: '' }); answered(); }
export function later(id: string) { if (store.get<'bookcard'>(id)) store.patch('bookcard', id, { again: addDays(todayKZ(), 7) }); answered(); }
export function refuse(id: string) { const c = store.get<'bookcard'>(id); if (!c) return; store.patch('bookcard', id, { ...setStatus(c, 'refused', todayKZ()), again: '' }); answered(); }
export function confirmUsed(id: string, text: string) {
  const c = store.get<'bookcard'>(id), today = todayKZ(); if (!c) return;
  store.patch('bookcard', id, { ...(c.status === 'using' ? {} : setStatus(c, 'using', today)), seen: today, again: '', actual: [c.actual.trim(), text.trim()].filter(Boolean).join('\n') }); answered();
}
// ойлану қорытындысы ақуыз болады: бастапқы көмірсу орнында қалады
export function toProtein(c: C, text: string): string {
  const id = store.newId('bookcard'), today = todayKZ();
  store.put('bookcard', id, { ...DEFAULTS.bookcard, ...newCard('p', c.book, today), text: text.trim(), author: c.author, page: c.page }); return id;
}

// ── жүйеге енгізу ──
export const TARGETS: [string, string, string][] = [
  ['task', 'Күнтізбе', 'Таңдаған күніңізге іс болып түседі: «Бүгін» тізімі мен Тапсырмаларда көрінеді'],
  ['goal', 'Мақсаттар', 'Мақсаттар бөліміне жаңа мақсат болып түседі'],
  ['habit', 'Әдеттер', 'Күн сайын белгіленетін әдет болып қосылады'],
  ['law', 'Жеке конституция', 'Конституцияға өмірлік заң болып жазылады'],
  ['rule', 'Стандарттар мен ережелер', 'Конституцияға ереже болып жазылады'],
  ['plan', 'Стратегия', 'Стратегияның «Қағидалар» бөліміне карточка болып түседі'],
  ['money', 'Қаржылық жоспар', 'Мақсаттарға «Қаржы» санатымен түседі'],
];
export const targetName = (k: string) => TARGETS.find((x) => x[0] === k)?.[1] ?? k;
export interface Sent { to: string; id: string; alive: boolean; done: boolean; path: string }
const pathOf = (to: string, id: string) => (to === 'task' ? 'goals/tasks' : to === 'goal' || to === 'money' ? 'goals/' + id : to === 'habit' ? 'habits' : to === 'plan' ? 'strategy/board' : 'constitution/' + id);
export const sentOf = (c: BookCard): Sent[] => c.links.map((l) => {
  const at = l.indexOf('>'), to = l.slice(0, at), id = l.slice(at + 1), r = store.rawRecord(id), d = r && !r.deleted ? (r.data as { done?: boolean; status?: string } | null) : null;
  return { to, id, alive: !!d, done: !!d && (d.done === true || d.status === 'done'), path: pathOf(to, id) };
});
export interface SendOpts { title: string; due: string; level: 'year' | 'quarter' | 'month' }
// Бір ақуыз бір бөлімге бір-ақ рет түседі: id карточканың өзінен шығады, сондықтан екі құрылғыда да қайталанбайды
export function send(cardId: string, to: string, o: SendOpts): boolean {
  const c = store.get<'bookcard'>(cardId), title = o.title.trim(); if (!c || !title) return false;
  if (sentOf(c).some((s) => s.to === to && s.alive)) return false;
  const today = todayKZ(), b = store.get<'book'>(c.book), key = `bk-${cardId.split(':')[1]}-${to}`, area = SPHERES.find((x) => x[0] === c.area)?.[1] ?? '';
  const from = !c.book ? sourceLine(undefined, c) : `Кітап: «${b?.title ?? ''}»${b?.author ? ', ' + b.author : ''}${c.page ? `, ${c.page}-бет` : ''}`, idea = [c.text.trim() !== title && c.text.trim(), from].filter(Boolean).join('\n');
  let id = '', status = 'planned', planned = c.planned;
  const put = <K extends Kind>(kind: K, data: Parameters<typeof store.put<K>>[2]) => { id = `${kind}:${key}`; store.put(kind, id, data); };
  if (to === 'task') { planned = o.due || today; put('task', { ...DEFAULTS.task, title, due: planned, note: idea }); }
  else if (to === 'goal' || to === 'money') {
    const year = Math.max(parse(today).y, 2027), month = today < `${year}-01-01` ? 1 : parse(today).m;
    const quarter = cycles(year).find((q) => today >= q.start && today <= q.end)?.q ?? (today.startsWith(String(year)) ? calQuarter(today) : 1);
    const g: Goal = { ...DEFAULTS.goal, level: o.level, title, year, month, quarter: o.level === 'month' ? Math.ceil(month / 3) : quarter, category: to === 'money' ? 'Қаржы' : area, description: idea, why: c.solves, result: c.expected };
    put('goal', { ...g, deadline: deadlineFor(g) });
  } else if (to === 'habit') {
    const all = store.list('track'), same = all.find((t) => !t.archived && t.title.trim().toLowerCase() === title.toLowerCase());
    if (same) id = same.id; // мұндай әдет бар болса, екіншісі ашылмайды, соған байланады
    else put('track', { ...DEFAULTS.track, title, order: all.reduce((m, x) => Math.max(m, x.order + 1), 0) });
    status = 'using';
  } else if (to === 'plan') put('sitem', { ...DEFAULTS.sitem, title, desc: idea, result: c.expected, places: ['base'], areas: (store.list('strat')[0] ?? DEFAULTS.strat).areas.filter((x) => x === area), order: Math.max(0, ...store.list('sitem').map((x) => x.order)) + 1 });
  else { put('material', { ...DEFAULTS.material, type: to, title, text: c.text, problem: c.solves, result: c.expected, category: c.area || 'other', description: from, tags: ['Кітап'], createdAt: today }); status = 'using'; }
  const now = store.get<'bookcard'>(cardId)!, rank = ['new', 'todo', 'planned', 'using', 'done'];
  // күй тек алға жылжиды: қолданылып жатқан идея «жоспарланғанға» қайтпайды
  const next = now.status === 'refused' || rank.indexOf(status) > rank.indexOf(now.status) ? setStatus(now, status, today) : { status: now.status, log: now.log };
  // әдетке бірден енсе де, жүйеге енгізілгені жазылады
  const log = next.log.planned ? next.log : { ...next.log, planned: today };
  store.patch('bookcard', cardId, { status: next.status, log, planned, links: [...now.links.filter((l) => !l.startsWith(to + '>')), `${to}>${id}`] });
  return true;
}
// кітапсыз (book бос) ой — еркін идея; оның page өрісінде қайдан естігені тұрады
export const sourceLine = (b?: B, c?: BookCard) => (c && !c.book ? [c.author || 'Еркін идея', c.page] : [b ? `«${b.title}»` : 'Кітабы жойылған', b?.author, c?.page && (b?.format === 'audio' ? c.page : `${c.page}-бет`)]).filter(Boolean).join(' · ');
export const dayText = (d: string) => (d ? shortDate(d) : 'күні белгісіз');
