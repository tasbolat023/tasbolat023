import React, { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { addDays, addMonths, shortDate, MONTHS } from '../lib/dates';
import { periodLabel, periodOf, shiftPeriod, type Period } from '../lib/period';
import { stats, type Marks, type Status } from '../lib/track';
import { show, sum as add, unitOf, type Amounts } from '../lib/amount';
import { Card, Empty, Stat, Stepper, Tabs, useToday } from '../components/ui';

type U = 'w' | 'm' | 'q' | 'y' | 'all';
const UNITS: [string, string][] = [['w', 'Апта'], ['m', 'Ай'], ['q', 'Тоқсан'], ['y', 'Жыл'], ['all', 'Жалпы']];
const DAYS = ['Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сб', 'Жс'];

// Диаграмма бағандары: апта мен ай — күн бойынша, тоқсан — апта, жыл мен жалпы — ай бойынша
export function buckets(u: U, from: string, to: string) {
  const out: { name: string; full: string; from: string; to: string }[] = [];
  for (let d = from, i = 0; d <= to; i++) {
    let end = d, name = '', full = shortDate(d);
    if (u === 'w') name = DAYS[i % 7];
    else if (u === 'm') name = String(+d.slice(8));
    else if (u === 'q') { const w = periodOf('w', d); end = w.to < to ? w.to : to; name = `${d.slice(8)}.${d.slice(5, 7)}`; full = `${shortDate(d)} – ${shortDate(end)}`; }
    else { const m = periodOf('m', d); end = m.to < to ? m.to : to; const mn = MONTHS[+d.slice(5, 7) - 1]; name = mn.slice(0, 3); full = `${mn} ${d.slice(0, 4)}`; }
    out.push({ name, full, from: d, to: end });
    d = u === 'y' || u === 'all' ? addMonths(d.slice(0, 7) + '-01', 1) : addDays(end, 1);
  }
  return out;
}
const total = (list: Marks[], from: string, to: string) => {
  const n = { done: 0, skip: 0, fail: 0 };
  for (const m of list) { const s = stats(m, from, to); n.done += s.done; n.skip += s.skip; n.fail += s.fail; }
  const all = n.done + n.skip + n.fail;
  return { ...n, all, pct: all ? Math.round((n.done / all) * 100) : null };
};

export function Analysis({ items, by, amt }: { items: { id: string; title: string; negative?: boolean; unit?: string }[]; by: Map<string, Map<string, Status>>; amt?: Map<string, Amounts> }) {
  const today = useToday();
  const [u, setU] = useState<U>('w'), [p, setP] = useState<Period>(() => periodOf('w', today)), [habit, setHabit] = useState('');
  const pick = (k: string) => { setU(k as U); if (k !== 'all') setP(periodOf(k as Exclude<U, 'all'>, today)); };
  if (!items.length) return <Empty>Әзірге әдет жоқ.</Empty>;
  const marks = (id: string) => by.get(id) ?? new Map<string, Status>();
  const chosen = items.filter((x) => !habit || x.id === habit), list = chosen.map((x) => marks(x.id));
  const first = items.flatMap((x) => [...marks(x.id).keys()]).sort()[0] ?? today;
  const from = u === 'all' ? first : p.from, to = u === 'all' ? today : p.to;
  const sum = total(list, from, to);
  const data = buckets(u, from, to).map((b) => { const t = total(list, b.from, b.to); return { ...b, pct: t.pct, done: t.done, all: t.all }; });
  const made = (x: (typeof items)[number]) => { const n = unitOf(x) ? add(amt?.get(x.id) ?? new Map(), from, to).total : 0; return n ? `${show(n)} ${unitOf(x)}` : ''; };
  const rows = items.map((x) => ({ ...x, made: made(x), ...total([marks(x.id)], from, to) })).sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1) || b.done - a.done);
  return (
    <>
      <Tabs value={u} onChange={pick} items={UNITS} />
      {u !== 'all' && <div className="flex justify-center"><Stepper name="кезең" label={u === 'w' ? `${shortDate(p.from).slice(0, 5)} – ${shortDate(p.to).slice(0, 5)}` : periodLabel(p)} onPrev={() => setP(shiftPeriod(p, -1))} onNext={() => setP(shiftPeriod(p, 1))} /></div>}
      <Card title={u === 'all' ? `Жалпы: ${shortDate(from)} бастап` : 'Қорытынды'}>
        <select className="input" aria-label="Қай әдет" value={habit} onChange={(e) => setHabit(e.target.value)}>
          <option value="">Барлық әдеттер</option>
          {items.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-2" data-sum>
          <Stat label="Орындалуы" value={sum.done} good />
          <Stat label="Пайызы" value={sum.pct === null ? '—' : sum.pct + '%'} />
          <Stat label="Өткізілді" value={sum.skip} />
          <Stat label="Орындалмады" value={sum.fail} />
        </div>
        {sum.all ? <div className="h-52 text-xs" data-chart><ResponsiveContainer><BarChart data={data} margin={{ left: -18, right: 4, top: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" stroke="var(--mute)" tickLine={false} minTickGap={4} /><YAxis stroke="var(--mute)" tickLine={false} domain={[0, 100]} ticks={[0, 50, 100]} tickFormatter={(v) => v + '%'} />
          <Tooltip cursor={{ fill: 'var(--soft)' }} contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 8 }} labelFormatter={(_: unknown, l: any) => l?.[0]?.payload?.full ?? ''} formatter={(v: any, _n: any, x: any) => [`${v}% (${x.payload.done} / ${x.payload.all})`, 'Орындалуы']} />
          <Bar dataKey="pct" fill="var(--ok)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart></ResponsiveContainer></div> : <Empty>Бұл кезеңде белгі жоқ.</Empty>}
        <p className="text-xs text-mute">Пайыз белгіленген күндерден саналады.</p>
      </Card>
      <Card title="Әр әдет бойынша">
        {rows.map((r) => (
          <button key={r.id} className="row flex-col !items-stretch gap-1 text-left" data-rate={r.title} aria-pressed={habit === r.id} onClick={() => { setHabit(habit === r.id ? '' : r.id); window.scrollTo(0, 0); }}>
            <span className="flex justify-between gap-3"><span className="min-w-0 break-words">{r.title}{r.made && <span className="block text-sm font-semibold text-ok">{r.made}</span>}</span><b className="shrink-0 tabular-nums">{r.pct === null ? '—' : r.pct + '%'} <span className="text-xs font-normal text-mute">{r.done} / {r.all}</span></b></span>
            <span className="h-1.5 overflow-hidden rounded bg-soft"><span className="block h-full bg-ok" style={{ width: `${r.pct ?? 0}%` }} /></span>
          </button>
        ))}
      </Card>
    </>
  );
}
