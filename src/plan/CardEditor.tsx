import React, { useState } from 'react';
import { ExternalLink, Trash2 } from 'lucide-react';
import * as store from '../lib/store';
import type { SItem } from '../lib/types';
import { Bar, Drawer } from '../components/ui';
import { progressOf } from '../lib/stats';
import { AddForm } from '../trello/Board';
import { ASKS, ITYPES, PLACES, placesSeen, STATE, canParent, childrenOf, descendants, faceTitle, moveAsk, placeName, setParent, shown, sorted, type S } from './model';
import { add, all as readAll, apply } from './ops';

const Chips = ({ items, on, toggle, label }: { items: [string, string][]; on: string[]; toggle: (v: string) => void; label: string }) => (
  <div className="flex flex-col gap-1" role="group" aria-label={label}><span className="text-sm text-mute">{label}</span>
    <div className="flex flex-wrap gap-1.5">{items.map(([v, l]) => <button key={v} type="button" aria-pressed={on.includes(v)} onClick={() => toggle(v)} className={`min-h-[36px] rounded-full border px-3 text-sm ${on.includes(v) ? 'border-accent bg-accent text-white' : 'border-line bg-soft'}`}>{l}</button>)}</div>
  </div>
);
const names = (x: S) => `${faceTitle(x).slice(0, 70)} · ${x.places.map(placeName).join(', ') || 'Жылсыз'}`;

// Бір ғана редактор: доскадан да, картадан да осы ашылады
export function CardEditor({ id, onClose, onOpen, onRemove, show, areas }: { id: string; onClose: () => void; onOpen: (id: string) => void; onRemove: (ids: string[], title: string) => void; show: (view: 'board' | 'map', id: string) => void; areas: string[] }) {
  store.useVersion();
  const all = shown(store.useList('sitem') as S[]), rec = store.useRec<'sitem'>(id), goals = store.useList('goal'), tasks = store.useList('task'), mine = goals.filter((g) => g.aim === id), free = goals.filter((g) => g.level === 'year' && !g.aim).sort((a, b) => a.year - b.year || a.title.localeCompare(b.title)), [armed, setArmed] = useState(false), [linking, setLinking] = useState(false);
  if (!rec) return null;
  const x: S = { ...rec, id }, kids = childrenOf(all).get(id) ?? [], under = descendants(all, id);
  const set = (p: Partial<SItem>) => store.patch('sitem', id, p);
  const flip = (l: string[], v: string) => (l.includes(v) ? l.filter((y) => y !== v) : [...l, v]);
  // байланыс бір жағында ғана сақталады, бірақ екі карточкада да көрінеді
  const linked = all.filter((y) => y.id !== id && (x.links.includes(y.id) || y.links.includes(id)));
  const unlink = (y: S) => apply([[id, { links: x.links.filter((l) => l !== y.id) }], [y.id, { links: y.links.filter((l) => l !== id) }]]);
  const place = (v: string) => {
    const next = PLACES.map((p) => p[0]).filter((p) => p !== 'none' && (p === v ? !x.places.includes(v) : x.places.includes(p)));
    // бірге тұрған тармақтары да ілеседі
    apply([x, ...under.filter((c) => c.places.length === x.places.length && c.places.every((p) => x.places.includes(p)))].map((c) => [c.id, { places: next, dx: 0, dy: 0 }]));
  };
  const text = (k: 'desc' | 'result' | 'note', label: string, rows = 2) => <label className="lbl">{label}<textarea id={'si-' + k} className="input grow-area" rows={rows} value={x[k]} onChange={(e) => set({ [k]: e.target.value })} /></label>;
  const gone = (withKids: boolean) => { onRemove([id, ...(withKids ? under.map((c) => c.id) : [])], faceTitle(x)); onClose(); };
  return (
    <Drawer title="Карточка" sub={x.places.map(placeName).join(', ') || 'Жылсыз'} onClose={onClose}>
      <label className="lbl">Атауы<textarea id="si-title" className="input grow-area font-semibold" rows={2} value={x.title} onChange={(e) => set({ title: e.target.value })} /></label>
      <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => show('board', id)}>Доскада көрсету</button><button className="btn" onClick={() => show('map', id)}>Картада көрсету</button></div>
      <Chips label="Қай жерде тұр (бірнешеуін таңдауға болады)" items={placesSeen(all).filter((p) => p[0] !== 'none')} on={x.places} toggle={place} />
      <Chips label="Қай сұраққа жауап" items={ASKS} on={[x.ask]} toggle={(v) => apply(moveAsk(readAll(), id, x.ask === v ? 'none' : v))} />
      <div className="grid grid-cols-2 gap-2">
        <label className="lbl min-w-0">Күйі<select id="si-status" className="input" value={x.status} onChange={(e) => set({ status: e.target.value })}>{STATE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="lbl min-w-0">Мерзімі<input id="si-due" type="date" className="input min-w-0" value={x.due} onChange={(e) => set({ due: e.target.value })} /></label>
      </div>
      {text('desc', 'Сипаттамасы', 3)}
      <section className="flex flex-col gap-2" data-kids><b className="text-sm">Ішкі тармақтар ({kids.length})</b>
        {kids.map((k) => <button key={k.id} className="row justify-between bg-soft text-left text-sm" onClick={() => onOpen(k.id)}><span className="min-w-0 [overflow-wrap:anywhere]">{faceTitle(k)}</span><span className="shrink-0 text-xs text-mute">{k.places.map(placeName).join(', ')}</span></button>)}
        <AddForm multi label="Тармақ қосу" placeholder="Тармақ атауы" onAdd={(v) => add({ title: v, parentId: id, places: x.places, areas: x.areas, ask: x.ask })} />
      </section>
      <section className="flex flex-col gap-2" data-aims><b className="text-sm">Осыған қызмет ететін жылдық мақсаттар ({mine.length})</b>
        {mine.map((g) => { const pr = progressOf(g, goals, tasks); return <div key={g.id} className="flex flex-col gap-1 rounded-lg bg-soft p-2 text-sm"><div className="flex justify-between gap-2"><button className="min-w-0 text-left [overflow-wrap:anywhere]" onClick={() => { location.hash = '#/goals/' + g.id; }}>{g.title}</button><b className="tabular-nums">{pr}%</b></div><Bar pct={pr} label={g.title} /><button className="self-start text-xs text-mute underline" aria-label={`Мақсат байланысын алу: ${g.title}`} onClick={() => store.patch('goal', g.id, { aim: '' })}>алып тастау</button></div>; })}
        {free.length > 0 && <select className="input" aria-label="Жылдық мақсатты байланыстыру" value="" onChange={(e) => e.target.value && store.patch('goal', e.target.value, { aim: id })}><option value="">Жылдық мақсатты байланыстыру…</option>{free.map((g) => <option key={g.id} value={g.id}>{g.year} · {g.title.slice(0, 80)}</option>)}</select>}
      </section>
      <section className="flex flex-col gap-2" data-links><b className="text-sm">Байланысқан мақсаттар ({linked.length})</b>
        {linked.map((y) => <div key={y.id} className="row justify-between bg-soft text-sm"><button className="min-w-0 text-left [overflow-wrap:anywhere]" onClick={() => onOpen(y.id)}>{names(y)}</button><button className="shrink-0 text-xs text-mute underline" aria-label={`Байланысты алып тастау: ${faceTitle(y)}`} onClick={() => unlink(y)}>алып тастау</button></div>)}
        {!linking ? <button className="btn self-start" onClick={() => setLinking(true)}>Байланыс қосу</button>
          : <select className="input" aria-label="Байланысатын карточка" value="" onChange={(e) => { if (e.target.value) set({ links: [...new Set([...x.links, e.target.value])] }); setLinking(false); }}><option value="">Карточканы таңдаңыз</option>{sorted(all).filter((y) => y.id !== id && !linked.includes(y)).map((y) => <option key={y.id} value={y.id}>{names(y)}</option>)}</select>}
      </section>
      <details className="flex flex-col gap-3" open={!!(x.areas.length || x.result || x.note || x.type || x.parentId)}><summary className="cursor-pointer font-semibold text-accent">Қосымша мәлімет</summary>
        <div className="mt-3 flex flex-col gap-3">
          <Chips label="Стратегиялық бағыты" items={[...new Set([...areas, ...x.areas])].map((a) => [a, a])} on={x.areas} toggle={(v) => set({ areas: flip(x.areas, v) })} />
          <label className="lbl">Түрі<select className="input" value={x.type} onChange={(e) => set({ type: e.target.value })}>{ITYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="lbl">Негізгі карточкасы<select id="si-parent" className="input" value={x.parentId ?? ''} onChange={(e) => apply(setParent(readAll(), id, e.target.value || null))}><option value="">Жоқ (өзі негізгі)</option>{sorted(all).filter((y) => canParent(all, id, y.id)).map((y) => <option key={y.id} value={y.id}>{names(y)}</option>)}</select></label>
          {text('result', 'Нақты нәтиже')}{text('note', 'Қосымша жазбалар')}
        </div>
      </details>
      {/^https:\/\//.test(x.source) && <a className="btn self-start" href={x.source} target="_blank" rel="noreferrer"><ExternalLink size={15} />Trello-дағы түпнұсқасы</a>}
      {!armed ? <button className="btn danger self-start" onClick={() => setArmed(true)}><Trash2 size={15} />Карточканы жою</button> : (
        <div className="flex flex-col gap-2 rounded-xl bg-soft p-3" role="alertdialog" aria-label="Жоюды растау">
          <p>Карточка доскадан да, картадан да өшеді. Кейін қайтаруға болады.</p>
          <div className="flex flex-wrap gap-2"><button className="btn danger" onClick={() => gone(false)}>{under.length ? 'Тек осыны жою' : 'Иә, жою'}</button>{under.length > 0 && <button className="btn danger" onClick={() => gone(true)}>Тармақтарымен жою ({under.length + 1})</button>}<button className="btn" onClick={() => setArmed(false)}>Бас тарту</button></div>
        </div>
      )}
    </Drawer>
  );
}
