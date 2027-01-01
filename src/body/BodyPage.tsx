// «Дене динамикасы»: шолу, талдау, фото, тарих
import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronRight, Pencil, Plus } from 'lucide-react';
import * as store from '../lib/store';
import { MONTHS, WD, addMonths, daysInMonth, iso, longDate, parse, shortDate, weekday } from '../lib/dates';
import { periodLabel, periodOf, shiftPeriod } from '../lib/period';
import { Bar, Card, DeleteButton, Empty, Stat, Stepper, Tabs } from '../components/ui';
import { pct as share, sum as eat, type M } from '../food/model';
import { EACH, NEED, RATED, byDate, kg, overdue, parseKg, signed, sum, versus, weeks, weightGoal, weights, withFood, type B, type P, type Range } from './model';
import { dropEntry, saveSet, syncGoal, useAim, useBody, useHide, usePhotos } from './data';
import { BodyForm } from './Form';
import { WeightChart } from './Chart';
import { Unlock, useGuard } from './Guard';
import { HideButton, Photos, Thumb } from './Photos';

type Go = (p: string) => void;
const TABS: [string, string][] = [['', 'Шолу'], ['stats', 'Талдау'], ['photos', 'Фото'], ['log', 'Тарих']];
export function BodyPage({ sub = '', today, go }: { sub?: string; today: string; go: Go }) {
  const all = useBody(), photos = usePhotos(), tab = TABS.some((t) => t[0] === sub) ? sub : '', [form, setForm] = useState<string | null>(sub === 'new' ? today : null), [msg, setMsg] = useState(''), edit = (d: string) => { setMsg(''); setForm(d); };
  const has = all.some((b) => b.date === today) || photos.some((p) => p.date === today), empty = !all.length && !photos.length;
  return (
    <div className="flex flex-col gap-3" data-body={tab || 'home'}>
      {!empty && <Tabs value={tab} onChange={(t) => go('food/body' + (t ? '/' + t : ''))} items={TABS} />}
      {msg && <p role="status" className="text-sm font-semibold text-ok">{msg}</p>}
      {empty && <Unlock />}{empty ? <Card title="Дене динамикасы"><p>Аптасына бір рет салмағыңызды жазып, фото түсіресіз. Өзгеріс графиктен де, суреттен де көрінеді.</p><p className="text-sm text-mute">Өлшеу дәл шығуы үшін: аптаның бір күні, таңертең, тамақтан бұрын.</p><button className="btn primary min-h-[48px] justify-center" onClick={() => edit(today)}><Plus size={18} />Бірінші өлшеу</button></Card>
        : tab === 'stats' ? <Stats all={all} today={today} /> : tab === 'photos' ? <Photos all={all} photos={photos} today={today} edit={edit} /> : tab === 'log' ? <Log all={all} photos={photos} today={today} edit={edit} /> : <Home all={all} photos={photos} today={today} edit={edit} has={has} go={go} />}
      {form !== null && <BodyForm key={form} date={form} onClose={() => { setForm(null); if (sub === 'new') go('food/body'); }} onSaved={setMsg} open={setForm} />}
    </div>
  );
}

function Home({ all, photos, today, edit, has, go }: { all: B[]; photos: P[]; today: string; edit: (d: string) => void; has: boolean; go: Go }) {
  const l = weights(all), a = useAim(all), last = l[l.length - 1], prev = l[l.length - 2], days = byDate(photos), pd = [...days.keys()].sort().pop(), pic = pd ? days.get(pd)![0] : undefined, [hide, flip] = useHide(), late = overdue(all, today), change = last && l.length > 1 ? last.weight - l[0].weight : null, down = a.target ? a.target < a.start : true;
  const { state } = useGuard();
  return (
    <>
      <Unlock />
      {state === 'off' && photos.length > 0 && <button className="row justify-between gap-3 text-left text-sm" data-guard-hint onClick={() => go('food/body/photos')}><span><b className="block">Фотоларды шифрлауды қосыңыз</b><span className="text-mute">Әзірге олар тек осы құрылғыда тұр</span></span><ChevronRight size={16} className="shrink-0 text-accent" /></button>}
      <section className="card !gap-3" data-body-hero>
        <div className="flex items-stretch gap-3"><div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5"><span className="text-sm text-mute">Қазіргі салмақ</span><span className="text-4xl font-bold tabular-nums" data-now>{last ? kg(last.weight) : '—'}<small className="ml-1 text-base font-semibold text-mute">кг</small></span>{last && <span className="text-sm text-mute">{last.date === today ? 'Бүгін' : longDate(last.date)}</span>}{prev && <span className="text-sm">Алдыңғысынан <b className={last.weight === prev.weight ? '' : last.weight < prev.weight === down ? 'text-ok' : 'text-warn'}>{signed(last.weight - prev.weight)} кг</b></span>}</div>
          {pic && <div className="flex w-24 shrink-0 flex-col gap-1"><button aria-label="Соңғы фото, галереяны ашу" className="overflow-hidden rounded-xl bg-soft" onClick={() => go('food/body/photos')}><Thumb p={pic} hide={hide} /></button><span className="flex items-center justify-between text-[11px] text-mute">{shortDate(pd!).slice(0, 5)}<HideButton hide={hide} flip={flip} /></span></div>}</div>
        <div className="grid grid-cols-3 gap-2" data-body-stats><Stat label="Алғашқы" value={l[0] ? kg(l[0].weight) : '—'} /><Stat label="Мақсат" value={a.target ? kg(a.target) : '—'} /><Stat label="Өзгеріс" value={signed(change)} /></div>
        <AimBar all={all} />
        <button className="btn primary min-h-[48px] justify-center" onClick={() => edit(today)}>{has ? <Pencil size={17} /> : <Plus size={18} />}{has ? 'Бүгінгі өлшеуді өзгерту' : late ? `Апталық өлшеу (соңғысы ${late} күн бұрын)` : 'Өлшеу қосу'}</button>
      </section>
      {l.length > 0 && <Card title="Салмақ" action={<button className="text-sm font-semibold text-accent" onClick={() => go('food/body/stats')}>Талдау</button>}>{l.length > 1 ? <WeightChart list={l.slice(-26)} target={a.target} down={down} /> : <p className="text-sm text-mute">Келесі өлшеуден кейін сызық шығады.</p>}{l.length > 26 && <p className="text-xs text-mute">Соңғы 26 өлшеу. Қалғаны «Талдауда».</p>}</Card>}
    </>
  );
}

function AimBar({ all }: { all: B[] }) {
  const a = useAim(all), goals = store.useList('goal'), cand = weightGoal(goals), [open, setOpen] = useState(false), [t, setT] = useState(''), [s, setS] = useState(''), [err, setErr] = useState('');
  const start = () => { setT(a.target ? kg(a.target) : ''); setS(a.set.start ? kg(a.set.start) : ''); setErr(''); setOpen(true); };
  const save = () => { const x = parseKg(t), y = s.trim() ? parseKg(s) : 0; if (!x || (s.trim() && !y)) return setErr('20 мен 400 кг аралығындағы санды жазыңыз.'); if (a.goal) store.patch('goal', a.set.goalId, { target: x }); saveSet({ target: x, start: y }); setOpen(false); };
  // байланыста мақсаттың бағыты да қойылады, сонда пайызы дұрыс шығады
  const link = () => { const g = goals.find((x) => x.id === cand.id)!, from = a.start || g.from || 0; store.patch('goal', g.id, { from: from > g.target ? from : g.from }); saveSet({ goalId: g.id, target: g.target }); syncGoal(); setOpen(false); };
  const x = a.aim, form = open && <div className="flex flex-col gap-3 rounded-xl bg-soft p-3" data-aim-form>
    <div className="grid grid-cols-2 gap-2"><label className="lbl min-w-0">Мақсатты салмақ<input id="aim-target" className="input" inputMode="decimal" value={t} onChange={(e) => setT(e.target.value)} /></label><label className="lbl min-w-0">Бастапқы салмақ<input id="aim-start" className="input" inputMode="decimal" placeholder={a.first ? kg(a.first) : ''} value={s} onChange={(e) => setS(e.target.value)} /></label></div><p className="text-xs text-mute">Бастапқысын бос қалдырсаңыз, алғашқы өлшеу алынады.</p>{err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}
    <div className="flex flex-wrap gap-2"><button className="btn primary" onClick={save}>Сақтау</button><button className="btn" onClick={() => setOpen(false)}>Бас тарту</button>{(a.target > 0 || a.set.goalId) && <DeleteButton label="Мақсатты алу" confirm="Растау: алу" onDelete={() => { saveSet({ target: 0, goalId: '' }); setOpen(false); }} />}</div></div>;
  return <div className="flex flex-col gap-2" data-aim>
    {x ? <><Bar pct={x.pct} label="Мақсатқа жету" /><p className="text-sm" data-aim-text>{x.done ? <b className="text-ok">Мақсатқа жеттіңіз</b> : <><b>{x.pct}%</b> · {x.change === 0 ? 'әзірге өзгеріс жоқ' : `${kg(Math.abs(x.change))} кг ${x.change < 0 ? 'кетті' : 'қосылды'}`} · <b>{kg(x.left)} кг қалды</b></>}</p></> : a.target > 0 && <p className="text-sm text-mute">Салмақ жазылса, мақсатқа жету осында есептеледі.</p>}
    {a.goal && !open && <p className="text-xs text-mute [overflow-wrap:anywhere]">Мақсатпен байланысқан: «{a.goal.title}»</p>}
    {!open && !a.goal && cand && <button className="row justify-between gap-3 text-left text-sm" data-aim-link onClick={link}><span className="min-w-0 [overflow-wrap:anywhere]">«{cand.title}» мақсатымен байланыстыру ({kg(cand.target)} кг)</span><ChevronRight size={16} className="shrink-0 text-accent" /></button>}
    {form || <button className="self-start text-sm font-semibold text-accent" onClick={start}>{a.target ? 'Мақсатты өзгерту' : 'Мақсатты салмақ қою'}</button>}</div>;
}

const UNITS: [Range, string][] = [['w', 'Апта'], ['m', 'Ай'], ['q', 'Тоқсан'], ['y', 'Жыл'], ['all', 'Барлығы']];
function Stats({ all, today }: { all: B[]; today: string }) {
  const [unit, setUnit] = useState<Range>('m'), [anchor, setAnchor] = useState(today), meals = store.useList('meal') as M[], a = useAim(all), p = unit === 'all' ? null : periodOf(unit, anchor), s = sum(all, p?.from, p?.to), v = versus(all, unit, anchor), down = a.target ? a.target < a.start : true, link = useMemo(() => withFood(all, meals), [all, meals]);
  const move = (n: number) => { const q = shiftPeriod(p!, n); if (q.from <= today) setAnchor(q.from <= today && today <= q.to ? today : q.from); }, f = p ? eat(meals, p.from, p.to) : eat(meals, '', '9999'), tone = (n: number) => (r0(n) ? (n < 0 === down ? 'text-ok' : 'text-warn') : '');
  return (
    <>
      <Tabs value={unit} onChange={(u) => { setUnit(u); setAnchor(today); }} items={UNITS} />
      {p && <div className="flex justify-center"><Stepper name="кезең" label={periodLabel(p)} onPrev={() => move(-1)} onNext={() => move(1)} /></div>}
      {!s.n ? <Card><p className="muted" data-empty>Бұл кезеңде өлшеу жоқ.</p></Card> : <>
        <Card title="Салмақ"><div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-body-sum><Stat label="Басында" value={`${kg(s.first)} кг`} /><Stat label="Соңында" value={`${kg(s.last)} кг`} /><Stat label="Ең төмен" value={`${kg(s.min)} кг`} /><Stat label="Ең жоғары" value={`${kg(s.max)} кг`} /><Stat label="Орташа" value={`${kg(s.avg)} кг`} /><Stat label="Өзгеріс" value={s.diff === null ? '—' : <span className={tone(s.diff)}>{signed(s.diff)} кг</span>} /><Stat label="Өзгеріс, %" value={s.pct === null ? '—' : `${signed(s.pct)}%`} /><Stat label="Өлшеу саны" value={s.n} /></div>{s.n === 1 && <p className="text-xs text-mute">Бір ғана өлшеу бар, сондықтан өзгеріс есептелмейді.</p>}
          {unit !== 'all' && <div className="border-t border-line pt-2 text-sm" data-versus>{v ? <>Өткен кезеңге қарағанда: орташасы <b className={tone(v.avg)}>{signed(v.avg)} кг</b> ({kg(v.before.avg)} → {kg(s.avg)}), соңғысы <b className={tone(v.last)}>{signed(v.last)} кг</b>.</> : <span className="text-mute">Өткен кезеңде өлшеу жоқ, салыстыру шықпайды.</span>}</div>}</Card>
        <Card title="Динамикасы"><WeightChart key={unit + anchor} list={s.list} target={a.target} down={down} height="h-64" /><p className="text-xs text-mute">Күндік ауытқу қалыпты нәрсе (су, тамақ). Апталық орташаға қараған дұрыс.</p></Card></>}
      <Card title="Тамақтанумен қатар"><div className="flex flex-col gap-2 text-sm" data-body-food>{f.total > 0 && s.n > 0 ? <p>Осы кезеңде: {f.total} тамақтану жазбасы{f.rated >= RATED ? `, артық тоқтық ${f.extra}/${f.rated} (${share(f.extra, f.rated)}%)` : ', тоқтық белгілері аз'}. Салмақ өзгерісі: <b>{s.diff === null ? '—' : `${signed(s.diff)} кг`}</b>.</p> : <p className="text-mute">Бұл кезеңде тамақтану мен салмақ жазбасы қатар жоқ.</p>}
        {link.more && link.less ? <><p>Артық тоқтық көбірек болған {link.more.n} аптадан кейін орташа салмақ өзгерісі <b>{signed(link.more.diff)} кг</b>, азырақ болған {link.less.n} аптадан кейін <b>{signed(link.less.diff)} кг</b>.</p><p className="text-xs text-mute">Бұл тек қатар келуі, себебі деген сөз емес. Барлық {link.weeks} жарамды апта алынды.</p></> : <p className="text-xs text-mute" data-few>Байланысын қарауға дерек аз: {link.weeks}/{NEED} апта. Қатар екі аптада салмақ, аптасына кемі {RATED} тоқтық белгісі және әр топта {EACH} апта керек.</p>}</div></Card>
    </>
  );
}
const r0 = (n: number) => Math.round(n * 10) !== 0;

function Log({ all, photos, today, edit }: { all: B[]; photos: P[]; today: string; edit: (d: string) => void }) {
  const [month, setMonth] = useState(today.slice(0, 8) + '01'), [q, setQ] = useState(''), [count, setCount] = useState(8), { y, m } = parse(month), pics = byDate(photos), rec = new Map(all.map((b) => [b.date, b])), [hide] = useHide();
  // тек фотосы бар күн де тарихта көрінеді
  const rows = [...all, ...[...pics.keys()].filter((d) => !rec.has(d)).map((d) => ({ id: 'body:' + d, date: d, weight: 0, note: '' }))], t = q.trim().toLowerCase().replace(',', '.'), hit = (b: B) => !t || [longDate(b.date).toLowerCase(), shortDate(b.date), b.date, String(b.weight), b.note.toLowerCase()].some((x) => x.replace(',', '.').includes(t)), list = weeks(rows).map((w) => ({ ...w, list: w.list.filter(hit) })).filter((w) => w.list.length);
  return (
    <>
      <Card title="Күнтізбе"><div className="flex justify-center"><Stepper name="ай" label={`${MONTHS[m - 1]} ${y}`} onPrev={() => setMonth(addMonths(month, -1))} onNext={() => addMonths(month, 1) <= today && setMonth(addMonths(month, 1))} /></div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-mute">{WD.map((w) => <span key={w}>{w}</span>)}</div>
        <div className="grid grid-cols-7 gap-1" data-body-cal>{Array.from({ length: weekday(month) }, (_, i) => <span key={'e' + i} />)}{Array.from({ length: daysInMonth(y, m) }, (_, i) => { const d = iso(y, m, i + 1), b = rec.get(d), n = pics.get(d)?.length ?? 0, on = b || n; return <button key={d} data-day={d} disabled={d > today} aria-label={`${longDate(d)}: ${b?.weight ? kg(b.weight) + ' кг' : 'салмақ жоқ'}${n ? `, ${n} фото` : ''}`} className={`flex min-h-[46px] min-w-0 flex-col items-center justify-center rounded-lg text-sm ${on ? 'bg-accent-soft font-semibold' : d > today ? 'opacity-40' : 'bg-soft'} ${d === today ? 'ring-2 ring-accent' : ''}`} onClick={() => edit(d)}>{i + 1}{on ? <span className="text-[10px] tabular-nums text-accent">{b?.weight ? kg(b.weight) : 'фото'}</span> : null}</button>; })}</div><p className="text-xs text-mute">Күнді бассаңыз, жазбасы ашылады. Бос күнге де қоса аласыз.</p></Card>
      <Card title="Өлшемдер"><input className="input" aria-label="Тарихтан іздеу" placeholder="Іздеу: күні, салмағы, түсініктеме" value={q} onChange={(e) => { setQ(e.target.value); setCount(8); }} />
        {!list.length && <Empty>Табылмады.</Empty>}
        {list.slice(0, count).map((w) => <div key={w.from} className="flex flex-col gap-2 border-t border-line pt-3 first-of-type:border-0" data-week={w.from}><div className="flex items-baseline justify-between gap-3 text-sm"><span className="text-mute">{shortDate(w.from).slice(0, 5)} – {shortDate(w.to)}</span>{w.avg !== null && <span className="tabular-nums"><span className="text-mute">орташа</span> <b>{kg(w.avg)}</b>{w.diff !== null && <span className="text-mute"> ({signed(w.diff)})</span>}</span>}</div>
          {w.list.map((b) => { const p = pics.get(b.date)?.[0]; return <button key={b.date} data-entry={b.date} className="flex items-center gap-3 rounded-xl bg-soft p-2 text-left" onClick={() => edit(b.date)}>{p ? <span className="w-10 shrink-0 overflow-hidden rounded-lg"><Thumb p={p} hide={hide} /></span> : <span className="w-10 shrink-0" />}<span className="min-w-0 flex-1"><b className="tabular-nums">{b.weight ? `${kg(b.weight)} кг` : 'Тек фото'}</b><span className="block text-sm text-mute">{longDate(b.date)}, {WD[weekday(b.date)]}{(pics.get(b.date)?.length ?? 0) > 1 ? ` · ${pics.get(b.date)!.length} фото` : ''}</span>{b.note && <span className="block text-sm [overflow-wrap:anywhere]">{b.note}</span>}</span><Pencil size={15} className="shrink-0 text-mute" /></button>; })}</div>)}
        {list.length > count && <button className="btn self-start" onClick={() => setCount(count + 12)}>Тағы көрсету ({list.length - count} апта)</button>}</Card>
    </>
  );
}

// ── басқа бөлімдерге ── басты бетте тек апталық өлшеу уақыты келгенде шығады
export function DashBody({ go }: { go: Go }) {
  const all = useBody(), today = new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10), late = overdue(all, today); if (!late) return null;
  return <button className="row justify-between gap-3 text-left text-sm" data-dash-body onClick={() => go('food/body/new')}><span><b className="block">Апталық өлшеу</b><span className="text-mute">Соңғысы {late} күн бұрын</span></span><ArrowRight size={18} className="shrink-0 text-accent" /></button>;
}
