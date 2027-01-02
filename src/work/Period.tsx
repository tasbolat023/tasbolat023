// Осы айда, осы тоқсанда, осы жылда: бір бет, үш деңгей
import React from 'react';
import { Bar as RBar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Bar, Card, Empty, Head, Stepper, usePage } from '../components/ui';
import { MONTHS, addDays, addMonths, isDate, parse } from '../lib/dates';
import { shiftPeriod } from '../lib/period';
import { calStats, goalProgress, inPeriod, isOpen, keyDate, keyLabel, keyOf, metrics, periodFor, projectProgress, type Level, type P } from './model';
import { addProject, review, setReview } from './data';
import { AddLine, Num, Row, Txt, pc, useCtx } from './parts';
import { GoalList } from './Goals';

export const tip = { contentStyle: { background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10 }, cursor: { fill: 'var(--soft)' } };
export const PlanChart = ({ rows, bars }: { rows: Record<string, string | number>[]; bars: [string, string][] }) => <div className="h-56 text-xs" data-chart><ResponsiveContainer><BarChart data={rows} margin={{ left: -24, right: 4 }} barGap={1} barCategoryGap="15%"><CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" stroke="var(--mute)" tickLine={false} minTickGap={6} /><YAxis allowDecimals={false} stroke="var(--mute)" tickLine={false} axisLine={false} /><Tooltip {...tip} /><Legend formatter={(v) => <span style={{ color: 'var(--mute)' }}>{v}</span>} />{bars.map(([k, fill]) => <RBar key={k} dataKey={k} fill={fill} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />)}</BarChart></ResponsiveContainer></div>;
export function ProjectLine({ p }: { p: P }) { const { tasks, go } = useCtx(), x = projectProgress(p.id, tasks); return <button type="button" className="flex flex-col gap-1.5 rounded-lg p-2 text-left hover:bg-soft" data-project={p.title} onClick={() => go('projects/' + encodeURIComponent(p.id))}><span className="flex w-full justify-between gap-2"><span className="min-w-0 break-words font-medium">{p.title}</span><b className="tabular-nums">{x.pct}%</b></span><span className="block w-full"><Bar pct={x.pct} label={p.title} /></span></button>; }

export default function PeriodPage({ level, arg }: { level: 'month' | 'quarter' | 'year'; arg?: string }) {
  const c = useCtx(), { tasks, goals, goalMap, projs, today, set, days, go } = c, date = isDate(arg) ? arg : today, p = periodFor(level, date), k = keyOf(level, date), base = level;
  const list = inPeriod(tasks, goalMap, p.from, p.to), m = metrics(list, today), cal = calStats(p.from, p.to, today, set, days);
  const near = projs.filter((x) => !x.archived && (x.start || x.due) && (x.start || x.due) <= p.to && (x.due || x.start) >= p.from), linked = projs.filter((x) => { const g = goalMap.get(x.goal); return !x.archived && !near.includes(x) && g && g.level === level && g.key === k; });
  const open = list.filter(isOpen).sort((a, b) => (keyDate(a) || '9').localeCompare(keyDate(b) || '9')), [page, more] = usePage(open, 15, k), ends = near.filter((x) => x.due >= p.from && x.due <= p.to && x.status !== 'done').sort((a, b) => a.due.localeCompare(b.due));
  const parts: { level: Level; key: string; from: string; to: string }[] = [];
  if (level === 'month') for (let d = keyOf('week', p.from); d <= p.to; d = addDays(d, 7)) parts.push({ level: 'week', key: d, from: d < p.from ? p.from : d, to: addDays(d, 6) > p.to ? p.to : addDays(d, 6) });
  else for (let i = 0; i < (level === 'quarter' ? 3 : 12); i++) { const x = periodFor('month', addMonths(p.from, i)); parts.push({ level: 'month', key: x.from.slice(0, 7), from: x.from, to: x.to }); }
  const at = (n: number) => go(`${base}/${shiftPeriod(p, n).from}`), stats = parts.map((x) => ({ ...x, m: metrics(inPeriod(tasks, goalMap, x.from, x.to), today), goals: goals.filter((g) => g.level === x.level && g.key === x.key) }));
  const word = level === 'month' ? 'Ай' : level === 'quarter' ? 'Тоқсан' : 'Жыл', gen = level === 'month' ? 'Айдың басты мақсаттары' : level === 'quarter' ? 'Тоқсандық мақсаттар' : 'Жылдық жұмыс мақсаттары';
  return <>
    <Head title={level === 'month' ? 'Осы айда' : level === 'quarter' ? 'Осы тоқсанда' : 'Осы жылда'}><div className="flex items-center gap-2">{k !== keyOf(level, today) && <button className="btn" onClick={() => go(base)}>Қазіргі</button>}<Stepper name={word.toLowerCase()} label={keyLabel(level, k)} onPrev={() => at(-1)} onNext={() => at(1)} /></div></Head>
    <Card><div className="flex items-baseline justify-between gap-2"><b className="text-3xl tabular-nums" data-pct>{pc(m.pct)}</b><span className="muted">{m.total ? `${m.done} / ${m.total} тапсырма орындалды` : 'Тапсырма әлі жоқ'}</span></div><Bar pct={m.pct ?? 0} label={`${word} прогресі`} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><Num label="Қалған тапсырма" value={m.total - m.done} /><Num label="Мерзімі өткен" value={m.over} tone={m.over ? 'bad' : undefined} /><Num label="Жұмыс күні" value={cal.work || '—'} sub={cal.work ? `${cal.leftWork} қалды` : 'кесте қойылмаған'} /><Num label="Демалыс күні" value={cal.work ? cal.off : '—'} /></div></Card>
    <GoalList key={k} level={level} k={k} title={gen} />
    <Card title={level === 'month' ? 'Апталар' : level === 'quarter' ? 'Айларға бөлінген жоспар' : '12 айлық жоспар'}>
      {level === 'year' && m.total > 0 && <PlanChart rows={stats.map((x) => ({ name: MONTHS[parse(x.from).m - 1].slice(0, 3), Жоспарланған: x.m.total, Орындалған: x.m.done }))} bars={[['Жоспарланған', 'var(--past)'], ['Орындалған', 'var(--accent)']]} />}
      <div className={`grid grid-cols-1 gap-2 ${level === 'month' ? '' : 'sm:grid-cols-3'}`} data-parts>{stats.map((x) => <button key={x.key} type="button" className={`flex min-w-0 flex-col gap-1.5 rounded-xl border p-3 text-left hover:bg-soft ${today >= x.from && today <= x.to ? 'border-accent' : 'border-line'}`} onClick={() => go(x.level === 'week' ? `plan/week/${x.key}` : `month/${x.from}`)}><span className="flex w-full justify-between gap-2"><b>{x.level === 'week' ? keyLabel('week', x.key) : MONTHS[parse(x.from).m - 1]}</b><span className="tabular-nums text-mute">{x.m.total ? `${x.m.done}/${x.m.total}` : '—'}</span></span><span className="block w-full"><Bar pct={x.m.pct ?? 0} label={x.key} /></span>{x.goals.map((g) => <span key={g.id} className="flex w-full justify-between gap-2 text-sm text-mute"><span className="min-w-0 truncate">{g.title}</span><span className="tabular-nums">{goalProgress(g.id, tasks, projs, goals).pct}%</span></span>)}</button>)}</div>
    </Card>
    <Card title={level === 'month' ? 'Айлық жобалар' : 'Негізгі жобалар'}>{near.length + linked.length ? [...near, ...linked].map((x) => <ProjectLine key={x.id} p={x} />) : <Empty>Бұл кезеңге жоба жоқ.</Empty>}<AddLine label="Жоба қосу" onAdd={(title) => { addProject({ title, start: today >= p.from && today <= p.to ? today : p.from, due: p.to }); }} /></Card>
    {ends.length > 0 && <Card title="Жобалар мерзімі">{ends.map((x) => <div key={x.id} className="flex justify-between gap-2 text-sm"><span className="min-w-0 break-words">{x.title}</span><b className={`shrink-0 tabular-nums ${x.due < today ? 'text-bad' : ''}`}>{x.due.split('-').reverse().join('.')}</b></div>)}</Card>}
    <Card title={`Орындау керек тапсырмалар мен мерзімдер${open.length ? ` (${open.length})` : ''}`}>{page.length ? <div className="flex flex-col">{page.map((t) => <Row key={t.id} t={t} />)}</div> : <Empty>Ашық тапсырма жоқ.</Empty>}{more}</Card>
    <Card title={level === 'year' ? 'Жылдық нәтижелер' : `${word} соңындағы қорытынды`}><Txt key={k} hide id={`rev-${k}`} label={`${word} қорытындысы`} rows={4} placeholder="Не орындалды? Не үйрендім? Келесіде нені өзгертемін?" value={review(k)} onSave={(v) => setReview(k, v)} /></Card>
  </>;
}
