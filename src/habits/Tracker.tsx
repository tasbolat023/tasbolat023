import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, X, Upload, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import * as store from '../lib/store';
import { MONTHS, addDays, addMonths, daysInMonth, shortDate, todayKZ } from '../lib/dates';
import { snapJSON } from '../lib/backup';
import { periodOf } from '../lib/period';
import { NEXT, STATUS_NAME, bestStreak, parseWayOfLife, stats, streak, type Imported, type Marks, type Status } from '../lib/track';
import { Card, Head, Tabs, Empty, Stat, Stepper, DeleteButton, useToday } from '../components/ui';
import { baseOf, clean, show, sum, unitOf, type Amounts } from '../lib/amount';
import { AmountCard, AmountPick, UnitForm, type Item } from './Amount';
import { partKind, partsText } from '../lib/parts';
import { SPHERES } from '../lib/life';
import { partsOn } from './Parts';
import { Analysis } from './Analysis';
import { HabitList, Study, HabitSummary } from './Habits';
import { isSecret, secretStudy, setHide, useHide } from '../lib/secret';
import QuitPage from '../pages/Quit';

const DAYS = ['Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сб', 'Жс'];
const weekday = (d: string) => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7;

export function useTracker() {
  const items = store.useList('track') as Item[], marks = store.useList('mark'), hide = useHide();
  return useMemo(() => {
    const by = new Map<string, Marks>(), amt = new Map<string, Amounts>();
    for (const m of marks) {
      if (!by.has(m.habit)) by.set(m.habit, new Map());
      by.get(m.habit)!.set(m.date, m.status as Status);
      if (m.status === 'done') { if (!amt.has(m.habit)) amt.set(m.habit, new Map()); amt.get(m.habit)!.set(m.date, clean(m.amount)); }
    }
    return { items: items.filter((x) => !(hide && isSecret(x))).sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)), by, amt };
  }, [items, marks, hide]);
}

function cycle(habit: string, date: string, now: string, base = 0) {
  const id = `mark:${habit}:${date}`, next = NEXT[now];
  if (partsOn(habit, date).length) return; // подходы не бағыты жазылған күн қате басудан жойылмайды
  if (next) store.put('mark', id, { habit, date, status: next, amount: next === 'done' ? base : 0 });
  else store.remove(id);
}

const STRIPES = 'repeating-linear-gradient(135deg, var(--line) 0 3px, var(--mute) 3px 5px)';
function Cell({ habit, date, status, title, label, onMark, base = 0, amount = 0 }: { base?: number; amount?: number; habit: string; date: string; status: string; title: string; label?: string; onMark?: () => boolean | void }) {
  const today = useToday();
  return (
    <button disabled={date > today} onClick={() => { if (onMark?.() === false) return; cycle(habit, date, status, base); }} data-mark={date} data-status={status}
      aria-label={`${title}, ${shortDate(date)}: ${STATUS_NAME[status]}${status === 'done' && amount ? `, ${show(amount)}` : ''}`}
      className={`flex h-11 min-w-0 items-center justify-center rounded-md text-sm font-semibold disabled:opacity-30 ${date === today ? 'ring-2 ring-accent ring-offset-1 ring-offset-transparent' : ''} ${status === 'done' ? 'bg-ok text-white' : status === 'fail' ? 'bg-bad text-white' : 'bg-soft'}`}
      style={status === 'skip' ? { background: STRIPES } : undefined}>
      {status === 'done' ? (amount ? <span className="tabular-nums">{show(amount)}</span> : <Check size={18} />) : status === 'fail' ? <X size={18} /> : label}
    </button>
  );
}

function Import() {
  const [p, setP] = useState<Imported | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const fresh = p ? p.habits.flatMap((h) => h.marks.map(([date, status]) => ({ id: `mark:track:${h.title}:${date}`, habit: 'track:' + h.title, date, status }))).filter((x) => !store.rawRecord(x.id)) : [];
  const newHabits = p ? p.habits.map((h, i) => ({ ...h, order: i })).filter((h) => !store.rawRecord('track:' + h.title)) : [];
  const total = p ? p.habits.reduce((n, h) => n + h.marks.length, 0) : 0;
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    try { setP(parseWayOfLife(await f.text())); setMsg(''); } catch (err: any) { setP(null); setMsg(err?.message || 'Файл оқылмады.'); }
  };
  const run = async () => {
    setBusy(true);
    try {
      const count = store.allRecords().filter((r) => !r.deleted).length;
      if (count) await store.saveSnapshot({ name: `${todayKZ()} әдеттер импорты алдында`, json: snapJSON(), count }, true);
      store.putMany('track', newHabits.map((h) => ['track:' + h.title, { title: h.title, negative: false, order: h.order, archived: false }]));
      store.putMany('mark', fresh.map(({ id, ...d }) => [id, d]));
      setMsg(`${newHabits.length} әдет, ${fresh.length} белгі қосылды.`); setP(null);
    } catch { setMsg('Енгізу орындалмады, ештеңе өзгерген жоқ.'); }
    setBusy(false);
  };
  return (
    <Card title="Way of Life-тан енгізу">
      <p className="muted">Way of Life-тан CSV етіп шығарылған файлды таңдаңыз. Қайта енгізсеңіз, бар белгілер өзгермейді.</p>
      <label className="btn cursor-pointer self-start"><Upload size={16} />CSV файлын таңдау<input type="file" accept=".csv,text/csv" className="sr-only" aria-label="Way of Life файлы" onChange={pick} /></label>
      {p && <div className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-preview>
        <p>Әдет: <b>{p.habits.length}</b> (жаңасы {newHabits.length})</p>
        <p>Күндер: <b>{shortDate(p.from)} – {shortDate(p.to)}</b></p>
        <p>Белгі: <b>{total}</b> (жаңасы {fresh.length})</p>
        <p>Қате: <b>{p.errors.length}</b></p>
        {p.errors.slice(0, 10).map((x) => <p key={x} className="text-sm text-bad">{x}</p>)}
        <div className="flex gap-2"><button className="btn primary" disabled={busy || (!fresh.length && !newHabits.length)} onClick={() => void run()}>Енгізу</button><button className="btn" onClick={() => setP(null)}>Бас тарту</button></div>
      </div>}
      {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
    </Card>
  );
}

function Notes({ habit }: { habit: string }) {
  const today = useToday();
  const list = store.useList('daynote').filter((n) => n.habit === habit).sort((a, b) => b.date.localeCompare(a.date));
  const [date, setDate] = useState(today), [draft, setDraft] = useState<string | null>(null);
  const saved = list.find((n) => n.date === date)?.text ?? '', text = draft ?? saved;
  const pick = (d: string) => { setDate(d); setDraft(null); };
  const save = () => {
    const id = `daynote:${habit}:${date}`;
    if (text.trim()) store.put('daynote', id, { habit, date, text: text.trim() });
    else store.remove(id);
    setDraft(null);
  };
  return (
    <Card title="Комментарий">
      <input type="date" className="input" aria-label="Комментарий күні" value={date} max={today} onChange={(e) => e.target.value && pick(e.target.value)} />
      <textarea className="input min-h-24" aria-label="Комментарий мәтіні" placeholder="Өзіме жазба" value={text} onChange={(e) => setDraft(e.target.value)} />
      <button className="btn primary self-start" disabled={text.trim() === saved} onClick={save}>Сақтау</button>
      {list.map((n) => (
        <button key={n.id} className="row flex-col !items-stretch text-left" data-daynote onClick={() => pick(n.date)}>
          <span className="text-xs text-mute">{shortDate(n.date)}</span>
          <span className="whitespace-pre-wrap break-words">{n.text}</span>
        </button>
      ))}
    </Card>
  );
}

function Detail({ item, marks, amounts, back }: { item: Item; marks: Marks; amounts: Amounts; back: () => void }) {
  const today = useToday();
  const [month, setMonth] = useState(today.slice(0, 7)), [title, setTitle] = useState(item.title);
  const first = month + '-01', pad = weekday(first), count = daysInMonth(+month.slice(0, 4), +month.slice(5));
  const [sel, setSel] = useState('');
  const save = (patch: Partial<Item>) => { const { id, ...d } = item; store.put('track', id, { ...d, ...patch }); };
  const rows = (['w', 'm', 'y'] as const).map((u) => { const p = periodOf(u, today); return { u, ...stats(marks, p.from, p.to) }; });
  const all = stats(marks), unit = unitOf(item), base = baseOf(item);
  return (
    <>
      <button className="btn self-start" onClick={back}><ArrowLeft size={16} />Барлық әдеттер</button>
      <Card>
        <h2 className="text-lg font-bold">{item.title}</h2>
        <p className="text-sm text-mute">{item.negative ? 'Теріс әдет: жасыл күн = ұстандым' : 'Оң әдет'} · күн сайын</p>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Қатарынан" value={streak(marks, today)} good />
          <Stat label="Ең ұзақ" value={bestStreak(marks)} />
          <Stat label="Барлығы" value={all.done} />
        </div>
        <div data-rates>{rows.map((r) => <p key={r.u} className="flex justify-between gap-3"><span className="text-mute">{r.u === 'w' ? 'Осы апта' : r.u === 'm' ? 'Осы ай' : 'Осы жыл'}</span><b>{r.pct === null ? '—' : r.pct + '%'} <span className="text-xs font-normal text-mute">({r.done} / {r.done + r.skip + r.fail})</span></b></p>)}</div>
        <p className="text-xs text-mute">Пайыз белгіленген күндерден саналады. Барлық уақытта: орындалды {all.done}, өткізілді {all.skip}, орындалмады {all.fail}.</p>
      </Card>
      {unit && <AmountCard item={item} amounts={amounts} />}
      <Card title="Күнтізбе">
        <div className="flex justify-center"><Stepper name="ай" label={`${MONTHS[+month.slice(5) - 1]} ${month.slice(0, 4)}`} onPrev={() => setMonth(addMonths(first, -1).slice(0, 7))} onNext={() => setMonth(addMonths(first, 1).slice(0, 7))} /></div>
        <div className="grid grid-cols-7 gap-1">
          {DAYS.map((d) => <span key={d} className="text-center text-xs text-mute">{d}</span>)}
          {Array.from({ length: pad }, (_, i) => <span key={'p' + i} />)}
          {Array.from({ length: count }, (_, i) => { const d = addDays(first, i); return <Cell key={d} habit={item.id} date={d} status={marks.get(d) ?? ''} title={item.title} label={String(i + 1)} base={base} amount={unit ? amounts.get(d) : 0} onMark={() => { const open = sel === d; setSel(d); if (unit && marks.get(d) === 'done' && !open) return false; }} />; })}
        </div>
        {unit && sel && marks.get(sel) === 'done' && <AmountPick key={sel} item={item} date={sel} amounts={amounts} onDone={() => setSel('')} />}
      </Card>
      <Notes habit={item.id} />
      <Card title="Әдетті өзгерту">
        <div className="flex gap-2"><input className="input min-w-0 flex-1" aria-label="Әдет атауы" value={title} onChange={(e) => setTitle(e.target.value)} /><button className="btn shrink-0" disabled={!title.trim() || title === item.title} onClick={() => save({ title: title.trim(), ...(unit && { unit: item.unit || unit, base }) })}>Сақтау</button></div>
        <UnitForm item={item} save={save} />
        <label className="lbl">Аналитикадағы түрі<select className="input" aria-label="Аналитикадағы түрі" value={item.sphere ?? ''} onChange={(e) => save({ sphere: e.target.value })}>{SPHERES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={!!item.main} onChange={(e) => save({ main: e.target.checked })} />Негізгі әдет (минимум күнде де қалады)</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={item.negative} onChange={(e) => save({ negative: e.target.checked })} />Теріс әдет (бас тартқым келеді)</label>
        <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => { save({ archived: !item.archived }); back(); }}>{item.archived ? 'Қайтару' : 'Архивке'}</button><DeleteButton onDelete={() => { store.remove(item.id); back(); }} /></div>
      </Card>
    </>
  );
}

const HOLD = 1500;
export function Tracker() {
  const { items, by, amt } = useTracker(), today = useToday();
  const [sel, setSel] = useState<{ id: string; date: string } | null>(null);
  const [anchor, setAnchor] = useState(today), [open, setOpen] = useState(''), [title, setTitle] = useState(''), [negative, setNegative] = useState(false), [archive, setArchive] = useState(false);
  // «Қалғаны»: бүгін белгіленген әдет сәл күтіп жоғалады. Соңғы басудан кейін күтеді, сонда тізім саусақтың астында жылжымайды
  const [view, setView] = useState<'left' | 'today'>('left'), [held, setHeld] = useState<string[]>([]), timers = useRef(new Map<string, { ms: number; t: number }>());
  useEffect(() => { const all = timers.current; return () => all.forEach((x) => window.clearTimeout(x.t)); }, []);
  const drop = (id: string) => { timers.current.delete(id); setHeld((l) => l.filter((x) => x !== id)); };
  // кез келген басу күтіп тұрғандардың бәрін қайта санатады; санын таңдап жатқанда (ms = 0) әдет кетпейді
  const hold = (id: string, ms = HOLD) => {
    const all = timers.current; all.set(id, { ms, t: all.get(id)?.t ?? 0 }); setHeld((l) => (l.includes(id) ? l : [...l, id]));
    for (const [k, x] of all) { window.clearTimeout(x.t); if (x.ms) all.set(k, { ms: x.ms, t: window.setTimeout(() => drop(k), x.ms) }); }
  };
  const clearHeld = () => { timers.current.forEach((x) => window.clearTimeout(x.t)); timers.current.clear(); setHeld([]); };
  const week = periodOf('w', anchor), days = Array.from({ length: 7 }, (_, i) => addDays(week.from, i));
  const marked = (x: Item) => !!by.get(x.id)?.get(today), active = items.filter((x) => !x.archived), left = active.filter((x) => !marked(x)).length;
  const hiding = view === 'left' && !archive && days.includes(today), shown = items.filter((x) => x.archived === archive && (!hiding || !marked(x) || held.includes(x.id)));
  const doneToday = active.filter((x) => by.get(x.id)?.get(today) === 'done').length;
  const item = items.find((x) => x.id === open);
  if (item) return <Detail key={item.id} item={item} marks={by.get(item.id) ?? new Map()} amounts={amt.get(item.id) ?? new Map()} back={() => setOpen('')} />;
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || items.some((x) => x.title.toLowerCase() === title.trim().toLowerCase())) return;
    store.put('track', store.newId('track'), { title: title.trim(), negative, order: items.reduce((m, x) => Math.max(m, x.order + 1), 0), archived: false });
    setTitle(''); setNegative(false);
  };
  return (
    <>
      {!items.length && <Import />}
      {items.length > 0 && <Card>
        <p data-today><b className="text-2xl tabular-nums">{doneToday} / {active.length}</b> <span className="text-mute">бүгін орындалды</span></p>
        {!archive && <div className="grid grid-cols-2 gap-1 rounded-xl bg-line p-1" role="group" aria-label="Қай әдеттер көрінеді">{([['left', `Қалғаны · ${left}`], ['today', `Бүгін · ${active.length}`]] as const).map(([v, l]) => <button key={v} data-view={v} aria-pressed={view === v} className={`min-h-[40px] rounded-lg text-sm font-semibold ${view === v ? 'bg-card text-accent' : 'text-mute'}`} onClick={() => { setView(v); clearHeld(); setSel(null); setAnchor(today); }}>{l}</button>)}</div>}
        <div className="flex justify-center"><Stepper name="апта" label={`${shortDate(week.from).slice(0, 5)} – ${shortDate(week.to).slice(0, 5)}`} onPrev={() => setAnchor(addDays(week.from, -7))} onNext={() => setAnchor(addDays(week.from, 7))} /></div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">{days.map((d, i) => <span key={d} className={d === today ? 'font-bold text-accent' : 'text-mute'}>{DAYS[i]}<br />{+d.slice(8)}</span>)}</div>
        <details className="text-xs text-mute"><summary className="cursor-pointer py-1 font-semibold">Қалай белгіленеді?</summary><p className="mt-1">Бір басу: орындалды → өткізілді → орындалмады → бос. Саны бар күнді бассаңыз, алдымен санын өзгерту ашылады. Подходы жазылған күнді тазалау үшін алдымен подходтарды өшіріңіз.{hiding && ' Белгіленгені тізімнен кетеді, «Бүгін» бассаңыз көрінеді.'}</p></details>
        {!archive && <MinDay key={today} items={active.filter((x) => !marked(x))} date={today} />}
      </Card>}
      {items.length > 0 && !shown.length && <Empty>{hiding && active.length ? 'Бүгінгі әдеттердің бәрі белгіленді. Көру не өзгерту үшін «Бүгін» басыңыз.' : 'Бұл жерде әдет жоқ.'}</Empty>}
      {shown.map((x) => {
        const marks = by.get(x.id) ?? new Map(), a: Amounts = amt.get(x.id) ?? new Map(), unit = unitOf(x), week7 = sum(a, week.from, week.to), pick = unit && sel?.id === x.id && marks.get(sel!.date) === 'done' ? sel!.date : '';
        return (
          <div key={x.id} className={`card flex flex-col gap-2 transition-opacity ${hiding && marked(x) && !pick ? 'opacity-60' : ''}`} data-habit={x.title}>
            <button className="flex items-start justify-between gap-3 text-left" onClick={() => setOpen(x.id)}>
              <span className="min-w-0 font-semibold">{x.title}{x.negative && <span className="ml-2 text-xs font-normal text-bad">теріс</span>}</span>
              <span className="shrink-0 rounded-full border border-line px-3 text-sm font-semibold tabular-nums" aria-label="Барлық орындалған күн">{stats(marks).done}</span>
            </button>
            <div className="grid grid-cols-7 gap-1">{days.map((d) => <Cell key={d} habit={x.id} date={d} status={marks.get(d) ?? ''} title={x.title} base={baseOf(x)} amount={unit ? a.get(d) : 0} onMark={() => { const open = sel?.id === x.id && sel.date === d; setSel({ id: x.id, date: d }); if (unit && marks.get(d) === 'done' && !open) return false; if (d === today && hiding) hold(x.id, unit && !marks.get(d) ? (partKind(x) ? 10000 : 6000) : HOLD); }} />)}</div>
            {!pick && days.includes(today) && partsOn(x.id, today).length > 0 && <p className="text-sm" data-today-parts><span className="text-mute">Бүгін: </span>{partsText(partKind(x), partsOn(x.id, today))}</p>}
            {pick ? <AmountPick key={pick} item={x} date={pick} amounts={a} onType={() => { if (pick === today && hiding) hold(x.id, 0); }} onDone={() => { if (pick === today && hiding) hold(x.id, 900); else setSel(null); }} />
              : unit && (week7.total > 0 || marks.get(today) === 'done') && <div className="flex items-center justify-between gap-2 text-sm text-mute" data-week-amount><span>{days.includes(today) ? 'Осы апта' : 'Апта'}: <b>{show(week7.total)} {unit}</b></span>{days.includes(today) && marks.get(today) === 'done' && <button className="min-h-[32px] font-semibold text-accent" onClick={() => setSel({ id: x.id, date: today })}>{a.get(today) ? 'Бүгінгі санын өзгерту' : 'Бүгінгі санын жазу'}</button>}</div>}
          </div>
        );
      })}
      <Card title="Жаңа әдет">
        <form className="flex flex-col gap-2" onSubmit={add}>
          <div className="flex gap-2"><input className="input min-w-0 flex-1" aria-label="Жаңа әдет атауы" placeholder="Атауы" value={title} onChange={(e) => setTitle(e.target.value)} /><button className="btn shrink-0" disabled={!title.trim()}>Қосу</button></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={negative} onChange={(e) => setNegative(e.target.checked)} />Теріс әдет</label>
        </form>
        {items.some((x) => x.archived) && <button className="self-start text-sm text-accent underline" onClick={() => setArchive(!archive)}>{archive ? 'Негізгі тізім' : 'Архив'}</button>}
      </Card>
      {items.length > 0 && <Import />}
    </>
  );
}

function HabitRow({ x, date, by, amt, sel, setSel }: { x: ReturnType<typeof useTracker>['items'][number]; date: string; by: ReturnType<typeof useTracker>['by']; amt: ReturnType<typeof useTracker>['amt']; sel: string; setSel: (v: string) => void }) {
  return (
        <div className="flex flex-col gap-2" data-todayhabit={x.title}><div className="flex items-center gap-3">
          <span className="min-w-0 flex-1 break-words text-sm">{x.title}</span>
          <span className="grid w-14 shrink-0"><Cell habit={x.id} date={date} status={by.get(x.id)?.get(date) ?? ''} title={x.title} base={baseOf(x)} amount={unitOf(x) ? amt.get(x.id)?.get(date) : 0} onMark={() => { const open = sel === x.id; setSel(x.id); if (unitOf(x) && by.get(x.id)?.get(date) === 'done' && !open) return false; }} /></span></div>
          {sel === x.id && unitOf(x) && by.get(x.id)?.get(date) === 'done' && <AmountPick item={x} date={date} amounts={amt.get(x.id) ?? new Map()} onDone={() => setSel('')} />}
        </div>
  );
}
// кешкі бетте тек белгіленбегені: бет ашылған сәттегі тізім, белгілегенде орнынан жоғалмайды
export function EveningHabits({ date }: { date: string }) {
  const { items, by, amt } = useTracker(), [sel, setSel] = useState(''), active = items.filter((x) => !x.archived), [ids] = useState(() => active.filter((x) => !by.get(x.id)?.get(date)).map((x) => x.id)), list = active.filter((x) => ids.includes(x.id)), left = list.filter((x) => !by.get(x.id)?.get(date)).length;
  if (!active.length) return null;
  return <Card title={left ? `Белгіленбеген әдеттер · ${left}` : 'Әдеттер'}>{!left && <p className="text-sm font-semibold text-ok" role="status">Бәрі белгіленді</p>}{list.map((x) => <HabitRow key={x.id} x={x} date={date} by={by} amt={amt} sel={sel} setSel={setSel} />)}</Card>;
}

// Шаршаған күн: 1–3 негізгі әдет қалады, қалғаны «өткізілді» болып белгіленеді. Қайтаруға болады
function MinDay({ items, date }: { items: Item[]; date: string }) {
  const [open, setOpen] = useState(false), [keep, setKeep] = useState<string[]>(() => items.filter((x) => x.main).map((x) => x.id).slice(0, 3)), [done, setDone] = useState<string[]>([]);
  const rest = items.filter((x) => !x.negative && !keep.includes(x.id));
  const run = () => {
    store.list('track').filter((t) => !!t.main !== keep.includes(t.id) && items.some((x) => x.id === t.id)).forEach((t) => store.patch('track', t.id, { main: keep.includes(t.id) }));
    store.putMany('mark', rest.map((x) => [`mark:${x.id}:${date}`, { habit: x.id, date, status: 'skip', amount: 0 }])); setDone(rest.map((x) => x.id)); setOpen(false);
  };
  if (done.length) return <div className="flex items-center justify-between gap-2 text-sm" data-min-done><span className="min-w-0 text-mute">Минимум күн: {done.length} әдет «өткізілді».</span><button type="button" className="btn shrink-0" onClick={() => { done.forEach((id) => { const k = `mark:${id}:${date}`; if (store.get<'mark'>(k)?.status === 'skip') store.remove(k); }); setDone([]); }}>Қайтару</button></div>;
  if (!open) return items.length > 3 ? <button type="button" className="self-start text-sm font-semibold text-accent" data-min-open onClick={() => setOpen(true)}>Бүгін ауыр күн бе? Минимум күн</button> : null;
  return <div className="flex flex-col gap-3 rounded-xl bg-soft p-3" data-min><p className="text-sm">Бүгін міндетті түрде істейтін <b>1–3 әдетті</b> таңдаңыз. Қалғаны «өткізілді» болады, орындалмады емес.</p>
    <div className="flex flex-wrap gap-1.5">{items.filter((x) => !x.negative).map((x) => <button key={x.id} type="button" aria-pressed={keep.includes(x.id)} disabled={!keep.includes(x.id) && keep.length >= 3} onClick={() => setKeep(keep.includes(x.id) ? keep.filter((k) => k !== x.id) : [...keep, x.id])} className={`min-h-[38px] rounded-full border px-3 text-sm ${keep.includes(x.id) ? 'border-accent bg-accent text-white' : 'border-line bg-card'}`}>{x.title}</button>)}</div>
    <div className="flex gap-2"><button type="button" className="btn primary" disabled={!keep.length || !rest.length} onClick={run}>Қалғанын өткізу ({rest.length})</button><button type="button" className="btn" onClick={() => setOpen(false)}>Бас тарту</button></div></div>;
}

// Басты бетте тек қысқа жол: белгілеу бір жерде, «Әдеттер» бетінде
export function TodayHabits({ go }: { go: () => void }) {
  const { items, by } = useTracker(), today = useToday(), active = items.filter((x) => !x.archived), at = (x: Item) => by.get(x.id)?.get(today);
  const done = active.filter((x) => at(x) === 'done').length, left = active.filter((x) => !at(x)).length;
  return (
    <button type="button" className="card w-full gap-2 text-left" data-trackercard onClick={go}>
      <span className="flex w-full items-center justify-between gap-3"><b>🔄 Әдеттер{active.length ? ` · ${done} / ${active.length}` : ''}</b><span className="shrink-0 text-sm font-semibold text-accent">{!active.length ? 'Қосу' : left ? 'Белгілеу' : 'Ашу'} →</span></span>
      {active.length > 0 && <><span className="block h-2 w-full overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-ok" style={{ width: `${(done / active.length) * 100}%` }} /></span><span className={`text-sm ${left ? 'text-mute' : 'font-semibold text-ok'}`}>{left ? `Белгіленбегені: ${left}` : 'Бүгінгі әдеттердің бәрі белгіленді'}</span></>}
    </button>
  );
}

const TABS: [string, string][] = [['day', 'Күнделікті'], ['analysis', 'Анализ'], ['research', 'Зерттеу'], ['quit', 'Зиянды']];

export default function HabitsPage({ arg, sub, go }: { arg?: string; sub?: string; go: (p: string) => void }) {
  const { items, by, amt } = useTracker();
  const hide = useHide(), quits = store.useList('quit'), study = store.useRec<'hstudy'>(arg === 'research' && sub ? sub : ''), closed = hide && !!study && secretStudy(study, quits);
  const tab = TABS.some((t) => t[0] === arg) ? arg! : 'day';
  return (
    <>
      <Head title="Әдеттер">
        <button className="btn" data-hide aria-pressed={hide} aria-label={hide ? 'Бәрін көрсету' : 'Жеке әдеттерді жасыру'} onClick={() => setHide(!hide)}>{hide ? <Eye size={18} /> : <><EyeOff size={18} />Жасыру</>}</button>
      </Head>
      <Tabs value={tab} onChange={(t) => go(t === 'day' ? 'habits' : 'habits/' + t)} items={TABS} />
      {tab === 'day' && <Tracker />}
      {tab === 'analysis' && <><Analysis items={items.filter((x) => !x.archived)} by={by} amt={amt} /><HabitSummary /></>}
      {tab === 'research' && (sub && !closed ? <Study key={sub} id={sub} go={go} /> : <HabitList go={go} />)}
      {tab === 'quit' && <QuitPage key={sub ?? ''} id={sub} go={go} />}
    </>
  );
}
