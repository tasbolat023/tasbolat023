import React, { useEffect, useState } from 'react';
import UpdateBar from './components/UpdateBar';
import Crash from './components/Crash';
import SyncChip from './components/SyncChip';
import { LayoutDashboard, NotebookText, Utensils, Flag, BarChart3, Settings as Gear, Menu, PenLine, Target, LogOut, Wallet, Repeat } from 'lucide-react';
import HabitsPage from './habits/Tracker';
import MoneyPage from './pages/Money';
import { useVersion, storageError } from './lib/store';
import Dashboard from './pages/Dashboard';
import License from './pages/License';
import CalendarPage from './pages/Calendar';
import Archive from './pages/Archive';
import Kaizen from './pages/Kaizen';
import SessionPage from './pages/Session';
import Goals from './pages/Goals';
import CyclePage from './pages/Cycle';
import Analytics from './pages/Analytics';
import LifePage from './pages/Life';
import Settings from './pages/Settings';
import StrategyPage from './pages/Strategy';
import FoodPage from './food/Food';
import LifeCal from './lifecal/LifeCal';
import PlanPage from './plan/Plan';
import ReflectPage from './pages/Reflect';
import Constitution from './pages/Constitution';
import { isDate } from './lib/dates';
import { getPin } from './lib/pin';
import Trello from './trello/Workspace';
import Board from './trello/Board';
import { zoneBoard } from './trello/actions';

const NAV = [
  ['dashboard', 'Басты бет', LayoutDashboard], ['habits', 'Әдеттер', Repeat], ['money', 'Қаржы', Wallet], ['reflect', 'Рефлексия', PenLine], ['kaizen', 'Kaizen Hour', Target], ['food', 'Тамақтану', Utensils], ['archive', 'Жалпы заметки', NotebookText],
  ['goals', 'Мақсаттар', Flag], ['analytics', 'Жеке аналитика', BarChart3], ['settings', 'Баптаулар', Gear],
] as const;
// Мәзірден уақытша алынған бөлімдер: деректері мен коды сақталған, кейін қайта жүйелеп қосамыз
const HIDDEN = ['strategy', 'constitution', 'boards', 'calendar'];
const MOBILE: [string, string][] = [['dashboard', 'Басты'], ['habits', 'Әдеттер'], ['reflect', 'Рефлексия'], ['kaizen', 'Kaizen'], ['goals', 'Мақсаттар'], ['money', 'Қаржы']];

export default function App() {
  useVersion();
  const [hash, setHash] = useState(location.hash);
  const [menu, setMenu] = useState(false);
  const [theme, setThemeState] = useState(() => localStorage.getItem('tos:theme') || 'light');
  useEffect(() => { const f = () => setHash(location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#14171c' : '#f3f4f6');
    localStorage.setItem('tos:theme', theme);
  }, [theme]);
  const [page = 'dashboard', a, b, c] = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const go = (p: string) => { setMenu(false); location.hash = '/' + (p === 'boards' ? 'settings/trello' : p); };
  // ескі сілтемелер: Kaizen ішіндегі әдеттер енді «Әдеттер» бөлімінде
  const oldHabit = page === 'kaizen' && (a === 'habits' || a === 'quit');
  const section = oldHabit ? 'habits' : page === 'boards' || (page === 'settings' && a === 'trello') ? 'boards' : page === 'cycle' ? 'goals' : page === 'board' ? 'constitution' : page === 'license' ? 'settings' : NAV.some((n) => n[0] === page) || HIDDEN.includes(page) ? page : 'dashboard';
  useEffect(() => { window.scrollTo(0, 0); }, [section, section === 'settings' || section === 'constitution' ? a : '', b]);
  const view = () => {
    if (page === 'cycle') return <CyclePage key={hash} q={Math.min(4, Math.max(1, Number(a) || 1))} year={Number(b) || 2027} rest={c === 'rest'} go={go} />;
    switch (section) {
      case 'strategy': return a === 'old' ? <StrategyPage key={b === 'map' || b === 'history' ? b : 'work'} arg={b} go={go} /> : <PlanPage arg={a} go={go} />;
      case 'constitution': {
        const zone = !a || a.startsWith('tcard:') ? zoneBoard() : undefined;
        if (zone) return <Board key={zone.id} id={zone.id} cardId={a} go={go} control />;
        return <Constitution key={`${a}/${b}`} arg={a === 'old' ? undefined : a} sub={b} go={go} />;
      }
      case 'reflect': return <ReflectPage arg={a} sub={b} go={go} />;
      case 'calendar': return <CalendarPage arg={a} go={go} />;
      case 'food': return <FoodPage key={a === 'new' ? 'new' : 'food'} arg={a} sub={b} go={go} />;
      case 'archive': return <Archive go={go} />;
      case 'kaizen': return isDate(a) ? <SessionPage key={a} date={a} go={go} /> : <Kaizen arg={a} sub={b} go={go} />;
      case 'goals': return <Goals key={a === 'tasks' || a === 'top' ? a : 'goals'} arg={a} go={go} />;
      case 'analytics': return a === 'archive' ? <Analytics /> : <LifePage go={go} />;
      case 'habits': return oldHabit ? <HabitsPage arg={a === 'quit' ? 'quit' : 'research'} sub={b} go={go} /> : <HabitsPage arg={a} sub={b} go={go} />;
      case 'money': return <MoneyPage arg={a} go={go} />;
      case 'boards': return <Trello boardId={b} cardId={c} go={go} />;
      case 'settings': return a === 'license' || page === 'license' ? <License /> : a === 'habits' ? <HabitsPage arg="quit" sub={b} go={go} /> : a === 'life' ? <LifeCal arg={b} sub={c} go={go} /> : <Settings go={go} theme={theme} setTheme={setThemeState} />;
      default: return <Dashboard go={go} />;
    }
  };
  const item = ([id, label, Icon]: (typeof NAV)[number]) => (
    <button key={id} onClick={() => go(id)} aria-current={section === id ? 'page' : undefined}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${section === id ? 'bg-accent-soft font-semibold text-accent' : 'text-mute hover:bg-soft'}`}>
      <Icon size={18} />{label}
    </button>
  );
  const exit = getPin() && (
    <button onClick={() => { setMenu(false); window.dispatchEvent(new Event('tos:lock')); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-bad hover:bg-soft"><LogOut size={18} />Шығу</button>
  );
  return (
    <div className="md:grid md:grid-cols-[14.5rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col gap-1 border-r border-line bg-card p-3 md:flex">
        <div className="px-3 py-3 font-extrabold tracking-tight">TASBOLAT <span className="text-accent">SuperApp</span></div>
        <nav className="flex flex-col gap-1">{NAV.map(item)}{exit}</nav>
      </aside>
      <main className={`main mx-auto flex w-full min-w-0 flex-col gap-4 ${(section === 'boards' && b) || (section === 'strategy' && (a === 'board' || a === 'map')) ? '' : 'max-w-5xl'}`}>
        {storageError() && <div className="banner !bg-soft !text-bad">{storageError()}</div>}
        <SyncChip go={go} />
        <UpdateBar />
        <Crash at={hash}>{view()}</Crash>
      </main>
      {menu && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40 md:hidden" onClick={() => setMenu(false)}>
          <nav className="safe-menu flex w-full flex-col gap-1 rounded-t-2xl bg-card p-3" onClick={(e) => e.stopPropagation()}>{NAV.map(item)}{exit}</nav>
        </div>
      )}
      <nav className="tabbar fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-card md:hidden" aria-label="Мәзір">
        {MOBILE.map(([id, label]) => { const Icon = NAV.find((n) => n[0] === id)![2]; return (
          <button key={id} onClick={() => go(id)} className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] min-w-0 font-medium ${section === id ? 'text-accent' : 'text-mute'}`}><Icon size={20} />{label}</button>
        ); })}
        <button onClick={() => setMenu(!menu)} aria-expanded={menu} className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${MOBILE.some((m) => m[0] === section) ? 'text-mute' : 'text-accent'}`}><Menu size={20} />Тағы</button>
      </nav>
    </div>
  );
}
