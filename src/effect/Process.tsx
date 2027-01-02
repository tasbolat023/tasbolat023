// Процестер: алдымен қазіргі күйі өлшенеді, сосын бір өзгеріс енгізіледі, сосын қайта өлшенеді
import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import * as store from '../lib/store';
import { shortDate } from '../lib/dates';
import { Card, DeleteButton, Drawer, Empty, Field, useToday } from '../components/ui';
import { dec, effectOf, hm, pct, phases } from './model';
import { addChange, dropChange, measure, newProc, type P } from './data';
import { Minutes, Scale } from './Form';

const IDEAS = ['Таңғы дайындық', 'Жұмысқа жиналу', 'Ағылшын оқу', 'Жаттығу', 'Кешкі рефлексия', 'Қаржымен жұмыс'];
export function Effect({ p }: { p: P }) {
  const e = effectOf(p);
  if (!e.ready) return <span className="text-sm text-mute">{e.need}</span>;
  return <span className="text-sm" data-effect={Math.round(e.save)}><b className={`tabular-nums ${e.save > 0 ? 'text-ok' : e.save < 0 ? 'text-bad' : ''}`}>{hm(e.was)} → {hm(e.now)}</b> · уақыт үнемі {pct(e.save)}{e.q === null ? '' : e.q <= -0.5 ? '. Бірақ сапасы төмендеді' : e.q >= 0.5 ? '. Сапасы да өсті' : '. Сапасы сол қалпы'}</span>;
}
export function Processes({ open = '', go }: { open?: string; go: (p: string) => void }) {
  const all = store.useList('proc').sort((a, b) => Number(a.archived) - Number(b.archived) || b.created - a.created), [title, setTitle] = useState(''), names = new Set(all.map((p) => p.title.toLowerCase()));
  const add = (t: string) => { if (t.trim()) { go('effect/proc/' + newProc(t)); setTitle(''); } };
  return <>
    <Card title="Процесс қосу">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(title); }}><input id="proc-new" aria-label="Процесс атауы" className="input min-w-0 flex-1" placeholder="Қай процесті жеңілдеткім келеді?" value={title} onChange={(e) => setTitle(e.target.value)} /><button className="btn primary shrink-0" disabled={!title.trim()}><Plus size={16} />Қосу</button></form>
      <div className="flex flex-wrap gap-1.5">{IDEAS.filter((x) => !names.has(x.toLowerCase())).map((x) => <button key={x} className="chip min-h-[36px]" onClick={() => add(x)}>{x}</button>)}</div>
    </Card>
    {!all.length && <Empty>Бір процестен бастаңыз: 3 рет уақытын жазыңыз, бір нәрсені өзгертіңіз, тағы 3 рет жазыңыз. Айырмасы осында шығады.</Empty>}
    {all.map((p) => <button key={p.id} className={`card !gap-1 text-left ${p.archived ? 'opacity-60' : ''}`} data-proc={p.title} onClick={() => go('effect/proc/' + p.id)}><b className="[overflow-wrap:anywhere]">{p.title}{p.archived && ' (архив)'}</b><Effect p={p} /></button>)}
    {open && store.get<'proc'>(open) && <ProcDrawer key={open} id={open} onClose={() => go('effect/proc')} />}
  </>;
}
function ProcDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const p = store.useRec<'proc'>(id), today = useToday(), [date, setDate] = useState(today), [what, setWhat] = useState(''), [at, setAt] = useState(today), [armed, arm] = useState('');
  if (!p) return null;
  const set = (x: Partial<P>) => store.patch('proc', id, x), log = [...new Set([...Object.keys(p.mins), ...Object.keys(p.qual)])].sort().reverse(), day = date && date <= today ? date : today;
  return <Drawer title={p.title || 'Процесс'} sub={<Effect p={{ ...p, id }} />} onClose={onClose}>
    <div className="flex flex-col gap-3 rounded-xl bg-soft p-3" data-measure>
      <label className="lbl">Өлшем күні<input id="proc-date" type="date" max={today} className="input" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <Minutes id="proc-mins" label="Қанша уақыт алды?" value={p.mins[day] ?? 0} onChange={(n) => measure(id, day, n, p.qual[day] ?? null)} />
      <Scale label="Сапасы" hint="1 нашар, 5 өте жақсы" value={p.qual[day] ?? null} onChange={(v) => measure(id, day, p.mins[day] ?? 0, v)} />
    </div>
    <h3 className="font-semibold">Кезеңдер</h3>
    {phases(p).map((x) => <div key={x.from || 'base'} className="flex items-start justify-between gap-3 border-t border-line pt-2 first:border-0" data-phase={x.from || 'base'}><span className="min-w-0 text-sm [overflow-wrap:anywhere]">{x.what}<span className="block text-xs text-mute">{x.from && shortDate(x.from) + ' бастап · '}{x.n} өлшем{x.q !== null && ` · сапасы ${dec(x.q)}/5`}</span></span><span className="flex shrink-0 flex-col items-end"><b className="tabular-nums">{x.mins === null ? '—' : hm(x.mins)}</b>{x.from && <button className={`text-xs font-semibold ${armed === x.from ? 'text-bad' : 'text-mute'}`} onClick={() => (armed === x.from ? dropChange(id, x.from) : arm(x.from))}>{armed === x.from ? 'Растау: өзгерісті алу' : 'Алу'}</button>}</span></div>)}
    <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); addChange(id, at <= today ? at : today, what); setWhat(''); }}>
      <Field id="proc-what" label="Енгізілген өзгеріс" rows={1} value={what} onChange={setWhat} />
      <div className="flex flex-wrap gap-2"><input type="date" aria-label="Өзгеріс күні" max={today} className="input !w-auto" value={at} onChange={(e) => e.target.value && setAt(e.target.value)} /><button className="btn" disabled={!what.trim()}>Өзгерісті бастау</button></div>
      <p className="text-xs text-mute">Осы күннен бастап жазылған өлшемдер жаңа кезеңге кіреді. Бұрынғылары сақталады.</p>
    </form>
    <h3 className="font-semibold">Сипаттамасы</h3>
    <label className="lbl">Атауы<input id="proc-title" className="input" value={p.title} onChange={(e) => set({ title: e.target.value })} /></label>
    {([['now', 'Қазір қалай орындалады?'], ['hard', 'Қандай қиындық бар?'], ['idea', 'Нені өзгертуге болады?'], ['expect', 'Қандай нәтиже күтемін?']] as const).map(([k, l]) => <Field key={k} id={'proc-' + k} label={l} rows={1} value={p[k]} onChange={(v) => set({ [k]: v })} />)}
    {log.length > 0 && <details><summary className="cursor-pointer text-sm font-semibold text-accent">Барлық өлшем ({log.length})</summary>{log.map((d) => <button key={d} className="row w-full justify-between" onClick={() => setDate(d)}><span>{shortDate(d)}</span><span className="tabular-nums text-mute">{p.mins[d] ? hm(p.mins[d]) : '—'}{p.qual[d] ? ` · ${p.qual[d]}/5` : ''}</span></button>)}</details>}
    <div className="flex flex-wrap gap-2"><button className="btn primary" onClick={onClose}>Дайын</button><button className="btn" onClick={() => set({ archived: !p.archived })}>{p.archived ? 'Архивтен қайтару' : 'Архивке'}</button><DeleteButton onDelete={() => { store.remove(id); onClose(); }} /></div>
  </Drawer>;
}
