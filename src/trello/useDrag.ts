import { useEffect, useRef, useState } from 'react';

// Тышқанда да, саусақта да жұмыс істейтін сүйреу. Телефонда: басып тұрып (¼ сек) сүйреу,
// сонда қарапайым свайп бұрынғыдай айналдырады.
export interface Drag { kind: 'card' | 'list'; id: string; x: number; y: number; dx: number; dy: number; w: number; h: number; listId: string; index: number }

export function useDrag(onDrop: (d: Drag) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const drop = useRef(onDrop); drop.current = onDrop;
  const suppress = useRef(0);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let d: Drag | null = null, start: { x: number; y: number; node: HTMLElement; touch: boolean; pointer: number } | null = null;
    let timer = 0, frame = 0;

    const target = (x: number, y: number) => {
      const cols = [...el.querySelectorAll<HTMLElement>('[data-col]')].filter((c) => d!.kind !== 'list' || c.dataset.col !== d!.id);
      if (d!.kind === 'list') {
        d!.index = cols.filter((c) => { const r = c.getBoundingClientRect(); return 'vertical' in el.dataset ? r.top + r.height / 2 < y : r.left + r.width / 2 < x; }).length;
        return;
      }
      // меңзерге ең жақын баған
      let best: HTMLElement | undefined, dist = Infinity;
      for (const c of cols) { const r = c.getBoundingClientRect(), h = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
        // бағандар бірінің астында тұрса (data-vertical), биіктігі де есептеледі
        const v = 'vertical' in el.dataset || 'nested' in c.dataset ? Math.hypot(h, y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0) : h; if (v < dist) { dist = v; best = c; } }
      if (!best) return;
      d!.listId = best.dataset.col!;
      d!.index = [...best.querySelectorAll<HTMLElement>('[data-card]')].filter((c) => c.dataset.card !== d!.id && c.getBoundingClientRect().top + c.offsetHeight / 2 < y).length;
    };
    const tick = () => {
      if (!d) return;
      const r = el.getBoundingClientRect(), edge = 48;
      if (d.x > r.right - edge) el.scrollLeft += 14; else if (d.x < r.left + edge) el.scrollLeft -= 14;
      const cards = d.kind === 'card' ? el.querySelector<HTMLElement>(`[data-col="${d.listId}"] [data-cards]`) : null, body = cards?.closest<HTMLElement>('[data-scroll]') ?? cards;
      if (body) { const b = body.getBoundingClientRect(); if (d.y > b.bottom - edge) body.scrollTop += 10; else if (d.y < b.top + edge) body.scrollTop -= 10; }
      if ('vertical' in el.dataset) { if (d.y > innerHeight - 90) window.scrollBy(0, 12); else if (d.y < 70) window.scrollBy(0, -12); }
      target(d.x, d.y); setDrag({ ...d });
      frame = requestAnimationFrame(tick);
    };
    const begin = (x: number, y: number) => {
      const node = start!.node, r = node.getBoundingClientRect();
      const [kind, id] = node.dataset.drag!.split(/:(.*)/) as ['card' | 'list', string];
      const box = kind === 'list' ? node.closest<HTMLElement>('[data-col]')!.getBoundingClientRect() : r;
      d = { kind, id, x, y, dx: x - box.left, dy: y - box.top, w: box.width, h: box.height, listId: node.closest<HTMLElement>('[data-col]')!.dataset.col!, index: 0 };
      // ағымдағы орны
      target(x, y);
      if (start!.touch) navigator.vibrate?.(15);
      tick();
    };
    const end = (commit: boolean) => {
      clearTimeout(timer); cancelAnimationFrame(frame);
      if (d) { suppress.current = Date.now(); if (commit) drop.current(d); }
      d = null; start = null; setDrag(null);
    };
    const down = (e: PointerEvent) => {
      const node = (e.target as HTMLElement).closest<HTMLElement>('[data-drag]');
      if (!node || e.button !== 0 || start || (e.target as HTMLElement).closest('input,textarea,select')) return;
      start = { x: e.clientX, y: e.clientY, node, touch: e.pointerType !== 'mouse', pointer: e.pointerId };
      if (start.touch) timer = window.setTimeout(() => start && begin(start.x, start.y), 250);
    };
    const move = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.pointer) return;
      if (d) { d.x = e.clientX; d.y = e.clientY; return; }
      const far = Math.hypot(e.clientX - start.x, e.clientY - start.y) > (start.touch ? 8 : 5);
      if (far) { if (start.touch) end(false); else begin(e.clientX, e.clientY); }
    };
    const up = (e: PointerEvent) => { if (start && e.pointerId === start.pointer) { if (d) { d.x = e.clientX; d.y = e.clientY; target(d.x, d.y); } end(true); } };
    const cancel = () => end(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && end(false);
    const noScroll = (e: TouchEvent) => { if (d) e.preventDefault(); };
    const noMenu = (e: Event) => { if (start?.touch) e.preventDefault(); };

    el.addEventListener('pointerdown', down);
    el.addEventListener('contextmenu', noMenu);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key);
    window.addEventListener('touchmove', noScroll, { passive: false });
    return () => {
      end(false);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('contextmenu', noMenu);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key);
      window.removeEventListener('touchmove', noScroll);
    };
  }, []);
  // сүйреуден кейінгі «басу» карточканы ашпауы керек
  const clicked = () => Date.now() - suppress.current > 250;
  return { root, drag, clicked };
}
