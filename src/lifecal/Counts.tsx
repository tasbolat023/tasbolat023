// «Әлі қанша рет?»: өмірді күнмен емес, оқиғамен өлшеу. Сан тек өзіңіз жазған жиіліктен шығады.
import React, { useState } from 'react';
import { Pencil } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type LifeCount } from '../lib/types';
import { Card, DeleteButton } from '../components/ui';
import { PERS, okTimes, perOf, timesLeft } from './model';

const num = (n: number) => n.toLocaleString('ru-RU');
function Form({ item, order, left, onDone }: { item?: LifeCount & { id: string }; order: number; left: number; onDone: () => void }) {
  const [d, setD] = useState({ title: item?.title ?? '', n: String(item?.n ?? 1).replace('.', ','), per: perOf(item?.per ?? DEFAULTS.lifecount.per)[0] }), n = Number(d.n.trim().replace(',', '.')), ok = !!d.title.trim() && okTimes(n);
  return (
    <form className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-count-form onSubmit={(e) => { e.preventDefault(); if (!ok) return; store.put('lifecount', item?.id ?? store.newId('lifecount'), { title: d.title.trim(), n, per: d.per, order: item?.order ?? order }); onDone(); }}>
      <label className="lbl">Не істеймін?<input id="count-title" className="input" placeholder="Мысалы: кітап оқу" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></label>
      <div className="grid grid-cols-2 gap-2"><label className="lbl min-w-0">Қаншалықты жиі<select id="count-per" className="input" value={d.per} onChange={(e) => setD({ ...d, per: e.target.value })}>{PERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="lbl min-w-0">Неше рет<input id="count-n" className="input" inputMode="decimal" value={d.n} onChange={(e) => setD({ ...d, n: e.target.value })} /></label></div>
      <p className="text-sm" data-preview>{okTimes(n) ? <>Осылай жалғасса: <b>{num(timesLeft(n, d.per, left))} рет</b></> : '0-ден үлкен, 1000-нан аспайтын сан жазыңыз.'}</p>
      <div className="flex flex-wrap gap-2"><button className="btn primary" disabled={!ok}>Сақтау</button><button type="button" className="btn" onClick={onDone}>Бас тарту</button>{item && <DeleteButton confirm="Жою" onDelete={() => { store.remove(item.id); onDone(); }} />}</div>
    </form>
  );
}
export function Counts({ left, span }: { left: number; span: number }) {
  const all = store.useList('lifecount').sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)), [edit, setEdit] = useState(''), order = Math.max(0, ...all.map((i) => i.order)) + 1;
  return (
    <Card title="Әлі қанша рет?">
      {!all.length && !edit && <p className="muted">Сізге маңызды бір нәрсені және оны қаншалықты жиі істейтініңізді жазыңыз. {span} жасқа дейін неше рет болатыны есептеледі.</p>}
      {all.map((i) => edit === i.id ? <Form key={i.id} item={i} order={order} left={left} onDone={() => setEdit('')} /> : (
        <button key={i.id} type="button" data-count={i.title} className="flex min-h-[56px] items-center justify-between gap-3 rounded-xl bg-soft px-4 py-2 text-left" aria-label={`Өңдеу: ${i.title}`} onClick={() => setEdit(i.id)}>
          <span className="min-w-0"><b className="block [overflow-wrap:anywhere]">{i.title}</b><span className="flex items-center gap-1.5 text-sm text-mute">{perOf(i.per)[1]} {num(i.n)} рет<Pencil size={12} /></span></span>
          <span className="shrink-0 text-right"><b className="text-2xl tabular-nums text-ok">{num(timesLeft(i.n, i.per, left))}</b><span className="block text-xs text-mute">рет</span></span>
        </button>))}
      {edit === 'new' ? <Form order={order} left={left} onDone={() => setEdit('')} /> : <button className="btn self-start" onClick={() => setEdit('new')}>Қосу</button>}
      {all.length > 0 && <p className="text-xs text-mute">{span} жасқа дейінгі болжам. Жиірек істесеңіз, сан өседі.</p>}
    </Card>
  );
}
