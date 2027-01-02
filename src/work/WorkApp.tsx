// «Жұмыс»: өз мәзірі бар бөлек кеңістік. Ішінде жеке өмір бөлімдерінің ешқайсысы көрінбейді
import React, { useEffect, useState } from 'react';
import { Archive, ArrowLeft, BarChart3, CalendarCheck, CalendarDays, CalendarRange, Flag, FolderKanban, KanbanSquare, LayoutDashboard, Menu, Plus, Search, Settings2, Target, type LucideIcon } from 'lucide-react';
import Crash from '../components/Crash';
import SyncChip from '../components/SyncChip';
import UpdateBar from '../components/UpdateBar';
import { Drawer, Empty, useToday } from '../components/ui';
import { storageError } from '../lib/store';
import type { WTask } from './types';
import { useWork } from './data';
import { LEVELS, fold, keyLabel, textOf } from './model';
import { Row, WorkCtx, useCtx, type Ctx } from './parts';
import { opener } from './Reminders';
import { NewTask, TaskCard } from './TaskCard';
import Home from './Home';
import Tasks from './Tasks';
import Plan from './Plan';
import PeriodPage from './Period';
import Calendar from './Calendar';
import Projects from './Projects';
import Stats from './Stats';
import Store from './Store';
import Setup from './Setup';

type Item = [string, string, LucideIcon];
const NAV: Item[] = [['home', 'Басты бет', LayoutDashboard], ['tasks', 'Тапсырмалар', KanbanSquare], ['plan', 'Жоспар', CalendarCheck], ['month', 'Осы айда', CalendarRange], ['quarter', 'Осы тоқсанда', Target], ['year', 'Осы жылда', Flag], ['calendar', 'Жұмыс күнтізбесі', CalendarDays], ['projects', 'Жобалар', FolderKanban], ['stats', 'Аналитика', BarChart3]];
const EXTRA: Item[] = [['archive', 'Архив, себет, журнал', Archive], ['setup', 'Баптау', Settings2]];

function Find({ onClose }: { onClose: () => void }) {
  const { tasks, projs, goals, days, go } = useCtx(), [q, setQ] = useState(''), words = fold(q).split(/\s+/).filter(Boolean), hit = (s: string) => words.length > 0 && words.every((w) => fold(s).includes(w)), names = new Map(projs.map((p) => [p.id, p.title]));
  const ts = tasks.filter((t) => hit(textOf(t, names.get(t.project)))).sort((a, b) => b.created - a.created).slice(0, 40), ps = projs.filter((p) => hit([p.title, p.desc, p.aim, p.note, p.who].join('\n'))), gs = goals.filter((g) => hit(`${g.title}\n${g.note}`)), ds = [...days.values()].filter((d) => hit([d.title, d.note, d.result].join('\n'))).slice(0, 20), to = (p: string) => { onClose(); go(p); };
  const at = (l: string, k: string) => (l === 'week' ? `plan/week/${k}` : `${l}/${l === 'year' ? k + '-01-01' : l === 'month' ? k + '-01' : `${k.slice(0, 4)}-${String(+k.slice(-1) * 3 - 2).padStart(2, '0')}-01`}`), line = (key: string, a: string, b: string, p: string) => <button key={key} type="button" className="row flex-col !items-start" onClick={() => to(p)}><span className="break-words">{a}</span><span className="text-xs text-mute">{b}</span></button>;
  return <Drawer title="Іздеу" onClose={onClose}><input autoFocus type="search" className="input" aria-label="Жұмыстан іздеу" placeholder="Тапсырма, жоба, мақсат, жазба" value={q} onChange={(e) => setQ(e.target.value)} />
    {words.length > 0 && !(ts.length + ps.length + gs.length + ds.length) && <Empty>Ештеңе табылмады.</Empty>}<div className="flex flex-col" data-found>{ts.map((t) => <Row key={t.id} t={t} />)}{ps.map((p) => line(p.id, p.title, 'Жоба', 'projects/' + encodeURIComponent(p.id)))}{gs.map((g) => line(g.id, g.title, `${LEVELS.find((l) => l[0] === g.level)?.[1]} мақсат · ${keyLabel(g.level, g.key)}`, at(g.level, g.key)))}{ds.map((d) => line(d.date, d.title || d.result || d.note, `Күн жазбасы · ${d.date.split('-').reverse().join('.')}`, 'plan/day/' + d.date))}</div></Drawer>;
}

export default function WorkApp({ page = 'home', arg, sub, hash, leave, theme, setTheme }: { page?: string; arg?: string; sub?: string; hash: string; leave: (p: string) => void; theme: string; setTheme: (t: string) => void }) {
  const work = useWork(), today = useToday(), [openId, setOpenId] = useState(''), [fresh, setFresh] = useState<Partial<WTask> | null>(null), [menu, setMenu] = useState(false), [find, setFind] = useState(false), [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const here = [...NAV, ...EXTRA].some((n) => n[0] === page) ? page : 'home';
  const go = (p: string) => { setMenu(false); location.hash = '/work' + (p === 'home' ? '' : '/' + p); };
  useEffect(() => { window.scrollTo(0, 0); }, [here, here === 'projects' ? arg : '']);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.undo ? 6000 : 2500); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { const f = () => { if (opener.id) { setOpenId(opener.id); opener.id = ''; } }; f(); addEventListener('tos:work-open', f); return () => removeEventListener('tos:work-open', f); }, []);
  const ctx: Ctx = { ...work, today, go, open: (id) => { setFind(false); setOpenId(id); }, add: (p = {}) => setFresh(p), say: (text, undo) => setToast({ text, undo }) };
  // «+» сол сәтте қарап тұрған күнге не кезеңге қосады
  const plus = () => setFresh(here === 'plan' && arg === 'day' && sub ? { due: sub } : here === 'projects' && arg ? { project: arg } : {});
  const view = () => { switch (here) {
    case 'tasks': return <Tasks arg={arg} sub={sub} />; case 'plan': return <Plan arg={arg} sub={sub} />;
    case 'month': case 'quarter': case 'year': return <PeriodPage key={here} level={here} arg={arg} />;
    case 'calendar': return <Calendar arg={arg} sub={sub} />; case 'projects': return <Projects arg={arg} />; case 'stats': return <Stats arg={arg} sub={sub} />;
    case 'archive': return <Store arg={arg} />; case 'setup': return <Setup theme={theme} setTheme={setTheme} />; default: return <Home />; } };
  const item = ([id, label, Icon]: Item) => <button key={id} type="button" onClick={() => go(id)} aria-current={here === id ? 'page' : undefined} className={`flex w-full min-w-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium md:py-2 ${here === id ? 'bg-accent-soft font-semibold text-accent' : 'text-mute hover:bg-soft'}`}><Icon size={18} className="shrink-0" /><span className="min-w-0">{label}</span></button>;
  const tab = ([id, , Icon]: Item, label: string) => <button key={id} type="button" onClick={() => go(id)} aria-current={here === id ? 'page' : undefined} className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${here === id && !menu ? 'text-accent' : 'text-mute'}`}><Icon size={22} />{label}</button>;
  const back = <button type="button" className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-mute hover:bg-soft" data-leave onClick={() => leave('dashboard')}><ArrowLeft size={18} />Негізгі қосымшаға қайту</button>;
  return <WorkCtx.Provider value={ctx}><div className="md:grid md:grid-cols-[14.5rem_minmax(0,1fr)]" data-work>
    <aside className="sticky top-0 hidden h-screen flex-col gap-1 overflow-y-auto border-r border-line bg-card p-3 md:flex"><div className="px-3 py-3 text-lg font-extrabold tracking-tight">Жұмыс</div>
      <button type="button" className="btn primary min-h-[42px] justify-center" onClick={plus}><Plus size={18} />Тапсырма қосу</button><button type="button" className="btn mb-1 min-h-[38px] justify-center" onClick={() => setFind(true)}><Search size={16} />Іздеу</button>
      <nav className="flex flex-1 flex-col gap-0.5" aria-label="Жұмыс мәзірі">{NAV.map(item)}<span className="my-1 border-t border-line" />{EXTRA.map(item)}<span className="flex-1" />{back}</nav></aside>
    <main className={`main mx-auto flex w-full min-w-0 flex-col gap-4 ${here === 'tasks' || (here === 'plan' && arg === 'week') ? '' : 'max-w-5xl'}`}>
      <div className="flex items-center justify-between gap-2 md:justify-end"><button type="button" className="flex min-h-[32px] items-center gap-1.5 text-sm font-semibold text-mute md:hidden" onClick={() => leave('dashboard')}><ArrowLeft size={16} />Негізгі қосымша</button><span className="flex items-center gap-2"><SyncChip go={() => go('setup')} /><button type="button" className="icon-btn md:hidden" aria-label="Іздеу" onClick={() => setFind(true)}><Search size={17} /></button></span></div>
      {storageError() && <div className="banner !bg-soft !text-bad">{storageError()}</div>}<UpdateBar /><Crash at={hash}>{view()}</Crash></main>
    {menu && <div className="fixed inset-0 z-20 flex items-end bg-black/40 md:hidden" onClick={() => setMenu(false)}><nav className="safe-menu flex w-full flex-col gap-1 rounded-t-2xl bg-card p-3" aria-label="Қосымша бөлімдер" onClick={(e) => e.stopPropagation()}><div className="grid grid-cols-2 gap-1">{NAV.slice(3).map(item)}{EXTRA.map(item)}</div><span className="my-1 border-t border-line" />{back}</nav></div>}
    <nav className="tabbar fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-card md:hidden" aria-label="Жұмыс мәзірі">{tab(NAV[0], 'Басты')}{tab(NAV[1], 'Тапсырма')}<button type="button" aria-label="Тапсырма қосу" onClick={() => { setMenu(false); plus(); }} className="flex flex-1 items-center justify-center"><span className="grid h-12 w-12 place-items-center rounded-full bg-accent text-white"><Plus size={26} /></span></button>{tab(NAV[2], 'Жоспар')}<button type="button" onClick={() => setMenu(!menu)} aria-expanded={menu} className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${menu || !['home', 'tasks', 'plan'].includes(here) ? 'text-accent' : 'text-mute'}`}><Menu size={22} />Тағы</button></nav>
    {fresh && <NewTask preset={fresh} onClose={() => setFresh(null)} />}{openId && <TaskCard key={openId} id={openId} onClose={() => setOpenId('')} />}{find && <Find onClose={() => setFind(false)} />}
    {toast && <div role="status" data-toast className="toast fixed inset-x-4 z-40 mx-auto flex max-w-sm items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-semibold shadow-lg" style={{ background: 'var(--ink)', color: 'var(--card)' }}><span className="min-w-0 break-words">{toast.text}</span>{toast.undo && <button type="button" className="shrink-0 underline" onClick={() => { toast.undo!(); setToast(null); }}>Қайтару</button>}</div>}
  </div></WorkCtx.Provider>;
}
