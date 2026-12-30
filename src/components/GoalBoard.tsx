import React, { useState } from 'react';
import { CalendarDays, GripVertical, Plus } from 'lucide-react';
import * as store from '../lib/store';
import { useList } from '../lib/store';
import { MONTHS, addDays, cycles, daysInMonth, iso, isDate, shortDate, todayKZ, weekday } from '../lib/dates';
import { DEFAULTS, STATUS, type Goal, type Status } from '../lib/types';
import { progressOf } from '../lib/stats';
import { sunday } from '../lib/goals';
import { patchGoal } from './ShiftAsk';
import { useDrag } from '../trello/useDrag';
import { Bar, Stepper } from './ui';
import { PriorityBadge, rank } from './Priority';

type G = Goal & { id: string };
export type BoardLevel = 'year' | 'quarter' | 'month' | 'week';
const byPlace = (a: G, b: G) => rank(a.priority) - rank(b.priority) || (a.order || 1e9) - (b.order || 1e9) || a.deadline.localeCompare(b.deadline) || a.title.localeCompare(b.title);
const TERM_COLORS = ['var(--accent)', 'var(--ok)', 'var(--warn)', '#8b5cf6'];
// апта мен айдың мақсатында жыл/ай датадан шығады
export const withDate = (level: Goal['level'], d: string) =>
  level === 'year' || level === 'quarter' || !d ? { deadline: d } : { deadline: d, year: +d.slice(0, 4), month: +d.slice(5, 7) };

// басталу күні қолмен қойылмаса, кезеңнің бірінші күні көрсетіледі
export const startOf = (g: Goal) => g.start || (g.level === 'year' ? iso(g.year, 1, 1) : g.level === 'quarter' ? cycles(g.year)[g.quarter - 1].start : g.level === 'month' ? iso(g.year, g.month, 1)
  : !isDate(g.deadline) ? '' : g.level === 'week' ? addDays(sunday(g.deadline), -6) : g.deadline);
interface Col { key: string; title: string; sub?: string; items: G[]; create: Partial<Goal>; move: (g: G) => Partial<Goal>; extra?: React.ReactNode }

// галочка қойылса — орындалды; алынса — қайта жұмысқа
const reopen = (g: G): Partial<Goal> => (g.status === 'done' ? { status: 'todo', progress: g.progress === 100 ? 0 : g.progress } : {});
function columnsFor(level: BoardLevel, year: number, month: number, goals: G[], go: (p: string) => void): Col[] {
  const mine = goals.filter((g) => g.level === level);
  if (level === 'year') return (Object.keys(STATUS) as Status[]).map((s) => ({
    key: s, title: STATUS[s], items: mine.filter((g) => g.year === year && g.status === s),
    create: { status: s, deadline: `${year}-12-31` }, move: () => ({ status: s }),
  }));
  // орындалғандар кезең бағандарынан шығып, соңғы «Орындалды» бағанына жиналады
  const open = mine.filter((g) => g.status !== 'done');
  const done = (items: G[]): Col => ({ key: 'done', title: 'Орындалды', items: items.filter((g) => g.status === 'done'), create: { status: 'done' }, move: () => ({ status: 'done' }) });
  const back = (cols: Col[]) => cols.map((c) => ({ ...c, move: (g: G) => ({ ...c.move(g), ...reopen(g) }) }));
  if (level === 'quarter') { const t = cycles(year); return [...back(t.map((c) => ({
    key: String(c.q), title: `${c.q}-цикл`, sub: `${MONTHS[c.q * 3 - 3]} – ${MONTHS[c.q * 3 - 1]} · ${shortDate(c.start).slice(0, 5)}–${shortDate(c.end).slice(0, 5)}`,
    items: open.filter((g) => g.year === year && g.quarter === c.q),
    create: { quarter: c.q, deadline: c.workEnd },
    // қолмен қойылған дата сақталады; бос не циклдің өз мерзімі болса ғана жаңа циклге ауысады
    move: (g) => ({ quarter: c.q, ...((!g.deadline || g.deadline === t[g.quarter - 1].workEnd) && { deadline: c.workEnd }) }),
    extra: <button className="min-h-[36px] text-sm font-semibold text-accent" onClick={() => go(`cycle/${c.q}/${year}`)}>Цикл беті →</button>,
  }))), done(mine.filter((g) => g.year === year))]; }
  if (level === 'month') return [...back(MONTHS.map((name, i) => {
    const m = i + 1, last = daysInMonth(year, m);
    return { key: String(m), title: name, items: open.filter((g) => g.year === year && g.month === m),
      create: { month: m, deadline: iso(year, m, last) },
      move: (g) => { if (g.month === m) return {}; const day = isDate(g.deadline) && +g.deadline.slice(8) !== daysInMonth(g.year, g.month) ? Math.min(+g.deadline.slice(8), last) : last; return { month: m, year, deadline: iso(year, m, day) }; } };
  })), done(mine.filter((g) => g.year === year))];
  // апталар: таңдалған айда аяқталатын апталар
  const cols: Col[] = [];
  for (let end = sunday(iso(year, month, 1)), n = 1; +end.slice(5, 7) === month; end = addDays(end, 7), n++) {
    const e = end, start = addDays(e, -6);
    cols.push({ key: e, title: `${n}-апта`, sub: `${shortDate(start).slice(0, 5)} – ${shortDate(e).slice(0, 5)}`,
      items: open.filter((g) => isDate(g.deadline) && sunday(g.deadline) === e),
      create: withDate('week', e), move: (g) => (isDate(g.deadline) && sunday(g.deadline) === e ? {} : withDate('week', isDate(g.deadline) ? addDays(start, weekday(g.deadline)) : e)) });
  }
  const none = open.filter((g) => g.year === year && !isDate(g.deadline));
  if (none.length) cols.push({ key: 'none', title: 'Мерзімі жоқ', items: none, create: { deadline: '' }, move: () => ({ deadline: '' }) });
  const ends = new Set(cols.map((c) => c.key));
  return [...back(cols), done(mine.filter((g) => (isDate(g.deadline) ? ends.has(sunday(g.deadline)) : g.year === year)))];
}

// Мақсаттар тақтасы: бағандар деңгейге байланысты, карточкалар сүйреп жылжытылады
export default function GoalBoard({ level, year, go }: { level: BoardLevel; year: number; go: (p: string) => void }) {
  const goals = useList('goal'), tasks = useList('task');
  const today = todayKZ();
  const [month, setMonth] = useState(() => (today.startsWith(String(year)) ? +today.slice(5, 7) : 1));
  const cols = columnsFor(level, year, month, goals, go);
  const move = (id: string, key: string, index: number) => {
    const g = goals.find((x) => x.id === id), col = cols.find((c) => c.key === key);
    if (!g || !col) return;
    const rest = col.items.filter((x) => x.id !== id).sort(byPlace);
    rest.splice(index, 0, g);
    rest.forEach((x, i) => x.id === id ? patchGoal(x.id, { order: i + 1, ...shifted(g, col.move(g)) }) : store.patch('goal', x.id, { order: i + 1 }));
  };
  const shifted = (g: G, p: Partial<Goal>) => ((p.deadline !== undefined && p.deadline !== g.deadline) ? { ...p, start: '' } : p);
  const { root, drag, clicked } = useDrag((d) => move(d.id, d.listId, d.index));
  const [adding, setAdding] = useState(''), [title, setTitle] = useState('');
  const add = (e: React.FormEvent, c: Col) => {
    e.preventDefault();
    if (!title.trim()) return setAdding('');
    store.put('goal', store.newId('goal'), { ...DEFAULTS.goal, level, title: title.trim(), year, order: c.items.length + 1, ...c.create });
    setTitle(''); setAdding('');
  };
  const open = (id: string) => { if (clicked()) go('goals/' + id); };

  const card = (g: G) => {
    const kids = goals.filter((x) => x.parentId === g.id), own = tasks.filter((t) => t.goalId === g.id), parent = goals.find((x) => x.id === g.parentId);
    const n = (l: Goal['level']) => kids.filter((k) => k.level === l).length, pr = progressOf(g, goals, tasks);
    const below: [Goal['level'], string][] = level === 'year' ? [['quarter', 'тоқсандық'], ['month', 'айлық']] : level === 'quarter' ? [['month', 'айлық'], ['week', 'апталық']] : level === 'month' ? [['week', 'апталық']] : [['day', 'күндік']];
    return (
      <div key={g.id} data-card={g.id} data-drag={`card:${g.id}`} role="button" tabIndex={0} onClick={() => open(g.id)} onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && go('goals/' + g.id)}
        className={`flex shrink-0 cursor-pointer select-none flex-col gap-2 rounded-xl border border-line bg-card p-3 shadow-sm ${drag?.id === g.id ? 'hidden' : ''}`}>
        <div className="flex items-start gap-1.5"><GripVertical size={16} className="mt-0.5 shrink-0 text-mute" />
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" aria-label={'Орындалды: ' + g.title} checked={g.status === 'done'} onClick={(e) => e.stopPropagation()} onChange={(e) => store.patch('goal', g.id, e.target.checked ? { status: 'done' } : reopen(g))} />
          <b className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${g.status === 'done' ? 'text-mute line-through' : ''}`}>{g.title}</b><span className="text-sm font-semibold tabular-nums">{pr}%</span></div>
        <PriorityBadge value={g.priority} />
        <Bar pct={pr} label={g.title} />
        {g.description && <p className="line-clamp-2 whitespace-pre-wrap text-sm text-mute">{g.description}</p>}
        {g.status === 'done' && (level === 'month' || level === 'quarter') && <span className="text-xs font-semibold text-ok">{level === 'month' ? `${Math.ceil(g.month / 3)}-тоқсан · ${MONTHS[g.month - 1]}` : `${g.quarter}-цикл`}</span>}
        {parent && <span className="self-start rounded-md bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">↑ {parent.title}</span>}
        <span className="text-xs text-mute">{below.map(([l, name]) => `${n(l)} ${name} · `).join('')}пункт {own.filter((t) => t.done).length}/{own.length}</span>
        <div className="flex flex-col gap-0.5 text-xs text-mute" onClick={(e) => e.stopPropagation()}>
          <label className="flex items-center gap-1.5"><CalendarDays size={14} /><span className="w-16">Басталуы</span>
            <input type="date" aria-label={'Басталуы: ' + g.title} className="min-w-0 bg-transparent" value={startOf(g)} onChange={(e) => store.patch('goal', g.id, { start: e.target.value })} />
          </label>
          <label className="flex items-center gap-1.5"><CalendarDays size={14} /><span className="w-16">Аяқталуы</span>
            <input type="date" aria-label={'Мерзімі: ' + g.title} className="min-w-0 bg-transparent" value={g.deadline} onChange={(e) => patchGoal(g.id, withDate(level, level === 'week' && e.target.value ? sunday(e.target.value) : e.target.value))} />
          </label>
        </div>
      </div>
    );
  };
  const held = drag && goals.find((g) => g.id === drag.id);
  const column = (c: Col) => {
          const items = [...c.items].sort(byPlace), rest = items.filter((g) => g.id !== drag?.id), nodes = items.map(card);
          if (drag && drag.listId === c.key) { const before = rest[drag.index]; nodes.splice(before ? items.indexOf(before) : items.length, 0, <div key="ph" className="shrink-0 rounded-xl border-2 border-dashed border-accent bg-accent-soft" style={{ height: drag.h }} />); }
          return (
            <section key={c.key} data-col={c.key} aria-label={c.title} className={`flex min-w-0 flex-col gap-2 rounded-2xl p-2 ${c.key === 'done' ? 'bg-ok-soft' : 'bg-soft'} ${c.key === 'done' && level !== 'year' ? 'col-span-full' : ''} ${drag?.listId === c.key ? 'outline outline-2 outline-accent' : ''}`}>
              <header className="flex items-center justify-between gap-2 px-1">
                <span><b>{c.title}</b> <span className="text-mute">{items.length}</span>{c.sub && <span className="block text-xs text-mute">{c.sub}</span>}</span>
                {c.extra}
              </header>
              <div data-cards className={c.key === 'done' ? 'grid min-h-[8px] items-start gap-2 sm:grid-cols-2 lg:grid-cols-3' : 'flex min-h-[8px] flex-col gap-2'}>{nodes}</div>
              {c.key === 'none' || c.key === 'done' ? null : adding === c.key ? (
                <form onSubmit={(e) => add(e, c)} className="flex gap-2"><input autoFocus className="input" aria-label={`${c.title}: жаңа мақсат`} placeholder="Мақсат атауы" value={title} onChange={(e) => setTitle(e.target.value)} /><button className="btn primary">Қосу</button></form>
              ) : <button className="btn self-start !bg-transparent text-mute" aria-label={`${c.title}: қосу`} onClick={() => { setAdding(c.key); setTitle(''); }}><Plus size={16} />Қосу</button>}
            </section>
          );
        };
  return (
    <>
      {level === 'week' && <div className="self-start"><Stepper name="ай" label={MONTHS[month - 1]} onPrev={() => setMonth(month === 1 ? 12 : month - 1)} onNext={() => setMonth(month === 12 ? 1 : month + 1)} /></div>}
      {cols.some((c) => c.items.some((g) => g.priority)) && <p className="muted text-sm">Маңыздылары жоғарыда тұрады. Сүйреу реті бір санаттың ішінде ғана сақталады.</p>}
      {level === 'week' && <b className="text-accent">{Math.ceil(month / 3)}-тоқсан</b>}
      <div ref={root} data-vertical="" className={`grid items-start gap-3 ${level === 'month' ? '' : level === 'year' ? 'sm:grid-cols-2 lg:grid-cols-3' : level === 'week' ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2 xl:grid-cols-4'}`}>
        {level !== 'month' ? cols.map(column) : <>{TERM_COLORS.map((color, i) => {
          const months = cols.slice(i * 3, i * 3 + 3), terms = goals.filter((g) => g.level === 'quarter' && g.year === year && g.quarter === i + 1).sort(byPlace);
          return (
            <div key={i} data-term={i + 1} className="col-span-full flex flex-col gap-2 rounded-2xl border border-line bg-card p-2 sm:p-3" style={{ borderTop: `4px solid ${color}` }}>
              <header className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
                <h2 className="text-lg font-bold" style={{ color }}>{i + 1}-тоқсан</h2>
                <span className="text-sm text-mute">{months[0].title} – {months[2].title} · {months.reduce((n, c) => n + c.items.length, 0)} айлық мақсат</span>
                {terms.map((t) => <button key={t.id} className="rounded-md bg-soft px-2 py-1 text-left text-xs font-semibold [overflow-wrap:anywhere]" onClick={() => go('goals/' + t.id)}>◎ {t.title}</button>)}
              </header>
              <div className="grid items-start gap-2 sm:grid-cols-3">{months.map(column)}</div>
            </div>
          );
        })}{column(cols[12])}</>}
        {drag && held && <div className="pointer-events-none fixed z-50 rotate-2 rounded-xl border border-accent bg-card p-3 font-bold shadow-xl" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w }}>{held.title}</div>}
      </div>
    </>
  );
}
