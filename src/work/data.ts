// «Жұмыс» жазу әрекеттері. Тапсырма мен жоба тек осы файл арқылы өзгереді: тарих, жылжу саны, қайталау осында жүреді
import { useMemo } from 'react';
import * as store from '../lib/store';
import { KZ_OFFSET, addDays, diffDays, shortDate, todayKZ } from '../lib/dates';
import { STEP, posAt } from '../trello/model';
import { exportJSON, importRecords, parseBackup, snapJSON } from '../lib/backup';
import { DEFAULTS, type Kind } from '../lib/types';
import { csv } from '../lib/export';
import { shrink } from '../lib/photo';
import { REPEATS, colName, dayInfo, doneDay, impOf, isOpen, nextDate, type D, type Days, type G, type P, type T } from './model';
import { WORK_KINDS, isWork, type WDay, type WFile, type WGoal, type WProj, type WSet, type WTask } from './types';

export const SET = 'wset:main';
export const setting = (): WSet => store.get<'wset'>(SET) ?? DEFAULTS.wset;
export const daysMap = (): Days => new Map((store.list('wday') as D[]).map((d) => [d.date, d]));
export function useWork() {
  const tasks = store.useList('wtask') as T[], projs = store.useList('wproj') as P[], goals = store.useList('wgoal') as G[], dayList = store.useList('wday') as D[], set = store.useRec<'wset'>(SET) ?? DEFAULTS.wset;
  const days: Days = useMemo(() => new Map(dayList.map((d) => [d.date, d])), [dayList]), goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);
  return { tasks, projs, goals, goalMap, days, set };
}
export type Work = ReturnType<typeof useWork>;

// ── тарих ──
let tick = 0;
function addLog(log: Record<string, string>, text: string) {
  const keys = Object.keys(log).sort(), last = keys[keys.length - 1];
  // мәтінді теріп жатқанда әр әріп бөлек жазылмайды
  if (last && log[last] === text && Date.now() - +last.split('-')[0] < 600_000) return log;
  const next = { ...log, [`${Date.now()}-${String(tick++ % 1000).padStart(3, '0')}`]: text };
  for (const k of Object.keys(next).sort().slice(0, -150)) delete next[k];
  return next;
}
const name = (kind: Kind, id: string) => (id ? (store.rawRecord(id)?.data as { title?: string } | undefined)?.title || '—' : 'жоқ');
const date = (d: string) => (d ? shortDate(d) : 'жоқ');
const TEXT: Record<string, string> = { title: 'Атауы', desc: 'Сипаттамасы', note: 'Ескертпесі', who: 'Жауапты адам', cat: 'Санаты', tags: 'Тегтері', checks: 'Чек-лист', urls: 'Сілтемелері', aim: 'Мақсаты', time: 'Уақыты' };
function changes(was: any, part: any): string[] {
  const out: string[] = [], diff = (k: string) => k in part && JSON.stringify(part[k]) !== JSON.stringify(was[k]);
  if (diff('col')) out.push(`Күйі: ${colName(was.col)} → ${colName(part.col)}`);
  if (diff('status')) out.push('Күйі өзгерді');
  if (diff('due')) out.push(`Мерзімі: ${date(was.due)} → ${date(part.due)}`);
  if (diff('start')) out.push(`Басталуы: ${date(was.start)} → ${date(part.start)}`);
  if (diff('imp')) out.push(`Маңыздылығы: ${impOf(was.imp)[1]} → ${impOf(part.imp)[1]}`);
  if (diff('urgent')) out.push(part.urgent ? 'Шұғыл деп белгіленді' : 'Шұғыл емес деп белгіленді');
  if (diff('project')) out.push(`Жобасы: ${name('wproj', part.project)}`);
  if (diff('goal')) out.push(`Мақсаты: ${name('wgoal', part.goal)}`);
  if (diff('repeat')) out.push(`Қайталануы: ${REPEATS.find((r) => r[0] === part.repeat)?.[1] ?? ''}`);
  if (diff('remind')) out.push(part.remind ? `Еске салғыш: ${date(part.remind.slice(0, 10))} ${part.remind.slice(11)}` : 'Еске салғыш алынды');
  if (diff('archived')) out.push(part.archived ? 'Архивке түсті' : 'Архивтен қайтты');
  if (diff('quality')) out.push(part.quality ? `Нәтиже бағасы: ${part.quality}/5` : 'Нәтиже бағасы алынды');
  for (const k of Object.keys(TEXT)) if (diff(k)) out.push(`${TEXT[k]} өзгерді`);
  return out;
}

// ── тапсырма ──
const topPos = (col: string) => Math.min(STEP * 2, ...(store.list('wtask') as T[]).filter((t) => t.col === col).map((t) => t.pos)) - STEP;
export function addTask(p: Partial<WTask>): string {
  const id = store.newId('wtask'), col = p.col ?? (p.due || p.start ? 'plan' : 'inbox');
  const t: WTask = { ...DEFAULTS.wtask, ...p, title: (p.title ?? '').trim(), col, pos: topPos(col), created: Date.now(), doneAt: col === 'done' ? Date.now() : 0, first: p.due ?? '', log: addLog({}, 'Құрылды') };
  store.put('wtask', id, t); return id;
}
const tail = (id: string) => id.slice(id.indexOf(':') + 1);
// қайталанатын тапсырманың келесісі. id тізбек пен күннен шығады: екі құрылғыда қатар аяқталса да біреу-ақ болады
function spawn(id: string, t: WTask) {
  const at = t.due || t.start; if (!t.repeat || !at) return;
  const set = setting(), days = daysMap(), today = todayKZ(), anchor = t.anchor || at, series = t.series || tail(id);
  const next = nextDate(t.repeat, anchor, at, today, (d) => dayInfo(d, set, days).works), by = diffDays(at, next), to = `wtask:${series}@${next}`;
  if (store.get(to)) return;
  const move = (d: string) => (d ? addDays(d, by) : '');
  store.put('wtask', to, { ...t, col: 'plan', pos: topPos('plan'), start: move(t.start), due: move(t.due), first: move(t.due), remind: t.remind ? move(t.remind.slice(0, 10)) + t.remind.slice(10) : '', main: '', moved: 0, quality: 0, doneAt: 0, created: Date.now(), archived: false, series, anchor, checks: t.checks.map((c) => ({ ...c, done: false })), log: addLog({}, 'Қайталаумен құрылды') });
}
// аяқтау кері қайтарылса, артынан шыққан, әлі ешкім тиіспеген келесісі де алынады
function unspawn(id: string, t: WTask) {
  const at = t.due || t.start, series = t.series || tail(id); if (!t.repeat || !at) return;
  const next = (store.list('wtask') as T[]).filter((x) => x.id.startsWith(`wtask:${series}@`) && (x.due || x.start) > at).sort((a, b) => (a.due || a.start).localeCompare(b.due || b.start))[0];
  if (next && next.col === 'plan' && Object.keys(next.log).length === 1 && next.created >= t.doneAt) store.remove(next.id);
}
export function setTask(id: string, part: Partial<WTask>) {
  const was = store.get<'wtask'>(id); if (!was) return;
  const p: Partial<WTask> = { ...part }, now = Date.now();
  // басталуы мерзімінен кеш болмайды: өзгертілгені қалады, екіншісі соған ілеседі
  const start = p.start ?? was.start, due = p.due ?? was.due;
  if (start && due && start > due) { if (p.start !== undefined) p.due = start; else p.start = due; }
  if (p.due !== undefined && p.due !== was.due) {
    if (!was.first) p.first = p.due;
    // құрылған бойда түзету «кейінге қалдыру» емес; бір отырыстағы бірнеше түзету бір рет саналады
    const last = Object.entries(was.log).filter(([, v]) => v.startsWith('Мерзімі:')).map(([k]) => +k.split('-')[0]).sort((a, b) => b - a)[0] ?? was.created;
    if (isOpen(was) && was.due && p.due > was.due && now - last > 60_000) p.moved = was.moved + 1;
    if (!was.first || now - was.created < 60_000) p.first = p.due;
  }
  if (was.col === 'inbox' && !p.col && (p.due || p.start)) p.col = 'plan';
  if (p.col && p.col !== was.col) {
    if (p.col === 'done') p.doneAt = now; else if (was.col === 'done') { p.doneAt = 0; p.quality = 0; }
    if (p.pos === undefined) p.pos = topPos(p.col);
  }
  const text = changes(was, p), log = text.reduce(addLog, was.log);
  if (!text.length && Object.entries(p).every(([k, v]) => JSON.stringify(v) === JSON.stringify((was as any)[k]))) return;
  const next = { ...was, ...p, log }; store.put('wtask', id, next);
  if (p.col && p.col !== was.col) { if (!isOpen(next) && isOpen(was)) spawn(id, next); if (isOpen(next) && !isOpen(was)) unspawn(id, was); }
}
export const toggle = (t: T) => setTask(t.id, { col: t.col === 'done' ? (t.due || t.start ? 'plan' : 'inbox') : 'done' });
export function moveTask(id: string, col: string, index: number) {
  const list = (store.list('wtask') as T[]).filter((t) => t.col === col && !t.archived && t.id !== id).sort((a, b) => a.pos - b.pos || a.id.localeCompare(b.id));
  let pos = posAt(list, index);
  if (pos === null) { store.putMany('wtask', list.map(({ id, ...t }, i) => [id, { ...t, pos: (i + 1) * STEP }])); pos = (index + 0.5) * STEP; }
  setTask(id, { col, pos });
}
// апталық жоспарда басқа күнге сүйреу: қай күні тұрса, сол күні жылжиды
export function moveDay(id: string, from: string, to: string) {
  const t = store.get<'wtask'>(id); if (!t || from === to) return;
  if (t.start && t.start === from && t.due !== from) setTask(id, { start: to }); else setTask(id, t.start && t.start === t.due ? { start: to, due: to } : { due: to });
}
export function copyTask(id: string): string {
  const t = store.get<'wtask'>(id); if (!t) return '';
  const { log: _l, pos: _p, created: _c, doneAt: _d, moved: _m, first: _f, series: _s, anchor: _a, main: _n, quality: _q, archived: _r, remind: _e, ...rest } = t;
  return addTask({ ...rest, title: `${t.title} (көшірме)`, col: isOpen(t) ? t.col : 'plan', checks: t.checks.map((c) => ({ ...c, done: false })) });
}
const filesOf = (owner: string) => (store.list('wfile') as (WFile & { id: string })[]).filter((f) => f.owner === owner);
export function removeTask(id: string) { filesOf(id).forEach((f) => store.remove(f.id)); store.remove(id); }
export const TOP = 3;
export function setMain(t: T, day: string, tasks: T[]): string {
  if (t.main === day) { setTask(t.id, { main: '' }); return ''; }
  if (tasks.filter((x) => x.main === day && x.col !== 'cancel').length >= TOP) return 'Негізгі тапсырма үшеуден аспайды. Алдымен біреуін алыңыз.';
  setTask(t.id, { main: day, ...(!t.due && !t.start ? { due: day } : {}) }); return '';
}

// ── жоба, мақсат, күн, қорытынды ──
export function addProject(p: Partial<WProj>): string { const id = store.newId('wproj'); store.put('wproj', id, { ...DEFAULTS.wproj, ...p, created: Date.now(), log: addLog({}, 'Құрылды') }); return id; }
export function setProject(id: string, part: Partial<WProj>) {
  const was = store.get<'wproj'>(id); if (!was) return; const p = { ...part }, start = p.start ?? was.start, due = p.due ?? was.due;
  if (start && due && start > due) { if (p.start !== undefined) p.due = start; else p.start = due; }
  store.put('wproj', id, { ...was, ...p, log: changes(was, p).reduce(addLog, was.log) });
}
export const addGoal = (g: Partial<WGoal>) => { const id = store.newId('wgoal'); store.put('wgoal', id, { ...DEFAULTS.wgoal, ...g, created: Date.now() }); return id; };
const blankDay = (d: WDay) => !d.status && !d.title && !d.from && !d.to && !d.note.trim() && !d.result.trim();
export function setDay(day: string, part: Partial<WDay>) {
  const id = 'wday:' + day, next = { ...DEFAULTS.wday, ...store.get<'wday'>(id), ...part, date: day };
  if (blankDay(next)) store.remove(id); else store.put('wday', id, next);
}
export function setDays(rows: Partial<WDay>[]) { store.putMany('wday', rows.map((r) => ['wday:' + r.date, { ...DEFAULTS.wday, ...store.get<'wday'>('wday:' + r.date), ...r } as WDay])); }
export const review = (key: string) => store.get<'wrev'>('wrev:' + key)?.text ?? '';
export const setReview = (key: string, text: string) => (text.trim() ? store.put('wrev', 'wrev:' + key, { key, text }) : store.remove('wrev:' + key));
export const saveSet = (p: Partial<WSet>) => store.patch('wset', SET, p);

// ── файлдар ──
export const MAX = 3 * 1024 * 1024;
export async function addFile(owner: string, f: File): Promise<string> {
  const pic = /^image\/(jpeg|png|webp|heic|heif)$/.test(f.type);
  try {
    let data = '', mime = f.type || 'application/octet-stream', size = f.size;
    if (pic) { data = await shrink(f, 1600, 0.8); mime = 'image/jpeg'; size = Math.round(data.length * 0.75); }
    else {
      if (f.size > MAX) return `«${f.name}» 3 МБ-тан үлкен. Оны бұлтқа салып, сілтемесін қосыңыз.`;
      data = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(f); });
    }
    store.put('wfile', store.newId('wfile'), { owner, name: pic ? f.name.replace(/\.\w+$/, '') + '.jpg' : f.name, mime, size, data, created: Date.now() }); return '';
  } catch { return `«${f.name}» ашылмады.`; }
}
export function openFile(f: WFile) {
  const at = f.data.indexOf(','), bin = atob(f.data.slice(at + 1)), a = document.createElement('a');
  // кез келген файл тек жүктеледі, бетте орындалмайды
  a.href = URL.createObjectURL(new Blob([Uint8Array.from(bin, (c) => c.charCodeAt(0))], { type: 'application/octet-stream' })); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// ── себет, журнал ──
export const trash = () => store.allRecords().filter((r) => r.deleted && r.data && (r.kind === 'wtask' || r.kind === 'wproj' || r.kind === 'wgoal')).sort((a, b) => b.updatedAt - a.updatedAt);
export function restore(id: string) {
  const r = store.rawRecord(id); if (!r) return;
  store.allRecords().filter((x) => x.kind === 'wfile' && x.deleted && x.data && (x.data as WFile).owner === id && Math.abs(x.updatedAt - r.updatedAt) < 5000).forEach((x) => store.restore(x.id));
  store.restore(id);
}
export interface LogRow { key: string; at: number; id: string; title: string; text: string; alive: boolean; kind: string }
export function journal(): LogRow[] {
  const out: LogRow[] = [];
  for (const r of store.allRecords()) if ((r.kind === 'wtask' || r.kind === 'wproj') && r.data) {
    const d = r.data as WTask; for (const [k, text] of Object.entries(d.log)) out.push({ key: r.id + k, at: +k.split('-')[0], id: r.id, title: d.title, text, alive: !r.deleted, kind: r.kind });
    if (r.deleted) out.push({ key: r.id + 'x', at: r.updatedAt, id: r.id, title: d.title, text: 'Себетке түсті', alive: false, kind: r.kind });
  }
  return out.sort((a, b) => b.at - a.at || b.key.localeCompare(a.key));
}

// ── экспорт, импорт, қалпына келтіру ──
export const workJSON = () => exportJSON(WORK_KINDS);
const live = () => store.allRecords().filter((r) => !r.deleted).length;
const before = (why: string) => store.saveSnapshot({ name: `${todayKZ()} ${why} алдында`, json: snapJSON(), count: live() }, true);
export async function importWork(text: string): Promise<number> {
  const recs = parseBackup(text).filter((r) => isWork(r.kind)); // файлда жеке бөлімдер болса да, оларға тиіспейді
  await before('жұмыс импорты'); return importRecords(recs, 'merge');
}
export async function restoreWork(snap: string): Promise<number> {
  const full = await store.getSnapshot(snap); if (!full) throw new Error('no');
  const recs = parseBackup(full.json).filter((r) => isWork(r.kind)); await before('жұмысты қайтару');
  // тек жұмыс түрлері ауысады; файлдар бұл көшірмеде жоқ, сондықтан олар да қалады
  const keep = [...new Set(store.allRecords().map((r) => r.kind))].filter((k) => !isWork(k) || k === 'wfile');
  importRecords(recs, 'replace', keep); return recs.length;
}
export function tasksCSV({ tasks, projs, goalMap }: Work) {
  const p = new Map(projs.map((x) => [x.id, x.title]));
  return csv([['Атауы', 'Күйі', 'Маңыздылығы', 'Шұғыл', 'Санаты', 'Жобасы', 'Мақсаты', 'Басталуы', 'Мерзімі', 'Уақыты', 'Аяқталған күні', 'Неше рет жылжыды', 'Жауапты', 'Тегтер', 'Сипаттама', 'Ескертпе', 'Бағасы'], ...[...tasks].sort((a, b) => (a.due || '9').localeCompare(b.due || '9')).map((t) => [t.title, colName(t.col), impOf(t.imp)[1], t.urgent ? 'иә' : '', t.cat, p.get(t.project) ?? '', goalMap.get(t.goal)?.title ?? '', t.start, t.due, t.time, doneDay(t), t.moved || '', t.who, t.tags.join(', '), t.desc, t.note, t.quality || ''])]);
}

// ── еске салу ──
export const nowKZ = () => new Date(Date.now() + KZ_OFFSET).toISOString().slice(0, 16);
// Телефон күнтізбесіне арналған файл: қосымша жабық тұрса да, телефонның өзі еске салады
export function taskICS(t: T): string {
  const at = t.remind || `${t.due || t.start}T${t.time || '09:00'}`, utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, ''), ms = Date.parse(at + ':00Z') - KZ_OFFSET, esc = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TASBOLAT SuperApp//Work//KK', 'BEGIN:VEVENT', `UID:${tail(t.id)}@tasbolat`, `DTSTAMP:${utc(Date.now())}`, `DTSTART:${utc(ms)}`, `DTEND:${utc(ms + 1800_000)}`, `SUMMARY:${esc(t.title)}`, ...(t.desc ? [`DESCRIPTION:${esc(t.desc)}`] : []), 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(t.title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
