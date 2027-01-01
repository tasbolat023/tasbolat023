// Тамақтану күнделігі: калория емес, аштық, тоқтық және себептер
import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react';
import * as store from '../lib/store';
import { WD, addDays, isDate, longDate, shortDate, weekday } from '../lib/dates';
import { periodLabel, periodOf, shiftPeriod, type Unit } from '../lib/period';
import { pair, kindOf, lifeSpan } from '../lib/life';
import { SAFE } from '../lib/photo';
import { addProblem } from '../kaizen/parts';
import { Card, DeleteButton, Head, Stat, Stepper, Tabs, useToday } from '../components/ui';
import { BodyPage, DashBody } from '../body/BodyPage';
import { MealForm, Scale, readDraft, useMeals } from './Form';
import { Guide } from './Guide';
import { EMOTION, KINDS, LEVELS, MIN, WHY, byPart, byTime, byWeekday, changes, dayNote, daysFrom, hungryAt, isExtra, levelOf, nameOf, partOf, patternText, patterns, pct, peak, story, sum, PARTS, type M, type Rate } from './model';

const dec = (n: number | null) => (n === null ? '—' : String(n).replace('.', ','));
const levelColor = (l: string) => LEVELS.find((x) => x[0] === l)![2];
const drop = (id: string) => { store.remove(id); if (store.get('mealphoto:' + id)) store.remove('mealphoto:' + id); };

function Row({ m, edit }: { m: M; edit: (id: string) => void }) {
  const l = levelOf(m), p = store.useRec<'mealphoto'>('mealphoto:' + m.id);
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-meal={m.food || nameOf(KINDS, m.kind)}>
      <div className="flex items-start gap-3">
        {p && SAFE.test(p.data) && <img src={p.data} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />}
        <button className="min-w-0 flex-1 text-left" onClick={() => edit(m.id)}><span className="block text-sm"><b className="tabular-nums text-accent">{m.time}</b><span className="text-mute"> · {nameOf(KINDS, m.kind)}</span></span><b className="block text-sm [overflow-wrap:anywhere]">{m.food || 'Атауы жазылмаған'}</b>
          <span className="block text-sm">{[m.hunger && `аштық ${m.hunger}`, m.full && `тоқтық ${m.full}`].filter(Boolean).join(' → ')}</span>
          {l && <span className="flex items-center gap-1.5 text-sm"><i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: levelColor(l.level) }} />{LEVELS.find((x) => x[0] === l.level)![1]}</span>}
          {(m.why.length > 0 || m.note) && <span className="block text-xs text-mute [overflow-wrap:anywhere]">{[m.why.map((w) => nameOf(WHY, w)).join(', '), m.note].filter(Boolean).join(' · ')}</span>}</button>
        <span className="flex shrink-0 gap-1"><button className="icon-btn" aria-label={`Өзгерту: ${m.time}`} onClick={() => edit(m.id)}><Pencil size={15} /></button><DeleteButton label="" confirm="Жою" onDelete={() => drop(m.id)} /></span>
      </div>
      {!m.full && <Scale id={'quick-' + m.id} kind="full" label="Қазір тоқтығым" value="" onPick={(v) => store.patch('meal', m.id, { full: v })} />}
    </div>
  );
}
// күн бойынша бағандар: әр деңгейдің саны
function Levels({ days, l, unit }: { days: string[]; l: M[]; unit: Unit }) {
  const groups = unit === 'w' || unit === 'm' ? days.map((d) => ({ key: d, name: unit === 'w' ? WD[weekday(d)] : String(Number(d.slice(8))), list: l.filter((m) => m.date === d) }))
    : (() => { const out: { key: string; name: string; list: M[] }[] = []; for (let p = periodOf(unit === 'q' ? 'w' : 'm', days[0]); p.from <= days[days.length - 1]; p = shiftPeriod(p, 1)) out.push({ key: p.from, name: unit === 'q' ? `${p.from.slice(8)}.${p.from.slice(5, 7)}` : p.from.slice(5, 7), list: l.filter((m) => m.date >= p.from && m.date <= p.to) }); return out; })();
  const max = Math.max(1, ...groups.map((g) => g.list.length)), step = groups.length > 16 ? 5 : groups.length > 8 && unit === 'q' ? 3 : 1;
  return (
    <div className="flex flex-col gap-2"><div className="flex h-40 items-end gap-[2px]" role="img" aria-label="Тамақтану саны мен тоқтық деңгейі" data-chart={groups.length}>
      {groups.map((g, i) => <div key={g.key} title={`${shortDate(g.key)}: ${g.list.length}`} className="flex h-full min-w-0 flex-1 flex-col justify-end" data-bar={g.list.length}>
        {groups.length <= 14 && <span className="text-center text-[10px] tabular-nums text-mute">{g.list.length || ''}</span>}
        <div className="flex flex-col-reverse gap-px overflow-hidden rounded-t" style={{ height: `${(g.list.length / max) * 80}%` }}>{[...LEVELS, ['none', 'Тоқтық белгіленбеген', 'var(--line)'] as const].map(([k, , c]) => { const n = g.list.filter((m) => (levelOf(m)?.level ?? 'none') === k).length; return n > 0 && <i key={k} data-part={k} data-n={n} style={{ background: c, flexGrow: n, flexBasis: 0 }} />; })}</div>
        <span className="h-4 overflow-visible whitespace-nowrap text-center text-[10px] text-mute">{i % step === 0 ? g.name : ''}</span></div>)}
    </div><div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-mute">{LEVELS.map(([k, n, c]) => <span key={k} className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{n}</span>)}<span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-line" />Белгіленбеген</span></div></div>
  );
}
const Line = ({ name, value, note, bar, tone = 'var(--accent)' }: { name: string; value: string; note?: string; bar?: number; tone?: string }) => <div className="flex flex-col gap-1 border-t border-line pt-2 first:border-0 first:pt-0" data-line={name}><div className="flex items-baseline justify-between gap-3 text-sm"><span>{name}{note && <span className="block text-xs text-mute">{note}</span>}</span><b className="shrink-0 tabular-nums">{value}</b></div>{bar !== undefined && <div className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full" style={{ width: `${bar}%`, background: tone }} /></div>}</div>;
const Rates = ({ rows, empty }: { rows: Rate[]; empty: string }) => { const l = rows.filter((r) => r.of > 0); return l.length ? <>{l.map((r) => <Line key={r.key} name={r.name} note={r.of < MIN ? 'жазба аз, қорытынды шығаруға ерте' : undefined} value={`${r.n}/${r.of}`} bar={r.pct} tone="var(--warn)" />)}</> : <p className="muted">{empty}</p>; };
const FEW = 'Әзірге қорытынды жасауға ақпарат жеткіліксіз.';

function Day({ date, today, all, edit, go }: { date: string; today: string; all: M[]; edit: (id: string) => void; go: (d: string) => void }) {
  const s = sum(all, date, date), last = s.list[s.list.length - 1];
  return (
    <>
      <div className="flex justify-center"><Stepper name="күн" label={date === today ? 'Бүгін' : longDate(date)} onPrev={() => go(addDays(date, -1))} onNext={() => date < today && go(addDays(date, 1))} /></div>
      <div className="grid grid-cols-3 gap-2" data-day-stats><Stat label="Тамақтану" value={s.total} /><Stat label="Соңғысы" value={last?.time ?? '—'} /><Stat label="Қалыпты, жайлы" value={s.rated ? s.good : '—'} /><Stat label="Орташа аштық" value={dec(s.hunger)} /><Stat label="Орташа тоқтық" value={dec(s.full)} /><Stat label="Артық тоқтық" value={s.rated ? s.extra : '—'} /></div>
      {s.total > 0 && <Card title={date === today ? 'Бүгінгі байқау' : 'Күннің байқауы'}><p data-note>{dayNote(s)}</p>{(s.none > 0 || s.emotional > 0) && <p className="text-sm text-mute">{[s.none > 0 && `аштықсыз: ${s.none}`, s.emotional > 0 && `көңіл күйге байланысты: ${s.emotional}`].filter(Boolean).join(' · ')}</p>}</Card>}
      <Card title={date === today ? 'Бүгінгі тамақтар' : 'Тамақтар'}>{s.list.length ? [...s.list].reverse().map((m) => <Row key={m.id} m={m} edit={edit} />) : <p className="muted">{date === today ? 'Бүгін әлі жазба жоқ.' : 'Бұл күні жазба жоқ. Толтыру міндетті емес.'}</p>}</Card>
    </>
  );
}

const UNITS: [Exclude<Unit, 'c'>, string][] = [['w', 'Апта'], ['m', 'Ай'], ['q', 'Тоқсан'], ['y', 'Жыл']];
function Analysis({ all, today }: { all: M[]; today: string }) {
  const [unit, setUnit] = useState<Exclude<Unit, 'c'>>('w'), [anchor, setAnchor] = useState(today), [msg, setMsg] = useState(''), tracks = store.useList('track'), marks = store.useList('mark'), workouts = store.useList('workout');
  const span = periodOf(unit, anchor), p = pair(lifeSpan(unit, anchor), today), s = useMemo(() => sum(all, ...p.now), [all, span.from, unit, today]), b = useMemo(() => sum(all, ...p.before), [all, span.from, unit, today]);
  // спорт күндері «Әдеттерден» алынады, қайта енгізілмейді
  const sport = useMemo(() => { const ids = new Set(tracks.filter((t) => kindOf(t.title, t.sphere) === 'sport').map((t) => t.id)); return new Set([...marks.filter((m) => ids.has(m.habit) && m.status === 'done').map((m) => m.date), ...workouts.map((w) => w.date)]); }, [tracks, marks, workouts]);
  const f = patterns(s.list, sport), part = peak(byPart(s.list)), wd = peak(byWeekday(s.list)), diff = changes(s, b), hungry = hungryAt(s.list).filter((x) => x.n > 0).sort((x, y) => y.n - x.n)[0], evening = s.list.filter((m) => partOf(m) === 'evening' || partOf(m) === 'night');
  const move = (n: number) => { const q = shiftPeriod(span, n); if (q.from <= today) { setAnchor(q.from <= today && today <= q.to ? today : q.from); setMsg(''); } };
  const why = WHY.filter(([k]) => s.why[k]).sort((x, y) => s.why[y[0]] - s.why[x[0]]);
  const toKaizen = (t: string) => { addProblem(t, today); setMsg('Кайдзендегі проблемаларға қосылды.'); };
  return (
    <>
      <Tabs value={unit} onChange={(u) => { setUnit(u); setAnchor(today); setMsg(''); }} items={UNITS} /><div className="flex justify-center"><Stepper name="кезең" label={periodLabel(span)} onPrev={() => move(-1)} onNext={() => move(1)} /></div>
      {!s.total ? <Card><p className="muted" data-empty>Бұл кезеңде жазба жоқ.</p></Card> : <>
        <Card title="Қысқаша"><div className="flex flex-col gap-1.5" data-story>{story(s, unit).map((t) => <p key={t}>{t}</p>)}</div></Card>
        <Card title="Тамақтану саны мен тоқтық"><Levels days={daysFrom(span.from, span.to)} l={s.list} unit={unit} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-totals><Stat label="Барлығы" value={s.total} /><Stat label="Жазба бар күнге орташа" value={dec(s.perDay)} />{KINDS.map(([k, n]) => <Stat key={k} label={n} value={s.kinds[k]} />)}</div></Card>
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
          <Card title="Аштық пен тоқтық"><Line name="Орташа аштық" note={`${s.hungry} жазбадан`} value={dec(s.hunger)} bar={(s.hunger ?? 0) * 10} /><Line name="Орташа тоқтық" note={`${s.rated} жазбадан`} value={dec(s.full)} bar={(s.full ?? 0) * 10} tone="var(--ok)" />{LEVELS.map(([k, n, c]) => <Line key={k} name={n} value={s.rated ? String(s.levels[k]) : '—'} bar={pct(s.levels[k], s.rated) ?? 0} tone={c} />)}<Line name="Аштықсыз тамақтану (0–2)" value={s.hungry ? `${s.none}/${s.hungry}` : '—'} /></Card>
          <Card title="Неге жедім">{why.length ? why.map(([k, n]) => <Line key={k} name={n} value={String(s.why[k])} bar={pct(s.why[k], s.reasons) ?? 0} tone={EMOTION.includes(k) ? 'var(--warn)' : 'var(--accent)'} />) : <p className="muted">Себебі белгіленбеген.</p>}<Line name="Телефон қарап" value={s.phoneOf ? `${s.phone}/${s.phoneOf}` : '—'} /><Line name="Асығып" value={s.slowOf ? `${s.fast}/${s.slowOf}` : '—'} /></Card>
          <Card title="Артық тоқтық қай уақытта"><Rates rows={byPart(s.list)} empty="Тоқтық белгіленбеген." />{part && <p className="text-sm">Үлесі ең жоғары уақыт: <b>{part.name.toLowerCase()}</b>.</p>}{hungry && hungry.of >= MIN && <p className="text-sm">Қатты аштық (7–10) жиірек: {hungry.name.toLowerCase()}, {hungry.n}/{hungry.of}.</p>}{evening.length > 0 && <p className="text-sm text-mute">Сағат 17-ден кейін: {evening.length} рет, оның {evening.filter(isExtra).length}-і артық тоқтық.</p>}</Card>
          <Card title="Апта күндері">{byWeekday(s.list).some((r) => r.of >= MIN) && <Rates rows={byWeekday(s.list)} empty="Тоқтық белгіленбеген." />}{wd ? <p className="text-sm">Артық тоқтық үлесі ең жоғары: <b>{wd.name.toLowerCase()}</b>.</p> : <p className="text-xs text-mute">Күндерді салыстыру үшін әр күнге кемі {MIN} жазба керек.</p>}</Card>
        </div>
        <Card title={`Салыстыру: ${p.name}`}>{diff.length ? diff.map((c) => <Line key={c.name} name={c.name} value={`${c.before}% → ${c.now}%`} note={c.good === null ? 'өзгермеді' : c.good ? 'жақсарды' : 'нашарлады'} />) : <p className="muted" data-few>{FEW} Екі кезеңде де кемі {MIN} белгіленген жазба керек.</p>}{p.partial && diff.length > 0 && <p className="text-xs text-mute">Кезең аяқталмаған, сондықтан өткен кезеңнің сонша күнімен салыстырылды.</p>}</Card>
        <Card title="Қайталанатын заңдылықтар">
          {!f.enough ? <p className="muted" data-few>{FEW}</p> : !f.found.length ? <p className="muted">Анық айырмашылық табылмады. Тексерілгені: {f.checked.map((x) => x.toLowerCase()).join(', ')}.</p> : f.found.map((x) => <div key={x.key} className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-pattern={x.key}><p className="text-sm">{patternText(x)}</p>{x.diff > 0 && <p className="text-sm"><b>{unit === 'q' || unit === 'y' ? 'Келесі кезеңге ұсыныс: ' : 'Байқап көріңіз: '}</b>{x.tip}</p>}{x.diff > 0 && <button className="btn self-start" onClick={() => toKaizen(`Тамақтану: ${x.name.toLowerCase()} артық тоқтық жиірек (${x.a.pct}% және ${x.b.pct}%)`)}>Кайдзенге қосу</button>}</div>)}
          {msg && <p role="status" className="text-sm font-semibold text-ok">{msg}</p>}<p className="text-xs text-mute">Бұл тек бірге кездесуі, себебі емес. Топта {MIN} жазбадан аз болса, салыстырылмайды.{f.enough && f.waiting.length > 0 && ` Әлі дерек аз: ${f.waiting.map((x) => x.toLowerCase()).join(', ')}.`}</p>
        </Card>
      </>}
    </>
  );
}

export default function FoodPage({ arg, sub, go }: { arg?: string; sub?: string; go: (p: string) => void }) {
  const today = useToday(), all = useMeals(), date = arg === 'd' && isDate(sub) && sub <= today ? sub : today, tab = arg === 'stats' || arg === 'guide' || arg === 'body' ? arg : '';
  const [form, setForm] = useState<string | null>(arg === 'new' ? '' : null), [msg, setMsg] = useState(''), draft = form === null && readDraft();
  const close = () => { setForm(null); if (arg === 'new') go('food'); };
  return (
    <>
      <Head title="Тамақтану" /><Tabs value={tab} onChange={(t) => go('food' + (t ? '/' + t : ''))} items={[['', 'Күнделік'], ['stats', 'Аналитика'], ['body', 'Дене динамикасы'], ['guide', 'Түсіндірме']]} />
      {tab === '' && <><button className="btn primary min-h-[52px] w-full justify-center text-base" onClick={() => { setMsg(''); setForm(''); }}><Plus size={20} />{draft ? 'Бастаған жазбаны жалғастыру' : 'Тамақтануды тіркеу'}</button>{msg && <p role="status" className="text-sm font-semibold text-ok">{msg}</p>}<Day {...{ date, today, all, edit: setForm }} go={(d) => go(d === today ? 'food' : 'food/d/' + d)} /></>}
      {tab === 'stats' && <Analysis all={all} today={today} />}
      {tab === 'body' && <BodyPage key={sub === 'new' ? 'new' : 'body'} sub={sub} today={today} go={go} />}
      {tab === 'guide' && <Guide />}
      {form !== null && <MealForm key={form || 'new'} id={form || undefined} date={date} onClose={close} onSaved={setMsg} />}
    </>
  );
}

// ── басқа бөлімдерге ──
export function DashFood({ go }: { go: (p: string) => void }) {
  const today = useToday(), all = useMeals(), s = sum(all, today, today), wait = [...s.list].reverse().find((m) => !m.full);
  return (
    <section className="card !gap-3 !p-3">
      <div className="flex items-center justify-between gap-3" data-dash-food><button className="min-h-[40px] min-w-0 flex-1 text-left" aria-label="Тамақтануды ашу" onClick={() => go('food')}><b className="block text-sm">Тамақтану <ArrowRight size={14} className="inline text-accent" /></b><span className="block text-sm text-mute">{s.total ? `Бүгін ${s.total} рет, соңғысы ${s.list[s.list.length - 1].time}` : 'Бүгін жазба жоқ'}</span></button><button className="btn primary min-h-[44px] shrink-0" onClick={() => go('food/new')}><Plus size={16} />Тіркеу</button></div>
      {wait && <Scale id="dash" kind="full" label={`${wait.time} ${wait.food ? wait.food.slice(0, 24) : nameOf(KINDS, wait.kind)}: тоқтық`} value="" onPick={(v) => store.patch('meal', wait.id, { full: v })} />}
      <DashBody go={go} />
    </section>
  );
}
export function DayFood({ date, kaizen, go }: { date: string; kaizen?: boolean; go?: (p: string) => void }) {
  const s = sum(useMeals(), date, date), [done, setDone] = useState(false); if (!s.total) return null;
  return (
    <Card title={`Тамақтану · ${longDate(date)}`} action={go && <button className="text-sm font-semibold text-accent" onClick={() => go('food/d/' + date)}>Ашу</button>}><div className="flex flex-col gap-1 text-sm" data-day-food>{story(s, 'd').map((t) => <p key={t}>{t}</p>)}{s.rated > 0 && <p className="text-mute">{dayNote(s)}</p>}</div>
      {kaizen && s.extra > 0 && (done ? <p role="status" className="text-sm font-semibold text-ok">Проблемаларға қосылды.</p> : <button className="btn self-start" onClick={() => { addProblem(`Тамақтану: ${shortDate(date)} артық тоқтық (${s.extra} рет)`, addDays(date, 1)); setDone(true); }}>Проблема ретінде қосу</button>)}</Card>
  );
}
