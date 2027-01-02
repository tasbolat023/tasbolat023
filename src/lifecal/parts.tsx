import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, ZoomIn, ZoomOut } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type LifeEvent, type LifeProf, type LifeSet } from '../lib/types';
import { MONTHS, WEEKDAYS, diffDays, fmtPct, isDate, longDate, parse, shortDate, weekday, addDays, addMonths } from '../lib/dates';
import { Bar, Card, DeleteButton, Drawer, Stat, Stepper } from '../components/ui';
import { Month, Months } from '../components/Calendar';
import { CellCard } from './CellCard';
import { Counts } from './Counts';
import { RATES, WeekSum, useRates } from './Week';
import { COLORS, PEOPLE, ageAt, birthday, dateAt, grid, hex, okBirth, okSpan, profId, stats, weekOf, type Design, type Rate, type Who } from './model';

export type Ev = LifeEvent & { id: string };
export const useSet = (): LifeSet => store.useRec<'lifeset'>('life:set') ?? DEFAULTS.lifeset;
export const useProf = (w: Who): LifeProf => { const p = store.useRec<'lifeprof'>(profId(w)) ?? DEFAULTS.lifeprof; return { ...p, name: p.name || (w === 'me' ? 'Мен' : PEOPLE.find((x) => x[0] === w)![1]), span: okSpan(p.span) ? p.span : 80 }; };
export const useEvents = (w?: Who): Ev[] => store.useList('lifeevent').filter((e) => !w || e.who === w).sort((a, b) => a.date.localeCompare(b.date));
export const color = (s: LifeSet, k: (typeof COLORS)[number][0]) => (hex(s[k]) ? s[k] : COLORS.find((c) => c[0] === k)![2]);
const num = (n: number) => n.toLocaleString('ru-RU');

// Туған күн мен болжамды жас: профильде де, жалпы баптауда да осы бір форма
export function ProfileForm({ who, today, onDone }: { who: Who; today: string; onDone?: () => void }) {
  const p = useProf(who), [d, setD] = useState({ name: p.name, birth: p.birth, span: String(p.span) }), [msg, setMsg] = useState('');
  const save = (e: React.FormEvent) => {
    e.preventDefault(); const span = Number(d.span);
    if (!okBirth(d.birth, today)) return setMsg('Туған күнді дұрыс жазыңыз: ол бүгіннен кейін болмауы керек.');
    if (!okSpan(span)) return setMsg('Болжамды жас 1 мен 130 арасындағы бүтін сан болсын.');
    store.put('lifeprof', profId(who), { ...p, name: d.name.trim() || p.name, birth: d.birth, span }); setMsg('Сақталды.'); onDone?.();
  };
  return (
    <form noValidate className="flex flex-col gap-2" onSubmit={save} data-form={who}>
      <label className="lbl">Аты<input id={`name-${who}`} className="input" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></label>
      <div className="grid grid-cols-2 gap-2"><label className="lbl min-w-0">Туған күні<input id={`birth-${who}`} type="date" max={today} className="input" value={d.birth} onChange={(e) => setD({ ...d, birth: e.target.value })} /></label>
        <label className="lbl min-w-0">Болжамды жас<input id={`span-${who}`} type="number" inputMode="numeric" min={1} max={130} className="input" value={d.span} onChange={(e) => setD({ ...d, span: e.target.value })} /></label></div>
      <p className="text-xs text-mute">Болжамды жас шек емес, тек есептеу үшін. Кез келген уақытта өзгертіңіз.</p>
      <div className="flex items-center gap-3"><button className="btn primary">Сақтау</button>{msg && <span role="status" className="text-sm font-semibold">{msg}</span>}</div>
    </form>
  );
}

export function EventForm({ ev, who, date, onDone }: { ev?: Ev; who?: Who; date?: string; onDone: () => void }) {
  const [d, setD] = useState<LifeEvent>(ev ?? { ...DEFAULTS.lifeevent, who: who ?? 'me', date: date ?? '' }), ok = d.title.trim() && isDate(d.date);
  return (
    <form className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-event-form onSubmit={(e) => { e.preventDefault(); if (!ok) return; const { id: _, ...data } = { id: '', ...d }; store.put('lifeevent', ev?.id ?? store.newId('lifeevent'), { ...data, title: d.title.trim() }); onDone(); }}>
      <label className="lbl">Оқиға<input id="ev-title" className="input" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></label>
      <div className="grid grid-cols-2 gap-2"><label className="lbl min-w-0">Күні<input id="ev-date" type="date" className="input" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></label>
        <label className="lbl min-w-0">Кімнің өмірінде<select id="ev-who" className="input" value={d.who} onChange={(e) => setD({ ...d, who: e.target.value })}>{PEOPLE.map(([v, l]) => <option key={v} value={v}>{v === 'me' ? 'Менің' : l}</option>)}</select></label></div>
      <label className="lbl">Жазба<textarea id="ev-note" className="input grow-area" rows={2} value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} /></label>
      <div className="flex gap-2"><button className="btn primary" disabled={!ok}>Сақтау</button><button type="button" className="btn" onClick={onDone}>Бас тарту</button></div>
    </form>
  );
}
export function EventList({ items, onOpen, names }: { items: Ev[]; onOpen?: (d: string) => void; names?: boolean }) {
  const [edit, setEdit] = useState('');
  return <div className="flex flex-col gap-2">{items.map((e) => edit === e.id ? <EventForm key={e.id} ev={e} onDone={() => setEdit('')} /> : (
    <div key={e.id} data-event={e.title} className="flex items-start justify-between gap-2 rounded-xl bg-soft p-3">
      <button type="button" className="min-w-0 text-left" disabled={!onOpen} style={{ opacity: 1 }} onClick={() => onOpen?.(e.date)}><b className="block text-sm [overflow-wrap:anywhere]">{e.title}</b><span className="text-xs text-mute">{shortDate(e.date)}{names && ` · ${PEOPLE.find((p) => p[0] === e.who)?.[1] ?? ''}`}</span>{e.note && <span className="block whitespace-pre-wrap text-sm text-mute [overflow-wrap:anywhere]">{e.note}</span>}</button>
      <span className="flex shrink-0 gap-1"><button type="button" className="icon-btn" aria-label={`Өңдеу: ${e.title}`} onClick={() => setEdit(e.id)}><Pencil size={15} /></button><DeleteButton label="" confirm="Жою" onDelete={() => store.remove(e.id)} /></span>
    </div>))}</div>;
}

function Grid({ birth, span, today, design, events, rates, set, sel, pick }: { birth: string; span: number; today: string; design: Design; events: Ev[]; rates: Map<string, Rate> | null; set: LifeSet; sel: [string, string] | null; pick: (d: string, end: string) => void }) {
  const g = useMemo(() => grid(birth, span, today, design, events.map((e) => e.date)), [birth, span, today, design, events.map((e) => e.date).join()]);
  // бір өлшемдегі шаршылар: апта 1×1, ай мен жыл жазық; әр 10 жылдан кейін саңылау
  const cw = design === 'weeks' ? 1 : design === 'months' ? 4.4 : 5.2, ch = design === 'weeks' ? 1 : design === 'months' ? 1.7 : 4, L = 3.6, gap = design === 'years' ? 0 : 0.6;
  const X = (c: number) => L + c * cw, Y = (r: number) => 1.6 + r * ch + Math.floor(r / 10) * gap, W = X(g.cols), H = Y(g.rows - 1) + ch;
  type C = (typeof g.cells)[number];
  const path = (f: (c: C) => unknown, p = 0) => g.cells.filter(f).map((c) => `M${(X(c.col) + p).toFixed(2)} ${(Y(c.row) + p).toFixed(2)}h${(cw - 0.2 - 2 * p).toFixed(2)}v${(ch - 0.2 - 2 * p).toFixed(2)}h-${(cw - 0.2 - 2 * p).toFixed(2)}z`).join('');
  const rate = (c: C) => (rates?.size && c.state !== 'left' ? rates.get(weekOf(dateAt(birth, c.from), dateAt(birth, c.to))) : undefined), outline = !hex(set.left);
  const click = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    let best = g.cells[0], d = Infinity; for (const c of g.cells) { const v = Math.hypot(X(c.col) + cw / 2 - x, Y(c.row) + ch / 2 - y); if (v < d) { d = v; best = c; } }
    pick(dateAt(birth, best.from), dateAt(birth, best.to));
  };
  // жақындату: түймемен немесе екі саусақпен; үлкейген тор өз ішінде жылжиды
  const [zoom, setZoom] = useState(1), box = useRef<HTMLDivElement>(null), at = useRef<{ x: number; y: number; px: number; py: number } | null>(null), live = useRef(1); live.current = zoom;
  const from = sel ? diffDays(birth, sel[0]) : -1, cell = g.cells.find((c) => c.from === from), aim = cell ?? g.cells.find((c) => c.state === 'today') ?? g.cells[0];
  const to = (z: number, p?: { x: number; y: number }) => {
    const el = box.current!, n = Math.min(6, Math.max(1, z)); if (n === live.current) return;
    // саусақтың астындағы (не таңдалған) шаршы орнында қалады
    at.current = p ? { x: (el.scrollLeft + p.x) / el.scrollWidth, y: (el.scrollTop + p.y) / el.scrollHeight, px: p.x, py: p.y } : { x: (X(aim.col) + cw / 2) / W, y: (Y(aim.row) + ch / 2) / H, px: el.clientWidth / 2, py: Math.min(el.clientHeight, innerHeight * 0.6) / 2 };
    live.current = n; setZoom(n);
  };
  const zoomTo = useRef(to); zoomTo.current = to;
  useLayoutEffect(() => { const el = box.current, a = at.current; if (!el || !a) return; el.scrollLeft = a.x * el.scrollWidth - a.px; el.scrollTop = a.y * el.scrollHeight - a.py; at.current = null; }, [zoom]);
  useEffect(() => {
    const el = box.current!; let d0 = 0, z0 = 1; const gap = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const start = (e: TouchEvent) => { if (e.touches.length === 2) { d0 = gap(e.touches); z0 = live.current; } };
    const move = (e: TouchEvent) => { if (e.touches.length !== 2 || !d0) return; e.preventDefault(); const r = el.getBoundingClientRect(), t = e.touches; zoomTo.current(Math.round(z0 * (gap(t) / d0) * 20) / 20, { x: (t[0].clientX + t[1].clientX) / 2 - r.left, y: (t[0].clientY + t[1].clientY) / 2 - r.top }); };
    const end = (e: TouchEvent) => { if (e.touches.length < 2) d0 = 0; };
    el.addEventListener('touchstart', start, { passive: true }); el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); };
  }, []);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-2">
    <div className="flex items-center gap-2"><button type="button" className="btn" aria-label="Жақындату" disabled={zoom >= 6} onClick={() => to(Math.floor(zoom) + 1)}><ZoomIn size={17} />Жақындату</button><button type="button" className="icon-btn" aria-label="Алыстату" disabled={zoom <= 1} onClick={() => to(Math.ceil(zoom) - 1)}><ZoomOut size={17} /></button>{zoom > 1 && <button type="button" className="text-sm font-semibold text-accent" onClick={() => to(1)}>Толық көрсету</button>}</div>
    <div ref={box} data-zoom={zoom} className={`overflow-auto rounded-lg ${zoom > 1 ? 'max-h-[62vh]' : ''}`} style={{ touchAction: 'pan-x pan-y' }}>
    <svg data-lifegrid={design} data-cells={g.cells.length} viewBox={`0 0 ${W} ${H}`} className="block cursor-pointer select-none" style={{ width: `${zoom * 100}%`, maxWidth: 'none' }} role="img" aria-label="Өмір торы. Бөлігін басыңыз, көк болып белгіленеді." onClick={click}>
      <path d={path((c) => c.state === 'past' && !rate(c))} fill={color(set, 'past')} /><path d={path((c) => c.state === 'left', outline ? 0.06 : 0)} {...(outline ? { fill: 'none', stroke: 'color-mix(in srgb, var(--mute) 45%, transparent)', strokeWidth: 0.1 } : { fill: set.left })} />
      {RATES.map(([v, , , c]) => <path key={v} data-rate={v} d={path((x) => rate(x) === v)} fill={c} />)}
      <path data-now d={path((c) => c.state === 'today' && !rate(c))} fill={color(set, 'today')} /><path d={path((c) => c.state === 'today' && rate(c))} fill="none" stroke={color(set, 'today')} strokeWidth={0.25} />
      <g data-events={g.cells.filter((c) => c.event).length} fill={color(set, 'event')} stroke="var(--card)" strokeWidth={0.1}>{g.cells.filter((c) => c.event).map((c) => <circle key={c.from} cx={X(c.col) + (cw - 0.2) / 2} cy={Y(c.row) + (ch - 0.2) / 2} r={design === 'weeks' ? 0.27 : 0.45} />)}</g>
      {cell && <rect data-picked x={X(cell.col) - 0.18} y={Y(cell.row) - 0.18} width={cw + 0.16} height={ch + 0.16} rx={0.18} fill="#2f7bff" stroke="var(--ink)" strokeWidth={0.22} />}
      {design === 'years' ? Array.from({ length: g.rows }, (_, i) => <text key={i} x={0} y={Y(i) + 2.4} fontSize={1.5} fill="var(--mute)">{i * 10}</text>) : Array.from({ length: Math.ceil(g.rows / 10) }, (_, i) => <text key={i} x={0} y={Y(i * 10) + 1.1} fontSize={1.5} fill="var(--mute)">{i * 10}</text>)}
      {design === 'years' ? null : <text x={L} y={1.1} fontSize={1.3} fill="var(--mute)">{design === 'weeks' ? 'бір қатар: бір жас, бір шаршы: бір апта' : 'бір қатар: бір жас, бір шаршы: бір ай'}</text>}
    </svg></div></div>
  );
}

function DayCard({ who, birth, span, day, today, events, onDay, onClose }: { who: Who; birth: string; span: number; day: string; today: string; events: Ev[]; onDay: (d: string) => void; onClose: () => void }) {
  const [adding, setAdding] = useState(false), s = stats(birth, span, day), away = diffDays(today, day), here = events.filter((e) => e.date === day), before = day < birth, turns = birthday(birth, ageAt(birth, day)) === day;
  return (
    <Drawer title={longDate(day)} sub={`${WEEKDAYS[weekday(day)]} · ${away === 0 ? 'бүгін' : away < 0 ? `${num(-away)} күн бұрын` : `${num(away)} күннен кейін`}`} onClose={onClose}>
      <div className="flex justify-between"><button className="btn" onClick={() => onDay(addDays(day, -1))}><ChevronLeft size={16} />Алдыңғы</button><button className="btn" onClick={() => onDay(addDays(day, 1))}>Келесі<ChevronRight size={16} /></button></div>
      {before ? <p data-day-stats>Туған күнге дейін {num(diffDays(day, birth))} күн.</p> : <div className="flex flex-col gap-3" data-day-stats>
        {turns && <p className="banner">{day === birth ? 'Дүниеге келген күні' : `${ageAt(birth, day)} жасқа толатын күн`}</p>}
        <div className="grid grid-cols-2 gap-2"><div className="col-span-2"><Stat label="Осы күнгі жасы" value={s.text} /></div><Stat label="Өмірінің нешінші күні" value={num(s.lived + 1)} /><Stat label="Нешінші аптасы" value={num(Math.floor(s.lived / 7) + 1)} /><Stat label={`${span} жасқа дейін (болжам)`} value={s.over ? 'асып кетті' : `${num(s.left)} күн`} /><Stat label="Болжамнан өткені" value={fmtPct(s.pct)} /></div></div>}
      <b className="text-sm">Маңызды оқиғалар</b><EventList items={here} />
      {adding ? <EventForm key={day} who={who} date={day} onDone={() => setAdding(false)} /> : <button className="btn self-start" onClick={() => setAdding(true)}>Осы күнге оқиға қосу</button>}
    </Drawer>
  );
}

export function LifeView({ who, today }: { who: Who; today: string }) {
  const p = useProf(who), set = useSet(), events = useEvents(who), allRates = useRates(), [edit, setEdit] = useState(false), [cur, setCur] = useState(today), [span, setSpan] = useState<[string, string] | null>(null), [day, setDay] = useState(''), [inside, setInside] = useState(false);
  const days = React.useRef<HTMLDivElement>(null), wide = window.innerWidth >= 700;
  if (!okBirth(p.birth, today)) return <Card title={p.name}><p>Күнтізбе ашылуы үшін туған күнді жазыңыз.</p><ProfileForm who={who} today={today} /></Card>;
  const s = stats(p.birth, p.span, today), on = (k: string) => !set.hide.includes(k), { y, m } = parse(cur), design = (['weeks', 'months', 'years'].includes(set.design) ? set.design : 'weeks') as Design;
  const rates = who === 'me' && design === 'weeks' ? allRates : null;
  // көк шаршыны қайта басса, іші ашылады
  const pick = (a: string, b: string) => { if (span?.[0] === a) return setInside(true); setSpan([a, b]); setCur(a); };
  const move = (n: number) => { const { cells } = grid(p.birth, p.span, today, design), at = cells.findIndex((c) => dateAt(p.birth, c.from) === span?.[0]), c = cells[at + n]; if (at >= 0 && c) { setSpan([dateAt(p.birth, c.from), dateAt(p.birth, c.to)]); setCur(dateAt(p.birth, c.from)); } };
  const picked = span && (() => { const age = ageAt(p.birth, span[0]), n = diffDays(birthday(p.birth, age), span[0]); return `${age} жас${design === 'weeks' ? `, ${Math.floor(n / 7) + 1}-апта` : design === 'months' ? `, ${Math.round(n / 30.44) + 1}-ай` : ''}`; })();
  const tint = (k: 'past' | 'today') => (hex(set[k]) ? set[k] : '');
  const style = { ...(tint('past') && { '--ok': `color-mix(in srgb, ${set.past} 55%, var(--ink))`, '--ok-soft': `${set.past}33` }), ...(tint('today') && { '--accent': set.today }) } as React.CSSProperties;
  const mark = (d: string) => ({ cls: [d < p.birth ? 'out' : d < today ? 'past' : '', d === p.birth && 'start', d === today && 'today', span && d >= span[0] && d <= span[1] && design !== 'years' && 'selected'].filter(Boolean).join(' '), dot: events.some((e) => e.date === d), dot2: d >= p.birth && d.slice(5) === birthday(p.birth, parse(d).y - parse(p.birth).y).slice(5), label: d === today ? 'бүгін' : '' });
  return (
    <>
      <Card title={p.name} action={<button className="text-sm font-semibold text-accent" onClick={() => setEdit(!edit)}>{edit ? 'Жабу' : 'Өңдеу'}</button>}>
        <p className="muted">Туған күні: {longDate(p.birth)}</p>
        {edit && <ProfileForm who={who} today={today} onDone={() => setEdit(false)} />}
        <div className="grid grid-cols-2 gap-2" data-stats>
          {on('age') && <div className="col-span-2"><Stat label="Қазіргі жасы" value={s.text} good /></div>}
          {on('lived') && <div className={on('left') ? '' : 'col-span-2'}><Stat label="Өмір сүрген күндері" value={num(s.lived)} /></div>}
          {on('left') && <div className={on('lived') ? '' : 'col-span-2'}><Stat label={`${p.span} жасқа дейін (болжам)`} value={s.over ? 'асып кетті' : `${num(s.left)} күн`} /></div>}
          {on('next') && <div className="col-span-2"><Stat label={`Келесі туған күні: ${longDate(s.next)}`} value={s.nextIn === 0 ? `Бүгін ${s.turns} жасқа толды` : `${num(s.nextIn)} күннен кейін ${s.turns} жас`} /></div>}
        </div>
        {on('pct') && <div className="flex flex-col gap-1" data-pct><div className="flex justify-between text-sm"><b>{fmtPct(s.pct)} өтті</b><span className="text-mute">{p.span} жас бойынша</span></div><Bar pct={s.pct} label="Болжамды өмірдің өткені" /></div>}
        <p className="text-xs text-mute">{p.span} жас — тек болжам, нақты өмір ұзақтығы емес. Оны «Өңдеу» арқылы ауыстырасыз.{s.over && ' Қазіргі жас болжамнан асты, қаласаңыз үлкейтіңіз.'}</p>
      </Card>
      {who === 'me' && <Counts left={s.left} span={p.span} />}
      <Card title="Өмір торы"><Grid birth={p.birth} span={p.span} today={today} design={design} events={events} rates={rates} set={set} sel={span} pick={pick} />
        {span ? <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-accent-soft p-3" data-picked-info><span className="min-w-0 text-sm"><b className="block">{picked}</b>{shortDate(span[0])} – {shortDate(span[1])}</span><button className="btn primary" onClick={() => setInside(true)}>Ішін ашу</button></div> : <p className="muted">Шаршыны бассаңыз, көк болып белгіленеді. Қайта бассаңыз, іші ашылып, толық ақпараты шығады.</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">{COLORS.map(([k, l]) => <React.Fragment key={k}><span className="flex items-center gap-1.5"><i className={k === 'event' ? 'mx-0.5 h-2 w-2 rounded-full' : 'h-3 w-3 rounded-sm'} style={k === 'left' && !hex(set.left) ? { border: '1px solid var(--mute)' } : { background: color(set, k) }} />{k === 'past' && rates ? 'Өткен, бағаланбаған' : l}</span>{k === 'past' && rates && RATES.map(([v, , t, c]) => <span key={v} className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm" style={{ background: c }} />{t}</span>)}</React.Fragment>)}</div>
        {rates && <WeekSum rates={rates} />}</Card>
      <div ref={days} className="flex scroll-mt-4 flex-col gap-3 [&>section.card]:self-stretch" style={style} data-days>
        <div className="flex flex-wrap items-center justify-between gap-2"><Stepper name={wide ? 'жыл' : 'ай'} label={wide ? y : `${MONTHS[m - 1]} ${y}`} onPrev={() => setCur(addMonths(cur, wide ? -12 : -1))} onNext={() => setCur(addMonths(cur, wide ? 12 : 1))} />
          <input type="date" aria-label="Күнге өту" className="input !w-auto" value={cur} onChange={(e) => { if (isDate(e.target.value)) { setCur(e.target.value); setDay(e.target.value); } }} /></div>
        {wide ? <Months year={y} onSelect={setDay} mark={mark} /> : <Month big year={y} month={m} onSelect={setDay} mark={mark} />}
        <p className="muted">Күнді бассаңыз, оның статистикасы шығады.</p>
      </div>
      {events.length > 0 && <Card title="Маңызды оқиғалар"><EventList items={events} onOpen={(d) => { setCur(d); setDay(d); }} /></Card>}
      {inside && span && !day && <CellCard title={String(picked)} who={who} birth={p.birth} span={p.span} from={span[0]} to={span[1]} today={today} design={design} events={events} onMove={move} onDay={setDay} onCalendar={() => { setInside(false); setTimeout(() => days.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); }} onClose={() => setInside(false)} />}
      {day && <DayCard who={who} birth={p.birth} span={p.span} day={day} today={today} events={events} onDay={(d) => { setDay(d); setCur(d); }} onClose={() => setDay('')} />}
    </>
  );
}
