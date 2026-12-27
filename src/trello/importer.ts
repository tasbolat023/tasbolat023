// Trello экспортын (JSON) қосымша жазбаларына айналдыру. Бастапқы дерек өзгертілмейді.
import { stable } from '../lib/merge';
import { normalizeTrello, STEP, type TBoard, type TList, type TCard, type TComment } from './model';
import type { Rec } from '../lib/types';

export const tid = (kind: 'tboard' | 'tlist' | 'tcard', id: string) => `${kind}:${id}`;
export function hash(v: unknown) {
  const s = stable(v);
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822519); }
  return `${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}-${s.length}`;
}
const withSrc = <T extends { src: string }>(kind: 'tboard' | 'tlist' | 'tcard', data: Partial<T>): T => {
  const d = normalizeTrello(kind, data as any);
  d.src = hash({ ...d, src: '' });
  return d;
};

export interface Parsed {
  id: string; title: string;
  board: TBoard;
  lists: (TList & { id: string })[];
  cards: (TCard & { id: string })[];
  stats: { lists: number; cards: number; archived: number; checklists: number; items: number; itemsDone: number; comments: number; attachments: number; uploads: number };
  warnings: string[];
}
const list = (v: unknown): any[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const created = (id: string) => /^[0-9a-f]{24}$/i.test(id) ? new Date(parseInt(id.slice(0, 8), 16) * 1000).toISOString() : '';

export function parseBoard(j: any): Parsed {
  if (!j || typeof j.id !== 'string' || typeof j.name !== 'string' || !Array.isArray(j.lists) || !Array.isArray(j.cards)) throw new Error('format');
  const id = tid('tboard', j.id);
  const warnings: string[] = [];
  const members = new Map(list(j.members).map((m) => [m.id, m.fullName || m.username || '']));
  const labelById = new Map(list(j.labels).map((l) => [l.id, l]));
  const fields = new Map(list(j.customFields).map((f) => [f.id, f]));
  const lists = list(j.lists).map((l, i) => ({ id: tid('tlist', l.id), ...withSrc<TList>('tlist', { boardId: id, title: String(l.name ?? ''), pos: Number(l.pos) || (i + 1) * STEP, closed: !!l.closed }) }));
  const known = new Set(lists.map((l) => l.id));

  const checklists = new Map<string, any[]>();
  for (const c of list(j.checklists)) (checklists.get(c.idCard) ?? checklists.set(c.idCard, []).get(c.idCard)!).push(c);
  const comments = new Map<string, TComment[]>();
  for (const a of list(j.actions)) {
    if ((a.type !== 'commentCard' && a.type !== 'copyCommentCard') || !a.data?.card?.id) continue;
    const c = { id: String(a.id), author: String(a.memberCreator?.fullName ?? ''), date: String(a.date ?? ''), text: String(a.data.text ?? '') };
    (comments.get(a.data.card.id) ?? comments.set(a.data.card.id, []).get(a.data.card.id)!).push(c);
  }

  let orphan = 0, missingComments = 0, missingItems = 0, uploads = 0;
  const cards = list(j.cards).map((c, i) => {
    let listId = tid('tlist', c.idList);
    if (!known.has(listId)) {
      // тізімі файлда жоқ карточка да жоғалмайды
      orphan++;
      listId = tid('tlist', `${j.id}-orphan`);
      if (!known.has(listId)) { known.add(listId); lists.push({ id: listId, ...withSrc<TList>('tlist', { boardId: id, title: 'Тізімі табылмағандар', pos: 1e12, closed: false }) }); }
    }
    const cls = (checklists.get(c.id) ?? []).map((cl) => ({
      id: String(cl.id), title: String(cl.name ?? ''), pos: Number(cl.pos) || 0,
      items: list(cl.checkItems).map((it) => ({ id: String(it.id), text: String(it.name ?? ''), done: it.state === 'complete', pos: Number(it.pos) || 0, due: String(it.due ?? '') })).sort((a, b) => a.pos - b.pos),
    })).sort((a, b) => a.pos - b.pos);
    const cm = (comments.get(c.id) ?? []).sort((a, b) => a.date.localeCompare(b.date));
    const atts = list(c.attachments).map((a) => { if (a.isUpload) uploads++; return { id: String(a.id), name: String(a.name ?? a.url ?? ''), url: String(a.url ?? '') }; });
    if ((c.badges?.comments ?? 0) > cm.length) missingComments += c.badges.comments - cm.length;
    const got = cls.reduce((n, x) => n + x.items.length, 0);
    if ((c.badges?.checkItems ?? 0) > got) missingItems += c.badges.checkItems - got;
    const extra = list(c.customFieldItems).map((v) => {
      const f: any = fields.get(v.idCustomField);
      const value = v.value ? Object.values(v.value)[0] : list(f?.options).find((o) => o.id === v.idValue)?.value?.text;
      return `${f?.name ?? 'Өріс'}: ${value ?? ''}`;
    }).join('\n');
    const labels = list(c.labels).length ? list(c.labels) : (Array.isArray(c.idLabels) ? c.idLabels.map((x: string) => labelById.get(x)).filter(Boolean) : []);
    return { id: tid('tcard', c.id), ...withSrc<TCard>('tcard', {
      boardId: id, listId, title: String(c.name ?? ''), desc: String(c.desc ?? ''), pos: Number(c.pos) || (i + 1) * STEP, closed: !!c.closed,
      start: String(c.start ?? ''), due: String(c.due ?? ''), dueDone: !!c.dueComplete, cover: String(c.cover?.color ?? ''),
      labels, checklists: cls, comments: cm, attachments: atts,
      members: (Array.isArray(c.idMembers) ? c.idMembers : []).map((m: string) => members.get(m)).filter(Boolean),
      extra, url: String(c.shortUrl ?? c.url ?? ''), createdAt: created(String(c.id)),
    }) };
  });

  if (list(j.actions).length >= 1000) warnings.push('Trello экспортына тек соңғы 1000 әрекет кіреді: ескі пікірлердің бір бөлігі файлда болмауы мүмкін.');
  if (missingComments) warnings.push(`${missingComments} пікір бұл файлда жоқ, сондықтан импортталмайды.`);
  if (missingItems) warnings.push(`${missingItems} чек-лист тармағы бұл файлда жоқ, сондықтан импортталмайды.`);
  if (orphan) warnings.push(`${orphan} карточканың тізімі файлда жоқ: олар «Тізімі табылмағандар» тізіміне түседі.`);
  if (uploads) warnings.push(`${uploads} жүктелген файл тіркемесінің тек атауы мен сілтемесі көшіріледі. Файлдың өзін Trello-дан бөлек жүктеп алыңыз.`);
  const items = cards.flatMap((c) => c.checklists.flatMap((x) => x.items));
  return {
    id, title: j.name, lists, cards, warnings,
    board: withSrc<TBoard>('tboard', { title: j.name, desc: String(j.desc ?? ''), color: String(j.prefs?.backgroundColor ?? j.prefs?.background ?? ''), pos: 0, closed: !!j.closed, labels: list(j.labels).map((l) => ({ name: l.name, color: l.color ?? '' })) }),
    stats: {
      lists: lists.length, cards: cards.length, archived: cards.filter((c) => c.closed).length,
      checklists: cards.reduce((n, c) => n + c.checklists.length, 0), items: items.length, itemsDone: items.filter((i) => i.done).length,
      comments: cards.reduce((n, c) => n + c.comments.length, 0), attachments: cards.reduce((n, c) => n + c.attachments.length, 0), uploads,
    },
  };
}

export interface Plan { write: Rec[]; added: number; updated: number; same: number; kept: number; deleted: number }
// Ереже: жаңасы қосылады; қосымшада өзгертілмегені Trello нұсқасымен жаңарады;
// қосымшада өзгертілгені немесе өшірілгені сол күйінде қалады.
export function planImport(boards: Parsed[], current: (id: string) => Rec | undefined, maxBoardPos: number, now = Date.now()): Plan {
  const plan: Plan = { write: [], added: 0, updated: 0, same: 0, kept: 0, deleted: 0 };
  const put = (kind: 'tboard' | 'tlist' | 'tcard', id: string, data: any) => {
    const cur = current(id), rec = (d: any): Rec => ({ id, kind, data: d, deleted: false, dirty: true, updatedAt: Math.max(now, (cur?.updatedAt ?? 0) + 1) });
    if (!cur || !cur.data) {
      if (cur?.deleted) { plan.deleted++; return; }
      plan.added++; plan.write.push(rec(data)); return;
    }
    if (cur.deleted) { plan.deleted++; return; }
    const old = cur.data as any;
    if (old.src === data.src) { plan.same++; return; }
    if (hash({ ...old, src: '', ...(kind === 'tboard' && { pos: 0 }) }) !== old.src) {
      // қосымшада өзгертілген карточканың тек бос өрістері Trello-дағымен толтырылады
      if (kind === 'tcard') {
        const fill = ['checklists', 'comments', 'desc', 'start', 'due'].filter((k) => !old[k]?.length && data[k]?.length);
        if (fill.length) { plan.updated++; plan.write.push(rec({ ...old, ...Object.fromEntries(fill.map((k) => [k, data[k]])) })); return; }
      }
      plan.kept++; return;
    }
    plan.updated++; plan.write.push(rec(kind === 'tboard' ? { ...data, pos: old.pos } : data));
  };
  let pos = maxBoardPos;
  for (const b of boards) {
    put('tboard', b.id, current(b.id)?.data ? b.board : { ...b.board, pos: (pos += STEP) });
    for (const { id, ...l } of b.lists) put('tlist', id, l);
    for (const { id, ...c } of b.cards) put('tcard', id, c);
  }
  return plan;
}
