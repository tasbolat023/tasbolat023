// Әдеттің саны: дайын түймелер, күнмен жазу, қорытынды мен диаграмма
import React, { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import * as store from '../lib/store';
import type { Track } from '../lib/types';
import { shortDate } from '../lib/dates';
import { periodLabel, periodOf, shiftPeriod, type Period } from '../lib/period';
import { AMOUNT_UNITS, BANDS, autoUnit, bandName, baseOf, hasBand, clean, presets, show, sum, unitOf, weekChange, type Amounts, type Band } from '../lib/amount';
import { Card, Stat, Stepper, Tabs, useToday } from '../components/ui';
import { buckets } from './Analysis';

export type Item = Track & { id: string };
export const setAmount = (habit: string, date: string, amount: number, band: Band = '') => store.put('mark', `mark:${habit}:${date}`, { habit, date, status: 'done', amount, ...(band && { band }) });
export const bandOf = (habit: string, date: string): Band => { const m = store.get<'mark'>(`mark:${habit}:${date}`); return m?.status === 'done' ? m.band ?? '' : ''; };

export function AmountPick({ item, date, amounts, onDone, onType, onBand }: { item: Item; date: string; amounts: Amounts; onDone?: () => void; onType?: () => void; onBand?: () => void }) {
  const [own, setOwn] = useState<string | null>(null), now = amounts.get(date) ?? 0, unit = unitOf(item), today = useToday();
  const ask = hasBand(item), [band, setBand] = useState<Band>(() => (ask ? bandOf(item.id, date) : '')), wait = ask && !band;
  // белгіленген күннің түрі бірден сақталады; белгіленбеген күн санымен бірге сақталады
  const pickBand = (b: Band) => { setBand(b); if (amounts.has(date)) setAmount(item.id, date, now, b); onBand?.(); };
  const put = (n: number) => { if (wait) return; setAmount(item.id, date, n, band); setOwn(null); onDone?.(); };
  return (
    <div className="flex flex-col gap-1.5 rounded-xl bg-soft p-2" data-amount={date}>
      {ask && <>
        <span className="text-xs text-mute">{wait ? 'Алдымен түрін таңдаңыз' : 'Түрі'}</span>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Турник түрі">{BANDS.map(([b, l]) => <button key={b} type="button" data-band={b} aria-pressed={band === b} className={`min-h-[44px] rounded-lg px-2 text-sm font-semibold ${band === b ? 'bg-accent text-white' : 'border border-line bg-card'}`} onClick={() => pickBand(b)}>{l}</button>)}</div>
      </>}
      {!wait && <><span className="text-xs text-mute">{date === today ? 'Бүгін' : shortDate(date)} қанша жасадыңыз? ({unit})</span>
      <div className="flex flex-wrap gap-1.5">
        {presets(item, amounts, now).map((n) => <button key={n} type="button" aria-pressed={n === now} className={`min-h-[40px] min-w-[44px] rounded-lg px-3 text-sm font-semibold tabular-nums ${n === now ? 'bg-ok text-white' : 'border border-line bg-card'}`} onClick={() => put(n)}>{show(n)}</button>)}
        {own === null && <button type="button" className="min-h-[40px] rounded-lg border border-line bg-card px-3 text-sm font-semibold text-accent" onClick={() => { setOwn(''); onType?.(); }}>басқа</button>}
      </div>
      {own !== null && <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = clean(own); if (n) put(n); }}><input autoFocus className="input min-w-0 flex-1" inputMode="decimal" aria-label={`Саны, ${unit}`} placeholder={`қанша ${unit}`} value={own} onChange={(e) => setOwn(e.target.value)} /><button className="btn primary shrink-0" disabled={!clean(own)}>Сақтау</button></form>}</>}
    </div>
  );
}

// резинкамен және резинкасыз бөлек: қосынды мен ең көбі
function BandStats({ item, amounts }: { item: Item; amounts: Amounts }) {
  const days = [...amounts].map(([d, n]) => [d, n, bandOf(item.id, d)] as const), none = days.filter((x) => !x[2]).length, unit = unitOf(item);
  return (
    <div className="flex flex-col gap-1 text-sm" data-bands>
      {BANDS.map(([b]) => { const s = sum(new Map(days.filter((x) => x[2] === b).map(([d, n]) => [d, n]))); return <p key={b} className="flex justify-between gap-3"><span className="text-mute">{bandName(b)}</span><b>{s.days ? <>{show(s.total)} {unit} <span className="text-xs font-normal text-mute">({s.days} күн, ең көбі {show(s.best)})</span></> : '—'}</b></p>; })}
      {none > 0 && <p className="text-xs text-mute">{none} күннің түрі таңдалмаған.</p>}
    </div>
  );
}

export function AmountCard({ item, amounts }: { item: Item; amounts: Amounts }) {
  const today = useToday(), unit = unitOf(item), [day, setDay] = useState(today), [msg, setMsg] = useState(''), [u, setU] = useState<'w' | 'm' | 'y'>('w'), [p, setP] = useState<Period>(() => periodOf('w', today));
  const s = (k: 'w' | 'm' | 'y') => { const r = periodOf(k, today); return `${show(sum(amounts, r.from, r.to).total)} ${unit}`; }, all = sum(amounts), c = weekChange(amounts, today), here = sum(amounts, p.from, p.to);
  const data = buckets(u, p.from, p.to).map((b) => ({ ...b, n: sum(amounts, b.from, b.to).total }));
  return (
    <Card title="Қанша жасалды">
      <div className="grid grid-cols-2 gap-2" data-amounts>
        <Stat label="Осы апта" value={s('w')} good /><Stat label="Осы ай" value={s('m')} /><Stat label="Осы жыл" value={s('y')} /><Stat label="Барлығы" value={`${show(all.total)} ${unit}`} />
        <Stat label="Бір күнге орташа" value={all.days ? `${show(all.avg)} ${unit}` : '—'} /><Stat label={all.bestDay ? `Ең көбі, ${shortDate(all.bestDay)}` : 'Ең көбі'} value={all.best ? `${show(all.best)} ${unit}` : '—'} />
      </div>
      {hasBand(item) && <BandStats item={item} amounts={amounts} />}
      {c.known && <p className="text-sm" data-change>{c.diff === 0 ? 'Өткен аптаның осы күнімен бірдей.' : <><b className={c.diff > 0 ? 'text-ok' : 'text-bad'}>{c.diff > 0 ? '▲' : '▼'} {show(Math.abs(c.diff))} {unit}</b> өткен аптаның осы күніне қарағанда {c.diff > 0 ? 'көп' : 'аз'} ({show(c.before)} → {show(c.now)}).</>}</p>}
      {all.blank > 0 && <p className="text-xs text-mute" data-blank>{all.blank} күн орындалған, бірақ саны жазылмаған. Олар бұл есепке кірмейді.</p>}
      <Tabs value={u} onChange={(k) => { setU(k); setP(periodOf(k, today)); }} items={[['w', 'Апта'], ['m', 'Ай'], ['y', 'Жыл']]} />
      <div className="flex justify-center"><Stepper name="кезең" label={u === 'w' ? `${shortDate(p.from).slice(0, 5)} – ${shortDate(p.to).slice(0, 5)}` : periodLabel(p)} onPrev={() => setP(shiftPeriod(p, -1))} onNext={() => setP(shiftPeriod(p, 1))} /></div>
      <p className="text-center text-sm" data-period-sum><b>{show(here.total)} {unit}</b>{here.days > 0 && <span className="text-mute"> · {here.days} күнде</span>}</p>
      {here.total > 0 && <div className="h-44 text-xs" data-amount-chart><ResponsiveContainer><BarChart data={data} margin={{ left: -18, right: 4, top: 8 }}><CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" stroke="var(--mute)" tickLine={false} minTickGap={4} /><YAxis stroke="var(--mute)" tickLine={false} /><Tooltip cursor={{ fill: 'var(--soft)' }} contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 8 }} labelFormatter={(_: unknown, l: any) => l?.[0]?.payload?.full ?? ''} formatter={(v: any) => [`${show(Number(v))} ${unit}`, 'Саны']} /><Bar dataKey="n" fill="var(--ok)" radius={[3, 3, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></div>}
      <label className="lbl">Күнді таңдап, санын жазу<input type="date" className="input" aria-label="Саны жазылатын күн" value={day} max={today} onChange={(e) => { if (e.target.value && e.target.value <= today) { setDay(e.target.value); setMsg(''); } }} /></label>
      <AmountPick key={day} item={item} date={day} amounts={amounts} onDone={() => setMsg(`${shortDate(day)}: сақталды.`)} />
      {msg && <p role="status" className="text-sm font-semibold text-ok">{msg}</p>}
    </Card>
  );
}

export function UnitForm({ item, save }: { item: Item; save: (p: Partial<Track>) => void }) {
  const auto = autoUnit(item), base = baseOf(item), [b, setB] = useState(base ? String(base) : '');
  return (
    <div className="grid grid-cols-2 gap-2" data-unit>
      <label className="lbl min-w-0">Немен өлшенеді<select className="input" aria-label="Немен өлшенеді" value={item.unit === 'off' ? 'off' : unitOf(item) || 'off'} onChange={(e) => save({ unit: e.target.value === auto ? '' : e.target.value })}><option value="off">Тек галочка</option>{AMOUNT_UNITS.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
      {unitOf(item) && <label className="lbl min-w-0">Ең азы ({unitOf(item)})<input className="input" inputMode="decimal" aria-label="Ең азы" value={b} onChange={(e) => { setB(e.target.value); save({ base: clean(e.target.value) }); }} /></label>}
    </div>
  );
}
