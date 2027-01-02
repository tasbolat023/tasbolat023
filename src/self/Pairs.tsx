// «Жаңа мен»: өзі қойған қасиеттер. Қасиет қосады, күніне бір рет ескі не жаңа мен болғанын басады, керек болмаса алып тастайды
import { useState } from 'react';
import { ArrowRight, Check, Pencil, Plus } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type NPair } from '../lib/types';
import { addDays, longDate, shortDate } from '../lib/dates';
import { isSecret, useHide } from '../lib/secret';
import { Card, DeleteButton, useToday } from '../components/ui';
import { pairStats, strong } from './pairmodel';

type Go = (p: string) => void;
type Trait = NPair & { id: string };
function useTraits() {
  const hide = useHide(), all = (store.useList('npair') as Trait[]).filter((p) => !(hide && isSecret({ title: `${p.title} ${p.old} ${p.fresh}` }))).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  return { live: all.filter((p) => !p.done), done: all.filter((p) => p.done) };
}
const mark = (p: Trait, date: string, v: 'old' | 'new') => store.patch('npair', p.id, { marks: { ...p.marks, [date]: p.marks[date] === v ? '' : v } });

function TraitForm({ trait, order = 0, onDone }: { trait?: Trait; order?: number; onDone?: () => void }) {
  const today = useToday(), [title, setTitle] = useState(trait?.title ?? ''), [fresh, setFresh] = useState(trait?.fresh ?? ''), [old, setOld] = useState(trait?.old ?? ''), ok = !!title.trim();
  const save = (e: React.FormEvent) => {
    e.preventDefault(); if (!ok) return;
    const x = { title: title.trim(), fresh: fresh.trim(), old: old.trim() };
    if (trait) store.patch('npair', trait.id, x); else store.put('npair', store.newId('npair'), { ...DEFAULTS.npair, ...x, start: today, order, marks: {}, notes: {} });
    setTitle(''); setFresh(''); setOld(''); onDone?.();
  };
  const row = (id: string, label: string, hint: string, v: string, set: (v: string) => void, tone = '') => <label className="flex flex-col gap-1.5" htmlFor={id}><b className={tone}>{label}</b><textarea id={id} rows={1} className="input grow-area" placeholder={hint} value={v} onChange={(e) => set(e.target.value)} /></label>;
  return <form className="flex flex-col gap-4" onSubmit={save} data-trait-form>
    <label className="flex flex-col gap-1.5" htmlFor="trait"><b>Қандай қасиет?</b><input id="trait" className="input" placeholder="Мысалы: батылдық" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
    {row('trait-new', 'Жаңа мен не істейді?', 'Мысалы: бейтаныс адаммен бірінші сөйлеседі', fresh, setFresh, 'text-ok')}
    {row('trait-old', 'Ескі мен не істейді?', 'Мысалы: үндемей қалады', old, setOld, 'text-warn')}
    <p className="text-xs text-mute">Соңғы екеуі міндетті емес, кейін қосуға болады.</p>
    <div className="flex flex-wrap gap-2"><button className="btn primary min-h-[46px]" disabled={!ok}>{trait ? 'Сақтау' : 'Қасиетті қосу'}</button>{onDone && <button type="button" className="btn min-h-[46px]" onClick={onDone}>Болдырмау</button>}</div>
  </form>;
}

function Choice({ p, date }: { p: Trait; date: string }) {
  const was = p.marks[date];
  const side = (v: 'old' | 'new', head: string, text: string, ink: string, on: string) => <button type="button" aria-pressed={was === v} data-side={v} onClick={() => mark(p, date, v)} className={`flex min-h-[72px] min-w-0 flex-col gap-1 rounded-xl border-2 p-3 text-left ${was === v ? on : 'border-line bg-soft'}`}><span className={`flex items-center gap-1 font-bold ${was === v ? '' : ink}`}>{head}{was === v && <Check size={16} />}</span><span className="text-sm [overflow-wrap:anywhere]">{text}</span></button>;
  return <div className="grid grid-cols-2 gap-2" data-choice={p.title}>{side('old', 'Ескі мен', p.old || 'бұл қасиетті көрсетпедім', 'text-warn', 'border-warn bg-warn text-card')}{side('new', 'Жаңа мен', p.fresh || 'бұл қасиетті көрсеттім', 'text-ok', 'border-ok bg-ok text-card')}</div>;
}
const Rows = ({ list, date }: { list: Trait[]; date: string }) => <>{list.map((p) => <div key={p.id} className="flex flex-col gap-1.5"><b className="[overflow-wrap:anywhere]">{p.title}</b><Choice p={p} date={date} /></div>)}</>;
const ask = (date: string, today: string) => (date === today ? 'Бүгін қайсысы болдым?' : `${longDate(date)}: қайсысы болдым?`);
export function PairsDay({ date }: { date: string }) {
  const list = useTraits().live.filter((p) => p.start <= date), today = useToday();
  return list.length ? <Card title={ask(date, today)}><div className="flex flex-col gap-4" data-pairs-day><Rows list={list} date={date} /></div></Card> : null;
}

function TraitCard({ p, at, setDate }: { p: Trait; at: string; setDate: (d: string) => void }) {
  const today = useToday(), [edit, setEdit] = useState(false), [all, setAll] = useState(false), days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)), s = pairStats(p.marks, days[0], today);
  const notes = Object.entries(p.notes).filter(([d, t]) => t.trim() && d !== at).sort((a, b) => b[0].localeCompare(a[0])), finish = () => store.patch('npair', p.id, { done: today });
  if (edit) return <Card title="Қасиетті өзгерту"><TraitForm trait={p} onDone={() => setEdit(false)} /></Card>;
  return <section className="card" data-trait={p.title}>
    <div className="flex items-start justify-between gap-2"><h2 className="min-w-0 text-lg font-bold [overflow-wrap:anywhere]">{p.title}</h2><button className="icon-btn shrink-0" aria-label={`Өзгерту: ${p.title}`} onClick={() => setEdit(true)}><Pencil size={16} /></button></div>
    {p.start <= at ? <><Choice p={p} date={at} />
      {(p.marks[at] || p.notes[at]) && <label className="flex flex-col gap-1.5 text-sm text-mute" htmlFor={'note-' + p.id}>Қай жерде байқалды? (міндетті емес)<textarea id={'note-' + p.id} data-note rows={1} className="input grow-area" value={p.notes[at] ?? ''} onChange={(e) => store.patch('npair', p.id, { notes: { ...p.notes, [at]: e.target.value } })} /></label>}</> : <p className="text-sm text-mute">Бұл күні қасиет әлі қосылмаған.</p>}
    <div className="flex gap-1.5" role="group" aria-label="Соңғы 7 күн">{days.map((d) => <button key={d} disabled={d < p.start} data-day={d} data-was={p.marks[d] ?? ''} aria-label={`${longDate(d)}: ${p.marks[d] === 'new' ? 'жаңа мен' : p.marks[d] === 'old' ? 'ескі мен' : 'белгіленбеген'}`} onClick={() => setDate(d === today ? '' : d)} className={`grid h-9 w-9 place-items-center rounded-full text-xs font-semibold tabular-nums disabled:opacity-30 ${p.marks[d] === 'new' ? 'bg-ok text-card' : p.marks[d] === 'old' ? 'bg-warn text-card' : 'bg-soft text-mute'} ${d === at ? 'ring-2 ring-accent' : ''}`}>{+d.slice(8)}</button>)}</div>
    {s.all > 0 && <p className="text-sm text-mute" data-pair-stat>Соңғы 7 күнде <b className="text-ok">{s.fresh} күн жаңа мен</b>, {s.all - s.fresh} күн ескі мен</p>}
    {notes.length > 0 && <div className="flex flex-col gap-1 text-sm" data-trait-notes>{notes.slice(0, all ? undefined : 2).map(([d, t]) => <p key={d} className="[overflow-wrap:anywhere]"><span className="text-mute">{shortDate(d).slice(0, 5)}</span> {t}</p>)}{notes.length > 2 && <button className="self-start font-semibold text-accent" onClick={() => setAll(!all)}>{all ? 'Жинау' : `Барлық жазба (${notes.length})`}</button>}</div>}
    {strong(p.marks, today) && <p className="rounded-xl bg-ok-soft p-3 text-sm" data-strong>Соңғы 3 аптада көбіне жаңа мен болдыңыз. Бұл қасиет бойыңызға сіңген болса, «Бойыма сіңді» дегенді басыңыз.</p>}
    <div className="flex flex-wrap gap-2 border-t border-line pt-3"><button className="btn" onClick={finish}><Check size={16} />Бойыма сіңді</button><DeleteButton label="Алып тастау" confirm="Растау: алып тастау" onDelete={() => store.remove(p.id)} /></div>
  </section>;
}

export function PairsPage({ go }: { go: Go }) {
  const today = useToday(), { live, done } = useTraits(), [date, setDate] = useState(''), [add, setAdd] = useState(false), at = date || today, order = [...live, ...done].reduce((m, p) => Math.max(m, p.order + 1), 0);
  return <div className="flex flex-col gap-3" data-pairs>
    {!live.length && <Card title="Бойыма қандай қасиет сіңіргім келеді?"><p className="text-sm text-mute">Қасиетті өзіңіз жазасыз. Сосын күніне бір рет бүгін ескі мен бе, жаңа мен бе, соны басасыз.</p><TraitForm order={order} /></Card>}
    {live.length > 0 && <>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold" data-ask>{ask(at, today)}</h2>{at !== today && <button className="min-h-[40px] shrink-0 text-sm font-semibold text-accent" onClick={() => setDate('')}>Бүгінге қайту</button>}</div>
      {live.map((p) => <TraitCard key={p.id} p={p} at={at} setDate={setDate} />)}
      {add ? <Card title="Жаңа қасиет"><TraitForm order={order} onDone={() => setAdd(false)} /></Card> : <button className="btn primary self-start" onClick={() => setAdd(true)}><Plus size={16} />Қасиет қосу</button>}</>}
    {done.length > 0 && <Card title="Бойыма сіңген қасиеттер">{done.map((p) => <div key={p.id} className="row justify-between gap-3" data-became><span className="min-w-0 [overflow-wrap:anywhere]"><Check size={16} className="mr-1 inline text-ok" />{p.title}</span><button className="shrink-0 text-sm text-accent" onClick={() => store.patch('npair', p.id, { done: '' })}>Қайтару</button></div>)}</Card>}
    <button className="flex min-h-[40px] items-center gap-1 self-start text-sm text-mute" data-extra onClick={() => go('kaizen/self/more')}>Медитация және 28 күндік бағдарлама<ArrowRight size={14} /></button>
  </div>;
}
export function DashPairs({ go }: { go: Go }) {
  const today = useToday(), { live } = useTraits(); if (!live.length) return null;
  return <Card title="Бүгін қайсысы болдым?" action={<button className="text-accent" aria-label="Жаңа мен бетін ашу" onClick={() => go('kaizen/self')}><ArrowRight size={18} /></button>}><div className="flex flex-col gap-4" data-dash-self><Rows list={live} date={today} /></div></Card>;
}
