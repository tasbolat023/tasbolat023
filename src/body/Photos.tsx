// Дене фотолары: уақыт бойынша галерея және екі күнді бірдей масштабта қатар салыстыру
import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { diffDays, longDate, shortDate } from '../lib/dates';
import { periodLabel, periodOf } from '../lib/period';
import { Card, DeleteButton, Drawer, Empty, Tabs } from '../components/ui';
import * as store from '../lib/store';
import { SIDES, byDate, datesBy, kg, presets, readFit, sideName, signed, type B, type Fit, type P, type Range } from './model';
import { saveFit, useHide, useSet } from './data';
import { Guard, Unlock } from './Guard';

export const HideButton = ({ hide, flip }: { hide: boolean; flip: () => void }) => <button className="icon-btn" aria-label={hide ? 'Фотоларды көрсету' : 'Фотоларды жасыру'} aria-pressed={hide} onClick={flip}>{hide ? <EyeOff size={18} /> : <Eye size={18} />}</button>;
export const Thumb = ({ p, hide, className = '' }: { p: P; hide: boolean; className?: string }) => <img src={p.thumb || p.data} alt={`${sideName(p.side)}, ${longDate(p.date)}`} loading="lazy" decoding="async" className={`aspect-[3/4] w-full object-cover ${hide ? 'blur-xl' : ''} ${className}`} />;
const UNITS: [Range, string][] = [['all', 'Барлығы'], ['w', 'Апта'], ['m', 'Ай'], ['q', 'Тоқсан'], ['y', 'Жыл']];

export function Photos({ all, photos, today, edit }: { all: B[]; photos: P[]; today: string; edit: (date: string) => void }) {
  const [unit, setUnit] = useState<Range>('all'), [side, setSide] = useState(''), [count, setCount] = useState(12), [open, setOpen] = useState(''), [hide, flip] = useHide(), list = photos.filter((p) => !side || p.side === side), days = byDate(list), shown = datesBy([...days.keys()], unit).reverse(), weight = new Map(all.map((b) => [b.date, b.weight])), cur = photos.find((p) => p.id === open);
  if (!photos.length) return <><Unlock /><Card title="Фотолар"><Empty>Әзірге фото жоқ. Өлшеу қосқанда алдынан, бүйірінен, артынан түсірсеңіз, осында күнімен жиналады.</Empty></Card><Guard /></>;
  return (
    <>
      <Unlock />
      <Compare photos={photos} all={all} today={today} hide={hide} flip={flip} />
      <Card title={`Галерея · ${photos.length} фото`}>
        <Tabs value={unit} onChange={(u) => { setUnit(u); setCount(12); }} items={UNITS} />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Жағы">{[['', 'Бәрі'], ...SIDES.filter(([k]) => photos.some((p) => p.side === k))].map(([k, l]) => <button key={k} aria-pressed={side === k} className={`min-h-[38px] rounded-full border px-3 text-sm ${side === k ? 'border-accent bg-accent text-white' : 'border-line bg-soft'}`} onClick={() => setSide(k)}>{l}</button>)}</div>
        {unit !== 'all' && <p className="text-xs text-mute">Әр кезеңнен соңғы түсірілген күн көрсетіледі.</p>}
        <div className="flex flex-col gap-4" data-gallery>{shown.slice(0, count).map((d) => <div key={d} className="flex flex-col gap-2" data-photo-day={d}><div className="flex items-center justify-between gap-3 text-sm"><span><b>{unit === 'all' ? longDate(d) : periodLabel(periodOf(unit, d))}</b>{unit !== 'all' && <span className="text-mute"> · {shortDate(d)}</span>}{!!weight.get(d) && <span className="text-mute"> · {kg(weight.get(d)!)} кг</span>}</span></div><div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">{days.get(d)!.map((p) => <button key={p.id} className="overflow-hidden rounded-xl bg-soft" data-body-photo={p.side} onClick={() => setOpen(p.id)}><Thumb p={p} hide={hide} /></button>)}</div></div>)}{!shown.length && <Empty>Бұл жағынан фото жоқ.</Empty>}</div>
        {shown.length > count && <button className="btn self-start" onClick={() => setCount(count + 12)}>Тағы көрсету ({shown.length - count})</button>}
      </Card>
      <Guard />
      {cur && <Drawer title={sideName(cur.side)} sub={`${longDate(cur.date)}${weight.get(cur.date) ? ` · ${kg(weight.get(cur.date)!)} кг` : ''}`} onClose={() => setOpen('')}><img src={cur.data} alt={`${sideName(cur.side)}, ${longDate(cur.date)}`} className="max-h-[68vh] w-full rounded-xl object-contain" data-full /><div className="flex flex-wrap gap-2"><button className="btn" onClick={() => { setOpen(''); edit(cur.date); }}>Осы күнді өзгерту</button><DeleteButton label="Фотоны жою" onDelete={() => { store.remove(cur.id); setOpen(''); }} /></div></Drawer>}
    </>
  );
}

function Compare({ photos, all, today, hide, flip }: { photos: P[]; all: B[]; today: string; hide: boolean; flip: () => void }) {
  const set = useSet(), days = byDate(photos), dates = [...days.keys()].sort(), ready = presets(dates, today), [a, setA] = useState(''), [b, setB] = useState(''), [side, setSide] = useState(''), [tune, setTune] = useState(false), weight = new Map(all.map((x) => [x.date, x.weight]));
  const A = days.has(a) ? a : dates[0], B_ = days.has(b) ? b : dates[dates.length - 1], both = SIDES.filter(([k]) => days.get(A)!.some((p) => p.side === k) && days.get(B_)!.some((p) => p.side === k)).map((x) => x[0]), use = both.includes(side) ? side : both[0], w1 = weight.get(A), w2 = weight.get(B_), gap = diffDays(A, B_);
  if (dates.length < 2) return <Card title="Бұрын және қазір" action={<HideButton hide={hide} flip={flip} />}><Empty>Салыстыру үшін кемі екі күннің фотосы керек.</Empty></Card>;
  const one = (d: string, label: string, pick: (v: string) => void) => { const p = use ? days.get(d)!.find((x) => x.side === use) : undefined; return <div className="flex min-w-0 flex-col gap-2" data-compare={d}><select className="input !px-2 text-sm" aria-label={label} value={d} onChange={(e) => pick(e.target.value)}>{[...dates].reverse().map((x) => <option key={x} value={x}>{longDate(x)}</option>)}</select><b className="text-center tabular-nums">{weight.get(d) ? `${kg(weight.get(d)!)} кг` : '—'}</b>{p ? <Frame p={p} fit={readFit(set.fields['fit:' + p.id])} hide={hide} tune={tune} /> : <div className="flex aspect-[3/4] items-center justify-center rounded-xl bg-soft p-3 text-center text-sm text-mute">Бұл жағынан фото жоқ</div>}</div>; };
  return (
    <Card title="Бұрын және қазір" action={<HideButton hide={hide} flip={flip} />}>
      {ready.length > 1 && <div className="flex flex-wrap items-center gap-1.5" data-presets><span className="w-full text-sm text-mute">Соңғы фотоны қай кезбен салыстырамыз?</span>{ready.map((x) => <button key={x.key} aria-pressed={A === x.a && B_ === x.b} className={`min-h-[38px] rounded-full border px-3 text-sm ${A === x.a && B_ === x.b ? 'border-accent bg-accent text-white' : 'border-line bg-soft'}`} onClick={() => { setA(x.a); setB(x.b); }}>{x.name}</button>)}</div>}
      {both.length > 1 && <div className="flex flex-wrap gap-1.5" role="group" aria-label="Салыстырылатын жағы">{both.map((k) => <button key={k} aria-pressed={use === k} className={`min-h-[38px] rounded-full border px-3 text-sm ${use === k ? 'border-accent bg-accent text-white' : 'border-line bg-soft'}`} onClick={() => setSide(k)}>{sideName(k)}</button>)}</div>}
      <div className="mx-auto grid w-full max-w-2xl grid-cols-2 gap-2">{one(A, 'Бұрынғы күн', setA)}{one(B_, 'Кейінгі күн', setB)}</div>
      <p className="text-center text-sm" data-compare-sum>{gap ? `${Math.abs(gap)} күн аралығы` : 'Бір күн таңдалған'}{w1 && w2 && gap ? <>{' · '}<b>{signed(w2 - w1)} кг</b></> : ''}</p>
      {!both.length && <p className="text-sm text-mute">Бұл екі күнде бір жағынан түсірілген фото жоқ. Басқа күнді таңдаңыз.</p>}
      {both.length > 0 && <button className="self-start text-sm font-semibold text-accent" aria-expanded={tune} onClick={() => setTune(!tune)}>{tune ? '▾ Масштаб дайын' : '▸ Масштабын теңестіру'}</button>}
      {tune && <p className="text-xs text-mute">Бас пен табан көк сызықтарға дәл келгенше жылжытыңыз. Бір рет теңестірсеңіз, сақталады. Фотоның өзі өзгермейді.</p>}
    </Card>
  );
}
function Frame({ p, fit, hide, tune }: { p: P; fit: Fit; hide: boolean; tune: boolean }) {
  const [v, setV] = useState<Fit | null>(null), f = v ?? fit, done = (x: Fit) => saveFit(p.id, `${x.z},${x.x},${x.y}`);
  const range = (k: keyof Fit, label: string, min: number, max: number, step: number) => <label className="flex items-center gap-2 text-xs text-mute"><span className="w-12 shrink-0">{label}</span><input type="range" className="min-w-0 flex-1" aria-label={`${longDate(p.date)}: ${label}`} min={min} max={max} step={step} value={f[k]} onChange={(e) => { const x = { ...f, [k]: Number(e.target.value) }; setV(x); done(x); }} /></label>;
  return <><div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-black"><img src={p.data} alt={`${sideName(p.side)}, ${longDate(p.date)}`} className={`h-full w-full object-contain ${hide ? 'blur-xl' : ''}`} style={{ transform: `translate(${f.x}%, ${f.y}%) scale(${f.z})` }} data-frame={`${f.z},${f.x},${f.y}`} />{tune && ['8%', '50%', '92%'].map((t) => <i key={t} className="absolute inset-x-0 h-px bg-accent" style={{ top: t }} />)}</div>
    {tune && <div className="flex flex-col gap-1">{range('z', 'Үлкейту', 0.5, 3, 0.02)}{range('y', 'Биіктік', -60, 60, 1)}{range('x', 'Енімен', -60, 60, 1)}{(f.z !== 1 || f.x !== 0 || f.y !== 0) && <button className="self-start text-xs font-semibold text-accent" onClick={() => { const x = { z: 1, x: 0, y: 0 }; setV(x); done(x); }}>Бастапқы күйі</button>}</div>}</>;
}
