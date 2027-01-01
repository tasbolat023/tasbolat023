// Салмақ сызығы: күндердің арасы шын қашықтығымен, әр өлшеу бөлек нүкте. Нүктені басса, күні мен салмағы шығады
import React, { useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { longDate, shortDate } from '../lib/dates';
import { kg, signed, type B } from './model';

const at = (d: string) => Date.parse(d + 'T00:00:00Z'), day = (n: number) => new Date(n).toISOString().slice(0, 10);
export function WeightChart({ list, target = 0, down = true, height = 'h-56' }: { list: B[]; target?: number; down?: boolean; height?: string }) {
  const [sel, setSel] = useState(''), rows = list.map((b, i) => ({ t: at(b.date), w: b.weight, date: b.date, d: i ? b.weight - list[i - 1].weight : 0 })), cur = rows.find((r) => r.date === sel) ?? rows[rows.length - 1]; if (!rows.length) return null;
  const lo = Math.min(...rows.map((r) => r.w)), hi = Math.max(...rows.map((r) => r.w)), near = target > 0 && target > lo - Math.max(8, (hi - lo) * 1.5) && target < hi + Math.max(8, (hi - lo) * 1.5), a = near ? Math.min(lo, target) : lo, z = near ? Math.max(hi, target) : hi, pad = Math.max(0.5, (z - a) * 0.12), from = rows[0].t, to = rows[rows.length - 1].t, one = from === to, long = to - from > 400 * 864e5, small = rows.length > 60;
  const step = [0.5, 1, 2, 5, 10, 20, 50].find((n) => (z - a + 2 * pad) / n <= 5) ?? 100, base = Math.floor((a - pad * 0.5) / step) * step, top = Math.ceil((z + pad * 0.5) / step) * step, ticks = Array.from({ length: Math.round((top - base) / step) + 1 }, (_, i) => base + i * step);
  const color = (d: number) => (!d ? 'var(--accent)' : d < 0 === down ? 'var(--ok)' : 'var(--warn)');
  return (
    <div className="flex flex-col gap-2" data-weight-chart={rows.length}>
      <p className="text-sm" data-chart-point role="status"><b className="tabular-nums">{kg(cur.w)} кг</b><span className="text-mute"> · {longDate(cur.date)}{cur.d !== 0 && ` · алдыңғысынан ${signed(cur.d)} кг`}</span></p>
      <div className={`${height} text-xs`}><ResponsiveContainer><LineChart data={rows} margin={{ left: -14, right: 12, top: 8 }}><CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="t" type="number" scale="time" domain={one ? [from - 3 * 864e5, to + 3 * 864e5] : [from, to]} stroke="var(--mute)" tickLine={false} tickFormatter={(n) => (long ? day(n).slice(5, 7) + '.' + day(n).slice(0, 4) : shortDate(day(n)).slice(0, 5))} minTickGap={28} tickCount={5} />
        <YAxis domain={[base, top]} ticks={ticks} interval={0} stroke="var(--mute)" tickLine={false} tickFormatter={(n) => kg(n)} allowDecimals />
        {near && <ReferenceLine y={target} stroke="var(--ok)" strokeDasharray="5 4" label={{ value: `мақсат ${kg(target)}`, position: 'insideBottomRight', fill: 'var(--ok)', fontSize: 11 }} />}
        <Line dataKey="w" type="linear" stroke="var(--accent)" strokeWidth={2} isAnimationActive={false} activeDot={false} dot={(p: any) => { const r = p.payload, on = r.date === cur.date; return <g key={r.date} data-dot={r.date} role="button" aria-label={`${longDate(r.date)}: ${kg(r.w)} кг`} style={{ cursor: 'pointer' }} onClick={() => setSel(r.date)}><circle cx={p.cx} cy={p.cy} r={small ? 8 : 16} fill="transparent" /><circle cx={p.cx} cy={p.cy} r={on ? 6 : small ? 2.5 : 4} fill={color(r.d)} stroke="var(--card)" strokeWidth={on ? 2 : 1} /></g>; }} /></LineChart></ResponsiveContainer></div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">{([['var(--ok)', down ? 'төмендеді' : 'өсті'], ['var(--warn)', down ? 'өсті' : 'төмендеді']] as const).map(([c, t]) => <span key={t} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />{t}</span>)}<span>Нүктені бассаңыз, күні шығады</span></div>
    </div>
  );
}
