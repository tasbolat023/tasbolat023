import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link2, Maximize, Maximize2, Minimize2, Pencil, Plus, Trash2, Wand2, ZoomIn, ZoomOut } from 'lucide-react';
import * as store from '../lib/store';
import { isDate, shortDate } from '../lib/dates';
import { ASKS, YEARS, firstName, inPlace, seen, type Year, STATE, STATE_COLOR, join, moveAsk, descendants, faceTitle, layout, movePlace, placeName, placesOf, setParent, type MNode, type S } from './model';
import { add, all as readAll, apply, removePlace, rename, setEnd, unhide, getUi, setUi, useUi } from './ops';

type G = { mode: '' | 'wait' | 'pan' | 'node'; key: string; x: number; y: number; sx: number; sy: number; moved: boolean; timer: number };
export function MapView({ all, ends, start, years, names, hide, openCard, onRemove, onRemovePlace }: { all: S[]; ends: Record<string, string>; start: string; years: Year[]; names: Record<string, string>; hide: string[]; onRemovePlace: (title: string, back: () => void) => void; openCard: (id: string) => void; onRemove: (ids: string[], title: string) => void }) {
  const [openList, setOpenList] = useUi('open'), open = useMemo(() => new Set(openList), [openList]);
  const [view, setView] = useState(getUi().view ?? { x: 0, y: 0, k: 0.8 }), [sel, setSel] = useState(''), [linking, setLinking] = useState(false), [full, setFull] = useState(false), [ask, setAsk] = useState(false), [bad, setBad] = useState('');
  const [held, setHeld] = useState<{ key: string; dx: number; dy: number; over: string } | null>(null);
  const svg = useRef<SVGSVGElement>(null), input = useRef<HTMLTextAreaElement>(null), g = useRef<G>({ mode: '', key: '', x: 0, y: 0, sx: 0, sy: 0, moved: false, timer: 0 }), pointers = useRef(new Map<number, { x: number; y: number }>());
  const nodes = useMemo(() => layout(all, open, ends), [all, open, ends, names, hide]), byKey = useMemo(() => new Map(nodes.map((n) => [n.key, n])), [nodes]);
  const node = byKey.get(sel), item = node?.kind === 'item' ? all.find((x) => x.id === node.id) : undefined;
  const toggle = (key: string) => setOpenList(open.has(key) ? openList.filter((k) => k !== key) : [...openList, key]);
  const fit = (list: MNode[] = nodes, min = 0.35) => {
    const el = svg.current; if (!el || !list.length) return;
    const l = Math.min(...list.map((n) => n.x - n.w / 2)) - 20, r = Math.max(...list.map((n) => n.x + n.w / 2)) + 20, t = Math.min(...list.map((n) => n.y - n.h / 2)) - 20, b = Math.max(...list.map((n) => n.y + n.h / 2)) + 20;
    const k = Math.max(min, Math.min(1.1, el.clientWidth / (r - l), el.clientHeight / (b - t)));
    setView({ k, x: -((l + r) / 2) * k, y: -((t + b) / 2) * k });
  };
  const center = (n: MNode, k = view.k) => setView({ k, x: -n.x * k, y: -n.y * k });
  // доскада соңғы ашылған карточка картада да табылып тұрады
  const reveal = (id: string) => {
    const x = readAll().find((y) => y.id === id); if (!x) return;
    const p = placesOf(x)[0], keys = ['p:' + p], list = readAll(), path: string[] = [];
    for (let q = x.parentId ? list.find((y) => y.id === x.parentId) : undefined; q && placesOf(q).includes(p) && !path.includes(q.id); q = q.parentId ? list.find((y) => y.id === q!.parentId) : undefined) path.push(q.id);
    const next = new Set([...getUi().open.filter((k) => !k.startsWith(p + '?')), ...keys, ...path.map((i) => `${p}|${i}`)]); setOpenList([...next]);
    const n = layout(list, next, ends).find((y) => y.key === `${p}|${id}`); if (n) { setSel(n.key); center(n, Math.max(0.8, view.k)); }
  };
  useEffect(() => { const id = getUi().focus; if (id && readAll().some((x) => x.id === id)) reveal(id); else if (!getUi().view) fit(); }, []);
  useEffect(() => { setUi({ view }); }, [view]);
  const zoom = (f: number, cx = 0, cy = 0) => setView((v) => { const k = Math.min(2.5, Math.max(0.15, v.k * f)), q = k / v.k; return { k, x: cx - (cx - v.x) * q, y: cy - (cy - v.y) * q }; });
  const local = (x: number, y: number) => { const r = svg.current!.getBoundingClientRect(); return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 }; };
  useEffect(() => {
    const el = svg.current!, wheel = (e: WheelEvent) => { e.preventDefault(); const p = local(e.clientX, e.clientY); zoom(e.deltaY < 0 ? 1.1 : 0.9, p.x, p.y); };
    el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel);
  }, []);
  useEffect(() => { if (!full) return; document.body.style.overflow = 'hidden'; const f = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false); document.addEventListener('keydown', f); return () => { document.body.style.overflow = ''; document.removeEventListener('keydown', f); }; }, [full]);

  // ноутбукта төмендегі өңдеу терезесі экранға сыймай қалмасын; телефонда тек жоюды растағанда жылжиды
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { if (sel && (ask || innerWidth >= 768)) panel.current?.scrollIntoView({ block: 'nearest' }); }, [sel, ask]);

  const inside = (key: string) => { const out = new Set([key]); nodes.forEach((n) => { if (out.has(n.parent)) out.add(n.key); }); return out; };
  const under = (x: number, y: number, key: string) => { const mine = inside(key), w = { x: (x - view.x) / view.k, y: (y - view.y) / view.k }; return [...nodes].reverse().find((n) => n.kind !== 'root' && !mine.has(n.key) && Math.abs(n.x - w.x) < n.w / 2 && Math.abs(n.y - w.y) < n.h / 2)?.key ?? ''; };
  const down = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); svg.current!.setPointerCapture(e.pointerId);
    clearTimeout(g.current.timer);
    if (pointers.current.size > 1) { g.current = { ...g.current, mode: '', moved: true }; setHeld(null); return; }
    const key = (e.target as Element).closest('[data-node]')?.getAttribute('data-node') ?? '', tog = (e.target as Element).closest('[data-toggle]')?.getAttribute('data-toggle') ?? '';
    g.current = { mode: key && !tog && byKey.get(key)?.kind === 'item' ? 'wait' : 'pan', key: tog ? 't:' + tog : key, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, timer: 0 };
    // телефонда: түйінді ұстап тұрып сүйреу, жай сырғыту картаны жылжытады
    if (g.current.mode === 'wait' && e.pointerType !== 'mouse') g.current.timer = window.setTimeout(() => { if (g.current.mode === 'wait') { g.current.mode = 'node'; navigator.vibrate?.(15); setHeld({ key, dx: 0, dy: 0, over: '' }); } }, 280);
  };
  const move = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId); if (!prev) return;
    const other = [...pointers.current].find(([i]) => i !== e.pointerId)?.[1]; pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (other) { const a = Math.hypot(prev.x - other.x, prev.y - other.y), b = Math.hypot(e.clientX - other.x, e.clientY - other.y), m = local((e.clientX + other.x) / 2, (e.clientY + other.y) / 2); if (a > 0) zoom(b / a, m.x, m.y); return; }
    const s = g.current, far = Math.hypot(e.clientX - s.sx, e.clientY - s.sy) > 6;
    if (s.mode === 'wait' && far) { clearTimeout(s.timer); s.mode = e.pointerType === 'mouse' ? 'node' : 'pan'; }
    if (far) s.moved = true;
    if (s.mode === 'pan' && s.moved) { const dx = e.clientX - s.x, dy = e.clientY - s.y; setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy })); }
    if (s.mode === 'node') { const p = local(e.clientX, e.clientY); setHeld({ key: s.key, dx: (e.clientX - s.sx) / view.k, dy: (e.clientY - s.sy) / view.k, over: under(p.x, p.y, s.key) }); }
    s.x = e.clientX; s.y = e.clientY;
  };
  const up = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId); const s = g.current; clearTimeout(s.timer);
    if (s.mode === 'node' && s.moved && e.type !== 'pointercancel') drop(s.key, e);
    else if (!s.moved && e.type !== 'pointercancel') tap(s.key);
    if (!pointers.current.size) g.current = { ...s, mode: '' };
    setHeld(null);
  };
  const tap = (key: string) => {
    if (key.startsWith('t:')) return toggle(key.slice(2));
    const n = byKey.get(key); setAsk(false); setBad('');
    if (linking && item && n?.kind === 'item' && n.id !== item.id) { apply([[item.id, { links: [...new Set([...item.links, n.id])] }]]); setLinking(false); return; }
    if (n?.kind === 'root') { const m = byKey.get('p:mission'); if (m && !m.open) toggle(m.key); setSel('p:mission'); return; }
    if (n?.kind === 'place') toggle(key);
    setSel(n ? key : ''); if (n?.kind === 'item') setUi({ focus: n.id });
  };
  const drop = (key: string, e: React.PointerEvent) => {
    const n = byKey.get(key)!, p = local(e.clientX, e.clientY), over = byKey.get(under(p.x, p.y, key)), now = readAll(), x = now.find((y) => y.id === n.id)!;
    if (!over) { if (!n.ghost) apply([[n.id, { dx: x.dx + (e.clientX - g.current.sx) / view.k, dy: x.dy + (e.clientY - g.current.sy) / view.k }]]); setSel(key); return; }
    const show = (keys: string[]) => setOpenList([...new Set([...getUi().open.filter((k) => !k.startsWith(over.place + '?')), ...keys])]);
    if (over.kind !== 'item') {
      const parent = x.parentId ? now.find((y) => y.id === x.parentId) : undefined, keep = !!parent && over.place !== n.place && !placesOf(parent).includes(over.place);
      const moves = movePlace(now, n.id, n.place, over.place);
      apply(join(moves, over.kind === 'ask' ? moveAsk(now, n.id, over.ask) : [], [[n.id, { dx: 0, dy: 0, parentId: keep ? x.parentId : null }]])); show(['p:' + over.place]);
    } else { apply(setParent(now, n.id, over.id, n.place, over.place)); show([over.key]); }
    setSel(`${over.place}|${n.id}`); setUi({ focus: n.id });
  };
  const addNode = () => {
    const p = node?.place ?? 'none', id = add({ title: 'Жаңа түйін', places: p === 'none' ? [] : [p], parentId: item?.id ?? null, areas: item?.areas ?? [], ask: item?.ask ?? (node?.kind === 'ask' && node.ask !== 'none' ? node.ask : '') });
    setOpenList([...new Set([...getUi().open.filter((k) => !k.startsWith(p + '?')), 'p:' + p, ...(item ? [node!.key] : [])])]); setSel(`${p}|${id}`); setUi({ focus: id });
    setTimeout(() => { input.current?.focus(); input.current?.select(); }, 30);
  };
  const pos = (n: MNode) => (held && inside(held.key).has(n.key) ? { x: n.x + held.dx, y: n.y + held.dy } : n);
  const first = new Map<string, MNode>(); nodes.forEach((n) => { if (n.kind === 'item' && (!first.has(n.id) || !n.ghost)) first.set(n.id, n); });
  // байланыстар: мақсат → мақсат, және негізгі карточкасы басқа жылда тұрса
  const links = all.flatMap((x) => [...x.links.map((l) => [x.id, l, 'link']), ...(x.parentId && !placesOf(x).some((p) => { const q = all.find((y) => y.id === x.parentId); return q && placesOf(q).includes(p); }) ? [[x.parentId, x.id, 'parent']] : [])]).filter(([a, b]) => first.has(a) && first.has(b));
  const kidCount = item ? descendants(all, item.id).length : 0;
  const remove = (withKids: boolean) => { if (item) { onRemove([item.id, ...(withKids ? descendants(all, item.id).map((x) => x.id) : [])], faceTitle(item)); setSel(''); setAsk(false); } };
  // тармақтың өзі: атауын өзгерту, мерзімі, жою
  const key = node?.kind === 'place' ? node.place : node?.kind === 'ask' && node.ask !== 'none' ? node.ask : '', here = node?.kind === 'place' ? all.filter((x) => inPlace(x, node.place)) : [], alone = here.filter((x) => x.places.length < 2).length, year = node?.kind === 'place' ? years.find((y) => y.id === node.place) : undefined;
  const dropPlace = (withCards: boolean) => { if (node) { const title = placeName(node.place); onRemovePlace(title, removePlace(node.place, withCards)); setSel(''); setAsk(false); } };
  const lost = hide.filter((p) => !seen(all, p));
  return (
    <section className={full ? 'fixed inset-0 z-20 flex flex-col gap-2 bg-[var(--bg)] p-2 pt-[calc(env(safe-area-inset-top,0px)+8px)] pb-[calc(env(safe-area-inset-bottom,0px)+8px)]' : 'flex min-w-0 flex-col gap-2'} data-plan-map>
      <div className="flex flex-wrap gap-1.5">
        <button className="btn primary" onClick={addNode}><Plus size={16} />{node ? 'Тармақ' : 'Түйін'}</button>
        <button className="icon-btn" onClick={() => zoom(1.25)} aria-label="Үлкейту"><ZoomIn size={17} /></button>
        <button className="icon-btn" onClick={() => zoom(0.8)} aria-label="Кішірейту"><ZoomOut size={17} /></button>
        <button className="icon-btn" onClick={() => fit()} aria-label="Бәрін көрсету"><Maximize size={17} /></button>
        <button className="icon-btn" onClick={() => setFull(!full)} aria-label={full ? 'Толық экраннан шығу' : 'Толық экран'}>{full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
        <button className="btn" onClick={() => { const places = nodes.filter((n) => n.kind === 'place'), on = places.some((n) => n.open); const next = on ? [] : places.map((n) => n.key); setOpenList(next); fit(layout(all, new Set(next), ends)); }}>{nodes.some((n) => n.kind === 'place' && n.open) ? 'Бәрін жабу' : 'Бәрін ашу'}</button>
        {all.some((x) => x.dx || x.dy) && <button className="btn" onClick={() => { apply(all.filter((x) => x.dx || x.dy).map((x) => [x.id, { dx: 0, dy: 0 }])); }}><Wand2 size={16} />Ретке келтіру</button>}
      </div>
      <svg ref={svg} data-map className={`w-full touch-none select-none rounded-xl bg-soft ${full ? 'min-h-0 flex-1' : 'h-[62vh] min-h-[22rem]'}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <svg x="50%" y="50%" overflow="visible"><g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {nodes.filter((n) => n.parent).map((n) => { const a = pos(byKey.get(n.parent)!), b = pos(n), x1 = a.x + (n.parent === 'root' ? 0 : n.side * byKey.get(n.parent)!.w / 2), x2 = b.x - n.side * n.w / 2, m = (x1 + x2) / 2; return <path key={n.key} d={`M${x1} ${a.y}C${m} ${a.y} ${m} ${b.y} ${x2} ${b.y}`} fill="none" stroke="var(--mute)" strokeOpacity={0.55} strokeWidth={1.5} />; })}
          {links.map(([a, b, t]) => { const p = pos(first.get(a)!), q = pos(first.get(b)!), on = item && (item.id === a || item.id === b); return <path key={a + b + t} data-link={`${a}>${b}`} d={`M${p.x} ${p.y}Q${(p.x + q.x) / 2 + 60} ${(p.y + q.y) / 2} ${q.x} ${q.y}`} fill="none" stroke="var(--accent)" strokeWidth={on ? 3 : 1.5} strokeOpacity={on ? 1 : 0.45} strokeDasharray="6 5" />; })}
          {nodes.map((n) => { const p = pos(n), over = held?.over === n.key, on = sel === n.key || (item && n.id === item.id), root = n.kind === 'root', branch = n.kind === 'place', q = n.kind === 'ask'; return (
            <g key={n.key} data-node={n.key} data-id={n.id} transform={`translate(${p.x} ${p.y})`} className="cursor-pointer" opacity={held?.key === n.key ? 0.8 : n.ghost ? 0.75 : 1}>
              <rect x={-n.w / 2} y={-n.h / 2} width={n.w} height={n.h} rx={11} fill={root ? 'var(--accent)' : over || q ? 'var(--accent-soft)' : 'var(--card)'} stroke={over || on || branch ? 'var(--accent)' : 'var(--line)'} strokeWidth={over ? 4 : on ? 3 : branch ? 1.5 : 1} strokeDasharray={n.ghost ? '5 4' : undefined} />
              {n.kind === 'item' && <rect x={-n.w / 2 + 5} y={-n.h / 2 + 8} width={4} height={n.h - 16} rx={2} fill={STATE_COLOR[n.status] ?? 'var(--line)'} />}
              <text textAnchor="middle" fontSize={branch ? 15 : 12.5} fontWeight={root || branch || q ? 700 : 500} fill={root ? '#fff' : 'var(--ink)'}>{n.text.map((t, i) => <tspan key={i} fontSize={root && !i ? 15 : branch && i && ends[n.place] && i === n.text.length - 1 ? 11.5 : undefined} fontWeight={(root && i) || (branch && i && ends[n.place] && i === n.text.length - 1) ? 500 : undefined} x={n.kind === 'item' ? 3 : 0} y={-((n.text.length - 1) * 8.5) + i * 17 + 4.5}>{t}</tspan>)}</text>
              {n.fold && !root && <g data-toggle={n.key} transform={`translate(${n.side * (n.w / 2 + 2)} 0)`}><circle r={20} fill="transparent" /><circle r={11} fill={n.open ? 'var(--card)' : 'var(--accent)'} stroke="var(--accent)" /><text textAnchor="middle" y={4} fontSize={11} fontWeight={700} fill={n.open ? 'var(--accent)' : '#fff'}>{n.open ? '−' : n.count || '+'}</text></g>}
            </g>); })}
        </g></svg>
      </svg>
      {node ? (
        <div ref={panel} className="card !gap-2 !p-3 scroll-mb-24 md:scroll-mb-3" data-map-panel>
          <span className="text-xs text-mute">{item ? placesOf(item).map(placeName).join(', ') : `${placeName(node.place)}${node.kind === 'ask' ? ' · ' + (ASKS.find((a) => a[0] === node.ask)?.[1] ?? 'Сұраққа бөлінбеген') : ends[node.place] ? ' · ' + ends[node.place] : ''}: ${node.count} карточка`}{linking && ' · екінші түйінді басыңыз'}</span>
          {item && <textarea ref={input} id="map-title" aria-label="Түйін атауы" className="input grow-area !min-h-0" rows={1} value={item.title} onChange={(e) => store.patch('sitem', item.id, { title: e.target.value })} />}
          {key && <label className="lbl">{node.kind === 'ask' ? 'Сұрақтың атауы (барлық жылда бірдей)' : 'Тармақтың атауы'}<input key={key} id="map-name" className="input" value={names[key] ?? firstName(key)} placeholder={firstName(key)} onChange={(e) => rename(key, e.target.value)} /></label>}
          {year && <label className="lbl">Мерзімі<input key={year.id + year.to} id="map-end" type="date" className="input" defaultValue={year.to} onChange={(e) => { const v = e.target.value; if (isDate(v)) setBad(setEnd(start, YEARS.indexOf(year.id), v) ? '' : `Бұл күн болмайды: ${shortDate(year.from)} кейін және келесі жылдың мерзімінен бұрын болуы керек.`); }} />{bad && <span role="alert" className="text-xs text-bad">{bad}</span>}</label>}
          <div className="flex flex-wrap gap-1.5">
            {!item && <button className="btn" onClick={addNode}><Plus size={15} />Карточка қосу</button>}
            {node.kind === 'place' && <button className="btn danger" onClick={() => setAsk(!ask)}><Trash2 size={15} />Жою</button>}
            {item && <><button className="btn" onClick={() => openCard(item.id)}><Pencil size={15} />Толық ашу</button>
              <select className="input !w-auto" aria-label="Түйін күйі" value={item.status} onChange={(e) => store.patch('sitem', item.id, { status: e.target.value })}>{STATE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              <button className={`btn ${linking ? 'primary' : ''}`} aria-pressed={linking} onClick={() => setLinking(!linking)}><Link2 size={15} />Байланыс</button>
              <button className="btn danger" onClick={() => setAsk(!ask)}><Trash2 size={15} />Жою</button></>}
            {node.fold && <button className="btn" onClick={() => toggle(node.key)}>{node.open ? 'Жабу' : 'Ашу'}</button>}
          </div>
          {ask && node.kind === 'place' && <div className="flex flex-col gap-2 rounded-xl bg-soft p-3 text-sm" role="alertdialog" aria-label="Тармақты жоюды растау">
            <p>{here.length ? `«${placeName(node.place)}» ішінде ${here.length} карточка бар. Олармен не істейміз?` : `«${placeName(node.place)}» картадан, доскадан және шолудан алынады.`}</p>
            <div className="flex flex-wrap gap-2">{(node.place !== 'none' || !here.length) && <button className="btn danger" onClick={() => dropPlace(false)}>{here.length ? 'Тармақты жою, карточкалар қалсын' : 'Иә, жою'}</button>}{here.length > 0 && <button className="btn danger" onClick={() => dropPlace(true)}>Карточкаларымен жою ({alone})</button>}<button className="btn" onClick={() => setAsk(false)}>Бас тарту</button></div>
            {here.length > 0 && <p className="text-xs text-mute">Қалған карточкалар «{placeName('none')}» ішіне түседі.{alone < here.length && ` ${here.length - alone} карточка басқа жерде де тұр, олар өшпейді.`}</p>}</div>}
          {ask && item && <div className="flex flex-wrap items-center gap-2" role="alertdialog" aria-label="Жоюды растау"><span className="text-sm">Доскадан да өшеді:</span><button className="btn danger" onClick={() => remove(false)}>{kidCount ? 'Тек осыны жою' : 'Иә, жою'}</button>{kidCount > 0 && <button className="btn danger" onClick={() => remove(true)}>Тармақтарымен ({kidCount + 1})</button>}</div>}
        </div>
      ) : <p className="muted text-sm">Түйінді басып өңдеңіз. Ұстап тұрып басқа жылдың немесе карточканың үстіне апарсаңыз, соған көшеді; бос жерге апарсаңыз, сол жерде қалады. Дөңгелек сан тармақты ашады.</p>}
      {lost.length > 0 && <div className="flex flex-wrap items-center gap-2 text-sm" data-lost><span className="text-mute">Жойылған тармақтар:</span>{lost.map((p) => <button key={p} className="btn" onClick={() => unhide(p)}>Қайтару: {placeName(p)}</button>)}</div>}
    </section>
  );
}
