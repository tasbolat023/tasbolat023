// Жылжитын, үлкейетін карта. Саусақпен де, тышқанмен де жұмыс істейді
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LocateFixed, Maximize, Minus, Plus } from 'lucide-react';
import { H, W, type Layout, type N } from './layout';

export interface Aim { id: string; n: number }
export default function Canvas({ layout, aim, home, node }: { layout: Layout; aim: Aim; home: string; node: (n: N) => React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null), v = useRef({ x: 0, y: 0, k: 0.85 }), fingers = useRef(new Map<number, { x: number; y: number }>()), moved = useRef(false), [pct, setPct] = useState(85);
  const last = useRef<{ layout: Layout; anchor: string }>({ layout, anchor: home });
  const paint = useCallback(() => { const { x, y, k } = v.current; if (inner.current) inner.current.style.transform = `translate(${x}px,${y}px) scale(${k})`; setPct(Math.round(k * 100)); }, []);
  const center = useCallback((id: string, k = v.current.k) => { const n = layout.nodes.find((q) => q.id === id), b = box.current; if (!n || !b) return; v.current = { k, x: b.clientWidth / 2 - n.x * k, y: b.clientHeight * (id === home ? 0.66 : 0.5) - n.y * k }; last.current.anchor = id; paint(); }, [layout, home, paint]);
  const zoom = (f: number, px?: number, py?: number) => { const b = box.current!, o = v.current, k = Math.min(2.2, Math.max(0.12, o.k * f)), cx = px ?? b.clientWidth / 2, cy = py ?? b.clientHeight / 2, r = k / o.k; v.current = { k, x: cx - (cx - o.x) * r, y: cy - (cy - o.y) * r }; paint(); };
  const fit = () => { const b = box.current!, w = layout.x1 - layout.x0 + 40, h = layout.y1 - layout.y0 + 40, k = Math.min(1.1, Math.max(0.12, Math.min(b.clientWidth / w, b.clientHeight / h))); v.current = { k, x: b.clientWidth / 2 - ((layout.x0 + layout.x1) / 2) * k, y: b.clientHeight / 2 - ((layout.y0 + layout.y1) / 2) * k }; paint(); };
  // бәрі анық көрінетіндей сыйса, тұтас ашылады; сыймаса, мен ортада
  useLayoutEffect(() => { fit(); if (v.current.k < 0.62) center(home, 0.85); }, []);
  // тармақ ашылғанда басқан карточка орнынан жылжымайды
  useLayoutEffect(() => {
    const p = last.current; if (p.layout === layout) return;
    const a = p.layout.nodes.find((n) => n.id === p.anchor) ?? p.layout.nodes.find((n) => n.id === home), b = a && layout.nodes.find((n) => n.id === a.id);
    if (a && b) { v.current.x += (a.x - b.x) * v.current.k; v.current.y += (a.y - b.y) * v.current.k; paint(); } last.current.layout = layout;
  }, [layout, home, paint]);
  useEffect(() => { if (aim.id) center(aim.id, Math.max(0.8, v.current.k)); }, [aim]); // іздеу мен «Мен»
  useEffect(() => { const b = box.current!, wheel = (e: WheelEvent) => { e.preventDefault(); const r = b.getBoundingClientRect(); if (e.ctrlKey || !e.shiftKey) zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); }; b.addEventListener('wheel', wheel, { passive: false }); return () => b.removeEventListener('wheel', wheel); }, []);
  const down = (e: React.PointerEvent) => { if ((e.target as HTMLElement).closest('[data-tools]')) return; fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.current.size === 1) moved.current = false; const id = (e.target as HTMLElement).closest<HTMLElement>('[data-node]')?.dataset.node; if (id) last.current.anchor = id; };
  const move = (e: React.PointerEvent) => {
    const p = fingers.current.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!moved.current && Math.hypot(dx, dy) < 6) return;
    // түсіру тек жылжыту басталғанда: әйтпесе карточканы басу істемей қалады
    if (!moved.current) { moved.current = true; for (const id of fingers.current.keys()) try { box.current!.setPointerCapture(id); } catch { /* саусақ көтерілген */ } }
    if (fingers.current.size === 1) { v.current.x += dx; v.current.y += dy; paint(); }
    else { const o = [...fingers.current.entries()].find(([id]) => id !== e.pointerId)![1], r = box.current!.getBoundingClientRect(), was = Math.hypot(p.x - o.x, p.y - o.y), now = Math.hypot(e.clientX - o.x, e.clientY - o.y); v.current.x += dx / 2; v.current.y += dy / 2; if (was > 10) zoom(now / was, (e.clientX + o.x) / 2 - r.left, (e.clientY + o.y) / 2 - r.top); else paint(); }
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const up = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); if (!fingers.current.size) setTimeout(() => { if (!fingers.current.size) moved.current = false; }, 0); };
  const tool = (label: string, run: () => void, icon: React.ReactNode) => <button type="button" aria-label={label} title={label} className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-card shadow-sm" onClick={run}>{icon}</button>;
  return (
    <div ref={box} data-canvas data-zoom={pct} className="fam-canvas relative select-none overflow-hidden rounded-2xl border border-line bg-soft" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={(e) => { if (!moved.current) up(e); }} onClickCapture={(e) => { if (moved.current && !(e.target as HTMLElement).closest('[data-tools]')) { e.preventDefault(); e.stopPropagation(); } }} onDragStart={(e) => e.preventDefault()}>
      <div ref={inner} className="absolute left-0 top-0 h-0 w-0" style={{ transformOrigin: '0 0' }}>
        <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden>{layout.edges.map((e) => <path key={e.d} d={e.d} fill="none" stroke="var(--mute)" strokeOpacity={e.soft ? 0.45 : 0.75} strokeWidth="2" strokeDasharray={e.soft ? '5 5' : undefined} />)}</svg>
        {layout.nodes.map((n) => <div key={n.id} data-node={n.id} className="absolute" style={{ left: n.x - W / 2, top: n.y - H / 2, width: W, height: H }}>{node(n)}</div>)}
      </div>
      <div data-tools className="absolute bottom-3 right-3 flex flex-col gap-2">{tool('Үлкейту', () => zoom(1.3), <Plus size={20} />)}{tool('Кішірейту', () => zoom(1 / 1.3), <Minus size={20} />)}{tool('Бәрін экранға сыйғызу', fit, <Maximize size={18} />)}</div>
      <button data-tools type="button" className="btn absolute bottom-3 left-3 !min-h-[44px] !bg-card shadow-sm" style={{ border: '1px solid var(--line)' }} onClick={() => center(home, 0.85)}><LocateFixed size={17} />Маған қайту</button>
    </div>
  );
}
