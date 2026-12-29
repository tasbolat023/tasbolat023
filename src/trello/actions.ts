import { splitText } from './split';
import * as store from '../lib/store';
import type { Kind, Rec } from '../lib/types';
import { byPos, posAt, STEP, T_DEFAULTS, type TBoard, type TList, type TCard } from './model';

type Id<T> = T & { id: string };
const all = <T,>(kind: Kind) => store.allRecords().filter((r) => r.kind === kind && !r.deleted).map((r) => ({ ...(r.data as T), id: r.id }));
export const boards = () => all<TBoard>('tboard').sort(byPos);
// «Доска контроля» бетінде көрсетілетін тақта
export const zoneBoard = () => boards().find((b) => !b.closed && /зона\s*контрол/i.test(b.title));
export const listsOf = (boardId: string) => all<TList>('tlist').filter((l) => l.boardId === boardId && !l.closed).sort(byPos);
export const cardsOf = (listId: string) => all<TCard>('tcard').filter((c) => c.listId === listId && !c.closed).sort(byPos);
export const uid = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);

// тізбектегі орынға қою; мәндер арасы таусылса, бәрін қайта нөмірлейді
function place<K extends 'tboard' | 'tlist' | 'tcard'>(kind: K, siblings: Id<{ pos: number }>[], index: number): number {
  const i = Math.max(0, Math.min(index, siblings.length));
  const p = posAt(siblings, i);
  if (p !== null) return p;
  siblings.forEach((s, n) => store.patch(kind, s.id, { pos: (n < i ? n + 1 : n + 2) * STEP } as any));
  return (i + 1) * STEP;
}
export function moveCard(id: string, listId: string, index: number) {
  const list = store.get<'tlist'>(listId);
  if (!list) return;
  const pos = place('tcard', cardsOf(listId).filter((c) => c.id !== id), index);
  store.patch('tcard', id, { listId, boardId: list.boardId, pos });
}
export function moveList(id: string, index: number) {
  const l = store.get<'tlist'>(id);
  if (l) store.patch('tlist', id, { pos: place('tlist', listsOf(l.boardId).filter((x) => x.id !== id), index) });
}
export function moveBoard(id: string, index: number) {
  store.patch('tboard', id, { pos: place('tboard', boards().filter((b) => b.id !== id && !b.closed), index) });
}
export function addBoard(title: string) {
  const id = `tboard:${uid()}`;
  store.put('tboard', id, { ...T_DEFAULTS.tboard, title, pos: (boards().at(-1)?.pos ?? 0) + STEP });
  return id;
}
export function addList(boardId: string, title: string) {
  store.put('tlist', `tlist:${uid()}`, { ...T_DEFAULTS.tlist, boardId, title, pos: (listsOf(boardId).at(-1)?.pos ?? 0) + STEP });
}
// чек-лист пункттерінен жаңа тізім жасау
export const toChecklist = (items: { text: string; done: boolean }[]) => ({ id: uid(), title: 'Пункттер', pos: STEP, items: items.map((i, n) => ({ id: uid(), text: i.text, done: i.done, pos: (n + 1) * STEP, due: '' })) });
export function addCard(listId: string, text: string) {
  const { title, desc, items } = splitText(text);
  const l = store.get<'tlist'>(listId)!;
  store.put('tcard', `tcard:${uid()}`, { ...T_DEFAULTS.tcard, boardId: l.boardId, listId, title, desc, checklists: items.length ? [toChecklist(items)] : [], pos: (cardsOf(listId).at(-1)?.pos ?? 0) + STEP, createdAt: new Date().toISOString() });
}
export function copyCard(id: string, listId: string) {
  const c = store.get<'tcard'>(id), l = store.get<'tlist'>(listId);
  if (!c || !l) return;
  store.put('tcard', `tcard:${uid()}`, {
    ...c, listId, boardId: l.boardId, src: '', url: '', createdAt: new Date().toISOString(), pos: (cardsOf(listId).at(-1)?.pos ?? 0) + STEP,
    checklists: c.checklists.map((x) => ({ ...x, id: uid(), items: x.items.map((i) => ({ ...i, id: uid() })) })),
  });
}
export function removeList(id: string) {
  store.allRecords().filter((r) => r.kind === 'tcard' && !r.deleted && (r.data as TCard).listId === id).forEach((r) => store.remove(r.id));
  store.remove(id);
}
export function removeBoard(id: string) {
  store.allRecords().filter((r) => (r.kind === 'tcard' || r.kind === 'tlist') && !r.deleted && (r.data as TList).boardId === id).forEach((r) => store.remove(r.id));
  store.remove(id);
}
// жойылған карточка: тізімі де жоқ болса, тақтаның бірінші тізіміне қайтады
export function restoreCard(rec: Rec) {
  const c = rec.data as TCard;
  store.restore(rec.id);
  reattach(rec.id, c);
}
export function reattach(id: string, c: TCard) {
  const l = store.get<'tlist'>(c.listId);
  if (l && !l.closed) return store.patch('tcard', id, { closed: false });
  let first = listsOf(c.boardId)[0]?.id;
  if (!first) { addList(c.boardId, 'Қалпына келтірілгендер'); first = listsOf(c.boardId)[0].id; }
  store.patch('tcard', id, { closed: false, listId: first });
}
