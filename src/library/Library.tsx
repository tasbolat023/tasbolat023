// «Менің кітапханам»: алты дербес бөлім. Ойлар кітаптың ішінде емес, екі орталықта жиналады
import React, { useState } from 'react';
import { ArrowLeft, BarChart3, BookOpen, Brain, Headphones, ImagePlus, Landmark, Pencil, Plus, RotateCcw } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type Book } from '../lib/types';
import { addDays, shortDate } from '../lib/dates';
import { SAFE, shrink } from '../lib/photo';
import { Bar, Card, DeleteButton, Drawer, Empty, Field, Head, useToday } from '../components/ui';
import { BSTATUS, backsOf, hm, lastRead, minutesOf, openRun, pctRead, runsOf, sameBook, statusOf, timesRead, type B, type C, type R } from './model';
import { addRead, dayText, finishRead, photoId, removeBook, setMinutes, startRead, useLib } from './data';
import { COLOR, CardDrawer, CardRow, Carbs, Chips, Dot, Proteins } from './Cards';
import { AGAIN, BackToBook, Recall, Review, Session } from './Think';
import { Stats } from './Stats';

type Go = (p: string) => void;
const bstatus = (k: string, run?: R) => (run?.format === 'audio' ? (k === 'again' ? 'Қайта тыңдап жатырмын' : 'Тыңдап жатырмын') : BSTATUS.find((x) => x[0] === k)![1]);

export function Cover({ b, size = 'h-24 w-16' }: { b: B; size?: string }) {
  const p = store.useRec<'bookphoto'>(photoId(b.id));
  // мұқаба фотосы жоқ болса, орын алмайды
  return p && SAFE.test(p.data) ? <img src={p.data} alt="" className={`${size} shrink-0 rounded-md object-cover`} /> : null;
}

function BookForm({ id, onClose, go }: { id?: string; onClose: () => void; go: Go }) {
  const today = useToday(), { books } = useLib(), old = id ? store.get<'book'>(id) : undefined;
  const [b, setB] = useState<Book>(() => old ?? DEFAULTS.book), [state, setState] = useState('plan'), [start, setStart] = useState(today), [end, setEnd] = useState(''), [err, setErr] = useState('');
  const [photo, setPhoto] = useState(() => (id && store.get<'bookphoto'>(photoId(id))?.data) || ''), set = (p: Partial<Book>) => setB({ ...b, ...p }), twin = sameBook(books, b.title, b.author, id);
  const save = (e: React.FormEvent) => {
    e.preventDefault(); if (!b.title.trim()) return setErr('Кітаптың атауын жазыңыз.');
    if (twin) return setErr('Бұл кітап кітапханаңызда бар. Қайта оқысаңыз, сол кітаптан «Қайта оқуды бастау» дегенді басыңыз.');
    if (!id && state === 'done' && start && end && end < start) return setErr('Аяқталған күні басталған күнінен бұрын болмауы керек.');
    const key = id ?? store.newId('book'), now = id ? store.get<'book'>(id) ?? b : b;
    store.put('book', key, { ...now, title: b.title.trim(), author: b.author.trim(), topic: b.topic.trim(), pages: b.pages, format: b.format, note: b.note, created: now.created || Date.now() });
    const had = store.get<'bookphoto'>(photoId(key));
    if (photo && photo !== had?.data) store.put('bookphoto', photoId(key), { book: key, data: photo }); else if (!photo && had) store.remove(photoId(key));
    if (!id && state === 'reading') startRead(key, start || today, b.format);
    if (!id && state === 'done') addRead(key, { format: b.format, start, end, done: true, page: b.pages });
    onClose(); if (!id) go('library/b/' + key);
  };
  const file = async (f?: File) => { if (!f) return; try { setPhoto(await shrink(f, 420, 0.75)); setErr(''); } catch { setErr('Бұл сурет ашылмады. Басқасын таңдап көріңіз.'); } };
  return (
    <Drawer title={id ? 'Кітапты өзгерту' : 'Жаңа кітап'} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={save} data-book-form>
        <label className="lbl">Атауы<input id="book-title" autoFocus={!id} className="input" value={b.title} onChange={(e) => set({ title: e.target.value })} /></label>
        <label className="lbl">Авторы<input id="book-author" className="input" value={b.author} onChange={(e) => set({ author: e.target.value })} /></label>
        {twin && <div className="flex items-center justify-between gap-2 rounded-lg bg-soft px-3 py-2 text-sm" data-twin><span>«{twin.title}» кітапханаңызда бар.</span><button type="button" className="btn" onClick={() => { onClose(); go('library/b/' + twin.id); }}>Ашу</button></div>}
        <Chips label="Форматы" value={b.format} onChange={(format) => set({ format })} items={[['', 'Оқимын'], ['audio', 'Тыңдаймын']]} />
        {!id && <div className="lbl">Мәртебесі<Chips label="Мәртебесі" value={state} onChange={(v) => { setState(v); setStart(v === 'done' ? '' : today); }} items={[['plan', 'Жоспарлап жүрмін'], ['reading', b.format ? 'Тыңдап жатырмын' : 'Оқып жатырмын'], ['done', 'Бұрын аяқтағанмын']]} /></div>}
        {!id && state !== 'plan' && <div className="grid grid-cols-2 gap-2"><label className="lbl">Басталған күні<input id="book-start" type="date" max={today} className="input" value={start} onChange={(e) => setStart(e.target.value)} /></label>{state === 'done' && <label className="lbl">Аяқталған күні<input id="book-end" type="date" max={today} className="input" value={end} onChange={(e) => setEnd(e.target.value)} /></label>}</div>}
        {!id && state === 'done' && <p className="muted">Күні есіңізде болмаса, бос қалдырыңыз.</p>}
        <div className="grid grid-cols-2 gap-2"><label className="lbl">Тақырыбы<input id="book-topic" className="input" list="book-topics" value={b.topic} onChange={(e) => set({ topic: e.target.value })} /><datalist id="book-topics">{[...new Set(books.map((x) => x.topic).filter(Boolean))].map((t) => <option key={t}>{t}</option>)}</datalist></label>
          {b.format !== 'audio' && <label className="lbl">Бет саны<input id="book-pages" type="number" min={0} max={20000} inputMode="numeric" className="input" value={b.pages || ''} onChange={(e) => set({ pages: Math.min(20000, Math.max(0, Math.round(Number(e.target.value)) || 0)) })} /></label>}</div>
        <div className="flex items-center gap-3">{photo && <img src={photo} alt="Мұқаба" className="h-24 w-16 rounded-md object-cover" />}<label className="btn cursor-pointer"><ImagePlus size={16} />{photo ? 'Мұқабаны ауыстыру' : 'Мұқаба суреті'}<input id="book-photo" type="file" accept="image/*" className="sr-only" onChange={(e) => void file(e.target.files?.[0])} /></label>{photo && <button type="button" className="btn" onClick={() => setPhoto('')}>Алып тастау</button>}</div>
        {err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}
        <button className="btn primary min-h-[46px] justify-center">Сақтау</button>
      </form>
    </Drawer>
  );
}

function FinishForm({ b, run, onClose }: { b: B; run: R; onClose: () => void }) {
  const today = useToday(), [end, setEnd] = useState(today), [summary, setSummary] = useState(run.summary), [next, setNext] = useState('90'), [sure, setSure] = useState(false), [err, setErr] = useState('');
  const save = (e: React.FormEvent) => { e.preventDefault(); if (!sure) return setErr('Аяқтағаныңызды растаңыз.'); if (!end || end > today) return setErr('Аяқталған күнін тексеріңіз.'); if (run.start && end < run.start) return setErr(`Аяқталған күні басталған күнінен (${shortDate(run.start)}) бұрын болмауы керек.`); finishRead(b.id, { end, summary, again: next ? addDays(end, +next) : '' }); onClose(); };
  return (
    <Drawer title="Кітапты аяқтау" sub={b.title} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={save} data-finish>
        <label className="lbl">Аяқталған күні<input id="finish-end" type="date" max={today} min={run.start} className="input" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        <Field strong id="finish-summary" label="Қысқаша қорытынды: бұл кітаптан не алдым?" rows={4} value={summary} onChange={setSummary} />
        <label className="lbl">Маңызды жерлеріне қашан ораламын?<select id="finish-next" className="input" value={next} onChange={(e) => setNext(e.target.value)}>{AGAIN.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="flex min-h-[40px] items-center gap-2 font-medium"><input id="finish-sure" type="checkbox" className="h-5 w-5" checked={sure} onChange={(e) => { setSure(e.target.checked); setErr(''); }} />Иә, {run.format === 'audio' ? 'тыңдап' : 'оқып'} шықтым</label>
        {err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}
        <button className="btn primary min-h-[46px] justify-center">Аяқталды деп белгілеу</button>
      </form>
    </Drawer>
  );
}

// бүгін қай бетке жетті, қанша минут
function Progress({ b, run }: { b: B; run: R }) {
  const today = useToday(), [day, setDay] = useState(''), d = day || today, audio = run.format === 'audio', mins = run.mins[d] ?? 0;
  return (
    <div className="flex flex-col gap-3" data-progress>
      <div className="grid grid-cols-2 gap-2">
        {!audio && <label className="lbl">Қай беттемін<input id="run-page" type="number" min={0} inputMode="numeric" className="input" value={run.page || ''} onChange={(e) => { const n = Math.max(0, Math.round(Number(e.target.value)) || 0); store.patch('bookread', run.id, { page: b.pages ? Math.min(b.pages, n) : n }); }} /></label>}
        <label className="lbl">{audio ? 'Тыңдалған уақыт, мин' : 'Оқыған уақыт, мин'}<input id="run-mins" type="number" min={0} max={1440} inputMode="numeric" className="input" value={mins || ''} onChange={(e) => setMinutes(run.id, d, Number(e.target.value))} /></label>
      </div>
      <div className="flex flex-wrap items-center gap-2">{[15, 30].map((n) => <button key={n} className="btn" onClick={() => setMinutes(run.id, d, (store.get<'bookread'>(run.id)?.mins[d] ?? 0) + n)}>+{n} мин</button>)}<label className="flex min-w-0 items-center gap-2 text-sm text-mute">Күні<input type="date" aria-label="Қай күнгі уақыт" max={today} min={run.start} className="input !w-auto !py-1 text-sm" value={d} onChange={(e) => setDay(e.target.value)} /></label></div>
    </div>
  );
}

function RunRow({ r, n }: { r: R; n: number }) {
  const today = useToday(), [edit, setEdit] = useState(false), [err, setErr] = useState('');
  const date = (k: 'start' | 'end') => (e: React.ChangeEvent<HTMLInputElement>) => { const next = { start: r.start, end: r.end, [k]: e.target.value }; if (next.start && next.end && next.end < next.start) return setErr('Аяқталған күні басталған күнінен бұрын болмауы керек.'); if (e.target.value > today) return setErr('Бұл күн әлі келген жоқ.'); setErr(''); store.patch('bookread', r.id, { [k]: e.target.value }); };
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-run={r.back ? 'back' : n}>
      <div className="flex items-start justify-between gap-2"><div className="min-w-0 text-sm"><b>{r.back ? 'Қайта оралу' : `${n}-${r.format === 'audio' ? 'тыңдау' : 'оқу'}`}</b><span className="block text-mute">{r.back ? dayText(r.end) : `${dayText(r.start)} – ${r.done ? dayText(r.end) : 'жалғасуда'}`}{minutesOf(r) > 0 && ` · ${hm(minutesOf(r))}`}</span></div><button className="icon-btn" aria-label={`Өзгерту: ${r.back ? 'қайта оралу' : n + '-оқу'}`} aria-expanded={edit} onClick={() => setEdit(!edit)}><Pencil size={15} /></button></div>
      {r.summary && !edit && <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{r.summary}</p>}
      {edit && <>
        {!r.back && <div className="grid grid-cols-2 gap-2"><label className="lbl">Басталған күні<input type="date" max={today} className="input" value={r.start} onChange={date('start')} /></label>{r.done && <label className="lbl">Аяқталған күні<input type="date" max={today} className="input" value={r.end} onChange={date('end')} /></label>}</div>}
        {err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}
        <Field id={'sum-' + r.id} label="Қорытынды" value={r.summary} onChange={(summary) => store.patch('bookread', r.id, { summary })} />
        <DeleteButton label="Осы кезеңді жою" onDelete={() => store.remove(r.id)} />
      </>}
    </div>
  );
}

function BookPage({ b, go }: { b: B; go: Go }) {
  const today = useToday(), { reads, cards } = useLib(), runs = runsOf(reads, b.id), run = openRun(runs), st = statusOf(runs), mine = cards.filter((c) => c.book === b.id).sort((x, y) => Number(y.star) - Number(x.star) || x.created - y.created), pct = pctRead(b, run ?? runs[runs.length - 1]);
  const [edit, setEdit] = useState(false), [finish, setFinish] = useState(false), [add, setAdd] = useState(''), [open, setOpen] = useState(''), [start, setStart] = useState(today), [format, setFormat] = useState(b.format);
  const history = [...runs.map((r, i) => ({ r, n: i + 1 })), ...backsOf(reads, b.id).map((r) => ({ r, n: 0 }))].sort((x, y) => (y.r.start || y.r.end).localeCompare(x.r.start || x.r.end) || y.r.created - x.r.created);
  return (
    <>
      <div className="flex items-center justify-between"><button className="btn" onClick={() => go('library')}><ArrowLeft size={16} />Кітаптар</button><button className="icon-btn" aria-label="Кітапты өзгерту" onClick={() => setEdit(true)}><Pencil size={16} /></button></div>
      <Card>
        <div className="flex gap-4"><Cover b={b} size="h-36 w-24" /><div className="flex min-w-0 flex-1 flex-col gap-1"><h1 className="text-xl font-bold leading-tight [overflow-wrap:anywhere]">{b.title}</h1><span className="text-mute">{b.author}</span><span className="text-sm text-mute">{[b.topic, b.pages > 0 && `${b.pages} бет`, b.format === 'audio' && 'аудио'].filter(Boolean).join(' · ')}</span><b className="text-sm text-accent" data-status={st}>{bstatus(st, run)}</b>{timesRead(runs) > 0 && <span className="text-sm text-mute">{timesRead(runs)} рет аяқталған</span>}</div></div>
        {run ? <>{pct !== null && run.format !== 'audio' && <div className="flex items-center gap-3"><div className="flex-1"><Bar pct={pct} label="Оқылғаны" /></div><span className="text-sm tabular-nums">{run.page} / {b.pages}</span></div>}<Progress b={b} run={run} /><button className="btn primary min-h-[46px] justify-center" onClick={() => setFinish(true)}>Кітапты аяқтадым</button></>
          : <div className="flex flex-col gap-3 border-t border-line pt-3"><div className="grid grid-cols-2 gap-2"><label className="lbl">Басталған күні<input id="start-date" type="date" max={today} className="input" value={start} onChange={(e) => setStart(e.target.value)} /></label><label className="lbl">Форматы<select id="start-format" className="input" value={format} onChange={(e) => setFormat(e.target.value)}><option value="">Оқимын</option><option value="audio">Тыңдаймын</option></select></label></div><button className={`btn min-h-[46px] justify-center ${st === 'plan' ? 'primary' : ''}`} onClick={() => startRead(b.id, start && start <= today ? start : today, format)}>{st === 'plan' ? <BookOpen size={17} /> : <RotateCcw size={17} />}{st === 'plan' ? (format ? 'Тыңдауды бастау' : 'Оқуды бастау') : 'Қайта оқуды бастау'}</button></div>}
      </Card>
      <Card title="Кітаптан не аламын?">
        {([['p', 'Ақуыз', 'өмірге енгіземін'], ['c', 'Көмірсу', 'кейін ойланамын']] as const).map(([k, l, s]) => <div key={k} className="flex flex-col gap-2"><div className="flex items-center justify-between gap-2"><span className="flex min-w-0 items-center gap-2"><Dot type={k} /><span><b>{l}</b> <span className="text-sm text-mute">{s}</span></span></span><button className="btn shrink-0" aria-label={l + ' қосу'} onClick={() => setAdd(k)}><Plus size={16} />Қосу</button></div>{mine.filter((c) => c.type === k).map((c) => <CardRow key={c.id} c={c} showBook={false} open={() => setOpen(c.id)} />)}</div>)}
        <div className="flex items-start gap-2"><span className="pt-1.5"><i className="block h-3 w-3 rounded-full" style={{ background: COLOR.f }} /></span><p className="min-w-0"><b>Май</b> <span className="text-sm text-mute">қызық қана болса, кітаптың өзінде сары түспен белгілеңіз. Көшірудің қажеті жоқ.</span></p></div>
      </Card>
      {timesRead(runs) > 0 && <Card title="Қайта оралу"><label className="lbl">Келесі оралатын күн<input id="book-again" type="date" className="input" value={b.again} onChange={(e) => store.patch('book', b.id, { again: e.target.value })} /></label><button className="btn self-start" onClick={() => go('library/back/' + b.id)}>Белгіленген жерлерін қарау</button></Card>}
      <Card title="Жеке ескертпе"><textarea id="book-note" aria-label="Жеке ескертпе" rows={2} className="input grow-area" value={b.note} onChange={(e) => store.patch('book', b.id, { note: e.target.value })} />
        <label className="flex min-h-[40px] items-center gap-2"><input id="book-classic" type="checkbox" className="h-5 w-5" checked={b.classic} onChange={(e) => store.patch('book', b.id, { classic: e.target.checked })} />Классика: қайта-қайта оралатын кітабым</label></Card>
      {history.length > 0 && <Card title="Оқу тарихы">{history.map(({ r, n }) => <RunRow key={r.id} r={r} n={n} />)}</Card>}
      <div className="flex flex-col items-start gap-1"><DeleteButton label="Кітапты жою" confirm={mine.length ? `Растау: ${mine.length} ойымен бірге` : 'Растау: жою'} onDelete={() => { go('library'); removeBook(b.id); }} /><span className="muted">Себеттен қайтаруға болады (Баптаулар).</span></div>
      {edit && <BookForm id={b.id} go={go} onClose={() => setEdit(false)} />}{finish && run && <FinishForm b={b} run={run} onClose={() => setFinish(false)} />}
      {add && <CardDrawer type={add} book={b.id} go={go} onClose={() => setAdd('')} />}{open && <CardDrawer key={open} id={open} go={go} onClose={() => setOpen('')} />}
    </>
  );
}

function Books({ go }: { go: Go }) {
  const { books, reads, cards } = useLib(), [add, setAdd] = useState(false), [f, setF] = useState('all'), [kind, setKind] = useState('all'), [q, setQ] = useState('');
  const rows = books.map((b) => { const runs = runsOf(reads, b.id); return { b, runs, st: statusOf(runs), n: cards.filter((c) => c.book === b.id).length }; }).sort((x, y) => BSTATUS.findIndex((s) => s[0] === x.st) - BSTATUS.findIndex((s) => s[0] === y.st) || lastRead(y.runs).localeCompare(lastRead(x.runs)) || y.b.created - x.b.created);
  const fit = rows.filter((r) => (kind === 'all' || (r.b.format === 'audio' || r.runs.some((x) => x.format === 'audio')) === (kind === 'audio'))), needle = q.trim().toLowerCase(), list = fit.filter((r) => (f === 'all' || r.st === f) && (!needle || [r.b.title, r.b.author, r.b.topic].join(' ').toLowerCase().includes(needle)));
  // бәрінің күйі бірдей «Аяқталды» болса не күйі бойынша сүзілсе, оны әр жолда қайталамаймыз
  const mixed = f === 'all' && rows.some((r) => r.st !== 'done');
  const audio = rows.some((r) => r.b.format === 'audio' || r.runs.some((x) => x.format === 'audio'));
  return (
    <>
      <Head title="Кітапхана" sub={books.length ? 'Көп оқу емес, оқығанды қолдану маңызды' : undefined}><button className="btn primary" onClick={() => setAdd(true)}><Plus size={16} />Кітап қосу</button></Head>
      {books.length > 0 && <div className="flex flex-col gap-2">{audio && <Chips label="Форматы" value={kind} onChange={setKind} items={[['all', 'Барлық формат'], ['text', 'Оқылатын'], ['audio', 'Аудиокітаптар']]} />}
        {books.length > 3 && <Chips label="Мәртебесі" value={f} onChange={setF} items={[['all', `Барлығы ${fit.length}`], ...BSTATUS.flatMap(([k, l]): [string, string][] => { const n = fit.filter((r) => r.st === k).length; return n || f === k ? [[k, `${l} ${n}`]] : []; })]} />}
        {books.length > 7 && <input type="search" className="input" aria-label="Кітап іздеу" placeholder="Кітап, автор, тақырып…" value={q} onChange={(e) => setQ(e.target.value)} />}</div>}
      {!books.length && <Card><b>Бірінші кітабыңызды қосыңыз</b><p>Оқып отырып үш түрлі белгі қоясыз:</p><ul className="flex flex-col gap-2 text-sm"><li className="flex items-start gap-2"><span className="pt-1"><Dot type="p" /></span><span><b>Ақуыз:</b> өмірге енгізетін әдіс</span></li><li className="flex items-start gap-2"><span className="pt-1"><Dot type="c" /></span><span><b>Көмірсу:</b> кейін ойланатын ой</span></li><li className="flex items-start gap-2"><span className="pt-1"><i className="block h-3 w-3 rounded-full" style={{ background: COLOR.f }} /></span><span><b>Май:</b> қызық қана, кітаптың ішінде қалады</span></li></ul><p className="muted">Бір кітаптан бір ғана ой шықса да жеткілікті.</p></Card>}
      {books.length > 0 && !list.length && <Empty>Мұндай кітап табылмады.</Empty>}
      <div className="grid gap-2 md:grid-cols-2">{list.map(({ b, runs, st, n }) => { const pct = pctRead(b, openRun(runs)); return (
        <button key={b.id} className="card !flex-row !gap-3 !py-3 text-left" data-book={b.title} onClick={() => go('library/b/' + b.id)}><Cover b={b} size="h-16 w-11" /><span className="flex min-w-0 flex-1 flex-col gap-0.5"><b className="[overflow-wrap:anywhere]">{b.title}</b>{b.author && <span className="truncate text-sm text-mute">{b.author}</span>}{mixed && <span className="text-sm font-medium text-accent">{bstatus(st, openRun(runs))}</span>}{pct !== null && <span className="mt-1 flex items-center gap-2"><span className="flex-1"><Bar pct={pct} label={b.title} /></span><span className="text-xs tabular-nums text-mute">{pct}%</span></span>}<span className="flex items-center gap-1 text-xs text-mute">{b.format === 'audio' && <Headphones size={13} aria-label="Аудио" />}{[st === 'done' && lastRead(runs) && shortDate(lastRead(runs)), n > 0 && `${n} ой`, b.classic && 'классика'].filter(Boolean).join(' · ')}</span></span></button>); })}</div>
      {add && <BookForm go={go} onClose={() => setAdd(false)} />}
    </>
  );
}

function Classics({ go }: { go: Go }) {
  const today = useToday(), { books, reads, cards } = useLib(), list = books.filter((b) => b.classic).sort((a, b) => a.title.localeCompare(b.title)), rest = books.filter((b) => !b.classic), [open, setOpen] = useState('');
  return (
    <>
      <Head title="Классика" sub="Қайта-қайта оралатын ерекше кітаптар" />
      {!list.length && <Card><Empty>Мұнда кітапты тек өзіңіз қосасыз. Ерекше құнды деп тапқан кітабыңызды таңдаңыз.</Empty></Card>}
      {list.map((b) => { const runs = runsOf(reads, b.id), mine = cards.filter((c) => c.book === b.id), top = mine.filter((c) => c.star); return (
        <Card key={b.id}><div className="flex gap-4" data-classic={b.title}><Cover b={b} /><div className="min-w-0 flex-1"><button className="text-left text-lg font-bold [overflow-wrap:anywhere]" onClick={() => go('library/b/' + b.id)}>{b.title}</button><p className="muted">{b.author}</p><dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 text-sm"><dt className="text-mute">Оқылды</dt><dd>{timesRead(runs)} рет</dd><dt className="text-mute">Соңғы рет</dt><dd>{lastRead(runs) ? shortDate(lastRead(runs)) : '—'}</dd><dt className="text-mute">Сақталған ой</dt><dd>{mine.length}</dd></dl></div></div>
          <label className="lbl">Қайта оқуға жоспарланған күн<input type="date" aria-label={'Қайта оқу күні: ' + b.title} className={`input ${b.again && b.again <= today ? '!border-accent' : ''}`} value={b.again} onChange={(e) => store.patch('book', b.id, { again: e.target.value })} /></label>
          {top.length > 0 ? <><b className="text-sm">Ең маңызды ойлар</b>{top.map((c: C) => <CardRow key={c.id} c={c} showBook={false} open={() => setOpen(c.id)} />)}</> : mine.length > 0 && <p className="muted">Ойдың ішінен «Ең маңызды деп белгілеу» дегенді бассаңыз, осында тұрады.</p>}
          <button className="btn self-start" onClick={() => store.patch('book', b.id, { classic: false })}>Классикадан алу</button></Card>); })}
      {rest.length > 0 && <label className="lbl">Классикаға қосу<select id="classic-add" className="input" value="" onChange={(e) => e.target.value && store.patch('book', e.target.value, { classic: true })}><option value="">Кітап таңдаңыз…</option>{rest.map((b) => { const n = cards.filter((c) => c.book === b.id).length; return <option key={b.id} value={b.id}>{b.title}{n ? ` (${n} ой)` : ''}</option>; })}</select></label>}
      {open && <CardDrawer key={open} id={open} go={go} onClose={() => setOpen('')} />}
    </>
  );
}

const TABS = [['', 'Кітаптар', BookOpen], ['p', 'Ақуыздар', null], ['c', 'Көмірсулар', null], ['review', 'Қайталау', Brain], ['classic', 'Классика', Landmark], ['stats', 'Статистика', BarChart3]] as const;
export default function LibraryPage({ arg = '', sub, go }: { arg?: string; sub?: string; go: Go }) {
  const { books, cards } = useLib(), book = books.find((b) => b.id === sub), card = cards.find((c) => c.id === sub && c.type === 'c');
  if (arg === 'think' && card) return <Session key={card.id} c={card} go={go} />;
  if (arg === 'recall' && card) return <Recall key={card.id} c={card} go={go} />;
  if (arg === 'back' && book) return <BackToBook key={book.id} b={book} go={go} />;
  const tab = TABS.some((t) => t[0] === arg) ? arg : arg === 'think' || arg === 'recall' ? 'review' : '';
  return (
    <>
      <nav className="grid grid-cols-3 gap-1.5 sm:grid-cols-6" aria-label="Кітапхана бөлімдері">{TABS.map(([k, l, Icon]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k ? 'library/' + k : 'library')} className={`flex min-h-[42px] min-w-0 items-center justify-center gap-1.5 rounded-xl border px-1 text-[13px] font-semibold ${tab === k ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-card text-mute'}`}>{Icon ? <Icon size={15} className="shrink-0" /> : <Dot type={k} />}<span className="truncate">{l}</span></button>)}</nav>
      {arg === 'b' && book ? <BookPage key={book.id} b={book} go={go} /> : tab === 'p' ? <Proteins open={sub} go={go} /> : tab === 'c' ? <Carbs open={sub} go={go} /> : tab === 'review' ? <Review go={go} /> : tab === 'classic' ? <Classics go={go} /> : tab === 'stats' ? <Stats go={go} /> : <Books go={go} />}
    </>
  );
}
