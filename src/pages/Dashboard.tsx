import React, { useState } from 'react';
import { ArrowRight, Plus, Target } from 'lucide-react';
import { useList, patch } from '../lib/store';
import { longDate, shortDate, yearStats, parse, cycles, WEEKDAYS, weekday } from '../lib/dates';
import { progressOf, average } from '../lib/stats';
import { TaskList } from './Goals';
import { Today } from '../components/Today';
import { BoardOnHome } from './Constitution';
import { Card, Head, Bar, Pct, Stat, Empty, useToday } from '../components/ui';

export default function Dashboard({ go }: { go: (p: string) => void }) {
  const today = useToday();
  const [openGoal, setOpenGoal] = useState('');
  const goals = useList('goal'), tasks = useList('task'), entries = useList('entry'), sessions = useList('session');
  const y = yearStats(today);
  const planYear = Math.max(parse(today).y, 2027);
  const cy = cycles(planYear);
  const quarter = cy.find((c) => today >= c.start && today <= c.end)?.q ?? 1;
  const yearGoals = goals.filter((g) => g.level === 'year' && g.year === planYear);
  const qGoals = goals.filter((g) => g.level === 'quarter' && g.year === planYear && g.quarter === quarter);
  const month = today.startsWith(String(planYear)) ? parse(today).m : 1;
  const mGoals = goals.filter((g) => g.level === 'month' && g.year === planYear && g.month === month);
  const pct = (list: typeof goals) => { const v = average(list.map((g) => progressOf(g, goals, tasks))); return v === null ? '—' : v + '%'; };
  const upcoming = tasks.filter((t) => !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')).slice(0, 6);
  const recent = [...entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const last = [...sessions].sort((a, b) => b.date.localeCompare(a.date))[0];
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
  const more = (to: string) => <button className="text-sm font-semibold text-accent" onClick={() => go(to)} aria-label="Ашу"><ArrowRight size={18} /></button>;
  return (
    <>
      <Head title={longDate(today)} sub={`${WEEKDAYS[weekday(today)]} · жылдың ${y.passed}-күні`}>
        <div className="flex gap-2">
          <button className="btn primary" onClick={() => go('calendar/' + today)}><Plus size={16} />Бүгінгі жазба</button>
          <button className="btn" onClick={() => go('kaizen/' + today)}><Target size={16} />Kaizen</button>
        </div>
      </Head>
      <Today />
      <BoardOnHome go={go} />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Card title={`${parse(today).y} жыл`}>
          <div className="big-num">{y.left}<small>күн жыл соңына дейін қалды</small></div>
          <Bar pct={y.pct} label="Жыл прогресі" /><Pct pct={y.pct} />
          <p className="muted">Жыл басынан {y.passed} күн өтті (бүгінді қоса).</p>
        </Card>
        <Card title="Қорытынды көрсеткіштер">
          <div className="grid grid-cols-2 gap-2">
            <Stat good label="Kaizen сағаты" value={+(sessions.filter((s) => s.status === 'done').reduce((a, s) => a + s.minutes, 0) / 60).toFixed(1)} />
            <Stat label="Жылдық мақсаттар" value={pct(yearGoals)} />
            <Stat label="Тоқсандық мақсаттар" value={pct(qGoals)} />
            <Stat label="Айлық мақсаттар" value={pct(mGoals)} />
          </div>
        </Card>
        <Card title={`${planYear} жылдық мақсаттар`} action={more('goals')}>
          {yearGoals.length ? goalList(yearGoals) : <Empty>Жылдық мақсат әлі жоқ.</Empty>}
        </Card>
        <Card title={`${quarter}-цикл мақсаттары`} action={more('cycle/' + quarter)}>
          {qGoals.length ? goalList(qGoals) : <Empty>Тоқсандық мақсат әлі жоқ. Цикл {shortDate(cy[quarter - 1].start)} басталады.</Empty>}
        </Card>
        <Card title="Жақын тапсырмалар" action={more('goals/tasks')}>
          {upcoming.length ? upcoming.map((t) => (
            <label key={t.id} className="row">
              <input type="checkbox" className="h-5 w-5" checked={false} onChange={() => patch('task', t.id, { done: true })} />
              <span className="min-w-0 flex-1 truncate">{t.title}</span>
              {t.due && <span className={`text-xs ${t.due < today ? 'text-bad' : 'text-mute'}`}>{shortDate(t.due)}</span>}
            </label>
          )) : <Empty>Ашық тапсырма жоқ.</Empty>}
        </Card>
        <Card title="Соңғы жазбалар" action={more('archive')}>
          {recent.length ? recent.map((e) => (
            <button key={e.id} className="row" onClick={() => go('calendar/' + e.date)}>
              <span className="shrink-0 text-xs text-mute">{shortDate(e.date)}</span>
              <span className="truncate">{e.text || Object.values(e.fields).find(Boolean)}</span>
            </button>
          )) : <Empty>Әзірге жазба жоқ.</Empty>}
        </Card>
        <Card title="Соңғы Kaizen Session" action={more('kaizen')} className="md:col-span-2">
          {last ? (
            <button className="row flex-col !items-start" onClick={() => go('kaizen/' + last.date)}>
              <b>{longDate(last.date)} · {last.status === 'done' ? 'Аяқталған' : 'Орындалуда'}</b>
              <span className="muted">{last.fields.conclusion || last.fields.mainProblem || 'Қорытынды әлі жазылмаған.'}</span>
            </button>
          ) : <Empty>Әзірге сессия жоқ.</Empty>}
        </Card>
      </div>
    </>
  );
}
