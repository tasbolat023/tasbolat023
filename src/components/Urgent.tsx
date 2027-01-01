import React, { useEffect, useState } from 'react';
import { GripVertical, Trash2 } from 'lucide-react';
import * as store from '../lib/store';
import { useList } from '../lib/store';
import { useDrag } from '../trello/useDrag';
import { rank } from './Priority';
import { Card } from './ui';

const KIND = { year: 'Жылдық мақсат', quarter: 'Тоқсандық мақсат', month: 'Айлық мақсат', week: 'Апталық мақсат', day: 'Күндік мақсат' } as const;
type Item = { id: string; type: 'goal' | 'task' | 'problem'; title: string; sub: string; due: string; to: string; top: number };
const SHOWN = 3;

// мақсат өшсе, астындағылары байланыссыз қалады; «Қайтару» байланысты да қалпына келтіреді
function removeItem(x: Item): () => void {
  const kids = x.type !== 'goal' ? [] : store.list('goal').filter((g) => g.parentId === x.id), own = x.type !== 'goal' ? [] : store.list('task').filter((t) => t.goalId === x.id);
  kids.forEach((g) => store.patch('goal', g.id, { parentId: null })); own.forEach((t) => store.patch('task', t.id, { goalId: null }));
  store.remove(x.id);
  return () => { store.restore(x.id); kids.forEach((g) => store.patch('goal', g.id, { parentId: x.id })); own.forEach((t) => store.patch('task', t.id, { goalId: x.id })); };
}
function finish(x: Item): () => void {
  if (x.type === 'task') { store.patch('task', x.id, { done: true }); return () => store.patch('task', x.id, { done: false }); }
  if (x.type === 'goal') { const g = store.get<'goal'>(x.id)!; const old = { status: g.status, progress: g.progress }; store.patch('goal', x.id, { status: 'done' }); return () => store.patch('goal', x.id, old); }
  const old = store.get<'problem'>(x.id)!.status; store.patch('problem', x.id, { status: 'solved' }); return () => store.patch('problem', x.id, { status: old });
}

// басты бетте: шұғыл және маңызды карточкалар. Сүйреп жылжытуға, белгілеуге, өшіруге болады
export default function Urgent({ go }: { go: (p: string) => void }) {
  const goals = useList('goal'), tasks = useList('task'), problems = useList('problem');
  const [armed, arm] = useState(''), [undo, setUndo] = useState<{ text: string; run: () => void } | null>(null);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => arm(''), 3000); return () => clearTimeout(t); }, [armed]);
  useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 10000); return () => clearTimeout(t); }, [undo]);
  const items: Item[] = [
    ...goals.filter((g) => rank(g.priority) === 0 && g.status !== 'done').map((g) => ({ id: g.id, type: 'goal' as const, title: g.title, sub: KIND[g.level], due: g.deadline, to: 'goals/' + g.id, top: g.top || 0 })),
    ...tasks.filter((t) => rank(t.priority) === 0 && !t.done).map((t) => ({ id: t.id, type: 'task' as const, title: t.title, sub: 'Іс', due: t.due, to: 'goals/top', top: t.top || 0 })),
    ...problems.filter((p) => rank(p.priority) === 0 && p.status !== 'solved').map((p) => ({ id: p.id, type: 'problem' as const, title: p.title, sub: 'Проблема', due: '', to: 'kaizen/problems', top: p.top || 0 })),
  ].sort((a, b) => (a.top || 1e9) - (b.top || 1e9) || (a.due || '9').localeCompare(b.due || '9'));
  const { root, drag, clicked } = useDrag((d) => {
    const x = items.find((i) => i.id === d.id); if (!x) return;
    const next = items.filter((i) => i.id !== d.id); next.splice(d.index, 0, x);
    next.forEach((i, n) => i.top !== n + 1 && store.patch(i.type, i.id, { top: n + 1 }));
  });
  const shown = items.slice(0, SHOWN), held = drag && shown.find((i) => i.id === drag.id);
  const nodes = shown.map((x) => (
    <div key={x.id} data-card={x.id} data-drag={'card:' + x.id} data-urgent-item={x.title} className={`flex cursor-grab select-none flex-col gap-1 rounded-xl border border-line bg-soft p-3 ${drag?.id === x.id ? 'hidden' : ''}`}>
      <div className="flex items-start gap-2">
        <GripVertical size={18} className="mt-0.5 shrink-0 text-mute" aria-hidden />
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" aria-label={'Орындалды: ' + x.title} checked={false} onChange={() => setUndo({ text: 'Орындалды: ' + x.title, run: finish(x) })} />
        <button type="button" className="min-w-0 flex-1 select-none text-left" onClick={() => clicked() && go(x.to)}>
          <span className="block font-semibold [overflow-wrap:anywhere]">{x.title}</span><span className="text-xs text-mute">{x.sub}</span>
        </button>
        <button type="button" className={'btn danger shrink-0 !px-2' + (armed === x.id ? ' !bg-bad !text-white' : '')} aria-label={(armed === x.id ? 'Растау: жою ' : 'Жою: ') + x.title}
          onClick={() => { if (!clicked()) return; if (armed !== x.id) return arm(x.id); arm(''); setUndo({ text: 'Өшірілді: ' + x.title, run: removeItem(x) }); }}><Trash2 size={16} /></button>
      </div>
      {armed === x.id && <p className="text-xs text-bad">Өшіру үшін тағы бір рет басыңыз.</p>}
    </div>
  ));
  if (drag) {
    const rest = shown.filter((i) => i.id !== drag.id), before = rest[drag.index];
    nodes.splice(before ? shown.indexOf(before) : shown.length, 0, <div key="ph" className="rounded-xl border-2 border-dashed border-accent bg-accent-soft" style={{ height: drag.h }} />);
  }
  // контейнер әрқашан тұрады: сүйреу тыңдаушысы соған бекітілген
  return (
    <div ref={root} data-vertical="" className={items.length || undo ? 'md:col-span-2' : 'hidden'} data-urgent={items.length ? '' : undefined}>
      <Card title={`❗ Шұғыл және маңызды · ${items.length}`} className="!border-2 !border-bad">
        <div data-col="urgent"><div data-cards className="flex flex-col gap-2">{nodes}</div></div>
        {items.length > SHOWN && <button className="self-start text-sm font-semibold text-accent" onClick={() => go('goals/top')}>Барлығын көру →</button>}
        {undo && <div role="status" className="flex items-center justify-between gap-2 text-sm"><span className="min-w-0 truncate text-mute">{undo.text}</span><button type="button" className="btn shrink-0" onClick={() => { undo.run(); setUndo(null); }}>Қайтару</button></div>}
      </Card>
      {drag && held && <div className="pointer-events-none fixed z-50 rotate-1 rounded-xl border border-accent bg-card p-3 font-bold shadow-xl [overflow-wrap:anywhere]" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w }}>{held.title}</div>}
    </div>
  );
}
