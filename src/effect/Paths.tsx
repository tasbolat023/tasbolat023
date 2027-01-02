// «Тиімділік» негізгі беті: тақырып, А нүктесі, Б нүктесі, арасындағы әрекеттер
import React, { useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type PAct, type Path } from '../lib/types';
import { addDays, isDate, shortDate, weekday } from '../lib/dates';
import { toNumber } from '../lib/money';
import { CopyButton } from '../kaizen/parts';
import { Card, DeleteButton, Drawer, Empty, Head, useToday } from '../components/ui';
import { FIT, acts, advice, claudeText, doneIn, eta, finishOf, level, points, share, verdict, type Tone, type X } from './path';
import { cleanMins, useTracks } from './data';

type Go = (p: string) => void;
type P = Path & { id: string };
const TONE: Record<Tone, string> = { ok: 'text-ok', mid: 'text-warn', bad: 'text-bad', none: 'text-mute' };
const parse = (s: string) => toNumber(s, true);
const Choice = ({ label, hint, items, value, onChange }: { label: string; hint?: string; items: [string, string][]; value: string; onChange: (v: string) => void }) => <div className="flex flex-col gap-1.5" role="group" aria-label={label}><span className="font-semibold">{label}</span>{hint && <span className="text-sm text-mute">{hint}</span>}<div className="flex flex-wrap gap-2">{items.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`min-h-[42px] rounded-xl px-3 text-sm font-semibold ${value === k ? 'bg-accent text-white' : 'bg-soft'}`}>{l}</button>)}</div></div>;
const Text = ({ id, label, value, onChange, hint, mode }: { id: string; label: string; value: string; onChange: (v: string) => void; hint?: string; mode?: 'decimal' }) => <label className="flex flex-col gap-1.5" htmlFor={id}><span className="font-semibold">{label}</span><input id={id} className="input" inputMode={mode} placeholder={hint} value={value} onChange={(e) => onChange(e.target.value)} /></label>;
const SCALE: [string, string][] = Array.from({ length: 10 }, (_, i) => [String(i), String(i)]);

// есеп бір жерде: тізім де, тақырып беті де осыны қолданады
function useCalc() {
  const weights = store.useList('body'), tracks = useTracks(), marks = store.useList('mark'), today = useToday();
  const habits = useMemo(() => { const ids = new Set(tracks.map((t) => t.id)), m = new Map<string, Map<string, number>>(); for (const x of marks) if (x.status === 'done' && ids.has(x.habit)) { if (!m.has(x.habit)) m.set(x.habit, new Map()); m.get(x.habit)!.set(x.date, 1); } return m; }, [tracks, marks]);
  return { today, tracks, of: (p: P) => { const pts = points(p, weights), past = pts.filter(([d]) => d <= today), now = past.length ? past[past.length - 1][1] : p.from, l = acts(p, (t) => habits.get(t) ?? new Map()), e = eta(p, pts, today); return { pts, now, l, e, tips: advice(p, l, e, today) }; } };
}

export function Paths({ open = '', go }: { open?: string; go: Go }) {
  const all = store.useList('path').sort((a, b) => Number(a.archived) - Number(b.archived) || b.created - a.created), calc = useCalc(), [form, setForm] = useState<Partial<Path> | null>(null), p = all.find((x) => x.id === open);
  if (p) return <One key={p.id} p={p} calc={calc} go={go} />;
  return <>
    <Head title="Тиімділік" sub="А нүктесінен Б нүктесіне қалай жетемін?" />
    {!all.length && <Card title="Бір тақырып таңдаңыз"><p>Қазір қайдасыз, қайда жеткіңіз келеді және ол үшін не істеп жүрсіз, соны жазасыз. Қосымша әрекетіңіз тиімді ме, қашан жететініңізді көрсетеді.</p><div className="flex flex-wrap gap-2"><button className="btn" onClick={() => setForm({ title: 'Ағылшын тілі', b: 'Еркін сөйлеу' })}>Ағылшын тілі</button><button className="btn" onClick={() => setForm({ title: 'Арықтау', unit: 'кг' })}>Арықтау</button></div></Card>}
    {all.map((x) => { const c = calc.of(x); return <button key={x.id} className={`card text-left ${x.archived ? 'opacity-60' : ''}`} data-path={x.title} onClick={() => go('effect/p/' + x.id)}>
      <span className="flex items-start justify-between gap-3"><b className="min-w-0 text-lg [overflow-wrap:anywhere]">{x.title}</b><b className="shrink-0 tabular-nums text-accent">{Math.round(share(x, c.now))}%</b></span><Way p={x} now={c.now} /><span className="text-sm text-mute">{x.archived ? 'Архивте' : c.e.text}</span></button>; })}
    <button className="btn primary min-h-[46px] justify-center" onClick={() => setForm({})}><Plus size={18} />Жаңа тақырып</button>
    <button className="self-center text-sm font-semibold text-mute" onClick={() => go('effect/time')}>Уақыт есебі →</button>
    {form && <PathForm init={form} onClose={() => setForm(null)} onSaved={(id) => go('effect/p/' + id)} />}
  </>;
}
const Way = ({ p, now }: { p: Path; now: number }) => <span className="flex flex-col gap-1.5" data-way={now}>
  <span className="block h-3 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-ok" style={{ width: `${Math.max(3, share(p, now))}%` }} /></span>
  <span className="flex justify-between gap-4 text-sm"><span className="min-w-0 [overflow-wrap:anywhere]"><b>А</b> {p.a || level(p, p.from)}</span><span className="min-w-0 text-right [overflow-wrap:anywhere]"><b>Б</b> {p.b || level(p, p.to)}</span></span>
</span>;

function PathForm({ id, init, onClose, onSaved }: { id?: string; init: Partial<Path>; onClose: () => void; onSaved?: (id: string) => void }) {
  const today = useToday(), body = store.useList('body').filter((b) => b.weight > 0).sort((a, b) => b.date.localeCompare(a.date))[0];
  const [d, setD] = useState({ title: init.title ?? '', a: init.a ?? '', b: init.b ?? '', kind: init.unit ? 'num' : 'scale', from: id || init.from ? String(init.from ?? '') : init.unit === 'кг' && body ? String(body.weight) : '', to: init.unit && init.to ? String(init.to) : '', unit: init.unit ?? '', due: init.due ?? '', body: init.body ?? (init.unit === 'кг' && !!body) }), [err, setErr] = useState(''), set = (p: Partial<typeof d>) => { setD({ ...d, ...p }); setErr(''); };
  const save = (e: React.FormEvent) => {
    e.preventDefault(); const num = d.kind === 'num', from = parse(d.from), to = num ? parse(d.to) : 10;
    if (!d.title.trim()) return setErr('Тақырыпты жазыңыз.');
    if (!Number.isFinite(from)) return setErr(num ? 'Қазіргі санды жазыңыз.' : 'Қазіргі деңгейіңізді таңдаңыз.');
    if (!Number.isFinite(to) || from === to) return setErr('Б нүктесінің саны қазіргіден басқа болуы керек.');
    if (num && !d.unit.trim()) return setErr('Өлшемін жазыңыз: кг, рет, сөз.');
    const nid = id ?? store.newId('path'), was = store.get<'path'>(nid) ?? { ...DEFAULTS.path, start: today, created: Date.now() };
    store.put('path', nid, { ...was, title: d.title.trim(), a: d.a.trim(), b: d.b.trim(), unit: num ? d.unit.trim() : '', from, to, due: isDate(d.due) ? d.due : '', body: num && d.unit.trim() === 'кг' && d.body }); onClose(); onSaved?.(nid);
  };
  return <Drawer title={id ? 'Тақырыпты өзгерту' : 'Жаңа тақырып'} onClose={onClose}><form className="flex flex-col gap-4" onSubmit={save} data-pathform>
    <Text id="path-title" label="Тақырып" hint="Мысалы: Ағылшын тілі" value={d.title} onChange={(title) => set({ title })} />
    <Text id="path-a" label="А нүктесі: қазір қандайсыз?" hint="Мысалы: тек подкаст тыңдаймын" value={d.a} onChange={(a) => set({ a })} />
    <Text id="path-b" label="Б нүктесі: қайда жеткіңіз келеді?" hint="Мысалы: еркін сөйлеу" value={d.b} onChange={(b) => set({ b })} />
    <Choice label="Қалай өлшейміз?" items={[['scale', 'Өзім баға беремін, 10-нан'], ['num', 'Нақты санмен']]} value={d.kind} onChange={(kind) => set({ kind, from: '' })} />
    {d.kind === 'scale' ? <Choice label="Қазір Б нүктесіне қаншалық жақынсыз?" hint="0 мүлде алыс, 10 жеттім" items={SCALE} value={d.from} onChange={(from) => set({ from })} /> : <>
      <div className="grid grid-cols-3 gap-2"><Text id="path-from" label="Қазір" mode="decimal" value={d.from} onChange={(from) => set({ from })} /><Text id="path-to" label="Керегі" mode="decimal" value={d.to} onChange={(to) => set({ to })} /><Text id="path-unit" label="Өлшемі" hint="кг" value={d.unit} onChange={(unit) => set({ unit })} /></div>
      {d.unit.trim() === 'кг' && <label className="flex min-h-[40px] items-center gap-2"><input id="path-body" type="checkbox" className="h-5 w-5" checked={d.body} onChange={(e) => set({ body: e.target.checked })} />Салмақты «Дене динамикасынан» өзі алсын</label>}</>}
    <label className="flex flex-col gap-1.5"><span className="font-semibold">Қашанға дейін? <span className="font-normal text-mute">міндетті емес</span></span><input id="path-due" type="date" className="input" value={d.due} onChange={(e) => set({ due: e.target.value })} /></label>
    {err && <p role="alert" className="font-semibold text-bad">{err}</p>}<button className="btn primary min-h-[46px] justify-center">Сақтау</button></form></Drawer>;
}

function One({ p, calc, go }: { p: P; calc: ReturnType<typeof useCalc>; go: Go }) {
  const { today } = calc, { now, l, e, tips, pts } = calc.of(p), [edit, setEdit] = useState(false), [act, setAct] = useState<string | null>(null), [lvl, setLvl] = useState(false), [val, setVal] = useState(''), week = addDays(today, -weekday(today));
  const mark = (n: number) => { if (!Number.isFinite(n)) return; const x = store.get<'path'>(p.id)!; store.patch('path', p.id, { marks: { ...x.marks, [today]: n } }); setLvl(false); setVal(''); };
  const did = (x: X, by: number) => { const q = store.get<'path'>(p.id)!, a = q.acts[x.id], n = Math.max(0, (a.log[today] ?? 0) + by), { [today]: _old, ...rest } = a.log; store.patch('path', p.id, { acts: { ...q.acts, [x.id]: { ...a, log: n ? { ...rest, [today]: n } : rest } } }); };
  return <>
    <button className="self-start text-sm font-semibold text-accent" onClick={() => go('effect')}>← Тақырыптарым</button>
    <Head title={p.title}><button className="btn" onClick={() => setEdit(true)}>Өзгерту</button></Head>
    <Card><Way p={p} now={now} /><p>Қазіргі деңгей: <b data-now>{level(p, now)}</b>, керегі {level(p, p.to)}</p>
      {lvl ? (p.unit ? <form className="flex gap-2" onSubmit={(x) => { x.preventDefault(); mark(parse(val)); }}><input id="lvl" autoFocus inputMode="decimal" className="input min-w-0 flex-1" aria-label="Бүгінгі деңгей" placeholder={`Бүгін, ${p.unit}`} value={val} onChange={(x) => setVal(x.target.value)} /><button className="btn primary" disabled={!Number.isFinite(parse(val))}>Сақтау</button></form> : <Choice label="Бүгін Б нүктесіне қаншалық жақынсыз?" items={[...SCALE, ['10', '10']]} value="" onChange={(v) => mark(Number(v))} />)
        : <button className="btn self-start" onClick={() => setLvl(true)}>Деңгейімді белгілеу</button>}</Card>
    <Card title="Қашан жетемін?"><p className={`text-lg font-semibold ${e.kind === 'date' || e.kind === 'done' ? 'text-ok' : e.kind === 'wait' ? '' : 'text-bad'}`} data-eta={e.kind} data-date={e.date}>{e.text}</p>
      {e.kind === 'date' && <p className="text-sm text-mute">Бұл болжам: {pts.length} өлшем бойынша. {e.late === undefined ? '' : e.late > 0 ? `Қойған мерзіміңізден ${e.late} күн кеш.` : 'Қойған мерзіміңізге үлгересіз.'}</p>}</Card>
    <Card title="Әрекеттерім" action={<button className="btn primary" onClick={() => setAct('')}><Plus size={16} />Әрекет</button>}>
      {!l.length && <Empty>Б нүктесіне жету үшін не істеп жүрсіз? Кез келгенін жазыңыз.</Empty>}
      {l.map((x) => { const v = verdict(x, today), end = finishOf(x, today), n = x.per === 'total' ? x.total : doneIn(x, week, today); return <div key={x.id} className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-pact={x.title}>
        <button className="text-left" onClick={() => setAct(x.id)}><b className="block [overflow-wrap:anywhere]">{x.title}</b><span className={`block text-sm font-semibold ${TONE[v.tone]}`} data-verdict={v.tone}>{v.text}</span><span className="block text-sm text-mute">{x.per === 'total' ? `Барлығы ${n}${x.n ? ` / ${x.n}` : ''} рет` : `Осы аптада ${n}${x.n ? ` / ${x.n}` : ''} рет`}{x.mins ? ` · ${x.mins} мин` : ''}{end && ` · ${shortDate(end)} бітеді`}</span></button>
        {x.track ? <span className="text-xs text-mute">Әдеттерден өзі белгіленеді</span> : <div className="flex items-center gap-2"><button className={`btn ${x.log[today] ? '' : 'primary'}`} onClick={() => did(x, 1)}><Check size={16} />{x.log[today] ? `Бүгін ${x.log[today]} рет` : 'Бүгін жасадым'}</button>{!!x.log[today] && <button className="text-sm font-semibold text-mute" aria-label={'Қайтару: ' + x.title} onClick={() => did(x, -1)}>Қайтару</button>}</div>}</div>; })}</Card>
    <Card title="Тиімділігін қалай арттырамын?"><ol className="flex flex-col gap-2" data-tips>{tips.map((t, i) => <li key={t} className="flex gap-2"><b className="text-accent">{i + 1}.</b><span className="min-w-0 [overflow-wrap:anywhere]">{t}</span></li>)}</ol><CopyButton label="Claude-дан кеңес сұрау" text={() => claudeText(p, l, e, now, today)} /></Card>
    {edit && <><PathForm id={p.id} init={p} onClose={() => setEdit(false)} /></>}
    <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => store.patch('path', p.id, { archived: !p.archived })}>{p.archived ? 'Архивтен қайтару' : 'Архивке салу'}</button><DeleteButton onDelete={() => { store.remove(p.id); go('effect'); }} /></div>
    {act !== null && <ActEdit key={act} p={p} id={act} calc={calc} onClose={() => setAct(null)} />}
  </>;
}
function ActEdit({ p, id, calc, onClose }: { p: P; id: string; calc: ReturnType<typeof useCalc>; onClose: () => void }) {
  const was = p.acts[id] as PAct | undefined, [d, setD] = useState(() => ({ title: was?.title ?? '', n: was?.n ? String(was.n) : '', per: was?.per ?? 'week', mins: was?.mins ? String(was.mins) : '', fit: was?.fit ?? '', track: was?.track ?? '' })), [err, setErr] = useState(''), set = (x: Partial<typeof d>) => { setD({ ...d, ...x }); setErr(''); };
  const put = (acts: Record<string, PAct>) => store.patch('path', p.id, { acts }), cur = () => store.get<'path'>(p.id)!.acts, habits = calc.tracks.filter((t) => !t.archived && !t.negative);
  const save = (e: React.FormEvent) => { e.preventDefault(); if (!d.title.trim()) return setErr('Не істейтініңізді жазыңыз.'); const all = cur(), nid = id || store.newId('path').slice(5);
    put({ ...all, [nid]: { ...(was ?? { from: calc.today, order: Object.values(all).reduce((m, x) => Math.max(m, x.order), 0) + 1, log: {} }), title: d.title.trim(), n: Math.min(1000, Math.max(0, Math.round(parse(d.n)) || 0)), per: d.per, mins: cleanMins(d.mins), fit: d.fit, track: d.track } }); onClose(); };
  return <Drawer title={id ? 'Әрекетті өзгерту' : 'Жаңа әрекет'} sub={p.title} onClose={onClose}><form className="flex flex-col gap-4" onSubmit={save} data-pactform>
    <Text id="pact-title" label="Не істеп жүрсіз?" hint="Мысалы: подкаст тыңдау, бассейнге бару" value={d.title} onChange={(title) => set({ title })} />
    <div className="grid grid-cols-2 items-end gap-2"><Text id="pact-n" label="Неше рет?" mode="decimal" value={d.n} onChange={(n) => set({ n })} /><Text id="pact-mins" label="Қанша минут?" mode="decimal" value={d.mins} onChange={(mins) => set({ mins })} /></div>
    <Choice label="Бұл сан қалай саналады?" items={[['week', 'Аптасына'], ['total', 'Барлығы']]} value={d.per} onChange={(per) => set({ per })} />
    <Choice label={`Бұл сізді Б нүктесіне тікелей жақындата ма?`} hint={`Б: ${p.b || level(p, p.to)}. Мысалы, еркін сөйлеу үшін сөйлесу тікелей, подкаст тыңдау жанама.`} items={FIT} value={d.fit} onChange={(fit) => set({ fit: d.fit === fit ? '' : fit })} />
    {habits.length > 0 && <label className="lbl">Белгісін қайдан алайық?<select id="pact-track" className="input" value={d.track} onChange={(e) => set({ track: e.target.value, title: d.title || habits.find((h) => h.id === e.target.value)?.title || '' })}><option value="">Өзім белгілеймін</option>{habits.map((h) => <option key={h.id} value={h.id}>Әдет: {h.title}</option>)}</select></label>}
    {err && <p role="alert" className="font-semibold text-bad">{err}</p>}
    <div className="flex gap-2"><button className="btn primary min-h-[46px] flex-1 justify-center">Сақтау</button>{id && <DeleteButton onDelete={() => { const { [id]: _old, ...rest } = cur(); put(rest); onClose(); }} />}</div></form></Drawer>;
}
