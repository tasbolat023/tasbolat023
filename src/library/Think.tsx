// Қайталау және ойлану: бүгінгі бір ой, ойлану сессиясы, еске түсіру, кітапқа қайта оралу
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Brain, Check, Eye, Plus, Timer } from 'lucide-react';
import * as store from '../lib/store';
import { useDraft } from '../lib/useDraft';
import { WD, addDays, shortDate } from '../lib/dates';
import type { BookThink } from '../lib/types';
import { Card, Empty, Field, Head, Tabs, useToday } from '../components/ui';
import { ASK, GAPS, PSTATUS, afterRecall, afterThink, clockText, conclusionsOf, daily, dueBooks, dueCards, lastRead, nextDate, nextThinkDay, queue, readGaps, runsOf, setStatus, setStatusC, thinkDay, todayCard, type B, type C, type Daily } from './model';
import { addRead, confirmUsed, later, refuse, saveSet, sourceLine, startUsing, toProtein, useLib, useSet } from './data';
import { CardDrawer, CardRow, Dot } from './Cards';

type Go = (p: string) => void;
const blank = (t: BookThink) => !t.done && !t.text.trim() && !Object.values(t.fields).some((x) => x.trim());

// Уақыт тек экран ашық тұрғанда саналады. Қосымша жабылып қалса, осы жерден жалғасады
function useSecs(key: string) {
  const k = 'tos:think:' + key, [secs, setSecs] = useState(() => Number(localStorage.getItem(k)) || 0), ref = useRef(secs), dead = useRef(false);
  useEffect(() => { localStorage.removeItem('tos:think-off:' + key); }, [key]);
  useEffect(() => {
    let last = Date.now();
    const i = setInterval(() => { const now = Date.now(), d = Math.min(5, Math.max(0, (now - last) / 1000)); last = now; if (document.visibilityState !== 'visible' || dead.current) return; ref.current += d; setSecs(ref.current); try { localStorage.setItem(k, String(Math.round(ref.current))); } catch { /* жад толған */ } }, 1000);
    return () => clearInterval(i);
  }, [k]);
  return { secs, read: () => Math.round(ref.current), clear: () => { dead.current = true; localStorage.removeItem(k); } };
}
// аяқталмаған сессия бар болса, жаңасы ашылмай, соған оралады
function useSession(card: C, kind: string) {
  const today = useToday(), [id] = useState(() => store.list('bookthink').find((t) => t.card === card.id && t.kind === kind && !t.done)?.id ?? store.newId('bookthink')), time = useSecs(card.id + kind);
  const d = useDraft('bookthink', id, { card: card.id, book: card.book, date: today, kind, created: Date.now() }, blank);
  const finish = (patch: Partial<C>) => { d.update({ done: true, secs: time.read(), date: today }); d.flush(); time.clear(); store.patch('bookcard', card.id, patch); };
  return { ...d, time, finish, today };
}
const Quote = ({ c, b }: { c: C; b?: B }) => (
  <blockquote className="flex flex-col gap-2 border-l-4 pl-4" style={{ borderColor: '#e8710a' }}>
    <p className="whitespace-pre-wrap text-xl font-semibold leading-snug [overflow-wrap:anywhere]">{c.text}</p>
    <footer className="muted">{sourceLine(b, c)}</footer>
  </blockquote>
);
const Said = ({ label, text }: { label: string; text: string }) => text.trim() ? <p className="text-sm"><span className="text-mute">{label} </span><span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</span></p> : null;
function Past({ card, c }: { card: string; c: C }) {
  const past = conclusionsOf(useLib().thinks, card); if (!past.length && !c.thought.trim()) return null;
  return <details className="rounded-xl bg-soft p-3" data-past><summary className="cursor-pointer text-sm font-semibold">Бұрынғы ойларым ({past.length + (c.thought.trim() ? 1 : 0)})</summary><div className="flex flex-col gap-2 pt-2 text-sm">{[...past].reverse().map((t) => <div key={t.id}><span className="text-xs text-mute">{shortDate(t.date)}</span><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{t.text}</p></div>)}<Said label="Белгілегендегі ойым:" text={c.thought} /></div></details>;
}
const Top = ({ title, secs, back }: { title: string; secs?: number; back: () => void }) => <header className="flex items-center gap-3"><button className="icon-btn" aria-label="Артқа" onClick={back}><ArrowLeft size={18} /></button><h1 className="min-w-0 flex-1 text-xl font-bold">{title}</h1>{secs !== undefined && <span className="flex items-center gap-1 text-sm tabular-nums text-mute" data-secs={Math.round(secs)}><Timer size={15} />{clockText(secs)}</span>}</header>;

export function Session({ c, go }: { c: C; go: Go }) {
  const { books } = useLib(), gaps = readGaps(useSet()), s = useSession(c, 'think'), f = s.value.fields, [open, setOpen] = useState('q1'), [back, setBack] = useState('');
  const write = (part: Partial<BookThink>) => { if (c.status === 'wait') store.patch('bookcard', c.id, setStatusC(c, 'started', s.today)); s.update(part); };
  const done = () => { const now = store.get<'bookcard'>(c.id)!; s.finish(afterThink(now, gaps, s.today, s.value.text, back)); };
  return (
    <>
      <Top title="Ойлану сессиясы" secs={s.time.secs} back={() => { s.flush(); go('library/review'); }} />
      <Card><Quote c={c} b={books.find((b) => b.id === c.book)} /><Said label="Неге сақтадым:" text={c.why} /><Said label="Туындаған сұрақ:" text={c.question} /><Past card={c.id} c={c} /></Card>
      <Card title="Сұрақтар">
        <p className="muted">Бәріне жауап беру міндетті емес. Өзіңізге керегін ашыңыз.</p>
        <div className="flex flex-col" data-asks>{ASK.map(([k, l], i) => (
          <div key={k} className="border-t border-line py-2 first:border-0">
            <button type="button" className="flex w-full items-center gap-2 py-1 text-left font-medium" aria-expanded={open === k} onClick={() => setOpen(open === k ? '' : k)}><span className="w-5 shrink-0 text-sm tabular-nums text-mute">{f[k]?.trim() ? <Check size={16} className="text-ok" aria-label="Жауап бар" /> : i + 1}</span><span className="min-w-0">{l}</span></button>
            {open === k ? <textarea aria-label={l} rows={3} className="input grow-area mt-1" value={f[k] ?? ''} onChange={(e) => { const v = e.target.value; write({ fields: { ...s.value.fields, [k]: v } }); }} /> : f[k]?.trim() && <p className="line-clamp-2 pl-7 text-sm text-mute [overflow-wrap:anywhere]">{f[k]}</p>}
          </div>
        ))}</div>
      </Card>
      <Card>
        <Field strong id="think-text" label="Қорытындым" rows={3} value={s.value.text} onChange={(text) => write({ text })} />
        <label className="flex min-h-[36px] items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={!!back} onChange={(e) => setBack(e.target.checked ? addDays(s.today, 7) : '')} />Бұл ойға қайта оралу керек</label>
        {back && <label className="lbl">Қай күні<input id="think-back" type="date" className="input" min={addDays(s.today, 1)} value={back} onChange={(e) => e.target.value && setBack(e.target.value)} /></label>}
        <button className="btn primary min-h-[48px] justify-center" onClick={() => { done(); go('library/review'); }}><Check size={17} />Сессияны аяқтау</button>
        {s.value.text.trim() && <button className="btn min-h-[46px] justify-center" data-to-protein onClick={() => { const text = s.value.text; done(); go('library/p/' + toProtein(c, text)); }}><Dot type="p" />Аяқтап, ақуызға айналдыру</button>}
        <p className="muted">Күні мен ұзақтығы өзі жазылады. Бұрынғы қорытындылар өзгермейді.</p>
      </Card>
    </>
  );
}

// Алдымен өз бетімше еске түсіремін, сосын жазбаны ашамын
export function Recall({ c, go }: { c: C; go: Go }) {
  const { books } = useLib(), gaps = readGaps(useSet()), s = useSession(c, 'recall'), [shown, setShown] = useState(false), b = books.find((x) => x.id === c.book), f = s.value.fields;
  const done = () => { const now = store.get<'bookcard'>(c.id)!; s.finish({ ...(s.value.text.trim() ? setStatusC(now, 'fresh', s.today) : now.status === 'return' ? setStatusC(now, 'thought', s.today) : {}), ...afterRecall(now, gaps, s.today) }); go('library/review'); };
  return (
    <>
      <Top title="Еске түсіру" secs={s.time.secs} back={() => { s.flush(); go('library/review'); }} />
      <Card>
        <p className="text-lg font-semibold">{sourceLine(b, c)}</p>
        <Said label="Неге сақтадым:" text={c.why} /><Said label="Сұрағым:" text={c.question} />
        {!shown && <p className="muted">Бұл жерде қандай ой бар еді? Алдымен өзіңіз еске түсіріңіз.</p>}
        <Field id="recall-text" label="Есімде қалғаны (міндетті емес)" rows={3} value={f.recall ?? ''} onChange={(recall) => s.update({ fields: { ...f, recall } })} />
        {!shown && <button className="btn primary min-h-[46px] justify-center" onClick={() => setShown(true)}><Eye size={17} />Бастапқы жазбаны ашу</button>}
      </Card>
      {shown && <Card>
        <Quote c={c} b={b} /><Past card={c.id} c={c} />
        <Field strong id="recall-new" label="Түсінігім өзгерді ме? Жаңа қорытынды" rows={2} value={s.value.text} onChange={(text) => s.update({ text })} />
        <button className="btn primary min-h-[46px] justify-center" onClick={done}><Check size={17} />Қайталадым</button>
        <button className="btn justify-center" onClick={() => { s.finish({}); go('library/think/' + c.id); }}><Brain size={16} />Тереңірек ойлану</button>
      </Card>}
    </>
  );
}

function Setup() {
  const set = useSet(), [text, setText] = useState(() => readGaps(set).join(', ')), [bad, setBad] = useState('');
  const save = () => { const parts = text.split(/[\s,;]+/).filter(Boolean), l = parts.map(Number); if (!l.length || l.some((n) => !Number.isInteger(n) || n < 1 || n > 3650)) return setBad('Күн санын үтірмен жазыңыз, мысалы: 7, 30, 90'); setBad(''); saveSet({ gaps: l.join(',') }); setText(l.join(', ')); };
  const flip = (d: number) => saveSet({ days: set.days.includes(d) ? set.days.filter((x) => x !== d) : [...set.days, d].sort() });
  return (
    <details className="card" data-setup><summary className="cursor-pointer font-semibold">Баптау</summary><div className="flex flex-col gap-3 pt-3">
      <div className="lbl">Қай күндері ойланамын<div className="flex gap-1">{WD.map((n, i) => <button key={n} type="button" aria-pressed={set.days.includes(i)} onClick={() => flip(i)} className={`min-h-[36px] min-w-0 flex-1 rounded-lg text-sm font-semibold ${set.days.includes(i) ? 'bg-accent text-white' : 'bg-soft text-mute'}`}>{n}</button>)}</div></div>
      <label className="lbl">Қайталау аралықтары, күн<input id="lib-gaps" className="input" value={text} onChange={(e) => setText(e.target.value)} /></label>
      {bad && <p role="alert" className="text-sm font-semibold text-bad">{bad}</p>}
      <div className="flex flex-wrap gap-2"><button className="btn primary" onClick={save}>Сақтау</button><button className="btn" onClick={() => { setText(GAPS.join(', ')); setBad(''); saveSet({ gaps: GAPS.join(',') }); }}>Бастапқыға қайтару</button></div>
      <p className="muted">Әр аралық соңғы қайталаған күннен саналады. Соңғысы кейін де қайталана береді.</p>
    </div></details>
  );
}

export function Review({ go }: { go: Go }) {
  const today = useToday(), { books, reads, cards, thinks } = useLib(), set = useSet(), gaps = readGaps(set), [pick, setPick] = useState(false), [anyway, setAnyway] = useState(false);
  const due = dueCards(cards, gaps, today), back = dueBooks(books, reads, today), wait = queue(cards, today), c = todayCard(cards.filter((x) => !thinks.some((t) => t.done && t.kind === 'think' && t.card === x.id && t.date === today)), set, today), name = (id: string) => books.find((b) => b.id === id);
  const did = thinks.some((t) => t.done && t.kind === 'think' && t.date === today), chosen = set.pickDate === today && c?.id === set.pick;
  const show = c && (chosen || anyway || (!did && thinkDay(set, today))), choose = (id: string) => { saveSet({ pick: id, pickDate: today }); setPick(false); };
  const others = cards.filter((x) => x.type === 'c' && x.id !== c?.id).sort((a, b) => Number(!!a.seen) - Number(!!b.seen) || a.date.localeCompare(b.date));
  const soon = cards.filter((x) => x.type === 'c' && x.seen && nextDate(x, gaps) > today).sort((a, b) => nextDate(a, gaps).localeCompare(nextDate(b, gaps)))[0];
  return (
    <>
      <Head title="Қайталау және ойлану" sub="Күніне бір ой жеткілікті" />
      <Card title="Бүгінгі бір ой" className={show ? '!border-accent' : ''}>
        {!cards.some((x) => x.type === 'c') ? <Empty>Кітаптан көмірсу қосылғанда, осы жерге біреуден шығып тұрады.</Empty> : show ? (
          <div className="flex flex-col gap-3" data-today={c.text}>
            <Quote c={c} b={name(c.book)} /><Said label="Неге сақтадым:" text={c.why} />
            <div className="flex flex-wrap gap-2"><button className="btn primary min-h-[46px]" onClick={() => go('library/think/' + c.id)}><Brain size={17} />{thinks.some((t) => t.card === c.id && !t.done && t.kind === 'think') ? 'Сессияны жалғастыру' : 'Ойлануды бастау'}</button>{others.length > 0 && <button className="btn min-h-[46px]" aria-expanded={pick} onClick={() => setPick(!pick)}>Басқасын таңдау</button>}</div>
          </div>
        ) : (
          <div className="flex flex-col gap-2"><p data-rest>{did ? 'Бүгін ойландыңыз. Осы жеткілікті.' : !c ? 'Кезекте күтіп тұрған ой жоқ.' : `Бүгін ойлану күні емес. Келесісі: ${shortDate(nextThinkDay(set, today))}.`}</p>
            <div className="flex flex-wrap gap-2">{c && <button className="btn" onClick={() => setAnyway(true)}>Бәрібір біреуін ашу</button>}<button className="btn" aria-expanded={pick} onClick={() => setPick(!pick)}>Өзім таңдаймын</button></div></div>
        )}
        {pick && <div className="flex max-h-96 flex-col gap-2 overflow-y-auto border-t border-line pt-3" data-picker>{others.map((x) => <CardRow key={x.id} c={x} book={name(x.book)} open={() => choose(x.id)} />)}</div>}
        {wait.length > 1 && <p className="muted">Кезекте тағы {wait.length - (c && !c.seen ? 1 : 0)} ой бар. Асықпаңыз.</p>}
      </Card>
      <Card title={`Қайталау уақыты келді${due.length ? ` (${due.length})` : ''}`}>
        {!due.length && <Empty>{soon ? `Қазір ештеңе жоқ. Ең жақыны: ${shortDate(nextDate(soon, gaps))}.` : 'Бір ой туралы ойланғаннан кейін ол осында белгілі уақытта қайта шығады.'}</Empty>}
        {due.map((x) => { const b = name(x.book); return <button key={x.id} className="flex w-full items-center gap-3 rounded-xl bg-soft p-3 text-left" data-due={x.text} onClick={() => go('library/recall/' + x.id)}><Dot type="c" /><span className="min-w-0 flex-1"><b className="block [overflow-wrap:anywhere]">{sourceLine(b, x)}</b><span className="line-clamp-2 text-sm text-mute">{x.question || x.why || 'Не туралы еді? Еске түсіріп көріңіз'}</span></span><span className="shrink-0 text-xs text-mute">{shortDate(nextDate(x, gaps)).slice(0, 5)}</span></button>; })}
      </Card>
      {back.length > 0 && <Card title={`Қайта оралатын кітаптар (${back.length})`}>{back.map((b) => <button key={b.id} className="row justify-between bg-soft" data-back={b.title} onClick={() => go('library/back/' + b.id)}><span className="min-w-0 [overflow-wrap:anywhere]"><b>{b.title}</b><span className="block text-xs text-mute">Оқылған: {lastRead(runsOf(reads, b.id)) ? shortDate(lastRead(runsOf(reads, b.id))) : 'күні белгісіз'}</span></span><span className="shrink-0 text-sm font-semibold text-accent">Ашу</span></button>)}</Card>}
      <Setup />
    </>
  );
}

// Күніне бір ғана сұрақ: қолдандым ба, қолданамын ба, не ойланамын ба
function DailyCard({ d, go }: { d: Daily; go: Go }) {
  const { books } = useLib(), { c, kind } = d, [text, setText] = useState(''), name = c.action.trim() || c.text.trim() || 'Мәтіні жазылмаған';
  return (
    <section className="card" data-daily={kind}>
      <b>{kind === 'check' ? 'Қолдандыңыз ба, не өзгерді?' : kind === 'decide' ? 'Кітаптан алған бір ой: бүгін қолданасыз ба?' : 'Кітаптан алған бір ой: бүгін ойланасыз ба?'}</b>
      <button className="flex items-start gap-3 rounded-xl bg-soft p-3 text-left" onClick={() => go(`library/${c.type}/${c.id}`)}><span className="pt-1.5"><Dot type={c.type} /></span><span className="min-w-0"><span className="line-clamp-3 font-medium [overflow-wrap:anywhere]">{name}</span><span className="block text-xs text-mute [overflow-wrap:anywhere]">{sourceLine(books.find((b) => b.id === c.book), c)}</span></span></button>
      {kind === 'check' && <textarea id="daily-text" aria-label="Не өзгерді?" placeholder="Не өзгерді? (міндетті емес)" rows={1} className="input grow-area" value={text} onChange={(e) => setText(e.target.value)} />}
      <div className="flex flex-wrap gap-2">
        {kind === 'check' ? <button className="btn primary" onClick={() => confirmUsed(c.id, text)}>Иә, қолдандым</button> : kind === 'decide' ? <button className="btn primary" onClick={() => startUsing(c.id)}>Бүгін қолданамын</button> : <button className="btn primary" onClick={() => go('library/think/' + c.id)}>Ойлану</button>}
        <button className="btn" onClick={() => later(c.id)}>{kind === 'check' ? 'Әлі жоқ' : 'Кейін'}</button>
        {kind !== 'think' && <button className="btn" onClick={() => refuse(c.id)}>Бас тартамын</button>}
      </div>
    </section>
  );
}
// Басты беттегі бір жол: қайталау уақыты келсе, сол; келмесе, күндік бір карточка
export function DashLibrary({ go }: { go: Go }) {
  const today = useToday(), { books, reads, cards, thinks } = useLib(), set = useSet(), n = dueCards(cards, readGaps(useSet()), today).length, b = dueBooks(books, reads, today).length;
  if (!n && !b) { const d = daily(cards, thinks, set, today); return d && <DailyCard key={d.c.id + d.kind} d={d} go={go} />; }
  return <button className="card w-full !flex-row items-center justify-between !gap-3 text-left font-semibold" data-dash-library onClick={() => go(n === 1 && !b ? 'library/recall/' + dueCards(cards, readGaps(store.get<'bookset'>('bookset:main')), today)[0].id : 'library/review')}><span className="flex min-w-0 items-center gap-2"><Brain size={18} className="shrink-0 text-accent" />Бүгін {[n && `қайталайтын ${n} ой`, b && `қайта оралатын ${b} кітап`].filter(Boolean).join(', ')} бар</span><span className="shrink-0 text-accent">Ашу →</span></button>;
}

// Аяқталмай қалған ойлану: мәтіні бар немесе ештеңе жазылмаса да, кемі 20 секунд ойланған сессия.
// «Жасыру» деп жасырса, мәтін өшпейді; сессия қайта ашылғанша басты бетте көрінбейді
export function DashUnfinished({ go }: { go: Go }) {
  const { cards, thinks } = useLib(), [, redraw] = useState(0), off = (id: string) => 'tos:think-off:' + id + 'think';
  const draft = new Map(thinks.filter((t) => !t.done && t.kind === 'think').map((t) => [t.card, t.created]));
  const c = cards.filter((x) => x.type === 'c' && !localStorage.getItem(off(x.id)) && (draft.has(x.id) || Number(localStorage.getItem(`tos:think:${x.id}think`)) >= 20)).sort((a, b) => (draft.get(b.id) ?? 0) - (draft.get(a.id) ?? 0))[0];
  if (!c) return null;
  return (
    <section className="card" data-dash-unfinished={c.text}>
      <div className="flex items-start gap-2"><Brain size={18} className="mt-0.5 shrink-0 text-accent" /><div className="min-w-0"><b>Аяқталмаған ой бар</b><p className="line-clamp-2 text-sm text-mute [overflow-wrap:anywhere]">{c.text}</p></div></div>
      <div className="flex flex-wrap gap-2"><button className="btn primary" onClick={() => go('library/think/' + c.id)}>Жалғастыру</button><button className="btn" onClick={() => { try { localStorage.setItem(off(c.id), '1'); } catch { /* жад толған */ } redraw((n) => n + 1); }}>Жасыру</button></div>
    </section>
  );
}

// ── Кітапқа қайта оралу: белгіленген жерлерді қарап шығу ──
export function BackToBook({ b, go }: { b: B; go: Go }) {
  const today = useToday(), { cards } = useLib(), [part, setPart] = useState<'p' | 'c' | 'f'>('p'), [text, setText] = useState(''), [next, setNext] = useState('180'), [add, setAdd] = useState(''), [open, setOpen] = useState('');
  const mine = cards.filter((c) => c.book === b.id).sort((x, y) => (parseInt(x.page) || 0) - (parseInt(y.page) || 0) || x.created - y.created), list = mine.filter((c) => c.type === part);
  const done = () => { addRead(b.id, { back: true, done: true, start: today, end: today, format: b.format, summary: text.trim() }); store.patch('book', b.id, { again: next ? addDays(today, +next) : '' }); go('library/b/' + b.id); };
  return (
    <>
      <Top title="Кітапқа қайта оралу" back={() => go('library/b/' + b.id)} /><p className="muted">«{b.title}» · {b.author}</p>
      <Tabs value={part} onChange={setPart} items={[['p', `Қызыл ${mine.filter((c) => c.type === 'p').length}`], ['c', `Қызғылт сары ${mine.filter((c) => c.type === 'c').length}`], ['f', 'Сары']]} />
      <Card title={part === 'p' ? 'Ақуыздарды тексеру: қолданып жүрмін бе?' : part === 'c' ? 'Көмірсуларды қайта оқу' : 'Қызықты үзінділер'}>
        {part === 'f' ? <p>Кітаптың өзін ашып, сары белгілерді шолып шығыңыз. Есте қалғанын қолданасыз, ұмытылғанын іздеп әуре болмайсыз.</p> : !list.length ? <Empty>Бұл кітаптан мұндай белгі сақталмаған.</Empty> : list.map((c) => (
          <div key={c.id} className="flex flex-col gap-2"><CardRow c={c} showBook={false} open={() => setOpen(c.id)} />
            {part === 'p' && <select aria-label={'Мәртебесі: ' + (c.text || c.action)} className="input" value={c.status} onChange={(e) => store.patch('bookcard', c.id, setStatus(c, e.target.value, today))}>{PSTATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}</div>
        ))}
        {part !== 'f' && <button className="btn self-start" onClick={() => setAdd(part)}><Plus size={15} />Жаңа ой қосу</button>}
      </Card>
      <Card>
        <Field strong id="back-text" label="Қайта оралғандағы қорытындым" value={text} onChange={setText} />
        <label className="lbl">Келесі рет қашан ораламын?<select id="back-next" className="input" value={next} onChange={(e) => setNext(e.target.value)}>{AGAIN.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <button className="btn primary min-h-[46px] justify-center" onClick={done}><Check size={17} />Қайта оралдым деп белгілеу</button>
      </Card>
      {add && <CardDrawer type={add} book={b.id} go={go} onClose={() => setAdd('')} />}
      {open && <CardDrawer key={open} id={open} go={go} onClose={() => setOpen('')} />}
    </>
  );
}
export const AGAIN: [string, string][] = [['30', '30 күннен кейін'], ['90', '90 күннен кейін'], ['180', '180 күннен кейін'], ['365', 'Бір жылдан кейін'], ['', 'Жоспарламаймын']];
