// Барлық тақтадағы карточкалардан іздеу: атауы, сипаттамасы, чек-лист, тапсырма, белгі, комментарий.
import React, { useMemo, useState } from 'react';
import { Search as Lens, X } from 'lucide-react';
import * as store from '../lib/store';
import type { TCard } from './model';
import * as act from './actions';
import CardModal from './CardModal';

const FOLD: Record<string, string> = { ә: 'а', ғ: 'г', қ: 'к', ң: 'н', ө: 'о', ұ: 'у', ү: 'у', һ: 'х', і: 'и', ё: 'е' };
const fold = (s: string) => s.toLowerCase().replace(/[әғқңөұүһіё]/g, (c) => FOLD[c]);
const linesOf = (c: TCard) => [c.desc, ...c.checklists.flatMap((l) => [l.title, ...l.items.map((i) => i.text)]), ...c.comments.map((m) => m.text), ...c.labels.map((l) => l.name)].join('\n').split('\n');
const LIMIT = 50;

// табылған жолды көрсетеді (атауында болмаса)
function snippet(c: TCard, words: string[]) {
  if (words.every((w) => fold(c.title).includes(w))) return '';
  const hit = linesOf(c).find((t) => words.some((w) => fold(t).includes(w) && !fold(c.title).includes(w))) ?? '';
  const at = Math.min(...words.map((w) => fold(hit).indexOf(w)).filter((n) => n >= 0));
  return Number.isFinite(at) && at > 30 ? '…' + hit.slice(at - 30) : hit;
}

export default function Search({ query, setQuery }: { query: string; setQuery: (v: string) => void }) {
  const version = store.useVersion();
  const [open, setOpen] = useState('');
  const index = useMemo(() => {
    const boards = new Map(act.boards().filter((b) => !b.closed).map((b) => [b.id, b.title]));
    const lists = new Map(store.allRecords().filter((r) => r.kind === 'tlist' && !r.deleted && !(r.data as any).closed).map((r) => [r.id, (r.data as any).title as string]));
    return store.allRecords().flatMap((r) => {
      const c = r.data as TCard;
      if (r.kind !== 'tcard' || r.deleted || c.closed || !boards.has(c.boardId) || !lists.has(c.listId)) return [];
      return [{ id: r.id, c, where: `${boards.get(c.boardId)} · ${lists.get(c.listId)}`, title: fold(c.title), text: fold([c.title, ...linesOf(c)].join(' ')) }];
    });
  }, [version]);
  const words = fold(query).split(/\s+/).filter(Boolean);
  const inTitle = (t: string) => Number(words.every((w) => t.includes(w)));
  const found = words.length ? index.filter((x) => words.every((w) => x.text.includes(w))).sort((a, b) => inTitle(b.title) - inTitle(a.title)) : [];

  return (
    <>
      <div className="relative">
        <Lens size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
        <input className="input min-h-[44px] !px-10 [&::-webkit-search-cancel-button]:hidden" type="search" enterKeyHint="search" placeholder="Барлық тақтадан іздеу" aria-label="Барлық тақтадан іздеу" value={query} onChange={(e) => setQuery(e.target.value)} />
        {query && <button className="absolute right-0 top-0 grid h-full w-11 place-items-center text-mute" aria-label="Іздеуді тазалау" onClick={() => setQuery('')}><X size={18} /></button>}
      </div>
      {!!words.length && (
        <div className="flex flex-col gap-2" data-results>
          <p className="muted" aria-live="polite">{found.length ? `Табылды: ${found.length}` : 'Ештеңе табылмады'}</p>
          {found.slice(0, LIMIT).map(({ id, c, where }) => {
            const hint = snippet(c, words);
            return (
              <button key={id} className="tcard min-h-[48px] text-left" onClick={() => setOpen(id)}>
                <b className="block break-words">{c.title}</b>
                {hint && <span className="line-clamp-2 break-words text-sm text-accent">{hint}</span>}
                <span className="block text-xs text-mute">{where}</span>
              </button>
            );
          })}
          {found.length > LIMIT && <p className="muted">Алғашқы {LIMIT} көрсетілді. Тағы сөз қосып нақтылаңыз.</p>}
        </div>
      )}
      {open && <CardModal key={open} id={open} onClose={() => setOpen('')} />}
    </>
  );
}
