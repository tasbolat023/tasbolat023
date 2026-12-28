import React, { useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { useList } from '../lib/store';
import { useDraft } from '../lib/useDraft';
import { cycles, shortDate, diffDays, addDays } from '../lib/dates';
import type { Cycle } from '../lib/types';
import { progressOf, average } from '../lib/stats';
import { Card, Head, Field, Stat, Tabs, Empty, useToday } from '../components/ui';
import { GoalForm, GoalRow } from './Goals';
import { sunday } from '../lib/goals';

const REST: [string, string][] = [['wins', 'Бұл циклда не жетістікке жеттім?'], ['lessons', 'Қандай сабақ алдым?'], ['rest', 'Қалай демаламын және қалпыма келемін?'], ['next', 'Келесі циклге дайындық']];
const empty = (c: Cycle) => !c.problems.trim() && !c.analysis.trim() && !Object.values(c.rest).some((v) => v.trim()) && !Object.values(c.weeks).some((w) => w.plan.trim() || w.result.trim());

export default function CyclePage({ q, year, rest, go }: { q: number; year: number; rest: boolean; go: (p: string) => void }) {
  const c = cycles(year)[q - 1];
  const today = useToday();
  const { value, update } = useDraft('cycle', `cycle:${year}-Q${q}`, { year, q }, empty);
  const goals = useList('goal'), tasks = useList('task');
  const [form, setForm] = useState(false);
  const mine = goals.filter((g) => g.level === 'quarter' && g.year === year && g.quarter === q);
  const inCycle = tasks.filter((t) => t.due >= c.start && t.due <= c.end);
  const done = inCycle.filter((t) => t.done);
  const nav = (n: number) => go(`cycle/${n}/${year}`);
  const week = (n: number, key: 'plan' | 'result', v: string) => update((d) => ({ weeks: { ...d.weeks, [n]: { ...(d.weeks[n] ?? { plan: '', result: '' }), [key]: v } } }));
  return (
    <>
      <button className="flex items-center gap-1 self-start text-sm font-semibold text-accent" onClick={() => go(rest ? `cycle/${q}/${year}` : 'goals')}><ArrowLeft size={16} />{rest ? `${q}-циклға оралу` : 'Мақсаттар'}</button>
      <Head title={rest ? 'Нәтижелер және қайта жүктелу' : `${q}-цикл · ${year}`} sub={rest ? `13-апта · ${shortDate(c.weeks[12].start)} – ${shortDate(c.weeks[12].end)}` : `${shortDate(c.start)} – ${shortDate(c.end)} · 12 жұмыс аптасы + 1 демалыс`}>
        <Tabs value={q} onChange={nav} items={[[1, '1'], [2, '2'], [3, '3'], [4, '4']]} />
      </Head>
      {(() => {
        const prevEnd = cycles(year - 1)[3].end, gap = diffDays(prevEnd, cycles(year)[0].start) - 1, jan1 = `${year}-01-01`;
        if (q === 1 && !rest) return (
          <div className="rounded-xl bg-soft p-3 text-sm">
            {prevEnd >= jan1 && <p>{shortDate(jan1)} – {shortDate(prevEnd)}: {year - 1} жылдың 4-циклінің соңы (13-апта). <button className="font-semibold text-accent" onClick={() => go(`cycle/4/${year - 1}`)}>Ашу</button></p>}
            {gap > 0 && <p>{shortDate(addDays(prevEnd, 1))} – {shortDate(addDays(prevEnd, gap))}: 53-апта, циклдан тыс қосымша апта.</p>}
          </div>);
        if (q === 4 && c.end > `${year}-12-31`) return <p className="rounded-xl bg-soft p-3 text-sm">Бұл цикл жыл шекарасынан өтеді: {shortDate(c.end)} аяқталады.</p>;
        return null;
      })()}
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Мақсат прогресі" value={average(mine.map((g) => progressOf(g, goals, tasks))) === null ? '—' : average(mine.map((g) => progressOf(g, goals, tasks))) + '%'} />
        <Stat good label="Орындалған тапсырма" value={`${done.length}/${inCycle.length}`} />
        <Stat label="Толтырылған апта" value={Object.values(value.weeks).filter((w) => w.result.trim()).length + '/12'} />
      </div>
      {rest ? (
        <Card title="Демалыс және талдау аптасы">
          {REST.map(([k, l]) => <Field key={k} id={'rest-' + k} label={l} rows={3} value={value.rest[k] ?? ''} onChange={(v) => update((d) => ({ rest: { ...d.rest, [k]: v } }))} />)}
          <Field id="analysis" label="Қорытынды талдау" strong rows={5} value={value.analysis} onChange={(v) => update({ analysis: v })} />
          <p className="muted">Автоматты сақталады.</p>
        </Card>
      ) : (
        <>
          <Card title="Тоқсанның басты мақсаттары">
            {mine.map((g) => <GoalRow key={g.id} g={g} go={go} />)}
            {!mine.length && <Empty>Мақсат әлі жоқ.</Empty>}
            {form ? <GoalForm preset={{ level: 'quarter', quarter: q, year }} onDone={() => setForm(false)} /> : <button className="btn self-start" onClick={() => setForm(true)}><Plus size={16} />Мақсат қосу</button>}
          </Card>
          <Card title="12 апталық жоспар және апта нәтижелері">
            {c.weeks.slice(0, 12).map((w) => {
              const now = today >= w.start && today <= w.end, d = value.weeks[w.n];
              return (
                <details key={w.n} className={`rounded-xl border p-3 ${now ? 'border-accent' : 'border-line'}`} open={now || undefined}>
                  <summary className="cursor-pointer font-semibold">{w.n}-апта <span className="font-normal text-mute">{shortDate(w.start).slice(0, 5)}–{shortDate(w.end).slice(0, 5)}{d?.result ? ' · нәтиже бар' : d?.plan ? ' · жоспар бар' : ''}</span></summary>
                  {goals.filter((g) => g.level === 'week' && g.deadline && sunday(g.deadline) === w.end).map((g) => <div key={g.id} className="mt-2"><GoalRow g={g} go={go} /></div>)}
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <Field id={`plan-${w.n}`} label="Жоспар" rows={3} value={d?.plan ?? ''} onChange={(v) => week(w.n, 'plan', v)} />
                    <Field id={`result-${w.n}`} label="Нәтиже" rows={3} value={d?.result ?? ''} onChange={(v) => week(w.n, 'result', v)} />
                  </div>
                </details>
              );
            })}
          </Card>
          <Card title="Орындалған тапсырмалар">
            {done.length ? <ul className="list-inside list-disc">{done.map((t) => <li key={t.id}>{t.title} <span className="text-xs text-mute">{shortDate(t.due)}</span></li>)}</ul> : <Empty>Мерзімі осы циклға түскен орындалған тапсырма жоқ.</Empty>}
          </Card>
          <Card title="Мәселелер мен қорытынды">
            <Field id="problems" label="Мәселелер" rows={3} value={value.problems} onChange={(v) => update({ problems: v })} />
            <Field id="analysis" label="Қорытынды талдау" rows={4} value={value.analysis} onChange={(v) => update({ analysis: v })} />
          </Card>
          <button className="card text-left" onClick={() => go(`cycle/${q}/${year}/rest`)}>
            <b>13-апта: нәтижелер және қайта жүктелу →</b><span className="muted">{shortDate(c.weeks[12].start)} – {shortDate(c.weeks[12].end)}</span>
          </button>
        </>
      )}
    </>
  );
}
