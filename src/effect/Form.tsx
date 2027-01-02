// Әрекетті бағалау. Жылдам режимде үш нәрсе: уақыты, маңызы, сапасы. Қалғаны «Толығырақ» ішінде.
import React, { useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import * as store from '../lib/store';
import type { Eff, Task } from '../lib/types';
import { shortDate } from '../lib/dates';
import { fmt } from '../lib/money';
import { DeleteButton, Drawer, Field } from '../components/ui';
import { AUTO, CATS, CLS, EASY, catName, classify, dec, hm, isImportant, readEff, weightOf, type A, type Cls } from './model';
import { cleanMins, patchEff, saveDraft, saveSet, setAutoWeight, setMain, setMins, useActs, useSet } from './data';

export const TONE: Record<Cls, string> = { high: 'bg-ok-soft text-ok', mid: 'bg-accent-soft text-accent', low: 'bg-soft text-warn', none: 'bg-soft text-bad' };
export function Scale({ label, hint, value, onChange }: { label: string; hint: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div className="flex flex-col gap-1.5" role="group" aria-label={label}>
      <span className="text-sm font-semibold">{label} <span className="font-normal text-mute">{hint}</span></span>
      <div className="grid grid-cols-5 gap-1.5">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={`${label}: ${n}`} aria-pressed={value === n} onClick={() => onChange(value === n ? null : n)} className={`min-h-[40px] rounded-lg text-sm font-semibold tabular-nums ${value === n ? 'bg-accent text-white' : 'bg-soft'}`}>{n}</button>)}</div>
    </div>
  );
}
export function Minutes({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <div className="flex flex-wrap items-center gap-1.5"><input id={id} type="number" inputMode="numeric" min={0} max={1440} className="input !w-24" placeholder="мин" value={value || ''} onChange={(e) => onChange(cleanMins(e.target.value))} />
        {[15, 30, 60].map((n) => <button key={n} type="button" className="btn" aria-label={`${label}: +${n}`} onClick={() => onChange(cleanMins(value + n))}>+{n}</button>)}</div>
    </div>
  );
}
const Pick = ({ label, value, items, onChange }: { label: string; value: string; items: [string, string][]; onChange: (v: string) => void }) => (
  <div className="flex flex-col gap-1.5" role="group" aria-label={label}><span className="text-sm font-semibold">{label}</span><div className="flex flex-wrap gap-1.5">{items.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(value === k ? '' : k)} className={`min-h-[36px] rounded-full border px-3 text-sm font-semibold ${value === k ? 'border-accent bg-accent-soft text-accent' : 'border-line text-mute'}`}>{l}</button>)}</div></div>
);
const WEIGHT = ['Маңызы', '1 ұсақ, 5 өте маңызды'] as const, QUALITY = ['Нәтиже сапасы', '1 нәтиже жоқ, 5 өте жақсы'] as const;

export function ActForm({ id = '', date, onClose, onSaved }: { id?: string; date: string; onClose: () => void; onSaved?: () => void }) {
  const acts = useActs(), goals = store.useList('goal'), money = store.useList('money'), { full } = useSet(), a = acts.find((x) => x.id === id), raw = store.rawRecord(id)?.data as Task | undefined;
  const [d, setD] = useState(() => ({ title: a?.title ?? '', date: a?.date ?? date, planned: a ? a.src === 'task' : true, done: a ? a.done : true, plan: a?.plan ?? 0, mins: a?.mins ?? 0, goalId: a?.goalId ?? null, eff: (raw?.eff ?? {}) as Eff }));
  const [more, setMore] = useState(full), [err, setErr] = useState('');
  const e = readEff(d.eff), set = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p })), eff = (p: Partial<Record<keyof Eff, unknown>>) => setD((x) => ({ ...x, eff: { ...x.eff, ...p } as Eff }));
  const w = weightOf(e.w, raw?.priority, e.main), goalText = d.goalId ? goals.find((g) => g.id === d.goalId) : undefined;
  const taken = new Set(acts.filter((x) => x.id !== id).flatMap((x) => x.pay)), ops = money.filter((m) => m.type === 'expense' && (e.pay.includes(m.id) || (m.date === d.date && !taken.has(m.id))));
  const save = (ev: React.FormEvent) => { ev.preventDefault(); if (!d.title.trim()) { setErr('Не істегеніңізді жазыңыз.'); return; } saveDraft(id, d); onSaved?.(); onClose(); };
  const flip = () => { setMore(!more); saveSet({ full: !more }); };
  return (
    <Drawer title={id ? 'Әрекетті бағалау' : 'Жаңа әрекет'} sub={shortDate(d.date)} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={save} data-actform>
        {!id && <div className="grid grid-cols-2 gap-1.5">{([[true, 'Жоспарда болған'], [false, 'Жоспардан тыс']] as const).map(([v, l]) => <button key={l} type="button" aria-pressed={d.planned === v} onClick={() => set({ planned: v, ...(!v && { done: true }) })} className={`min-h-[42px] rounded-lg text-sm font-semibold ${d.planned === v ? 'bg-accent text-white' : 'bg-soft'}`}>{l}</button>)}</div>}
        <label className="lbl">Не істедім?<input id="act-title" className="input" value={d.title} onChange={(x) => { set({ title: x.target.value }); setErr(''); }} /></label>
        {err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}
        {d.planned && <label className="flex min-h-[36px] items-center gap-2"><input id="act-done" type="checkbox" className="h-5 w-5" checked={d.done} onChange={(x) => set({ done: x.target.checked })} />Орындалды</label>}
        <Minutes id="act-mins" label="Нақты уақыт" value={d.mins} onChange={(mins) => set({ mins })} />
        {d.planned && (more || d.plan > 0 || !id) && <Minutes id="act-plan" label="Жоспарланған уақыт" value={d.plan} onChange={(plan) => set({ plan })} />}
        <Scale label={WEIGHT[0]} hint={e.w === null && w !== null ? `${w}: ${raw?.priority ? 'істің маңыздылық белгісінен' : 'күннің басты ісі'}` : WEIGHT[1]} value={w} onChange={(v) => eff({ w: v ?? undefined })} />
        <Scale label={QUALITY[0]} hint={QUALITY[1]} value={e.q} onChange={(v) => eff({ q: v ?? undefined })} />
        <button type="button" className="self-start text-sm font-semibold text-accent" aria-expanded={more} data-full onClick={flip}>{more ? '▾ Жылдам режим' : '▸ Толық режим: санат, мақсат, күш, шығын'}</button>
        {more && <>
          <Scale label="Мақсатқа жақындатуы" hint="1 мүлде, 5 қатты" value={e.n} onChange={(v) => eff({ n: v ?? undefined })} />
          <Field id="act-result" label="Қандай нәтиже алдым?" value={e.result} onChange={(result) => eff({ result })} />
          <label className="lbl">Санаты<select id="act-cat" className="input" value={e.cat} onChange={(x) => eff({ cat: x.target.value })}><option value="">{a?.cat && !e.cat ? `${catName(a.cat)} (мақсатынан)` : 'Таңдалмаған'}</option>{CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="lbl">Мақсаты<select id="act-goal" className="input" value={d.goalId ?? ''} onChange={(x) => set({ goalId: x.target.value || null })}><option value="">Мақсатсыз</option>{d.goalId && !goalText && <option value={d.goalId}>Басқа бөлімге байланған</option>}{goals.filter((g) => g.id === d.goalId || (g.status !== 'done' && g.year === +d.date.slice(0, 4) && g.level !== 'day')).sort((x, y) => ['week', 'month', 'quarter', 'year'].indexOf(x.level) - ['week', 'month', 'quarter', 'year'].indexOf(y.level) || x.title.localeCompare(y.title)).map((g) => <option key={g.id} value={g.id}>{{ year: 'Жыл', quarter: 'Тоқсан', month: 'Ай', week: 'Апта', day: 'Күн' }[g.level]}: {g.title}</option>)}</select></label>
          <Scale label="Кеткен күш" hint="1 жеңіл, 5 қатты шаршатты" value={e.e} onChange={(v) => eff({ e: v ?? undefined })} />
          <Pick label="Осындай нәтижеге оңайырақ жетуге бола ма?" value={e.easy} items={EASY} onChange={(easy) => eff({ easy })} />
          {ops.length > 0 && <div className="flex flex-col gap-1" role="group" aria-label="Шығындар"><span className="text-sm font-semibold">Осы іске кеткен шығын <span className="font-normal text-mute">Қаржыдағы сол күннің жазбалары</span></span>{ops.map((m) => <label key={m.id} className="row min-h-[36px]"><input type="checkbox" className="h-5 w-5 shrink-0" checked={e.pay.includes(m.id)} onChange={(x) => eff({ pay: x.target.checked ? [...e.pay, m.id] : e.pay.filter((p) => p !== m.id) })} /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{m.category || m.note || 'Санатсыз'}</span><b className="tabular-nums">{fmt(m.amount)}</b></label>)}</div>}
        </>}
        <div className="flex gap-2"><button className="btn primary min-h-[44px] flex-1 justify-center">Сақтау</button>{id && <DeleteButton confirm={d.planned ? 'Іс толық өшеді' : undefined} onDelete={() => { store.remove(id); onClose(); }} />}</div>
      </form>
    </Drawer>
  );
}
export function AutoForm({ a, onClose }: { a: A; onClose: () => void }) {
  return <Drawer title={a.title} sub={`${shortDate(a.date)} · ${hm(a.mins ?? 0)}`} onClose={onClose}>
    <p className="muted">Бұл уақыт {a.from in AUTO ? 'басқа бөлімнен' : 'әдеттен'} өзі келді, қайта жазудың керегі жоқ. Маңызын бір рет қойсаңыз, осы түрдің бәріне қолданылады.</p>
    <Scale label={WEIGHT[0]} hint={WEIGHT[1]} value={a.w} onChange={(v) => setAutoWeight(a.from, v)} />
    <button className="btn primary justify-center" onClick={onClose}>Дайын</button>
  </Drawer>;
}

export function ActRow({ a, open, day }: { a: A; open: () => void; day?: boolean }) {
  const c = classify(a), miss = a.src === 'auto' ? a.w === null && 'маңызы' : [a.mins === null && 'уақыты', a.w === null && 'маңызы', a.value === null && 'сапасы'].filter(Boolean).join(', ');
  return (
    <button className="row min-h-[48px] w-full bg-soft" data-act={a.title} onClick={open}>
      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${a.done ? 'bg-ok text-white' : 'border border-line'}`}>{a.done && <Check size={13} />}</span>
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{a.title}<span className="block text-xs text-mute">{[!day && shortDate(a.date), a.src === 'act' && !a.quick && 'жоспардан тыс', a.src === 'auto' && 'өзі келді', a.cat && catName(a.cat), a.mins !== null && hm(a.mins), a.plan !== null && `жоспар ${hm(a.plan)}`, isImportant(a.w) && 'маңызды'].filter(Boolean).join(' · ')}</span>{miss && <span className="block text-xs font-semibold text-warn">Жазылмаған: {miss}</span>}</span>
      {c && <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[c.cls]}`}>{dec(a.value!)}</span>}
      <ChevronRight size={16} className="shrink-0 text-mute" />
    </button>
  );
}

// Кешкі мини-талдаудың алғашқы үш сұрағы: басты іс, нәтижесі, уақыты. Бәрі сол істің өзіне жазылады
export function DayMain({ date }: { date: string }) {
  const all = useActs(), list = all.filter((a) => a.src !== 'auto' && a.date === date).sort((a, b) => Number(b.done) - Number(a.done)), main = list.find((a) => a.main), [title, setTitle] = useState('');
  const add = (e: React.FormEvent) => { e.preventDefault(); if (!title.trim()) return; setMain(date, saveDraft('', { title, date, planned: false, done: true, plan: 0, mins: 0, goalId: null, eff: {} })); setTitle(''); };
  return (
    <div className="flex flex-col gap-3" data-daymain={date}>
      {list.length > 0 && <label className="lbl">Бүгін қандай басты істі орындадым?<select id="main-act" className="input" value={main?.id ?? ''} onChange={(e) => setMain(date, e.target.value)}><option value="">Таңдаңыз</option>{list.map((a) => <option key={a.id} value={a.id}>{a.title}{a.done ? '' : ' (орындалды деп белгіленеді)'}</option>)}</select></label>}
      {!main && <form className="flex gap-2" onSubmit={add}><input id="main-new" className="input min-w-0 flex-1" aria-label="Тізімде жоқ басты іс" placeholder={list.length ? 'Тізімде жоқ болса, жазыңыз' : 'Бүгінгі басты ісім'} value={title} onChange={(e) => setTitle(e.target.value)} /><button className="btn shrink-0" disabled={!title.trim()}>Қосу</button></form>}
      {main && <>
        <Field id="main-result" label="Қандай нәтиже алдым?" rows={1} value={main.result} onChange={(result) => patchEff(main.id, { result })} />
        <Minutes id="main-mins" label="Қанша уақыт кетті?" value={main.mins ?? 0} onChange={(n) => setMins(main.id, n)} />
        <Scale label={QUALITY[0]} hint={QUALITY[1]} value={main.q} onChange={(v) => patchEff(main.id, { q: v ?? undefined })} />
      </>}
    </div>
  );
}
