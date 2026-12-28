// Кайдзен сағатының ортақ аналитикасы: екі бағыт бөлек және жиынтық
import React, { useState } from 'react';
import { BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { useList } from '../lib/store';
import { MONTHS, parse, iso, addDays, addMonths, daysInMonth, longDate, shortDate, weekday, WD } from '../lib/dates';
import { Card, Stat, Stepper, Tabs, Empty } from '../components/ui';
import { range, spanLabel } from '../reflect/stats';
import { PSTATUS, groups, problemStats, sessionStats, isSolved, claudeText, heldStats, hours, changes, workTasks, type P, type S } from './model';
import { ProblemRow, ProblemView, CopyButton } from './parts';
import { csv, saveFile, fileName } from '../lib/export';

type Span = 'day' | 'week' | 'month' | 'quarter' | 'year' | 'all';

const Ranking = ({ title, rows }: { title: string; rows: [string, number][] }) => (
  <Card title={title}>
    {!rows.length && <Empty>Әзірге дерек жоқ.</Empty>}
    {rows.slice(0, 10).map(([t, n]) => (
      <div key={t} className="flex flex-col gap-1">
        <span className="flex justify-between gap-2 text-sm"><span className="min-w-0 break-words">{t}</span><b className="tabular-nums">{n}</b></span>
        <div className="h-2 rounded-full bg-line"><div className="h-full rounded-full bg-ok" style={{ width: `${(n / rows[0][1]) * 100}%` }} /></div>
      </div>
    ))}
  </Card>
);
const Chart = ({ title, data, bars, stack }: { title: string; data: Record<string, string | number>[]; bars: [string, string][]; stack?: boolean }) => (
  <Card title={title}>
    <div className="h-56 text-xs" data-chart={title}><ResponsiveContainer><BarChart data={data} margin={{ left: -24, right: 4 }}>
      <CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" stroke="var(--mute)" tickLine={false} /><YAxis allowDecimals={!!stack} stroke="var(--mute)" tickLine={false} />
      <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10 }} cursor={{ fill: 'var(--soft)' }} /><Legend />
      {bars.map(([k, fill]) => <RBar key={k} dataKey={k} fill={fill} stackId={stack ? 'a' : undefined} isAnimationActive={false} />)}
    </BarChart></ResponsiveContainer></div>
  </Card>
);
const Ratio = ({ label, a, b, unit }: { label: string; a: number; b: number; unit: string }) => {
  const total = a + b, pa = total ? Math.round((a / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm text-mute">{label}</span>
      <div className="flex h-4 overflow-hidden rounded-full bg-line"><div className="bg-accent" style={{ width: `${pa}%` }} /><div className="bg-ok" style={{ width: `${total ? 100 - pa : 0}%` }} /></div>
      <span className="flex justify-between gap-2 text-sm font-semibold"><span className="text-accent">Проблема: {a} {unit} · {pa}%</span><span className="text-ok">Оптимизация: {b} {unit} · {total ? 100 - pa : 0}%</span></span>
    </div>
  );
};

export default function Analytics({ today }: { today: string }) {
  const sessions = useList('session') as S[], algorithms = useList('algorithm'), problems = useList('problem') as P[], resources = useList('resource');
  const opt = useList('improve'), ideas = useList('idea'), tasks = useList('task');
  const [s, setS] = useState<Span>('month'), [anchor, setAnchor] = useState(today);
  const [open, setOpen] = useState<string | null>(null), [msg, setMsg] = useState('');
  const first = [...sessions, ...opt, ...problems, ...ideas].map((x) => x.date).sort()[0] ?? today;
  const last = [...sessions, ...opt, ...problems, ...ideas].map((x) => x.date).sort().pop() ?? today;
  const [from, to]: [string, string] = s === 'all' ? [first, last > today ? last : today] : s === 'day' ? [anchor, anchor]
    : s === 'year' ? [iso(parse(anchor).y, 1, 1), iso(parse(anchor).y, 12, 31)] : range(s, anchor);
  const title = s === 'all' ? 'Барлық уақыт' : s === 'day' ? longDate(from) : s === 'year' ? `${parse(from).y} жыл` : spanLabel(s, from);
  const shift = (n: number) => setAnchor(s === 'day' ? addDays(from, n) : s === 'week' ? addDays(from, 7 * n) : addMonths(from, n * (s === 'month' ? 1 : s === 'quarter' ? 3 : 12)));

  const h = heldStats(sessions, opt, from, to, today), st = sessionStats([...sessions, ...opt] as unknown as S[], from, to, today), ps = problemStats(problems, from, to);
  const inRange = <T extends { date: string }>(l: T[]) => l.filter((x) => x.date >= from && x.date <= to);
  const changed = changes(opt, ideas, from, to), work = workTasks(tasks, [...problems, ...opt], from, to);
  const algs = inRange(algorithms);

  // график бағандары: қысқа кезеңде күндер, айда апталар, ұзақ кезеңде айлар
  const buckets: [string, string, string][] = [];
  if (s === 'day' || s === 'week') for (let i = 0, d = s === 'day' ? addDays(from, -6) : from; i < 7; i++, d = addDays(d, 1)) buckets.push([WD[weekday(d)] + ' ' + +d.slice(8), d, d]);
  else if (s === 'month') for (let d = from, n = 1; d <= to; n++) { const e = addDays(d, 6 - weekday(d)); buckets.push([`${n}-апта`, d, e > to ? to : e]); d = addDays(e, 1); }
  else { let m = from.slice(0, 7) + '-01'; while (m <= to) { const { y, m: mm } = parse(m); buckets.push([MONTHS[mm - 1].slice(0, 3), m, iso(y, mm, daysInMonth(y, mm))]); m = addMonths(m, 1); } if (buckets.length > 12) buckets.splice(0, buckets.length - 12); }
  const problemChart = buckets.map(([name, a, b]) => { const x = problemStats(problems, a, b); return { name, Анықталған: x.mine.length, Шешілген: x.solved.length, Қайталанған: x.repeated.length }; });
  const optChart = buckets.map(([name, a, b]) => ({ name, Ұсыныс: ideas.filter((i) => i.date >= a && i.date <= b).length, Енгізілген: changes(opt, ideas, a, b) }));
  const timeChart = buckets.map(([name, a, b]) => { const x = heldStats(sessions, opt, a, b, today); return { name, Проблема: hours(x.problem.minutes), Оптимизация: hours(x.opt.minutes) }; });

  const groupRows = groups(ps.mine).filter((g) => g.length > 1).map((g) => [g[0].title, g.length] as [string, number]).sort((a, b) => b[1] - a[1]);
  const download = async () => setMsg(await saveFile(fileName('problemalar', 'csv'), csv([['Күні', 'Проблема', 'Санат', 'Статус', 'Не болды', 'Неге', 'Себебі', 'Әсері', 'Шешім', 'Алдын алу', 'Қайта кездессе', 'Шара', 'Тоқтату', 'Алгоритм'],
    ...problems.map((p) => [p.date, p.title, p.category, PSTATUS.find((x) => x[0] === p.status)?.[1], p.what, p.why, p.root, p.effect, p.solution, p.prevent, p.ifAgain, p.precaution, p.stop, algorithms.find((a) => a.id === p.algorithmId)?.title ?? ''])]), 'text/csv'));
  const done = new Set([...sessions, ...opt].filter((x) => x.status === 'done').map((x) => x.date));
  const all = heldStats(sessions, opt, '0000-01-01', '9999-12-31', '9999-12-31');
  return (
    <>
      <Tabs value={s} onChange={setS} items={[['day', 'Күндік'], ['week', 'Апталық'], ['month', 'Айлық'], ['quarter', 'Тоқсандық'], ['year', 'Жылдық'], ['all', 'Барлық уақыт']]} />
      {s === 'all' ? <p className="text-center text-sm font-semibold">{shortDate(from)} – {shortDate(to)}</p> : <div className="flex justify-center"><Stepper name="кезең" label={title} onPrev={() => shift(-1)} onNext={() => shift(1)} /></div>}
      <Card title="Жалпы статистика">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-general>
          <Stat good label="Кайдзен сессиясы" value={h.count} /><Stat good label="Жалпы уақыт" value={`${hours(h.minutes)} сағ`} />
          <Stat label="Проблема сессиясы" value={h.problem.count} /><Stat label="Оптимизация сессиясы" value={h.opt.count} />
          <Stat label="Шешілген проблема" value={`${ps.solved.length}/${ps.mine.length}`} /><Stat label="Енгізілген өзгеріс" value={changed} />
          <Stat label="Орындалған тапсырма" value={work.done} /><Stat label="Орындалмаған тапсырма" value={work.open} />
        </div>
        <p className="muted">Аяқталған сессиялар ғана саналады. Бір күндегі екі бағыт бір сессия болып саналады. Бір сессияда бірнеше проблема болуы мүмкін.</p>
      </Card>
      <Card title="Екі бағыттың арақатынасы">
        <Ratio label="Сессия саны" a={h.problem.count} b={h.opt.count} unit="сессия" />
        <Ratio label="Жұмсалған уақыт" a={hours(h.problem.minutes)} b={hours(h.opt.minutes)} unit="сағ" />
      </Card>
      <Chart title="Жұмсалған уақыт, сағат" data={timeChart} bars={[['Проблема', 'var(--accent)'], ['Оптимизация', 'var(--ok)']]} stack />
      <Chart title="Проблемаларды шешу динамикасы" data={problemChart} bars={[['Анықталған', 'var(--accent)'], ['Шешілген', 'var(--ok)'], ['Қайталанған', 'var(--warn)']]} />
      <Chart title="Оптимизация динамикасы" data={optChart} bars={[['Ұсыныс', 'var(--accent)'], ['Енгізілген', 'var(--ok)']]} />
      <Card title="Күндер бойынша орындалу">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-session-stats>
          <Stat label="Жоспарланған күн" value={st.planned} /><Stat label="Жасалған" value={st.done} />
          <Stat label="Жасалмаған" value={st.missed} /><Stat good label="Орындалу" value={st.planned ? `${st.pct}%` : '—'} />
        </div>
        <p className="muted">Болашақ күндер есепке кірмейді. Бір күнде екі сессия болса, күн бір рет саналады.</p>
      </Card>
      <Card title="Проблемалар">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-problem-stats>
          <Stat label="Анықталған" value={ps.mine.length} /><Stat good label="Шешілген" value={ps.solved.length} />
          <Stat label="Шешілмеген" value={ps.open.length} /><Stat label="Қайталанған" value={ps.repeated.length} />
          <Stat label="Шешімі бар" value={ps.withSolution.length} /><Stat label="Алгоритм" value={algs.length} />
        </div>
      </Card>
      <Ranking title="Ең жиі кездесетін проблемалар" rows={groupRows} />
      <Ranking title="Қай бағытта проблема көп" rows={ps.byCat} />
      <Ranking title="Қай бағытта көп шештім" rows={ps.solvedByCat} />
      <h2 className="font-semibold">Қайталанып жүргендері</h2>
      {!ps.repeated.length && <Empty>Қайталанған проблема жоқ.</Empty>}
      {ps.repeated.map((g) => <ProblemRow key={g[g.length - 1].id} p={g[g.length - 1]} onOpen={setOpen} />)}
      <h2 className="font-semibold">Шешіліп, қайталанбағандары</h2>
      {!ps.gone.length && <Empty>Әзірге жоқ.</Empty>}
      {ps.gone.map((p) => <ProblemRow key={p.id} p={p} onOpen={setOpen} />)}
      <Card title="Барлық уақыттағы жинағым">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-total>
          <Stat label="Kaizen жасаған күн" value={done.size} /><Stat label="Сағат" value={hours(all.minutes)} />
          <Stat label="Проблема" value={problems.length} /><Stat label="Шешілген" value={problems.filter(isSolved).length} />
          <Stat label="Алгоритм" value={algorithms.length} /><Stat label="Басқа ресурс" value={resources.length} />
        </div>
      </Card>
      <Card title="Талдау мен экспорт">
        <CopyButton text={() => claudeText(title, sessions.filter((x) => x.date >= from && x.date <= to).sort((a, b) => a.date.localeCompare(b.date)), ps.mine)} />
        <button className="btn self-start" onClick={download}>Проблемаларды CSV жүктеу</button>
        {msg && <p role="status" className="text-sm">{msg}</p>}
      </Card>
      {open && <ProblemView id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
