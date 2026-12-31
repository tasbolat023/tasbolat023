import React, { useMemo, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import * as store from '../../lib/store';
import { DEFAULTS } from '../../lib/types';
import { MONTHS, addMonths, shortDate } from '../../lib/dates';
import { fmt, toNumber, type A, type M } from '../../lib/money';
import { GROUPS, change, forecast, history, isDebt, manualAt, snapshot, valueAt, withManual, type Item, type Line, type Value } from '../../lib/capital';
import { Card, Empty, DeleteButton, useToday } from '../ui';
import { CapitalNumber } from './CapitalNumber';

const label = (m: string) => `${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n));
const number = toNumber;
export const chartBox = { contentStyle: { background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10 } };

function Lines({ lines }: { lines: Line[] }) {
  const groups = [...new Set(lines.map((l) => l.group))];
  return <>{groups.map((g) => {
    const l = lines.filter((x) => x.group === g);
    return (
      <div key={g}>
        <p className="flex justify-between gap-3 font-semibold"><span>{g}</span><span className="whitespace-nowrap tabular-nums">{fmt(l.reduce((s, x) => s + x.value, 0))}</span></p>
        {l.map((x) => <p key={x.name} className="flex justify-between gap-3 text-sm text-mute"><span className="min-w-0 truncate">{x.name}</span><span className="whitespace-nowrap tabular-nums">{fmt(x.value)}</span></p>)}
      </div>
    );
  })}</>;
}

function ItemRow({ item, values }: { item: Item; values: Value[] }) {
  const today = useToday();
  const [open, setOpen] = useState(false), [value, setValue] = useState(''), [date, setDate] = useState(today);
  const mine = values.filter((v) => v.asset === item.id).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  const now = valueAt(item.id, values, today);
  const save = () => {
    const n = number(value);
    if (!value.trim() || !Number.isFinite(n) || n < 0 || !date || date > today) return;
    store.put('value', store.newId('value'), { ...DEFAULTS.value, asset: item.id, date, value: n, at: Date.now() });
    setValue('');
  };
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-asset={item.name}>
      <button className="flex justify-between gap-3 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="min-w-0"><span className="block truncate font-semibold">{item.name}</span><span className="text-xs text-mute">{GROUPS.find((g) => g[0] === item.group)?.[1]}</span></span>
        <b className="whitespace-nowrap tabular-nums">{now === null ? 'бағасы жоқ' : (isDebt(item.group) ? '−' : '') + fmt(now)}</b>
      </button>
      {open && <>
        <div className="grid grid-cols-2 gap-2">
          <input className="input min-w-0" inputMode="decimal" aria-label={`${item.name}: жаңа баға`} placeholder={isDebt(item.group) ? 'Қалған қарыз, ₸' : 'Жаңа баға, ₸'} value={value} onChange={(e) => setValue(e.target.value)} />
          <input type="date" className="input min-w-0" aria-label={`${item.name}: күні`} max={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <button className="btn primary self-start" onClick={save}>Бағаны сақтау</button>
        {mine.map((v) => <p key={v.id} className="flex items-center justify-between gap-3 text-sm"><span>{shortDate(v.date)}</span><span className="ml-auto tabular-nums">{fmt(v.value)}</span><button className="text-xs text-mute underline" onClick={() => store.remove(v.id)}>өшіру</button></p>)}
        <p className="muted text-xs">Сатылса не жабылса, өшірмей бағасын 0 етіп жазыңыз, сонда тарих сақталады.</p>
        <div className="self-start"><DeleteButton label="Толық өшіру" onDelete={() => store.remove(item.id)} /></div>
      </>}
    </div>
  );
}

function Goal({ points, net }: { points: { month: string; net: number }[]; net: number }) {
  const today = useToday();
  const saved = store.useRec<'capgoal'>('capgoal:main'), goal = saved && saved.target > 0 ? saved : undefined;
  const [edit, setEdit] = useState(false), [value, setValue] = useState('50 000 000');
  const f = goal && forecast(points, goal.target, today);
  const save = () => { const n = number(value); if (n > 0 && Number.isFinite(n)) { store.patch('capgoal', 'capgoal:main', { target: n }); setEdit(false); } };
  const left = goal ? Math.max(0, goal.target - net) : 0;
  return (
    <Card title="Капитал мақсаты">
      {(!goal || edit) && <div className="flex gap-2"><input className="input min-w-0 flex-1" inputMode="numeric" aria-label="Мақсат сомасы" value={value} onChange={(e) => setValue(e.target.value)} /><button className="btn primary shrink-0" onClick={save}>{goal ? 'Сақтау' : 'Мақсат қою'}</button></div>}
      {goal && <div className="flex flex-col gap-1" data-capgoal>
        <p className="text-2xl font-bold tabular-nums">{fmt(goal.target)}</p>
        <span className="h-3 overflow-hidden rounded-full bg-line"><span className="block h-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, (net / goal.target) * 100))}%` }} /></span>
        <p>Орындалды: <b>{(Math.max(0, net / goal.target) * 100).toFixed(1)}%</b></p>
        <p>Қазір: <b>{fmt(net)}</b></p>
        <p>Қалды: <b>{fmt(left)}</b></p>
        {f && f.months > 0 && <p>{f.months} айдағы өсім: <b>{signed(f.growth)}</b> (айына {signed(f.pace)})</p>}
        {!left ? <p className="font-semibold text-ok">Мақсатқа жеттіңіз.</p>
          : f?.when ? <p>Осы қарқынмен: <b>{label(f.when)}</b> шамасында ({f.need} айдан кейін)</p>
          : <p className="muted">{!f || f.months < 3 ? 'Мерзімді болжау үшін кемінде 3 айлық тарих керек.' : f.pace <= 0 ? 'Капитал өспей тұр, сондықтан мерзімді болжау мүмкін емес.' : 'Осы қарқынмен 50 жылдан астам.'}</p>}
        <button className="self-start text-sm text-accent underline" onClick={() => { setValue(goal.target.toLocaleString('ru-RU')); setEdit(true); }}>Соманы өзгерту</button>
      </div>}
    </Card>
  );
}

export function Capital({ list, accounts, goAccounts }: { list: M[]; accounts: A[]; goAccounts: () => void }) {
  const today = useToday();
  const items = store.useList('asset') as Item[], values = store.useList('value') as Value[];
  const minus = !!store.useRec<'capgoal'>('capgoal:main')?.debts;
  const s = useMemo(() => snapshot(accounts, list, items, values, today, minus), [accounts, list, items, values, today, minus]);
  const manual = manualAt(values, today);
  const { points, from } = useMemo(() => { const h = history(accounts, list, items, values, today, minus), points = withManual(h.points, values, today); return { points, from: h.points.length ? h.from : points[0]?.month ?? '' }; }, [accounts, list, items, values, today, minus]);
  const [name, setName] = useState(''), [group, setGroup] = useState('property'), [value, setValue] = useState(''), [date, setDate] = useState(today);
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const n = number(value);
    if (!name.trim() || !value.trim() || !Number.isFinite(n) || n < 0 || !date || date > today) return;
    const id = store.newId('asset');
    store.put('asset', id, { name: name.trim(), group });
    store.put('value', store.newId('value'), { asset: id, date, value: n, at: Date.now() });
    setName(''); setValue('');
  };
  const prev = change(points, addMonths(today, -1).slice(0, 7)), ytd = change(points, `${+today.slice(0, 4) - 1}-12`);
  const year = change(points, addMonths(today, -12).slice(0, 7));
  const row = (title: string, c: ReturnType<typeof change>) => <p className="flex justify-between gap-3"><span className="text-mute">{title}</span><b className="whitespace-nowrap tabular-nums">{c ? `${signed(c.diff)}${c.pct === null ? '' : ` (${c.pct > 0 ? '+' : ''}${c.pct.toFixed(1)}%)`}` : '—'}</b></p>;
  return (
    <>
      <Card>
        <CapitalNumber title={minus && !manual ? 'Таза капитал' : 'Капитал'} auto={s.net} />
        {!manual && <>
          {minus && <p className="flex justify-between"><span>Активтер</span><b className="tabular-nums">{fmt(s.A)}</b></p>}
          {(minus || s.L > 0) && <p className="flex justify-between"><span>Қарыз{!minus && <span className="text-mute"> (азайтылмаған)</span>}</span><b className="tabular-nums">{fmt(s.L)}</b></p>}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={minus} onChange={(e) => store.patch('capgoal', 'capgoal:main', { debts: e.target.checked })} />Қарызды капиталдан азайту</label>
        </>}
        {!manual && s.missing.length > 0 && <div className="rounded-xl bg-soft p-3 text-sm"><p>Қалдығы енгізілмеген шот: <b>{s.missing.join(', ')}</b>. Ол есепке кірмеді, сондықтан сома толық емес.</p><button className="btn mt-2" onClick={goAccounts}>Қалдық енгізу</button></div>}
      </Card>
      <Goal points={points} net={manual ? manual.value : s.net} />
      <Card title="Өзгеріс">
        {row('Өткен аймен', prev)}{row('Жыл басынан', ytd)}{row('12 айда', year)}
        {points.length > 1 ? <div className="h-48 text-xs"><ResponsiveContainer><AreaChart data={points.slice(-24).map((p) => ({ name: `${p.month.slice(5)}.${p.month.slice(2, 4)}`, 'Капитал': p.net }))} margin={{ left: -6, right: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" stroke="var(--mute)" tickLine={false} /><YAxis stroke="var(--mute)" tickLine={false} tickFormatter={(v) => (Math.abs(v) >= 1e6 ? +(v / 1e6).toFixed(1) + 'м' : v / 1000 + 'к')} />
          <Tooltip formatter={(v: number) => fmt(v)} {...chartBox} /><Area dataKey="Капитал" stroke="var(--accent)" fill="var(--accent)" fillOpacity={0.15} isAnimationActive={false} />
        </AreaChart></ResponsiveContainer></div> : <p className="muted">{s.missing.length ? 'Тарих барлық шоттың қалдығы енгізілгенде шығады.' : 'Тарих әзірге жоқ.'}</p>}
        {from && <p className="muted text-xs">Тарих {label(from)} айынан. Өткен айлардағы шот қалдығы қазіргі қалдық пен операциялардан кері есептелген: бір операция жазылмай қалса, сома да өзгереді.</p>}
      </Card>
      <Card title="Активтер">{s.assets.length ? <Lines lines={s.assets} /> : <Empty>Актив жоқ.</Empty>}</Card>
      <Card title="Міндеттемелер">{s.debts.length ? <Lines lines={s.debts} /> : <Empty>Міндеттеме жоқ.</Empty>}</Card>
      {s.tracked.length > 0 && <Card title="Бақылаудағы кредиттер">
        <p className="flex justify-between gap-3" data-tracked><span>Қалған қарыз</span><b className="whitespace-nowrap tabular-nums">{fmt(s.tracked.reduce((n, x) => n + Math.round(x.value * 100), 0) / 100)}</b></p>
        <p className="muted text-xs">Бұл сома капиталдан азайтылмайды. Төлегенде төменнен сол кредиттің жаңа қалдығын жазыңыз, жабылса 0.</p>
      </Card>}
      <Card title="Мүлік пен кредит (қолмен)">
        {items.map((it) => <ItemRow key={it.id} item={it} values={values} />)}
        <form className="flex flex-col gap-2" onSubmit={add} data-assetform>
          <input className="input" aria-label="Атауы" placeholder="Атауы: пәтер, көлік, кредит…" value={name} onChange={(e) => setName(e.target.value)} />
          <select className="input" aria-label="Тобы" value={group} onChange={(e) => setGroup(e.target.value)}>{GROUPS.map(([v, l, d]) => <option key={v} value={v}>{v === 'tracked' ? '' : d ? 'Міндеттеме: ' : 'Актив: '}{l}</option>)}</select>
          <div className="grid grid-cols-2 gap-2"><input className="input min-w-0" inputMode="decimal" aria-label="Бағасы" placeholder="Бағасы, ₸" value={value} onChange={(e) => setValue(e.target.value)} /><input type="date" className="input min-w-0" aria-label="Баға күні" max={today} value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <button className="btn self-start">Қосу</button>
        </form>
        <p className="muted text-xs">Банктегі ақша мен депозитті мұнда жазбаңыз: олар «Шоттардан» өзі алынады. Күніне мүлік алынған не бағаланған күнді қойыңыз.</p>
      </Card>
    </>
  );
}
