import { DashSelf } from '../self/Self';
import { EveningButton } from '../reflect/Evening';
import { ComeBack, SundayDash } from '../reflect/Sunday';
import { DashLibrary, DashUnfinished } from '../library/Think';
import { DashFood } from '../food/Food';
import { TodayHabits } from '../habits/Tracker';
import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useList, patch, allRecords } from '../lib/store';
import { status } from '../lib/protect';
import { longDate, shortDate, yearStats, parse, cycles, WEEKDAYS, weekday } from '../lib/dates';
import { progressOf, average } from '../lib/stats';
import { TaskList } from './Goals';
import Urgent from '../components/Urgent';
import { TodayList } from '../components/Today';
import { Card, Head, Bar, Pct, Stat, Empty, useToday } from '../components/ui';

// бір жолға жиналған тізім: басқанда ашылады
function Fold({ title, sub, value, action, children }: { title: string; sub?: string; value: string; action: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="card self-start" data-fold={title}>
      <div className="flex items-center justify-between gap-3">
        <button className="flex min-h-[36px] min-w-0 flex-1 items-center gap-2 text-left font-semibold" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="text-accent">{open ? '▾' : '▸'}</span><span className="min-w-0 flex-1">{title}{sub && <span className="block text-xs font-normal text-mute">{sub}</span>}</span><span className="tabular-nums text-mute">{value}</span>
        </button>
        {action}
      </div>
      {open && children}
    </section>
  );
}

export default function Dashboard({ go }: { go: (p: string) => void }) {
  const today = useToday();
  const [openGoal, setOpenGoal] = useState(''), [all, setAll] = useState(false);
  const goals = useList('goal'), tasks = useList('task');
  const y = yearStats(today);
  const planYear = Math.max(parse(today).y, 2027);
  const cy = cycles(planYear);
  const quarter = cy.find((c) => today >= c.start && today <= c.end)?.q ?? 1;
  const yearGoals = goals.filter((g) => g.level === 'year' && g.year === planYear);
  const qGoals = goals.filter((g) => g.level === 'quarter' && g.year === planYear && g.quarter === quarter);
  const month = today.startsWith(String(planYear)) ? parse(today).m : 1;
  const mGoals = goals.filter((g) => g.level === 'month' && g.year === planYear && g.month === month);
  const pct = (list: typeof goals) => { const v = average(list.map((g) => progressOf(g, goals, tasks))); return v === null ? '—' : v + '%'; };
  const open = tasks.filter((t) => !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const now = open.filter((t) => t.due && t.due <= today), later = open.filter((t) => !t.due || t.due > today).slice(0, Math.max(0, 3 - now.length));
  const oldDay = goals.filter((g) => g.level === 'day' && g.status !== 'done' && g.deadline && g.deadline <= today);
  const action = (t: (typeof tasks)[number]) => (
    <label key={t.id} className="row">
      <input type="checkbox" className="h-5 w-5 shrink-0" checked={false} onChange={() => patch('task', t.id, { done: true })} />
      <span className="min-w-0 flex-1"><span className="block truncate">{t.title}</span>{goals.some((g) => g.id === t.goalId) && <span className="block truncate text-xs text-mute">↑ {goals.find((g) => g.id === t.goalId)!.title}</span>}</span>
      {t.due && <span className={`text-xs ${t.due < today ? 'text-bad' : 'text-mute'}`}>{shortDate(t.due)}</span>}
    </label>
  );
  const goalList = (list: typeof goals) => list.slice(0, 5).map((g) => {
    const pr = progressOf(g, goals, tasks);
    const mine = tasks.filter((t) => t.goalId === g.id), open = openGoal === g.id;
    return (
      <div key={g.id} className="flex min-w-0 flex-col gap-1" data-goal={g.title}>
        <button className="row flex-col !items-stretch" onClick={() => go('goals/' + g.id)}>
          <span className="flex justify-between gap-2"><span className="line-clamp-3 min-w-0 break-words">{g.title}</span><b className="tabular-nums">{pr}%</b></span>
          <Bar pct={pr} label={g.title} />
        </button>
        <button className="self-start text-sm font-semibold text-accent" aria-expanded={open} onClick={() => setOpenGoal(open ? '' : g.id)}>
          {open ? '▾' : '▸'} Чек-лист{mine.length ? ` (${mine.filter((t) => t.done).length}/${mine.length})` : ''}
        </button>
        {open && <TaskList tasks={mine} goalId={g.id} />}
      </div>
    );
  });
  // телефоннан тыс (файлға) көшірме аптадан ескірсе, еске салу
  const stale = Date.now() - status().downloaded > 7 * 86400_000 && allRecords().some((r) => !r.deleted);
  const more = (to: string) => <button className="text-sm font-semibold text-accent" onClick={() => go(to)} aria-label="Ашу"><ArrowRight size={18} /></button>;
  return (
    <>
      <Head title={longDate(today)} sub={`${WEEKDAYS[weekday(today)]} · жылдың ${y.passed}-күні`} />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="grid md:col-span-2 empty:hidden"><EveningButton go={go} /></div>
        <div className="grid md:col-span-2 empty:hidden"><SundayDash go={go} /></div>
        <div className="grid md:col-span-2 empty:hidden"><ComeBack today={today} /></div>
        <div className="grid md:col-span-2 empty:hidden"><DashLibrary go={go} /></div>
        <div className="grid md:col-span-2 empty:hidden"><DashUnfinished go={go} /></div>
        <Urgent go={go} />
        <div className="md:col-span-2">
          <Card title="Бүгін" action={more('goals/tasks')}>
            {oldDay.map((g) => <label key={g.id} className="row"><input type="checkbox" className="h-5 w-5 shrink-0" checked={false} onChange={() => patch('goal', g.id, { status: 'done' })} /><span className="min-w-0 flex-1 truncate">{g.title}</span></label>)}
            <TodayList today={today} />
                        {later.length > 0 && <><b className="text-sm text-mute">Алда</b>{later.map(action)}</>}
          </Card>
        </div>
        <div className="md:col-span-2"><TodayHabits go={() => go('habits')} /></div>
        <div className="md:col-span-2 empty:hidden"><DashSelf go={go} /></div>
        <div className="md:col-span-2"><DashFood go={go} /></div>
        {stale && <button className="row justify-between gap-3 text-left text-sm font-semibold text-bad md:col-span-2" data-backup-warn onClick={() => go('settings')}><span>Көшірме файлы 7 күннен бері алынбады.</span><span className="shrink-0 text-accent">Алу →</span></button>}
        <section className="md:col-span-2" data-more>
          <button className="card w-full !flex-row items-center gap-2 text-left font-semibold" aria-expanded={all} onClick={() => setAll(!all)}><span className="text-accent">{all ? '▾' : '▸'}</span><span className="min-w-0 flex-1">Мақсаттар мен жыл<span className="block text-xs font-normal text-mute">Жыл соңына {y.left} күн қалды</span></span><span className="tabular-nums text-mute">{pct(yearGoals)}</span></button>
          {all && <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        <Card title={`${parse(today).y} жыл`}>
          <div className="big-num">{y.left}<small>күн жыл соңына дейін қалды</small></div>
          <Bar pct={y.pct} label="Жыл прогресі" /><Pct pct={y.pct} />
          <p className="muted">Жыл басынан {y.passed} күн өтті (бүгінді қоса).</p>
        </Card>
        <Card title="Қорытынды көрсеткіштер">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Жылдық мақсаттар" value={pct(yearGoals)} />
            <Stat label="Тоқсандық мақсаттар" value={pct(qGoals)} />
            <Stat label="Айлық мақсаттар" value={pct(mGoals)} />
          </div>
        </Card>
        <Fold title={`${planYear} жылдық мақсаттар`} value={pct(yearGoals)} action={more('goals')}>
          {yearGoals.length ? goalList(yearGoals) : <Empty>Жылдық мақсат әлі жоқ.</Empty>}
        </Fold>
        {cy.map((c) => { const list = goals.filter((g) => g.level === 'quarter' && g.year === planYear && g.quarter === c.q); return (
          <Fold key={c.q} title={`${c.q}-тоқсан мақсаттары`} sub={`${shortDate(c.start)} – ${shortDate(c.end)}${today >= c.start && today <= c.end ? ' · қазір' : ''}`} value={pct(list)} action={more(`cycle/${c.q}/${planYear}`)}>
            {list.length ? goalList(list) : <Empty>Бұл тоқсанға мақсат әлі жоқ.</Empty>}
          </Fold>
        ); })}
          </div>}
        </section>
      </div>
    </>
  );
}
