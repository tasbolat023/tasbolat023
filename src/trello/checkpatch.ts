// Дайын чек-лист файлы: бар карточкаларға тек жетіспейтін тармақтарды қосады, ештеңені өшірмейді.
import * as store from '../lib/store';
import { T_DEFAULTS, STEP, type TCard } from './model';
import { boards, zoneBoard, listsOf, cardsOf, addBoard, addList } from './actions';

export interface Patch { tasbolat: 'checklists'; cards: { id: string; title: string; checklists: TCard['checklists'] }[] }
export const isPatch = (j: any): j is Patch => j?.tasbolat === 'checklists' && Array.isArray(j.cards);
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

function merge(old: TCard['checklists'], add: TCard['checklists']) {
  const out = old.map((l) => ({ ...l, items: [...l.items] }));
  let n = 0;
  for (const l of add) {
    const cur = out.find((x) => x.id === l.id || norm(x.title) === norm(l.title));
    if (!cur) { out.push(l); n += l.items.length; continue; }
    for (const i of l.items) if (!cur.items.some((x) => x.id === i.id || norm(x.text) === norm(i.text))) { cur.items.push(i); n++; }
  }
  return { out, n };
}

// карточка телефонда жоқ болса, «Ережелер» категориясына қосылады
function fallbackList() {
  const boardId = zoneBoard()?.id ?? addBoard('Зона Контроля');
  if (!listsOf(boardId).some((l) => l.title === 'Ережелер')) addList(boardId, 'Ережелер');
  return listsOf(boardId).find((l) => l.title === 'Ережелер')!;
}

export function applyPatch(p: Patch) {
  const res = { filled: 0, items: 0, created: 0 };
  const zone = zoneBoard()?.id ?? boards()[0]?.id;
  for (const c of p.cards) {
    const all = store.allRecords().filter((r) => r.kind === 'tcard' && !r.deleted).map((r) => ({ ...(r.data as TCard), id: r.id }));
    const found = all.find((x) => x.id === `tcard:${c.id}`)
      ?? all.find((x) => x.boardId === zone && norm(x.title) === norm(c.title))
      ?? all.find((x) => norm(x.title) === norm(c.title));
    // пайдаланушы өшірген карточка қайта тірілмейді
    if (!found && store.rawRecord(`tcard:${c.id}`)?.deleted) continue;
    if (found) {
      const { out, n } = merge(found.checklists, c.checklists);
      if (n) { store.patch('tcard', found.id, { checklists: out }); res.filled++; res.items += n; }
    } else {
      const l = fallbackList();
      store.put('tcard', `tcard:${c.id}`, { ...T_DEFAULTS.tcard, boardId: l.boardId, listId: l.id, title: c.title, checklists: c.checklists, pos: (cardsOf(l.id).at(-1)?.pos ?? 0) + STEP });
      res.created++; res.items += c.checklists.reduce((m, x) => m + x.items.length, 0);
    }
  }
  return res;
}
