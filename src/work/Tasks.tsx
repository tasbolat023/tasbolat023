// Барлық тапсырма: тақта, тізім, Эйзенхауэр матрицасы. Үшеуі де бір тізімді көрсетеді
import React, { useEffect, useState } from 'react';
import { Archive, Filter, Plus } from 'lucide-react';
import { Card, Empty, Head, Tabs, usePage } from '../components/ui';
import { useDrag } from '../trello/useDrag';
import { COLS, IMPS, QUADS, fold, forToday, isOpen, isOver, keyDate, periodFor, quadOf, textOf, toQuad, type T } from './model';
import { addTask, moveTask, setTask } from './data';
import { AddLine, Badges, Row, Sel, Tick, useCtx } from './parts';

const NONE = { cat: '', col: '', imp: '', urgent: '', due: '', project: '', tag: '' };
const DUE: [string, string][] = [['over', 'Мерзімі өткен'], ['today', 'Бүгін'], ['week', 'Осы апта'], ['month', 'Осы ай'], ['none', 'Күні жоқ']];
const mine = (t: T, due: string, today: string) => { if (due === 'over') return isOver(t, today); if (due === 'today') return forToday(t, today); if (due === 'none') return !t.due && !t.start; const p = periodFor(due === 'week' ? 'week' : 'month', today), d = keyDate(t); return d >= p.from && d <= p.to; };
const Face = ({ t }: { t: T }) => <div className="flex min-w-0 items-start gap-1"><div className="-my-1 -ml-1.5"><Tick t={t} /></div><div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-1"><span className={`break-words text-sm font-medium leading-snug ${t.col === 'done' || t.col === 'cancel' ? 'text-mute' : ''}`}>{t.title}</span>{t.desc && <span className="line-clamp-2 break-words text-xs text-mute">{t.desc}</span>}<Badges t={t} /></div></div>;
const useNarrow = () => { const q = '(max-width:767px)', [n, set] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []); return n; };

// Бағандары бар кез келген тақта: сүйреу тышқанмен бірден, саусақпен ¼ секунд басып тұрғанда басталады
function Board({ cols, cards, onDrop, grid, foot }: { cols: { id: string; head: React.ReactNode; name: string }[]; cards: (id: string) => T[]; onDrop: (id: string, col: string, index: number) => void; grid?: boolean; foot: (id: string) => React.ReactNode }) {
  const { open } = useCtx(), { root, drag, clicked } = useDrag((d) => onDrop(d.id, d.listId, d.index)), [more, setMore] = useState<Record<string, number>>({});
  const all = cols.flatMap((c) => cards(c.id)), ghost = drag && all.find((t) => t.id === drag.id);
  return <><div ref={root} className={grid ? 'grid grid-cols-1 gap-3 md:grid-cols-2' : `tboard ${drag ? '' : 'snap-x snap-proximity md:snap-none'}`} data-vertical={grid ? '' : undefined} data-board>
    {cols.map((c) => { const full = cards(c.id), list = full.slice(0, more[c.id] ?? 30), rest = list.filter((t) => t.id !== drag?.id), nodes: React.ReactNode[] = list.map((t) => <div key={t.id} data-card={t.id} data-drag={`card:${t.id}`} data-title={t.title} role="button" tabIndex={0} className={`tcard ${drag?.id === t.id ? 'hidden' : ''}`} onClick={() => clicked() && open(t.id)} onKeyDown={(e) => e.target === e.currentTarget && e.key === 'Enter' && open(t.id)}><Face t={t} /></div>);
      if (drag?.listId === c.id) { const b = rest[drag.index]; nodes.splice(b ? list.indexOf(b) : list.length, 0, <div key="ph" className="shrink-0 rounded-lg border-2 border-dashed border-accent bg-accent-soft" style={{ height: drag.h }} />); }
      return <section key={c.id} data-col={c.id} data-nested={grid ? '' : undefined} className={`tlist snap-start ${grid ? '!w-full !max-w-none' : 'md:w-[17rem]'}`} aria-label={c.name}>{c.head}<div data-cards className={`flex min-h-[40px] flex-col gap-2 ${grid ? '' : 'overflow-y-auto'}`}>{nodes}{full.length > list.length && <button className="btn justify-center" onClick={() => setMore({ ...more, [c.id]: list.length + 30 })}>Тағы {full.length - list.length}</button>}</div>{foot(c.id)}</section>; })}
  </div>{drag && ghost && <div className="pointer-events-none fixed z-40 rotate-2 opacity-90" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w }}><div className="tcard shadow-xl"><Face t={ghost} /></div></div>}</>;
}

export default function Tasks({ arg = 'board', sub }: { arg?: string; sub?: string }) {
  const c = useCtx(), { tasks, projs, go, today, say, add } = c, view = ['board', 'list', 'matrix'].includes(arg) ? arg : 'board', narrow = useNarrow();
  const [q, setQ] = useState(''), [f, setF] = useState({ ...NONE, due: sub === 'over' ? 'over' : '' }), [filtering, setFiltering] = useState(sub === 'over');
  const active = Object.values(f).filter(Boolean).length, names = new Map(projs.map((p) => [p.id, p.title])), words = fold(q).split(/\s+/).filter(Boolean), live = tasks.filter((t) => !t.archived);
  const shown = live.filter((t) => (!f.cat || t.cat === f.cat) && (!f.col || t.col === f.col) && (!f.imp || t.imp === f.imp) && (!f.urgent || t.urgent === (f.urgent === 'yes')) && (!f.project || t.project === f.project) && (!f.tag || t.tags.includes(f.tag)) && (!f.due || mine(t, f.due, today)) && (!words.length || words.every((w) => textOf(t, names.get(t.project)).includes(w))));
  const uniq = (l: string[]) => [...new Set(l.filter(Boolean))].sort().map((x) => [x, x] as [string, string]);
  const order = (a: T, b: T) => a.pos - b.pos || a.id.localeCompare(b.id), sorted = [...shown].sort((a, b) => Number(!isOpen(a)) - Number(!isOpen(b)) || (isOpen(a) ? (keyDate(a) || '9').localeCompare(keyDate(b) || '9') : b.doneAt - a.doneAt) || order(a, b));
  const [page, more] = usePage(sorted, 50, q + JSON.stringify(f)), done = live.filter((t) => t.col === 'done');
  const clean = () => { const ids = done.map((t) => t.id); ids.forEach((id) => setTask(id, { archived: true })); say(`${ids.length} тапсырма архивте`, () => ids.forEach((id) => setTask(id, { archived: false }))); };
  return <>
    <Head title="Тапсырмалар" sub={`${live.filter(isOpen).length} ашық`}><Tabs value={view} onChange={(v) => go('tasks/' + v)} items={[['board', 'Тақта'], ['list', 'Тізім'], ['matrix', 'Матрица']]} /></Head>
    <div className="flex gap-2"><input type="search" className="input" aria-label="Тапсырма іздеу" placeholder="Іздеу" value={q} onChange={(e) => setQ(e.target.value)} /><button className={`btn shrink-0 ${active ? 'primary' : ''}`} aria-expanded={filtering} onClick={() => setFiltering(!filtering)}><Filter size={16} />Сүзгі{active ? ` ${active}` : ''}</button></div>
    {filtering && <div className="card" data-filter><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Sel id="f-due" label="Мерзімі" none="Бәрі" value={f.due} onChange={(due) => setF({ ...f, due })} items={DUE} /><Sel id="f-col" label="Күйі" none="Бәрі" value={f.col} onChange={(col) => setF({ ...f, col })} items={COLS.map((x) => [x[0], x[2]])} /><Sel id="f-imp" label="Маңыздылығы" none="Бәрі" value={f.imp} onChange={(imp) => setF({ ...f, imp })} items={IMPS.map((x) => [x[0], x[1]])} /><Sel id="f-urgent" label="Шұғылдығы" none="Бәрі" value={f.urgent} onChange={(urgent) => setF({ ...f, urgent })} items={[['yes', 'Шұғыл'], ['no', 'Шұғыл емес']]} />
      <Sel id="f-cat" label="Санаты" none="Бәрі" value={f.cat} onChange={(cat) => setF({ ...f, cat })} items={uniq(live.map((t) => t.cat))} /><Sel id="f-project" label="Жобасы" none="Бәрі" value={f.project} onChange={(project) => setF({ ...f, project })} items={projs.map((p) => [p.id, p.title])} /><Sel id="f-tag" label="Тегі" none="Бәрі" value={f.tag} onChange={(tag) => setF({ ...f, tag })} items={uniq(live.flatMap((t) => t.tags))} /></div>
      {active > 0 && <button className="btn self-start" onClick={() => setF(NONE)}>Сүзгіні тазалау</button>}</div>}
    {(active > 0 || words.length > 0) && <p className="muted" role="status">Табылды: {shown.length}</p>}
    {view === 'board' && <Board cols={COLS.filter((x) => !f.col || x[0] === f.col).map(([id, e, name]) => ({ id, name, head: <header className="flex items-center justify-between gap-2 px-1"><h2 className="text-sm font-semibold">{e} {name} <span className="text-mute">{shown.filter((t) => t.col === id).length}</span></h2>{id === 'done' && done.length > 0 ? <button className="icon-btn" aria-label="Аяқталғанның бәрін архивтеу" title="Бәрін архивтеу" onClick={clean}><Archive size={15} /></button> : id !== 'done' && id !== 'cancel' ? <button className="icon-btn" aria-label={`${name}: қосу`} onClick={() => add({ col: id })}><Plus size={15} /></button> : null}</header> }))}
      cards={(id) => shown.filter((t) => t.col === id).sort(id === 'done' ? (a, b) => b.doneAt - a.doneAt : order)}
      onDrop={(id, col, index) => { const t = tasks.find((x) => x.id === id); if (!t) return; const list = shown.filter((x) => x.col === col && x.id !== id).sort(order), whole = live.filter((x) => x.col === col && x.id !== id).sort(order), b = list[index]; moveTask(id, col, b ? whole.indexOf(b) : whole.length); if (t.col !== col) say(`«${COLS.find((x) => x[0] === col)![2]}» бағанына өтті`, () => setTask(id, { col: t.col, pos: t.pos })); }}
      foot={(id) => (id === 'done' || id === 'cancel' ? null : <AddLine preset={{ col: id }} />)} />}
    {view === 'matrix' && <Board grid cols={QUADS.map(([id, name, hint]) => ({ id, name, head: <header className="px-1"><h2 className="font-semibold">{name}</h2><p className="text-xs text-mute">{hint}</p></header> }))} cards={(q2) => shown.filter((t) => isOpen(t) && quadOf(t) === q2).sort((a, b) => (keyDate(a) || '9').localeCompare(keyDate(b) || '9') || order(a, b))} onDrop={(id, q2) => { const t = tasks.find((x) => x.id === id); if (t && quadOf(t) !== q2) setTask(id, toQuad(t, q2)); }} foot={(q2) => <AddLine onAdd={(title) => { addTask({ title, urgent: q2[1] === 'u', imp: q2[0] === 'i' ? 'high' : 'normal' }); }} />} />}
    {view === 'list' && <Card>{page.length ? <div className="flex flex-col">{page.map((t) => <Row key={t.id} t={t} end={<span className="shrink-0 py-2.5 text-xs text-mute">{COLS.find((x) => x[0] === t.col)![1]}</span>} />)}</div> : <Empty>{live.length ? 'Сүзгіге сай тапсырма жоқ.' : 'Тапсырма әлі жоқ. «+» басып біріншісін қосыңыз.'}</Empty>}{more}</Card>}
    {view === 'board' && narrow && shown.length > 0 && <p className="muted">Карточканы басып тұрып, басқа бағанға сүйреңіз.</p>}
  </>;
}
