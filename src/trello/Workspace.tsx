import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import * as store from '../lib/store';
import { Head, Empty } from '../components/ui';
import { colorOf, type TCard } from './model';
import * as act from './actions';
import Board, { AddForm } from './Board';
import Import from './Import';
import Search from './Search';

export default function Trello({ boardId, cardId, go }: { boardId?: string; cardId?: string; go: (p: string) => void }) {
  store.useVersion();
  const [query, setQuery] = useState('');
  if (boardId) return <Board key={boardId} id={boardId} cardId={cardId} go={go} />;
  const boards = act.boards(), open = boards.filter((b) => !b.closed), closed = boards.filter((b) => b.closed);
  const count = new Map<string, number>();
  for (const r of store.allRecords()) if (r.kind === 'tcard' && !r.deleted && !(r.data as TCard).closed) { const b = (r.data as TCard).boardId; count.set(b, (count.get(b) ?? 0) + 1); }
  const tile = (b: (typeof boards)[number], i: number) => (
    <div key={b.id} className="card !gap-1 !p-3" style={{ borderTop: `6px solid ${colorOf(b.color)}` }}>
      <button className="text-left" data-board={b.title} onClick={() => go(`settings/trello/${b.id}`)}>
        <b className="block [overflow-wrap:anywhere]">{b.title}</b>
        <span className="muted">{count.get(b.id) ?? 0} карточка{b.desc && ` · ${b.desc.slice(0, 80)}`}</span>
      </button>
      {!b.closed && (
        <div className="flex justify-end gap-1">
          <button className="icon-btn" aria-label={`${b.title}: алға`} disabled={i === 0} onClick={() => act.moveBoard(b.id, i - 1)}><ChevronLeft size={16} /></button>
          <button className="icon-btn" aria-label={`${b.title}: артқа`} disabled={i === open.length - 1} onClick={() => act.moveBoard(b.id, i + 1)}><ChevronRight size={16} /></button>
        </div>
      )}
    </div>
  );
  return (
    <>
      <Head title="Тақталар" sub={`${open.length} тақта`} />
      <Search query={query} setQuery={setQuery} />
      {!query.trim() && <>
      {!boards.length && <Empty>Әзірге тақта жоқ. Trello-дан импорттаңыз немесе жаңасын жасаңыз.</Empty>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{open.map(tile)}</div>
      <div className="max-w-xs"><AddForm label="Жаңа тақта" placeholder="Тақта атауы" onAdd={(v) => go(`settings/trello/${act.addBoard(v)}`)} /></div>
      {closed.length > 0 && <details><summary className="cursor-pointer font-semibold">Архивтегі тақталар ({closed.length})</summary><div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{closed.map(tile)}</div></details>}
      <Import />
      </>}
    </>
  );
}
