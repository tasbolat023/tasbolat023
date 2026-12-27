import React, { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, CartesianGrid } from 'recharts';
import { useList } from '../lib/store';
import { periodRange, shiftPeriod, shortDate, addDays, diffDays, MONTHS, WD, parse, weekday, type Period } from '../lib/dates';
import { goalsIn, progressOf, average, habitStats } from '../lib/stats';
import { useDraft } from '../lib/useDraft';
import { SECTIONS, sectionCSV, sectionMarkdown, type SectionKey } from '../lib/sections';
import { saveFile, fileName } from '../lib/export';
import { Card, Head, Stat, Stepper, Tabs, Empty, useToday } from '../components/ui';

export default function Analytics() {
  const today = useToday();
  const [p, setP] = useState<Period>('month');
  const [anchor, setAnchor] = useState(today);
  const entries = useList('entry'), sessions = useList('session'), algorithms = useList('algorithm'), goals = useList('goal'), tasks = useList('task');
  const [from, to] = periodRange(p, anchor);
  const within = (d: string) => d >= from && d <= to;
  const diary = entries.filter((e) => within(e.date));
  const done = sessions.filter((s) => s.status === 'done' && within(s.date));
  const filled = new Set([...diary.map((e) => e.date), ...sessions.filter((s) => within(s.date)).map((s) => s.date)]);
  const levels = (['month', 'quarter', 'year'] as const).map((level) => {
    const list = goalsIn(goals, level, from, to);
    return { level, list, avg: average(list.map((g) => progressOf(g, goals, tasks))) };
  });
  const completed = levels.reduce((a, l) => a + l.list.filter((g) => g.status === 'done' || progressOf(g, goals, tasks) === 100).length, 0);
  const names = { month: 'Айлық', quarter: 'Тоқсандық', year: 'Жылдық' };

  // бағандар: апта/ай үшін күн, тоқсан/жыл үшін ай
  const byDay = p === 'week' || p === 'month';
  const keys = byDay ? Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i))
    : Array.from({ length: p === 'year' ? 12 : 3 }, (_, i) => `${from.slice(0, 4)}-${String(parse(from).m + i).padStart(2, '0')}`);
  const data = keys.map((k) => ({
    name: byDay ? (p === 'week' ? WD[weekday(k)] : String(parse(k).d)) : MONTHS[+k.slice(5) - 1].slice(0, 3),
    'Жазбасы бар күн': new Set(diary.filter((e) => e.date.startsWith(k)).map((e) => e.date)).size,
    'Kaizen сессиясы': done.filter((s) => s.date.startsWith(k)).length,
    'Алгоритм': algorithms.filter((a) => a.date.startsWith(k)).length,
  }));
  const hasData = data.some((d) => d['Жазбасы бар күн'] || d['Kaizen сессиясы'] || d['Алгоритм']);
  const label = p === 'year' ? from.slice(0, 4) : p === 'month' ? `${MONTHS[parse(from).m - 1]} ${parse(from).y}` : p === 'quarter' ? `${Math.ceil(parse(from).m / 3)}-тоқсан ${parse(from).y}` : `${shortDate(from).slice(0, 5)}–${shortDate(to).slice(0, 5)}`;
  return (
    <>
      <Head title="Архив және аналитика" sub={`${shortDate(from)} – ${shortDate(to)} · тек сақталған деректерден`} />
      <div className="flex flex-wrap gap-2">
        {[['archive', 'Заметкалар архиві'], ['kaizen/history', 'Kaizen тарихы'], ['kaizen/library', 'Алгоритмдер'], ['strategy/history', 'Стратегия тарихы'], ['goals', 'Мақсаттар тарихы']].map(([to, l]) => <button key={to} className="btn" onClick={() => (location.hash = '/' + to)}>{l}</button>)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={p} onChange={setP} items={[['week', 'Апта'], ['month', 'Ай'], ['quarter', 'Тоқсан'], ['year', 'Жыл']]} />
        <Stepper name="кезең" label={label} onPrev={() => setAnchor(shiftPeriod(p, anchor, -1))} onNext={() => setAnchor(shiftPeriod(p, anchor, 1))} />
        <button className="btn" onClick={() => setAnchor(today)}>Бүгін</button>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        <Stat label="Толтырылған күн (жазба не Kaizen)" value={filled.size} />
        <Stat label="Жазбасы бар күн" value={new Set(diary.map((e) => e.date)).size} />
        <Stat good label="Өткізілген Kaizen Session" value={done.length} />
        <Stat label="Кайдзен сағаты" value={+(done.reduce((a, s) => a + s.minutes, 0) / 60).toFixed(1)} />
        <Stat label="Жасалған алгоритм" value={algorithms.filter((a) => within(a.date)).length} />
        <Stat good label="Аяқталған мақсат" value={completed} />
      </div>
      {(p === 'month' || p === 'quarter') && <PeriodSummary key={p + from} period={p === 'month' ? from.slice(0, 7) : `${from.slice(0, 4)}-T${Math.ceil(parse(from).m / 3)}`} title={p === 'month' ? 'Айлық қорытынды' : 'Тоқсандық қорытынды'} />}
      <HabitReport from={from} to={to} today={today} />
      <Card title="Белсенділік">
        {hasData ? (
          <div className="h-64 text-xs">
            <ResponsiveContainer>
              <BarChart data={data} margin={{ left: -28, right: 4 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" stroke="var(--mute)" tickLine={false} /><YAxis allowDecimals={false} stroke="var(--mute)" tickLine={false} />
                <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10 }} cursor={{ fill: 'var(--soft)' }} /><Legend />
                <Bar dataKey="Жазбасы бар күн" fill="var(--accent)" isAnimationActive={false} />
                <Bar dataKey="Kaizen сессиясы" fill="var(--ok)" isAnimationActive={false} />
                <Bar dataKey="Алгоритм" fill="var(--warn)" isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <Empty>Бұл кезеңде дерек жоқ.</Empty>}
      </Card>
      <Card title="Мақсаттардың орындалуы">
        {levels.some((l) => l.list.length) ? (
          <div className="h-48 text-xs">
            <ResponsiveContainer>
              <BarChart layout="vertical" data={levels.map((l) => ({ name: names[l.level], 'Орындалуы, %': l.avg ?? 0 }))}>
                <XAxis type="number" domain={[0, 100]} stroke="var(--mute)" /><YAxis type="category" dataKey="name" width={80} stroke="var(--mute)" />
                <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10 }} cursor={{ fill: 'var(--soft)' }} />
                <Bar dataKey="Орындалуы, %" fill="var(--ok)" isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <Empty>Бұл кезеңде мақсат жоқ.</Empty>}
        <div className="grid grid-cols-3 gap-2">{levels.map((l) => <Stat key={l.level} label={`${names[l.level]} (${l.list.length})`} value={l.avg === null ? '—' : l.avg + '%'} />)}</div>
      </Card>
      <Exports />
    </>
  );
}
function PeriodSummary({ period, title }: { period: string; title: string }) {
  const { value, update } = useDraft('summary', 'summary:' + period, { period }, (d) => !d.text.trim());
  return <Card title={title}><textarea id="summary" aria-label={title} className="input grow-area" rows={3} value={value.text} onChange={(e) => update({ text: e.target.value })} /></Card>;
}
function HabitReport({ from, to, today }: { from: string; to: string; today: string }) {
  const habits = useList('habit'), checks = useList('check');
  if (!habits.length) return null;
  return (
    <Card title="Қайталанатын әрекеттер">
      {habits.map((h) => { const s = habitStats(h, checks, from, to, today); return <div key={h.id} className="flex justify-between gap-2"><span className="min-w-0 truncate">{h.title}</span><b className="tabular-nums">{s.pct === null ? '—' : `${s.pct}% (${s.ok}/${s.planned})`}</b></div>; })}
    </Card>
  );
}
function Exports() {
  const [msg, setMsg] = useState('');
  return (
    <Card title="Бөлім бойынша экспорт">
      {(Object.entries(SECTIONS) as [SectionKey, string][]).map(([k, l]) => (
        <div key={k} className="row justify-between bg-soft" data-export={k}><span className="min-w-0 truncate">{l}</span>
          <span className="flex shrink-0 gap-1">
            <button className="btn" onClick={() => saveFile(fileName(k, 'csv'), sectionCSV(k), 'text/csv').then(setMsg)}>CSV</button>
            <button className="btn" onClick={() => saveFile(fileName(k, 'md'), sectionMarkdown(k), 'text/markdown').then(setMsg)}>Markdown</button>
          </span></div>
      ))}
      {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
    </Card>
  );
}
