import React, { useMemo, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import * as store from '../../lib/store';
import { calcDeposit, type DepInput } from '../../lib/deposit';
import { shortDate } from '../../lib/dates';
import { toNumber, fmt } from '../../lib/money';
import type { Scenario } from '../../lib/types';
import { chartBox } from './Capital';
import { Card, useToday } from '../ui';

const num = (s: string) => { const n = toNumber(s); return Number.isFinite(n) && n >= 0 ? n : 0; };
const tenge = (n: number) => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 }).replace(/\u00a0/g, ' ') + ' ₸';
const EVERY: [number, string][] = [[1, 'Ай сайын'], [3, 'Тоқсан сайын'], [12, 'Жыл сайын'], [0, 'Мерзім соңында']];
const TERMS = [3, 6, 12, 24, 36];

export function Deposit() {
  const today = useToday();
  const saved = store.useList('scenario') as (Scenario & { id: string })[];
  const [initial, setInitial] = useState('1 000 000'), [rate, setRate] = useState('14'), [months, setMonths] = useState('12');
  const [hasTop, setHasTop] = useState(true), [topup, setTopup] = useState('50 000'), [topupDay, setDay] = useState('5');
  const [capitalize, setCap] = useState(true), [every, setEvery] = useState(1), [start, setStart] = useState(today);
  const input: DepInput = { initial: Math.min(num(initial), 1e12), rate: Math.min(toNumber(rate, true) >= 0 ? toNumber(rate, true) : 0, 100), months: Math.min(Math.max(Math.round(num(months)), 1), 600), topup: hasTop ? Math.min(num(topup), 1e10) : 0, topupDay: Math.min(Math.max(Math.round(num(topupDay)), 1), 31), capitalize, every, start: start || today };
  const key = JSON.stringify(input);
  const r = useMemo(() => calcDeposit(input), [key]);
  const terms = useMemo(() => TERMS.map((m) => ({ m, ...calcDeposit({ ...input, months: m }) })), [key]);
  const field = (label: string, v: string, set: (s: string) => void) => <label className="lbl">{label}<input className="input min-w-0" inputMode="decimal" aria-label={label} value={v} onChange={(e) => set(e.target.value)} /></label>;
  const apply = (s: Scenario) => { setInitial(String(s.initial)); setRate(String(s.rate)); setMonths(String(s.months)); setHasTop(s.topup > 0); setTopup(String(s.topup)); setDay(String(s.topupDay)); setCap(s.capitalize); setEvery(s.every); setStart(s.start); window.scrollTo(0, 0); };
  const save = () => store.put('scenario', store.newId('scenario'), { ...input, name: `${fmt(input.initial)}, ${input.rate}%, ${input.months} ай${input.topup ? `, +${fmt(input.topup)}` : ''}${input.capitalize ? '' : ', капитализациясыз'}` });
  const line = (l: string, v: string, strong?: boolean) => <p className="flex justify-between gap-3"><span className="text-mute">{l}</span><b className={`whitespace-nowrap tabular-nums ${strong ? 'text-lg' : ''}`}>{v}</b></p>;
  return (
    <>
      <Card title="Депозит калькуляторы">
        {field('Бастапқы салым, ₸', initial, setInitial)}
        <div className="grid grid-cols-2 gap-2">{field('Жылдық мөлшерлеме, %', rate, setRate)}{field('Мерзімі, ай', months, setMonths)}</div>
        <div className="flex flex-wrap gap-1">{TERMS.map((m) => <button key={m} aria-pressed={input.months === m} className={`chip min-h-[36px] ${input.months === m ? '!bg-accent !text-white' : ''}`} onClick={() => setMonths(String(m))}>{m} ай</button>)}</div>
        <label className="flex items-center gap-2"><input type="checkbox" checked={hasTop} onChange={(e) => setHasTop(e.target.checked)} />Ай сайын толықтыру</label>
        {hasTop && <div className="grid grid-cols-2 gap-2">{field('Толықтыру, ₸', topup, setTopup)}{field('Айдың қай күні', topupDay, setDay)}</div>}
        <label className="flex items-center gap-2"><input type="checkbox" checked={capitalize} onChange={(e) => setCap(e.target.checked)} />Капитализация (пайызға пайыз)</label>
        <div className="grid grid-cols-2 gap-2">
          <label className="lbl">Пайыз төленуі<select className="input" aria-label="Пайыз төленуі" value={every} onChange={(e) => setEvery(+e.target.value)}>{EVERY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="lbl">Ашылу күні<input type="date" className="input min-w-0" aria-label="Ашылу күні" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        </div>
      </Card>
      <Card title={`Нәтиже: ${input.months} ай`}>
        <div data-depresult>
          {line('Бастапқы салым', tenge(input.initial))}{line('Толықтырылды', tenge(r.topups))}{line('Жиналған пайыз', tenge(r.interest))}{line('Соңғы баланс', tenge(r.balance), true)}
          {line('Тиімді жылдық мөлшерлеме', r.effective.toFixed(2) + '%')}
        </div>
        <p className="muted text-xs">Бұл болжам: пайыз күн сайын есептеледі (жыл = 365 күн). Банктің нақты шарттары, дөңгелектеуі, салығы басқаша болуы мүмкін. Шоттарыңызға әсер етпейді.</p>
        <div className="h-48 text-xs"><ResponsiveContainer><AreaChart data={r.rows.map((x, i) => ({ name: x.n, 'Өз ақшаң': input.initial + r.rows.slice(0, i + 1).reduce((s, y) => s + y.topup, 0), 'Баланс': x.balance }))} margin={{ left: -6, right: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" stroke="var(--mute)" tickLine={false} /><YAxis stroke="var(--mute)" tickLine={false} tickFormatter={(v) => (v >= 1e6 ? +(v / 1e6).toFixed(1) + 'м' : v / 1000 + 'к')} />
          <Tooltip formatter={(v: number) => fmt(v)} labelFormatter={(l) => l + '-ай'} {...chartBox} /><Legend />
          <Area dataKey="Баланс" stroke="var(--ok)" fill="var(--ok)" fillOpacity={0.2} isAnimationActive={false} /><Area dataKey="Өз ақшаң" stroke="var(--accent)" fill="var(--accent)" fillOpacity={0.15} isAnimationActive={false} />
        </AreaChart></ResponsiveContainer></div>
        <button className="btn self-start" onClick={save}>Салыстыруға сақтау</button>
      </Card>
      {saved.length > 0 && <Card title="Сценарийлерді салыстыру">
        {saved.map((s) => { const x = calcDeposit(s); return (
          <div key={s.id} className="rounded-xl bg-soft p-3" data-scenario>
            <p className="text-sm font-semibold">{s.name}</p>
            {line('Пайыз', fmt(x.interest))}{line('Соңғы баланс', fmt(x.balance))}
            <p className="mt-1 flex gap-4 text-sm"><button className="text-accent underline" onClick={() => apply(s)}>Ашу</button><button className="text-mute underline" onClick={() => store.remove(s.id)}>Өшіру</button></p>
          </div>); })}
      </Card>}
      <Card title="Мерзім бойынша">
        <div className="overflow-x-auto"><table className="w-full text-sm tabular-nums" data-terms><thead><tr className="text-mute"><th className="text-left">Мерзім</th><th className="text-right">Пайыз</th><th className="text-right">Баланс</th></tr></thead>
          <tbody>{terms.map((t) => <tr key={t.m}><td>{t.m} ай</td><td className="text-right">{fmt(t.interest)}</td><td className="text-right">{fmt(t.balance)}</td></tr>)}</tbody></table></div>
      </Card>
      <Card title="Ай сайынғы кесте">
        <div className="max-h-96 overflow-auto"><table className="w-full text-xs tabular-nums" data-months><thead><tr className="text-mute"><th className="text-left">Күні</th><th className="text-right">Толықтыру</th><th className="text-right">Пайыз</th><th className="text-right">Баланс</th></tr></thead>
          <tbody>{r.rows.map((x) => <tr key={x.n}><td>{shortDate(x.date)}</td><td className="text-right">{x.topup.toLocaleString('ru-RU')}</td><td className="text-right">{x.interest.toLocaleString('ru-RU')}</td><td className="text-right">{Math.round(x.balance).toLocaleString('ru-RU')}</td></tr>)}</tbody></table></div>
      </Card>
    </>
  );
}
