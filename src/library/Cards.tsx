// Ақуыздар мен көмірсулар: барлық кітаптан жиналатын екі орталық, карточка терезесі және «Жүйеме енгізу»
import React, { useState } from 'react';
import { ArrowRight, Brain, Check, Plus, Star } from 'lucide-react';
import * as store from '../lib/store';
import { useDraft } from '../lib/useDraft';
import { shortDate } from '../lib/dates';
import { DEFAULTS, type BookCard } from '../lib/types';
import { setUi } from '../plan/ops';
import { SPHERES } from '../lib/constitution';
import { Card, DeleteButton, Drawer, Empty, Field, Head, usePage, useToday } from '../components/ui';
import { CSTATUS, FRESH, PFILTERS, PSTATUS, cardEmpty, conclusionsOf, newCard, nextDate, passP, readGaps, setStatus, setStatusC, statusName, type B, type C, type R } from './model';
import { TARGETS, dayText, removeCard, send, sentOf, sourceLine, targetName, useLib, useSet } from './data';

type Go = (p: string) => void;
export const COLOR = { p: '#d92d20', c: '#e8710a', f: '#eab308' } as const;
export const Dot = ({ type }: { type: string }) => <i className="block h-3 w-3 shrink-0 rounded-full" style={{ background: COLOR[type as 'p'] ?? COLOR.p }} />;
export const Chips = ({ value, items, onChange, label }: { value: string; items: [string, string][]; onChange: (v: string) => void; label: string }) => (
  <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>{items.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`min-h-[34px] rounded-full border px-3 text-sm font-semibold ${value === k ? 'border-accent bg-accent-soft text-accent' : 'border-line text-mute'}`}>{l}</button>)}</div>
);

export function CardRow({ c, book, open, showBook = true, note }: { c: C; book?: B; open: () => void; showBook?: boolean; note?: string }) {
  return (
    <button className="flex w-full items-start gap-3 rounded-xl bg-soft p-3 text-left" data-card={c.text || c.action} onClick={open}>
      <span className="pt-1.5"><Dot type={c.type} /></span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-3 font-medium [overflow-wrap:anywhere]">{c.text || c.action || 'Мәтіні жазылмаған'}</span>
        {c.type === 'p' && c.action && c.text && <span className="line-clamp-2 text-sm [overflow-wrap:anywhere]">→ {c.action}</span>}
        <span className="block text-xs text-mute [overflow-wrap:anywhere]">{[statusName(c), showBook ? sourceLine(book, c) : c.page && `${c.page}-бет`, note].filter(Boolean).join(' · ')}</span>
      </span>
      {c.star && <Star size={15} className="mt-1 shrink-0 text-accent" fill="currentColor" aria-label="Ең маңызды" />}
    </button>
  );
}

// ── Жүйеме енгізу: әр қадам пайдаланушының растауымен ──
function SendPanel({ id, c, before, go }: { id: string; c: BookCard; before: () => void; go: Go }) {
  const today = useToday(), [to, setTo] = useState(''), [title, setTitle] = useState(''), [due, setDue] = useState(''), [level, setLevel] = useState<'year' | 'quarter' | 'month'>('month');
  const sent = sentOf(c), active = new Set(sent.filter((s) => s.alive).map((s) => s.to)), t = TARGETS.find((x) => x[0] === to);
  const pick = (k: string) => { setTo(to === k ? '' : k); setTitle((c.action.trim() || c.text.trim()).replace(/\s*\n\s*/g, ' ')); setDue(c.planned >= today ? c.planned : today); };
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line p-3" data-send>
      <b>Жүйеме енгізу</b>
      {sent.map((s) => (
        <div key={s.to} className="flex flex-col gap-1 rounded-lg bg-soft p-2 text-sm" data-sent={s.to}>
          <div className="flex items-center justify-between gap-2"><span>{s.alive ? `${targetName(s.to)}: енгізілді` : `${targetName(s.to)}: ондағы жазба өшірілген`}</span>{s.alive && <button className="btn shrink-0" onClick={() => { before(); if (s.to === 'plan') setUi({ focus: s.id, group: 'place' }); go(s.path); }}>Ашу<ArrowRight size={14} /></button>}</div>
          {s.done && c.status !== 'done' && <button className="btn self-start" onClick={() => { before(); store.patch('bookcard', id, setStatus(store.get<'bookcard'>(id)!, 'done', today)); }}><Check size={15} />Ол жақта орындалған. Мұнда да «Орындалды» деу</button>}
        </div>
      ))}
      <p className="muted">Қажет деп тапсаңыз ғана таңдаңыз. Растамайынша ештеңе қосылмайды.</p>
      <Chips label="Қайда енгізу" value={to} onChange={pick} items={TARGETS.filter((x) => !active.has(x[0])).map(([k, l]) => [k, l])} />
      {t && !active.has(to) && (
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); before(); if (send(id, to, { title, due, level })) setTo(''); }}>
          <p className="text-sm">{t[2]}.</p>
          <label className="lbl">Қалай жазылады<textarea id="send-title" required rows={2} className="input grow-area" value={title} onChange={(e) => setTitle(e.target.value.replace(/\n/g, ' '))} /></label>
          {to === 'task' && <label className="lbl">Қай күнге<input id="send-due" type="date" required className="input" min={today} value={due} onChange={(e) => setDue(e.target.value)} /></label>}
          {(to === 'goal' || to === 'money') && <label className="lbl">Деңгейі<select id="send-level" className="input" value={level} onChange={(e) => setLevel(e.target.value as 'month')}><option value="month">Осы айға</option><option value="quarter">Осы тоқсанға (циклге)</option><option value="year">Осы жылға</option></select></label>}
          <button className="btn primary min-h-[44px] justify-center" disabled={!title.trim()}>Растаймын: {t[1]} бөліміне енгізу</button>
        </form>
      )}
    </section>
  );
}

// Бір карточка терезесі: жаңасы да, бары да. Теріп жатқанда өзі сақталады
export function CardDrawer({ id: given, type = 'p', book, onClose, go }: { id?: string; type?: string; book?: string; onClose: () => void; go: Go }) {
  const today = useToday(), { books, cards, thinks } = useLib(), gaps = readGaps(useSet()), [id] = useState(() => given ?? store.newId('bookcard')), fresh = !given;
  const { value: c, update, flush, exists } = useDraft('bookcard', id, newCard(type, book ?? '', today), cardEmpty);
  const [more, setMore] = useState(false), [line, setLine] = useState('');
  const b = books.find((x) => x.id === c.book), past = conclusionsOf(thinks, id), next = nextDate(c, gaps), same = cards.filter((x) => x.book === c.book && x.id !== id).length;
  const set = (k: keyof BookCard) => (v: string) => update({ [k]: v });
  const close = () => { flush(); onClose(); };
  const addLine = () => { flush(); store.put('bookthink', store.newId('bookthink'), { ...DEFAULTS.bookthink, card: id, book: c.book, date: today, kind: 'note', done: true, text: line.trim(), created: Date.now() }); store.patch('bookcard', id, setStatusC(store.get<'bookcard'>(id)!, 'fresh', today)); setLine(''); };
  const p = c.type === 'p';
  return (
    <Drawer title={p ? 'Ақуыз: өмірге енгіземін' : 'Көмірсу: ойланамын'} sub={sourceLine(b, c)} onClose={close}>
      {fresh && <div className="grid grid-cols-2 gap-2">{([['p', 'Мұны жасаймын'], ['c', 'Бұл туралы ойланамын']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={c.type === k} onClick={() => c.type !== k && update({ type: k, status: k === 'p' ? 'todo' : 'wait', log: { [k === 'p' ? 'todo' : 'wait']: today } })} className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-2 text-sm font-semibold ${c.type === k ? 'border-accent bg-accent-soft' : 'border-line text-mute'}`}><Dot type={k} />{l}</button>)}</div>}
      {fresh && same >= 10 && <p className="rounded-lg bg-soft px-3 py-2 text-sm" data-many>Осы кітаптан {same} жазба жиналды. Бәрі керек пе, әлде ең құндысы ғана ма?</p>}
      <Field strong id="card-text" label={p ? 'Негізгі идея' : 'Цитата немесе негізгі ой'} rows={3} value={c.text} onChange={set('text')} />
      {p && <Field id="card-action" label="Нақты қандай әрекет жасауым керек?" value={c.action} onChange={set('action')} />}
      {!p && <Field id="card-why" label="Неліктен белгіледім?" value={c.why} onChange={set('why')} />}
      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <label className="lbl min-w-0">Кітап<select id="card-book" className="input" value={c.book} onChange={(e) => update({ book: e.target.value })}>{!b && <option value={c.book}>Таңдаңыз</option>}{books.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
        <label className="lbl">{b?.format === 'audio' ? 'Бөлім, уақыт' : 'Бет'}<input id="card-page" className="input" inputMode={b?.format === 'audio' ? 'text' : 'numeric'} value={c.page} onChange={(e) => update({ page: e.target.value })} /></label>
      </div>
      {!p && !fresh && <button className="btn primary min-h-[46px] justify-center" onClick={() => { flush(); go('library/think/' + id); }}><Brain size={17} />Ойлану сессиясын ашу</button>}
      {!fresh && <label className="lbl">Мәртебесі<select id="card-status" className="input" value={c.status} onChange={(e) => update((d) => (p ? setStatus(d, e.target.value, today) : setStatusC(d, e.target.value, today)))}>{(p ? PSTATUS : CSTATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>}
      {p && !fresh && ['using', 'done'].includes(c.status) && <Field id="card-actual" label="Нақты нәтиже" value={c.actual} onChange={set('actual')} />}
      {p && !fresh && exists && !!(c.text.trim() || c.action.trim()) && <SendPanel id={id} c={c} before={flush} go={go} />}
      {!p && !fresh && (past.length > 0 || exists) && (
        <section className="flex flex-col gap-2 rounded-xl border border-line p-3" data-past>
          <b>Қорытындыларым{past.length ? ` (${past.length})` : ''}</b>
          {[...past].reverse().map((t) => <div key={t.id} className="rounded-lg bg-soft p-2 text-sm"><span className="text-xs text-mute">{shortDate(t.date)}</span><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{t.text}</p></div>)}
          <textarea id="card-line" aria-label="Жаңа қорытынды" placeholder="Қандай жаңа қорытындыға келдім?" rows={1} className="input grow-area" value={line} onChange={(e) => setLine(e.target.value)} />
          {line.trim() && <button className="btn self-start" onClick={addLine}><Plus size={15} />Қорытынды қосу</button>}
        </section>
      )}
      <button type="button" className="self-start text-sm font-semibold text-accent" aria-expanded={more} onClick={() => setMore(!more)}>{more ? '▾' : '▸'} Толығырақ (міндетті емес)</button>
      {more && p && <>
        <label className="lbl">Қай өмір саласына қатысты?<select id="card-area" className="input" value={c.area} onChange={(e) => update({ area: e.target.value })}><option value="">Таңдалмаған</option>{SPHERES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <Field id="card-solves" label="Қандай мәселені шешеді?" value={c.solves} onChange={set('solves')} />
        <Field id="card-expected" label="Күтілетін нәтиже" value={c.expected} onChange={set('expected')} />
        <label className="lbl">Қолдануды жоспарлаған күн<input id="card-planned" type="date" className="input" value={c.planned} onChange={(e) => update({ planned: e.target.value })} /></label>
        {!['using', 'done'].includes(c.status) && <Field id="card-actual" label="Нақты нәтиже" value={c.actual} onChange={set('actual')} />}
      </>}
      {more && !p && <>
        <Field id="card-question" label="Қандай сұрақ туындады?" value={c.question} onChange={set('question')} />
        <Field id="card-thought" label="Өз ойым" value={c.thought} onChange={set('thought')} />
        <label className="lbl">{c.seen ? 'Қайта оралатын күн' : 'Ойланатын күн'}<input id="card-again" type="date" className="input" value={c.again} onChange={(e) => update({ again: e.target.value })} /></label>
      </>}
      {!p && c.seen && <p className="muted" data-next>Соңғы рет: {shortDate(c.seen)}. Келесі қайталау: {shortDate(next)}.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn primary" onClick={close}>{fresh ? 'Сақтау' : 'Дайын'}</button>
        {!fresh && <button className="btn" aria-pressed={c.star} onClick={() => update({ star: !c.star })}><Star size={15} fill={c.star ? 'currentColor' : 'none'} />{c.star ? 'Ең маңызды' : 'Ең маңызды деп белгілеу'}</button>}
        {exists && <DeleteButton onDelete={() => { flush(); removeCard(id); onClose(); }} />}
      </div>
      <p className="muted">{dayText(c.date)} қосылды. Жазғаныңыз өзі сақталады.</p>
    </Drawer>
  );
}

// әдепкі кітап: соңғы оқып жатқаны
const currentBook = (books: B[], reads: R[]) => { const last = [...books].sort((a, b) => b.created - a.created); return last.find((b) => reads.some((r) => r.book === b.id && !r.done)) ?? last[0]; };
// «+» мәзіріндегі «Кітаптан ой»
export function QuickCard({ onClose, go }: { onClose: () => void; go: Go }) {
  const { books, reads } = useLib(), [now] = useState(() => currentBook(books, reads));
  if (now) return <CardDrawer type="p" book={now.id} go={go} onClose={onClose} />;
  return <Drawer title="Кітаптан ой" onClose={onClose}><Empty>Алдымен кітабыңызды қосыңыз, сосын ойды осы жерден бірден жазасыз.</Empty><button className="btn primary min-h-[46px] justify-center" onClick={() => { onClose(); go('library'); }}>Кітапханаға өту</button></Drawer>;
}
// Орталық тізімнен қосу: кітап міндетті
export function AddButton({ type, go, label }: { type: string; go: Go; label: string }) {
  const { books, reads } = useLib(), [open, setOpen] = useState(false);
  if (!books.length) return null;
  const now = currentBook(books, reads)!;
  return <><button className="btn primary" onClick={() => setOpen(true)}><Plus size={16} />{label}</button>{open && <CardDrawer type={type} book={now.id} go={go} onClose={() => setOpen(false)} />}</>;
}

export function Proteins({ open, go }: { open?: string; go: Go }) {
  const today = useToday(), { books, cards } = useLib(), all = cards.filter((c) => c.type === 'p').sort((a, b) => Number(b.star) - Number(a.star) || b.date.localeCompare(a.date) || b.created - a.created);
  const [f, setF] = useState(() => sessionStorage.getItem('tos:lib:p') || 'todo'), pick = (v: string) => { setF(v); try { sessionStorage.setItem('tos:lib:p', v); } catch { /* жеке режим */ } };
  const list = all.filter((c) => passP(c, f, today)), [shown, more] = usePage(list, 15, f), waiting = all.filter((c) => c.status === 'new' || c.status === 'todo').length;
  return (
    <>
      <Head title="Ақуыздар" sub="Өмірге енгізілетін білім, барлық кітаптан"><AddButton type="p" go={go} label="Ақуыз қосу" /></Head>
      {all.length > 0 && <Chips label="Сүзгі" value={f} onChange={pick} items={PFILTERS.map(([k, l]) => { const n = all.filter((c) => passP(c, k, today)).length; return [k, n ? `${l} ${n}` : l]; })} />}
      {f === 'todo' && waiting > 10 && <p className="rounded-xl bg-accent-soft px-4 py-3 text-sm" data-full>{waiting} идея шешім күтіп тұр. Жаңасын қоспас бұрын біреуін қолданыңыз не бас тартыңыз: бас тарту да шешім.</p>}
      <Card>
        {!all.length ? <Empty>Кітаптан алған бір пайдалы әдісті қосыңыз. Ол «Жасау керек» тізіміне түседі, жоспарыңызға өзі қосылмайды.</Empty> : !list.length ? <Empty>{f === 'fresh' ? `Соңғы ${FRESH} күнде жаңа ақуыз қосылмады.` : 'Бұл мәртебеде карточка жоқ.'}</Empty>
          : shown.map((c) => <CardRow key={c.id} c={c} book={books.find((b) => b.id === c.book)} open={() => go('library/p/' + c.id)} note={c.status === 'planned' && c.planned ? shortDate(c.planned) : ''} />)}
        {more}
      </Card>
      {open && all.some((c) => c.id === open) && <CardDrawer key={open} id={open} go={go} onClose={() => go('library/p')} />}
    </>
  );
}

export function Carbs({ open, go }: { open?: string; go: Go }) {
  const today = useToday(), { books, cards } = useLib(), gaps = readGaps(useSet()), [f, setF] = useState('all'), [q, setQ] = useState('');
  const all = cards.filter((c) => c.type === 'c').sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created), name = (id: string) => books.find((b) => b.id === id), needle = q.trim().toLowerCase();
  const list = all.filter((c) => (f === 'all' || c.status === f) && (!needle || [c.text, c.why, c.question, c.thought, name(c.book)?.title].join('\n').toLowerCase().includes(needle))), [shown, more] = usePage(list, 7, f + q);
  return (
    <>
      <Head title="Көмірсулар" sub="Ойлануға арналған білім, барлық кітаптан"><AddButton type="c" go={go} label="Көмірсу қосу" /></Head>
      {all.length > 0 && <>
        <button className="btn self-start" onClick={() => go('library/review')}><Brain size={16} />Бүгінгі бір ойға өту</button>
        <Chips label="Сүзгі" value={f} onChange={setF} items={[['all', `Барлығы ${all.length}`], ...CSTATUS.flatMap(([k, l]): [string, string][] => { const n = all.filter((c) => c.status === k).length; return n || f === k ? [[k, `${l} ${n}`]] : []; })]} />
        {all.length > 7 && <input type="search" className="input" aria-label="Ойлардан іздеу" placeholder="Ойлардан іздеу…" value={q} onChange={(e) => setQ(e.target.value)} />}
      </>}
      <Card>
        {!all.length ? <Empty>Ойландырған бір сөзді қосыңыз. Оқып отырып талдаудың қажеті жоқ: ол жеке ойлану уақытын күтеді.</Empty> : !list.length ? <Empty>Табылмады.</Empty>
          : shown.map((c) => <CardRow key={c.id} c={c} book={name(c.book)} open={() => go('library/c/' + c.id)} note={nextDate(c, gaps) && `${nextDate(c, gaps) <= today ? 'уақыты келді' : shortDate(nextDate(c, gaps))}`} />)}
        {more}
      </Card>
      {open && all.some((c) => c.id === open) && <CardDrawer key={open} id={open} go={go} onClose={() => go('library/c')} />}
    </>
  );
}
