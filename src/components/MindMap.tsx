import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Link2, ZoomIn, ZoomOut, Maximize } from 'lucide-react';
import * as store from '../lib/store';
import type { Node, Edge } from '../lib/types';

const BRANCHES = ['Долгосрочные цели', 'Кем хочу быть?', 'Что хочу иметь?', 'Чем хочу заниматься?', 'Ключевые точки приложения усилий', 'Причины и следствия',
  'Обязательные условия', 'Основные действия', 'Риски и неопределённость', 'Модель поведения', 'Рост и развитие', 'Результат'];
// updatedAt = 1: бастапқы карта ешқашан пайдаланушының өзгерісін баспайды (синхрондауда да)
export function seedMap() {
  const recs: any[] = [];
  const add = (kind: 'node' | 'edge', id: string, data: Node | Edge) => { if (!store.rawRecord(id)) recs.push({ id, kind, data, deleted: false, updatedAt: 1, dirty: true }); };
  add('node', 'node:root', { text: 'МОЯ СТРАТЕГИЯ', x: 0, y: 0 });
  BRANCHES.forEach((text, i) => {
    const a = (i / BRANCHES.length) * Math.PI * 2 - Math.PI / 2;
    add('node', 'node:b' + i, { text, x: Math.round(Math.cos(a) * 430), y: Math.round(Math.sin(a) * 300) });
    add('edge', 'edge:b' + i, { from: 'node:root', to: 'node:b' + i });
  });
  store.writeRaw(recs);
}
const lines = (t: string) => t.split(' ').reduce<string[]>((l, w) => { const last = l[l.length - 1]; if (last !== undefined && (last + ' ' + w).length <= 20) l[l.length - 1] = last + ' ' + w; else l.push(w); return l; }, []).slice(0, 4);

export function MindMap() {
  const nodes = store.useList('node'), edges = store.useList('edge');
  const svg = useRef<SVGSVGElement>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 0.6 });
  const [sel, setSel] = useState<string | null>(null);
  const [selEdge, setSelEdge] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);
  const byId = new Map(nodes.map((n) => [n.id, drag?.id === n.id ? { ...n, x: drag.x, y: drag.y } : n]));
  const fit = () => {
    const el = svg.current; if (!el) return;
    const all = store.allRecords().filter((r) => r.kind === 'node' && !r.deleted).map((r) => r.data as Node);
    if (!all.length) return setView({ x: 0, y: 0, k: 1 });
    const xs = all.map((n) => n.x), ys = all.map((n) => n.y);
    const minX = Math.min(...xs) - 100, maxX = Math.max(...xs) + 100, minY = Math.min(...ys) - 50, maxY = Math.max(...ys) + 50;
    // телефонда мәтін оқылатындай болсын: тым кішірейтпейміз, қалғанын сүйреп қарайды
    const k = Math.max(0.55, Math.min(1, el.clientWidth / (maxX - minX), el.clientHeight / (maxY - minY)));
    setView({ k, x: -((minX + maxX) / 2) * k, y: -((minY + maxY) / 2) * k });
  };
  useEffect(() => { seedMap(); fit(); }, []);
  const zoom = (f: number) => setView((v) => { const k = Math.min(2.5, Math.max(0.2, v.k * f)); return { k, x: v.x * (k / v.k), y: v.y * (k / v.k) }; });
  useEffect(() => {
    const el = svg.current!;
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.1 : 0.9); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  const down = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    svg.current!.setPointerCapture(e.pointerId);
    moved.current = false;
    const target = e.target as Element;
    const id = target.closest('[data-node]')?.getAttribute('data-node');
    const edge = target.closest('[data-edge]')?.getAttribute('data-edge');
    if (id) {
      if (linking && sel && sel !== id) {
        if (!edges.some((x) => (x.from === sel && x.to === id) || (x.from === id && x.to === sel))) store.put('edge', store.newId('edge'), { from: sel, to: id });
        setLinking(false);
      }
      setSel(id); setSelEdge(null);
      const n = byId.get(id)!; setDrag({ id, x: n.x, y: n.y });
    } else { setSelEdge(edge ?? null); if (!edge && !linking) setSel(null); }
  };
  const move = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    const others = [...pointers.current.entries()].filter(([i]) => i !== e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (Math.abs(dx) + Math.abs(dy) > 0) moved.current = true;
    if (others.length) { // екі саусақпен масштабтау
      const o = others[0][1];
      const before = Math.hypot(prev.x - o.x, prev.y - o.y), after = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (before > 0) zoom(after / before);
      setDrag(null);
    } else if (drag) setDrag({ ...drag, x: drag.x + dx / view.k, y: drag.y + dy / view.k });
    else setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
  };
  const up = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (drag && moved.current) store.patch('node', drag.id, { x: Math.round(drag.x), y: Math.round(drag.y) });
    setDrag(null);
  };
  const addNode = () => {
    const parent = sel ? byId.get(sel) : byId.get('node:root');
    const id = store.newId('node');
    const n = edges.filter((e) => e.from === parent?.id).length;
    store.put('node', id, { text: 'Новый узел', x: (parent?.x ?? 0) + (parent && parent.x < 0 ? -200 : 200), y: (parent?.y ?? 0) + (n % 5) * 70 - 70 });
    if (parent) store.put('edge', store.newId('edge'), { from: parent.id, to: id });
    setSel(id); setSelEdge(null);
  };
  const del = () => {
    if (selEdge) { store.remove(selEdge); setSelEdge(null); return; }
    if (!sel) return;
    edges.filter((e) => e.from === sel || e.to === sel).forEach((e) => store.remove(e.id));
    store.remove(sel); setSel(null);
  };
  const current = sel ? byId.get(sel) : null;
  const layer = (id: string) => (id === sel ? 2 : /^node:(root|b\d+)$/.test(id) ? 0 : 1);
  return (
    <section className="card">
      <h2 className="text-base font-semibold">Mind Map: моя стратегия</h2>
      <div className="flex flex-wrap gap-2">
        <button className="btn primary" onClick={addNode}><Plus size={16} />Түйін</button>
        <button className={`btn ${linking ? '!bg-accent !text-white' : ''}`} disabled={!sel} aria-pressed={linking} onClick={() => setLinking(!linking)}><Link2 size={16} />Байланыстыру</button>
        <button className="btn danger" disabled={!sel && !selEdge} onClick={del}><Trash2 size={16} />{selEdge ? 'Байланысты жою' : 'Жою'}</button>
        <button className="icon-btn" onClick={() => zoom(1.2)} aria-label="Үлкейту"><ZoomIn size={17} /></button>
        <button className="icon-btn" onClick={() => zoom(0.8)} aria-label="Кішірейту"><ZoomOut size={17} /></button>
        <button className="icon-btn" onClick={fit} aria-label="Бәрін көрсету"><Maximize size={17} /></button>
      </div>
      <input id="node-text" className="input" aria-label="Түйін мәтіні" placeholder="Мәтінін өзгерту үшін түйінді басыңыз" disabled={!current} value={current?.text ?? ''} onChange={(e) => sel && store.patch('node', sel, { text: e.target.value })} />
      <p className="muted">{linking ? 'Екінші түйінді басыңыз.' : 'Түйінді сүйреп жылжытыңыз. Бос жерді сүйреп картаны жылжытыңыз. Жойылған түйін Баптаулардағы себетте.'}</p>
      <svg ref={svg} data-map className="h-[65vh] min-h-[22rem] w-full touch-none select-none rounded-xl bg-soft" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <svg x="50%" y="50%" overflow="visible">
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            {edges.map((e) => { const a = byId.get(e.from), b = byId.get(e.to); if (!a || !b) return null; return (
              <g key={e.id} data-edge={e.id}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={18} />
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={selEdge === e.id ? 'var(--bad)' : 'var(--mute)'} strokeWidth={selEdge === e.id ? 4 : 1.5} />
              </g>); })}
            {[...byId.values()].sort((a, b) => layer(a.id) - layer(b.id)).map((n) => { const l = lines(n.text || '…'), h = 18 * l.length + 18, root = n.id === 'node:root'; return (
              <g key={n.id} data-node={n.id} transform={`translate(${n.x} ${n.y})`} className="cursor-pointer">
                <rect x={-90} y={-h / 2} width={180} height={h} rx={12} fill={root ? 'var(--accent)' : 'var(--card)'} stroke={sel === n.id ? 'var(--accent)' : 'var(--line)'} strokeWidth={sel === n.id ? 3 : 1} />
                <text textAnchor="middle" fontSize={13} fontWeight={root ? 700 : 500} fill={root ? '#fff' : 'var(--ink)'}>
                  {l.map((t, i) => <tspan key={i} x={0} y={-((l.length - 1) * 9) + i * 18 + 4}>{t}</tspan>)}
                </text>
              </g>); })}
          </g>
        </svg>
      </svg>
    </section>
  );
}
