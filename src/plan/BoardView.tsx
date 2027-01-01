import React, { useEffect, useLayoutEffect, useState } from 'react';
import { AlignLeft, ChevronDown, ChevronRight, Clock, Filter, GitBranch, Link2 } from 'lucide-react';
import { useDrag } from '../trello/useDrag';
import { AddForm, useNarrow } from '../trello/Board';
import { shortDate } from '../lib/dates';
import { ASKS, GROUPS, SPLIT, askOf, asksIn, join, moveAsk, NOFILTER, placesSeen, STATE, STATE_COLOR, childrenOf, columnsOf, faceTitle, inColumn, moveColumn, orderAt, passes, placeName, sorted, type Group, type Patch, type S } from './model';
import { add, all as readAll, apply, getUi, setUi, useUi } from './ops';

export function Face({ x, kids, parent, today, hidePlace, hideAsk }: { x: S; kids: number; parent?: S; today: string; hidePlace?: string; hideAsk?: boolean }) {
  const q = x.id.startsWith('sitem:q:') && !!x.desc.trim(), other = x.places.filter((p) => p !== hidePlace);
  return (
    <>
      {parent && <div className="mb-0.5 truncate text-xs text-mute">↳ {faceTitle(parent)}</div>}
      {q && <div className="text-xs text-mute">{x.title}</div>}
      <div className="flex items-start gap-2 text-sm"><span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: STATE_COLOR[x.status] ?? 'var(--line)' }} /><span className={`min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] ${x.status === 'done' ? 'line-through opacity-70' : ''} ${q ? 'line-clamp-4' : ''}`}>{faceTitle(x)}</span></div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-mute empty:hidden">
        {x.ask && !hideAsk && <span className="font-semibold text-accent">{ASKS.find((a) => a[0] === x.ask)?.[1]}</span>}
        {x.areas.map((a) => <span key={a}>#{a}</span>)}
        {other.length > 0 && <span className="rounded bg-soft px-1">{hidePlace ? '+ ' : ''}{other.map(placeName).join(', ')}</span>}
        {x.due && <span className={`flex items-center gap-1 ${x.due < today && x.status !== 'done' && x.status !== 'stopped' ? 'text-bad' : ''}`}><Clock size={12} />{shortDate(x.due)}</span>}
        {!q && x.desc.trim() && <AlignLeft size={13} aria-label="Сипаттамасы бар" />}
        {kids > 0 && <span className="flex items-center gap-1"><GitBranch size={12} />{kids}</span>}
        {x.links.length > 0 && <Link2 size={13} aria-label="Байланысы бар" />}
      </div>
    </>
  );
}

export function BoardView({ all, ends, areas, today, open }: { all: S[]; ends: Record<string, string>; areas: string[]; today: string; open: (id: string) => void }) {
  const [group, setGroup] = useUi('group'), [cols, setCols] = useUi('cols'), [f, setF] = useState(NOFILTER), [filtering, setFiltering] = useState(false);
  const g = group as Group, narrow = useNarrow(), kids = childrenOf(all), byId = new Map(all.map((x) => [x.id, x]));
  const active = [f.place, f.ask, f.area, f.status].filter(Boolean).length, searching = !!f.q.trim() || active > 0;
  // жыл бағаны ішінен үш сұраққа бөлінеді: баған коды «y1?be»
  const list = (key: string) => { const [col, ask] = key.split('?'); return sorted(all.filter((x) => inColumn(x, g, col) && passes(x, f) && (!ask || askOf(x) === ask))); };
  const { root, drag, clicked } = useDrag((d) => {
    const [id, from] = d.id.split('@'), now = readAll(), [to, ask] = d.listId.split('?'), patches: Patch[] = join(moveColumn(now, id, g, from, to), ask ? moveAsk(now, id, ask) : []), order = orderAt(list(d.listId).filter((x) => x.id !== id), d.index);
    const mine = patches.find(([i]) => i === id);
    if (mine) mine[1] = { ...mine[1], order }; else patches.push([id, { order }]);
    apply(patches); setUi({ focus: id });
  });
  // екінші режимнен қайтқанда сол жерге келеді
  useLayoutEffect(() => { const el = root.current; if (el && !narrow) el.scrollLeft = getUi().scroll; return () => { if (el && !narrow) setUi({ scroll: el.scrollLeft }); }; }, [narrow]);
  useEffect(() => {
    const id = getUi().focus, x = byId.get(id); if (!x) return;
    const col = columnsOf(g, areas, all).find(([c]) => inColumn(x, g, c))?.[0] ?? '';
    if (narrow && col && !cols.includes(col)) setCols([...cols, col]);
    setTimeout(() => root.current?.querySelector(`[data-card="${id}@${col}"]`)?.scrollIntoView({ block: 'center', inline: 'center' }), 60);
  }, []);
  const show = (id: string) => { if (clicked()) { setUi({ focus: id }); open(id); } };
  const columns = columnsOf(g, areas, all).map(([col, name]) => {
    const items = list(col); if (searching && !items.length) return null;
    const isOpen = !narrow || searching || cols.includes(col) || drag?.listId.split('?')[0] === col, split = g === 'place' && SPLIT.includes(col);
    const cards = (items: S[], at: string, name: string) => {
    const nodes = items.map((x) => { const key = `${x.id}@${col}`, parent = x.parentId ? byId.get(x.parentId) : undefined; return (
      <div key={key} data-card={key} data-drag={'card:' + key} role="button" tabIndex={0} onClick={() => show(x.id)} onKeyDown={(e) => e.key === 'Enter' && open(x.id)} className={`tcard ${drag?.id === key ? 'hidden' : ''} ${getUi().focus === x.id ? '!border-accent' : ''}`}>
        <Face x={x} kids={kids.get(x.id)?.length ?? 0} parent={parent} today={today} hidePlace={g === 'place' ? col : undefined} hideAsk={g === 'ask' || split} />
      </div>); });
    if (drag?.listId === at) { const rest = items.filter((x) => `${x.id}@${col}` !== drag.id), before = rest[drag.index]; nodes.splice(before ? items.indexOf(before) : items.length, 0, <div key="ph" className="shrink-0 rounded-lg border-2 border-dashed border-accent bg-accent-soft" style={{ height: Math.min(drag.h, 90) }} />); }
    const v = (k: string) => (k === 'none' ? '' : k), ask = at.split('?')[1] ?? '';
    return <>
      <div data-cards hidden={!isOpen} className={`flex min-h-[8px] flex-col gap-2 ${split ? '' : 'overflow-y-auto'}`}>{nodes}</div>
      {isOpen && !searching && <AddForm multi label="Карточка қосу" placeholder={split ? name : 'Карточка атауы'} onAdd={(title) => { setUi({ focus: add({ title, ...(g === 'place' ? { places: v(col) ? [col] : [], ask: v(ask) } : g === 'area' ? { areas: v(col) ? [col] : [] } : { [g]: v(col) }) }) }); }} />}
    </>;
    };
    const toggle = () => narrow && setCols(isOpen ? cols.filter((c) => c !== col) : [...cols, col]);
    return (
      <section key={col} data-column={col} {...(split && isOpen ? {} : { 'data-col': col })} className={`tlist ${narrow && drag?.listId.split('?')[0] === col ? '!border-accent' : ''}`} aria-label={name}>
        <header className="flex items-center gap-1">
          {narrow && <button className="icon-btn shrink-0" aria-label={`${name}: ${isOpen ? 'жабу' : 'ашу'}`} aria-expanded={isOpen} onClick={toggle}>{isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}</button>}
          <h2 onClick={toggle} className="flex min-h-[40px] min-w-0 flex-1 cursor-pointer select-none items-center justify-between gap-2 px-1 text-sm font-semibold"><span>{name}{g === 'place' && ends[col] && <span className="block text-xs font-normal text-mute">{ends[col]}</span>}</span> <span className="text-mute">{items.length}</span></h2>
        </header>
        {!split ? cards(items, col, name) : isOpen && <div data-scroll className={`flex flex-col gap-3 ${narrow ? '' : 'min-h-0 overflow-y-auto'}`}>{asksIn(items).filter(([a]) => !searching || items.some((x) => askOf(x) === a)).map(([a, label]) => (
          <div key={a} data-col={`${col}?${a}`} data-nested className="flex flex-col gap-1.5"><b className="px-1 text-xs text-accent">{label}</b>{cards(items.filter((x) => askOf(x) === a), `${col}?${a}`, label)}</div>
        ))}</div>}
      </section>
    );
  });
  const held = drag && byId.get(drag.id.split('@')[0]);
  const pick = (k: 'place' | 'ask' | 'area' | 'status', label: string, items: [string, string][]) => <label className="lbl min-w-0">{label}<select className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}><option value="">Бәрі</option>{items.map(([v, l]) => <option key={v} value={v || 'none'}>{l}</option>)}</select></label>;
  return (
    <div className="flex min-w-0 flex-col gap-3" data-plan-board>
      <div className="flex flex-wrap gap-2">
        <input className="input min-w-0 flex-1" type="search" aria-label="Стратегиядан іздеу" placeholder="Іздеу" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select className="input !w-auto" aria-label="Топтау" value={g} onChange={(e) => setGroup(e.target.value)}>{GROUPS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <button className={`btn ${active ? 'primary' : ''}`} aria-expanded={filtering} onClick={() => setFiltering(!filtering)}><Filter size={16} />Сүзгі{active ? ` (${active})` : ''}</button>
      </div>
      {filtering && <div className="card grid !gap-2 !p-3 sm:grid-cols-4">{pick('place', 'Орны', placesSeen(all))}{pick('ask', 'Сұрақ', ASKS)}{pick('area', 'Бағыты', areas.map((a) => [a, a]))}{pick('status', 'Күйі', STATE)}{active > 0 && <button className="btn self-end" onClick={() => setF({ ...NOFILTER, q: f.q })}>Тазалау</button>}</div>}
      {searching && !columns.some(Boolean) && <p className="muted">Ештеңе табылмады.</p>}
      <div ref={root} className="tboard" data-vertical={narrow ? '' : undefined}>{columns}</div>
      {drag && held && <div className="tcard pointer-events-none fixed z-50 rotate-1 shadow-xl" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w }}><Face x={held} kids={0} today={today} /></div>}
    </div>
  );
}
