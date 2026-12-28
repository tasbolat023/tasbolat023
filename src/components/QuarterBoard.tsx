import React, { useState } from 'react';
import { CalendarDays, GripVertical, Plus } from 'lucide-react';
import * as store from '../lib/store';
import { useList } from '../lib/store';
import { cycles, shortDate } from '../lib/dates';
import { DEFAULTS, type Goal } from '../lib/types';
import { progressOf } from '../lib/stats';
import { useDrag } from '../trello/useDrag';
import { Bar } from './ui';

type G = Goal & { id: string };
const byPlace = (a: G, b: G) => (a.order || 1e9) - (b.order || 1e9) || a.title.localeCompare(b.title);

// Тоқсандық мақсаттар тақтасы: 4 цикл — 4 баған, карточкалар сүйреп жылжытылады
export default function QuarterBoard({ year, go }: { year: number; go: (p: string) => void }) {
  const goals = useList('goal'), tasks = useList('task');
  const column = (q: number) => goals.filter((g) => g.level === 'quarter' && g.year === year && g.quarter === q).sort(byPlace);
  const terms = cycles(year);
  const move = (id: string, q: number, index: number) => {
    const g = goals.find((x) => x.id === id);
    if (!g) return;
    const rest = column(q).filter((x) => x.id !== id);
    rest.splice(index, 0, g);
    // қолмен қойылған дата сақталады; бос не циклдің өз мерзімі болса ғана жаңа циклге ауысады
    const auto = !g.deadline || g.deadline === terms[g.quarter - 1].workEnd;
    rest.forEach((x, i) => store.patch('goal', x.id, x.id === id ? { order: i + 1, quarter: q, ...(auto && { deadline: terms[q - 1].workEnd }) } : { order: i + 1 }));
  };
  const { root, drag, clicked } = useDrag((d) => move(d.id, Number(d.listId), d.index));
  const [adding, setAdding] = useState(0), [title, setTitle] = useState('');
  const add = (e: React.FormEvent, q: number) => {
    e.preventDefault();
    if (!title.trim()) return setAdding(0);
    store.put('goal', store.newId('goal'), { ...DEFAULTS.goal, level: 'quarter', title: title.trim(), year, quarter: q, order: column(q).length + 1, deadline: terms[q - 1].workEnd });
    setTitle(''); setAdding(0);
  };
  const open = (id: string) => { if (clicked()) go('goals/' + id); };

  const card = (g: G) => {
    const kids = goals.filter((x) => x.parentId === g.id), own = tasks.filter((t) => t.goalId === g.id), parent = goals.find((x) => x.id === g.parentId);
    const n = (l: Goal['level']) => kids.filter((k) => k.level === l).length, pr = progressOf(g, goals, tasks);
    return (
      <div key={g.id} data-card={g.id} data-drag={`card:${g.id}`} role="button" tabIndex={0} onClick={() => open(g.id)} onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && go('goals/' + g.id)}
        className={`flex shrink-0 cursor-pointer select-none flex-col gap-2 rounded-xl border border-line bg-card p-3 shadow-sm ${drag?.id === g.id ? 'hidden' : ''}`}>
        <div className="flex items-start gap-1.5"><GripVertical size={16} className="mt-0.5 shrink-0 text-mute" /><b className="min-w-0 flex-1 [overflow-wrap:anywhere]">{g.title}</b><span className="text-sm font-semibold tabular-nums">{pr}%</span></div>
        <Bar pct={pr} label={g.title} />
        {g.description && <p className="line-clamp-2 whitespace-pre-wrap text-sm text-mute">{g.description}</p>}
        {parent && <span className="self-start rounded-md bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">↑ {parent.title}</span>}
        <span className="text-xs text-mute">{n('month')} айлық · {n('week')} апталық · пункт {own.filter((t) => t.done).length}/{own.length}</span>
        <label className="flex items-center gap-1.5 text-xs text-mute" onClick={(e) => e.stopPropagation()}><CalendarDays size={14} />
          <input type="date" aria-label={'Мерзімі: ' + g.title} className="bg-transparent" value={g.deadline} onChange={(e) => store.patch('goal', g.id, { deadline: e.target.value })} />
        </label>
      </div>
    );
  };
  const held = drag && goals.find((g) => g.id === drag.id);
  return (
    <div ref={root} data-vertical="" className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {terms.map((c) => {
        const items = column(c.q), rest = items.filter((g) => g.id !== drag?.id), nodes = items.map(card);
        if (drag && drag.listId === String(c.q)) { const before = rest[drag.index]; nodes.splice(before ? items.indexOf(before) : items.length, 0, <div key="ph" className="shrink-0 rounded-xl border-2 border-dashed border-accent bg-accent-soft" style={{ height: drag.h }} />); }
        return (
          <section key={c.q} data-col={c.q} aria-label={`${c.q}-цикл`} className={`flex min-w-0 flex-col gap-2 rounded-2xl bg-soft p-2 ${drag?.listId === String(c.q) ? 'outline outline-2 outline-accent' : ''}`}>
            <header className="flex items-center justify-between gap-2 px-1">
              <span><b>{c.q}-цикл</b> <span className="text-mute">{items.length}</span><span className="block text-xs text-mute">{shortDate(c.start).slice(0, 5)} – {shortDate(c.end).slice(0, 5)}</span></span>
              <button className="min-h-[36px] text-sm font-semibold text-accent" onClick={() => go(`cycle/${c.q}/${year}`)}>Цикл беті →</button>
            </header>
            <div data-cards className="flex min-h-[8px] flex-col gap-2">{nodes}</div>
            {adding === c.q ? (
              <form onSubmit={(e) => add(e, c.q)} className="flex gap-2"><input autoFocus className="input" aria-label={`${c.q}-цикл: жаңа мақсат`} placeholder="Мақсат атауы" value={title} onChange={(e) => setTitle(e.target.value)} /><button className="btn primary">Қосу</button></form>
            ) : <button className="btn self-start !bg-transparent text-mute" aria-label={`${c.q}-циклге қосу`} onClick={() => { setAdding(c.q); setTitle(''); }}><Plus size={16} />Қосу</button>}
          </section>
        );
      })}
      {drag && held && <div className="pointer-events-none fixed z-50 rotate-2 rounded-xl border border-accent bg-card p-3 font-bold shadow-xl" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w }}>{held.title}</div>}
    </div>
  );
}
