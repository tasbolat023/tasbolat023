// Подход пен бағыт: әр басу бірден сақталады, жалпысы үстінде тұрады
import React, { useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import * as store from '../lib/store';
import { shortDate } from '../lib/dates';
import { baseOf, clean, show, unitOf } from '../lib/amount';
import { SKILL, byPart, partKind, partsTotal, readParts, skillName, writeParts, type Part } from '../lib/parts';
import { linked, syncMark } from '../lib/link';
import { isTurnik } from '../lib/pullup';
import { useToday } from '../components/ui';
import type { Item } from './Amount';

const markId = (h: string, d: string) => `mark:${h}:${d}`;
export const saveParts = (habit: string, date: string, p: Part[]) => { store.put('mark', markId(habit, date), { habit, date, status: 'done', amount: partsTotal(p), parts: writeParts(p) }); syncMark(markId(habit, date)); };
export const partsOn = (habit: string, date: string) => { const m = store.get<'mark'>(markId(habit, date)); return m?.status === 'done' ? readParts(m.parts) : []; };
const chip = (on: boolean) => `min-h-[40px] min-w-[44px] rounded-lg px-3 text-sm font-semibold tabular-nums disabled:opacity-40 ${on ? 'bg-ok text-white' : 'border border-line bg-card'}`;

export function PartsPick({ item, date, onDone, onType }: { item: Item; date: string; onDone?: () => void; onType?: () => void }) {
  const kind = partKind(item), en = kind === 'en', bar = kind === 'bar', unit = unitOf(item), today = useToday(), rec = store.useRec<'mark'>(markId(item.id, date)), all = store.useList('mark'), goals = store.useList('goal'), tasks = linked(markId(item.id, date));
  const parts = rec?.status === 'done' ? readParts(rec.parts) : [], plain = !parts.length ? clean(rec?.amount) : 0, total = parts.length ? partsTotal(parts) : plain, sums = byPart(parts);
  const past = all.filter((m) => m.habit === item.id && m.parts).sort((a, b) => b.date.localeCompare(a.date)).flatMap((m) => readParts(m.parts).reverse());
  const [band, setBand] = useState<string | null>(() => past[0]?.k ?? null), [sel, setSel] = useState(() => (en ? parts[parts.length - 1]?.k ?? '' : '')), [own, setOwn] = useState<string | null>(null);
  const put = (p: Part[]) => { onType?.(); saveParts(item.id, date, p); };
  const nums = [...new Set([...past.slice(0, 20).map((x) => x.n), ...(en ? [10, 15, 5, 20, 30, 60] : bar ? [5, 10, 3, 8, 15] : [10, 15, 20, 5, 30])])].slice(0, 6).sort((a, b) => a - b);
  // ағылшын: бағыт таңдалса, жазылып тұрған минут соған беріледі; сан басылса, таңдалған бағыттың минуты өзгереді
  const skill = (k: string) => { setSel(k); setOwn(null); if (!parts.some((x) => x.k === k)) put([...parts, { k, n: plain || baseOf(item) || 10 }]); else onType?.(); };
  const num = (n: number) => { setOwn(null); if (!en) return put([...parts, { k: bar ? band ?? '' : '', n }]); if (sel && parts.some((x) => x.k === sel)) return put(parts.map((x) => (x.k === sel ? { ...x, n } : x))); onType?.(); store.put('mark', markId(item.id, date), { habit: item.id, date, status: 'done', amount: n }); };
  const edit = (i: number, x: Partial<Part>) => put(parts.map((y, j) => (j === i ? { ...y, ...x } : y)));
  const off = bar && band === null, cur = en ? parts.find((x) => x.k === sel)?.n ?? plain : 0;
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-soft p-3" data-amount={date} data-parts={kind}>
      <div className="flex items-baseline justify-between gap-3"><span className="text-sm text-mute">{date === today ? 'Бүгін' : shortDate(date)} барлығы</span><b className="text-xl tabular-nums" data-total>{total ? `${show(total)} ${unit}` : '—'}</b></div>
      {parts.length > 0 && !en && <p className="text-sm text-mute" data-sum>{parts.length} подход{bar && `${sums.has('') ? ` · резинкасыз ${show(sums.get('')!.n)}` : ''}${sums.has('r') ? ` · резинкамен ${show(sums.get('r')!.n)}` : ''}`}</p>}
      {plain > 0 && <p className="text-xs text-mute">{en ? 'Бағытын таңдасаңыз, осы минут соған жазылады.' : 'Подходы жазылмаған. Төменнен қоссаңыз, осы санның орнына подходтар есептеледі.'}</p>}
      {en && <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="group" aria-label="Бағыт">{SKILL.map(([k, l, kz]) => { const x = sums.get(k), on = sel === k && !!x; return <button key={k} type="button" data-skill={k} aria-pressed={on} className={`min-h-[48px] rounded-lg px-2 py-1 text-left text-sm font-semibold ${on ? 'bg-accent text-white' : x ? 'border border-ok bg-card' : 'border border-line bg-card'}`} onClick={() => skill(k)}><span className="flex justify-between gap-1"><span>{l}</span>{x && <span className="tabular-nums">{show(x.n)}</span>}</span><span className={`block text-xs font-normal ${on ? '' : 'text-mute'}`}>{kz}</span></button>; })}</div>}
      {bar && <div className="grid grid-cols-2 gap-1 rounded-xl bg-line p-1" role="group" aria-label="Турник түрі">{[['', 'Резинкасыз'], ['r', 'Резинкамен']].map(([k, l]) => <button key={k} type="button" aria-pressed={band === k} className={`min-h-[40px] rounded-lg text-sm font-semibold ${band === k ? 'bg-card text-accent' : 'text-mute'}`} onClick={() => { setBand(k); onType?.(); }}>{l}</button>)}</div>}
      {!en && parts.length > 0 && <div className="flex flex-col gap-1.5">{parts.map((x, i) => <div key={i} className="flex items-center gap-2 text-sm" data-set={i + 1}><span className="min-w-0 flex-1">{i + 1}-подход{bar && <button type="button" className="block text-left text-xs font-semibold text-accent" aria-label={`${i + 1}-подход түрін ауыстыру`} onClick={() => edit(i, { k: x.k === 'r' ? '' : 'r' })}>{x.k === 'r' ? 'резинкамен' : 'резинкасыз'}</button>}</span>
        <button type="button" className="btn !min-h-[40px] !px-3" aria-label={`${i + 1}-подход: азайту`} disabled={x.n <= 1} onClick={() => edit(i, { n: x.n - 1 })}><Minus size={14} /></button><b className="w-9 text-center tabular-nums">{show(x.n)}</b><button type="button" className="btn !min-h-[40px] !px-3" aria-label={`${i + 1}-подход: көбейту`} onClick={() => edit(i, { n: x.n + 1 })}><Plus size={14} /></button>
        <button type="button" className="btn !min-h-[40px] !px-3 text-bad" aria-label={`${i + 1}-подходты өшіру`} onClick={() => put(parts.filter((_, j) => j !== i))}><X size={14} /></button></div>)}</div>}
      <div className="flex flex-col gap-1.5"><span className="text-xs text-mute">{en ? (sel && sums.has(sel) ? `${skillName(sel)}: неше минут?` : 'Неше минут?') : off ? 'Алдымен түрін таңдаңыз' : `${parts.length + 1}-подход: неше рет?`}</span>
        <div className="flex flex-wrap gap-1.5">{nums.map((n) => <button key={n} type="button" data-num={n} disabled={off} aria-pressed={en && n === cur} className={chip(en && n === cur)} onClick={() => num(n)}>{en ? show(n) : `+ ${show(n)}`}</button>)}{own === null && <button type="button" disabled={off} className="min-h-[40px] rounded-lg border border-line bg-card px-3 text-sm font-semibold text-accent disabled:opacity-40" onClick={() => { setOwn(''); onType?.(); }}>басқа</button>}</div>
        {own !== null && <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = clean(own); if (n) num(n); }}><input autoFocus className="input min-w-0 flex-1" inputMode="decimal" aria-label={`Саны, ${unit}`} placeholder={`қанша ${unit}`} value={own} onChange={(e) => setOwn(e.target.value)} /><button className="btn primary shrink-0" disabled={!clean(own)}>Сақтау</button></form>}</div>
      {(tasks.length > 0 || (bar && parts.length > 0 && goals.some(isTurnik))) && <p className="text-xs text-mute" data-linked>Мақсатқа өтті: {[...(bar && goals.some(isTurnik) ? [`Турник 2027${sums.has('') ? `, резинкасыз ең көбі ${show(sums.get('')!.best)}` : ', резинкамен (таза санға кірмейді)'}`] : []), ...tasks.map((t) => `${t.title}${t.done ? ' ✓' : ` (${show(t.spent ?? 0)}/${t.minutes})`}`)].join('; ')}</p>}
      <div className="flex flex-wrap items-center gap-2">{onDone && <button type="button" className="btn primary" onClick={onDone}>Дайын</button>}{en && sel && sums.has(sel) && <button type="button" className="btn text-bad" onClick={() => { const p = parts.filter((x) => x.k !== sel); put(p); setSel(p[p.length - 1]?.k ?? ''); }}>{skillName(sel)} өшіру</button>}</div>
    </div>
  );
}

// әдеттің іші: таңдалған кезең неден құралды
export function PartsPeriod({ item, from, to }: { item: Item; from: string; to: string }) {
  const kind = partKind(item), list = store.useList('mark').filter((m) => m.habit === item.id && m.status === 'done' && m.date >= from && m.date <= to).flatMap((m) => readParts(m.parts)), unit = unitOf(item);
  if (!kind || !list.length) return null;
  const rows = [...byPart(list)].sort((a, b) => b[1].n - a[1].n), most = rows[0][1].n;
  return <div className="flex flex-col gap-2 border-t border-line pt-3" data-parts-period>{rows.map(([k, x]) => <div key={k} className="flex flex-col gap-1 text-sm"><span className="flex justify-between gap-3"><span>{kind === 'en' ? skillName(k) : kind === 'bar' ? (k === 'r' ? 'Резинкамен' : 'Резинкасыз') : 'Подходпен'}</span><span className="tabular-nums"><b>{show(x.n)} {unit}</b>{kind !== 'en' && <span className="text-mute"> · {x.count} подход · ең көбі {show(x.best)}</span>}</span></span><span className="h-1.5 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-accent" style={{ width: `${(x.n / most) * 100}%` }} /></span></div>)}</div>;
}
