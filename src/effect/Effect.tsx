// «Тиімділік»: істелген іс саны емес, кеткен уақытқа қандай құнды нәтиже алынғаны
import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import * as store from '../lib/store';
import { addDays, isDate, longDate, shortDate } from '../lib/dates';
import { DEFAULTS } from '../lib/types';
import { fmt } from '../lib/money';
import { stats, type Marks } from '../lib/track';
import { QUESTIONS } from '../reflect/stats';
import { Bar, Card, Empty, Field, GroupTabs, Head, Stepper, Tabs, usePage, useToday } from '../components/ui';
import { CLS, ENOUGH, GSTATE, before, catName, classify, dec, groupsOf, hm, pct, ratio, spanLabel, summary, trend, type Cls, type Group, type Span } from './model';
import { useActs, useGoalRows, useReport, useTracks, type Report } from './data';
import { ActForm, ActRow, AutoForm, DayMain, TONE } from './Form';
import { Delta, FindingCard, Line2, PeriodPick, Short, Tile, Trend, usePeriod, type Go } from './Parts';
import { Simple } from './Simple';
import { Paths } from './Paths';
import { Effect as Gain, Processes } from './Process';

const GROUPS: [string, [string, string][]][] = [['Басты', [['home', 'Басты']]], ['Күн', [['day', 'Күн']]], ['Талдау', [['stats', 'Уақыт'], ['acts', 'Әрекет'], ['goals', 'Мақсат'], ['loss', 'Жоғалту']]], ['Жақсарту', [['advice', 'Ұсыныстар'], ['proc', 'Процестер']]]];
const TABS = GROUPS.flatMap((g) => g[1].map((t) => t[0]));

export default function EffectPage({ arg = '', sub, go }: { arg?: string; sub?: string; go: Go }) {
  const today = useToday(), tab = TABS.includes(arg) ? arg : '', [span, set] = usePeriod(today);
  if (arg === 'time') return <Simple go={go} />;
  if (!tab) return <Paths open={arg === 'p' ? sub : ''} go={go} />;
  return <>
    <button className="self-start text-sm font-semibold text-accent" onClick={() => go('effect/time')}>← Уақыт есебі</button>
    <Head title="Толығырақ" />
    <GroupTabs value={tab} onChange={(t) => go('effect/' + t)} groups={GROUPS} />
    {tab === 'day' ? <Day key={sub} start={isDate(sub) && sub <= today ? sub : today} today={today} go={go} /> : tab === 'proc' ? <Processes open={sub} go={go} /> : tab === 'goals' ? <Goals today={today} go={go} /> : <><PeriodPick span={span} set={set} today={today} /><View key={`${tab}${span.from}${span.to}`} tab={tab} span={span} today={today} go={go} /></>}
  </>;
}
function View({ tab, span, today, go }: { tab: string; span: Span; today: string; go: Go }) {
  const r = useReport(span, today), p = { r, span, today, go };
  return tab === 'stats' ? <TimeStats {...p} /> : tab === 'acts' ? <Acts {...p} /> : tab === 'loss' ? <Loss {...p} /> : tab === 'advice' ? <Advice {...p} /> : <Home {...p} />;
}
type Props = { r: Report; span: Span; today: string; go: Go };

function Home({ r, span, today, go }: Props) {
  const { now, prev } = r, loss = r.list.filter((f) => f.kind === 'loss').slice(0, 2), fix = r.list.filter((f) => f.kind !== 'keep').filter((f) => !loss.includes(f)).slice(0, 2), firm = now.rated >= ENOUGH;
  if (!now.list.length) return <Card title="Бұл кезеңде жазба жоқ"><p className="text-sm">Күннің соңында бір басты істің уақыты мен нәтижесін жазсаңыз жеткілікті. Kaizen, кітап оқу, медитация және минутпен жазылған әдеттер өзі қосылады.</p><button className="btn primary self-start" onClick={() => go('effect/day')}>Бүгінді толтыру</button></Card>;
  return <>
    <Card title="Пайдалы уақыт" action={firm && <Delta now={now.usefulPct} was={prev.rated >= ENOUGH ? prev.usefulPct : null} />}>
      <div className="big-num" data-main={now.usefulPct === null ? '' : Math.round(now.usefulPct)}>{pct(now.usefulPct)}<small>{now.usefulPct === null ? 'Есептеу үшін істің уақыты, маңызы және сапасы керек' : `бағаланған ${hm(now.ratedMins)} ішінен маңызды іске кетіп, нәтиже берген ${hm(now.usefulMins)}`}</small></div>
      {now.usefulPct !== null && <Bar pct={now.usefulPct} label="Пайдалы уақыт" />}
      <p className="text-xs text-mute">{!firm ? `Дерек аз: ${now.rated} әрекет бағаланған. Сенімді көрініс үшін кемі ${ENOUGH} керек.` : `${now.rated} әрекет бойынша. Жазылған уақыттың ${pct(now.cover)}-ы бағаланған.`}</p>
    </Card>
    <div className="grid grid-cols-2 gap-2"><Tile label="Орындалған маңызды іс" value={now.doneImp} note={`барлығы ${now.doneAll} іс`} /><Tile label="Маңызды іске кеткен уақыт" value={now.impMins === null ? '—' : hm(now.impMins)} note={now.impPct === null ? 'маңызы қойылмаған' : pct(now.impPct)}><Delta now={now.weighed >= ENOUGH ? now.impPct : null} was={prev.weighed >= ENOUGH ? prev.impPct : null} /></Tile></div>
    <Card title="Негізгі жоғалтулар" action={loss.length > 0 && <button className="text-sm font-semibold text-accent" onClick={() => go('effect/loss')}>Бәрі</button>}>{loss.length ? loss.map((f) => <Short key={f.key} f={f} />) : <Empty>{now.timed < ENOUGH ? 'Қорытынды жасауға дерек әлі аз.' : 'Бұл кезеңде айқын жоғалту табылмады.'}</Empty>}</Card>
    <Card title="Нені жақсартуға болады" action={fix.length > 0 && <button className="text-sm font-semibold text-accent" onClick={() => go('effect/advice')}>Бәрі</button>}>{fix.length ? fix.map((f) => <Short key={f.key} f={{ ...f, kind: 'fix' }} />) : <Empty>Ұсыныс дерек жиналғанда шығады.</Empty>}</Card>
    <Card title="Динамика"><Trend data={trend(r.acts, span, today)} kind="useful" /></Card>
  </>;
}

// ── күн ──
function Day({ start, today, go }: { start: string; today: string; go: Go }) {
  const [date, setDate] = useState(start), acts = useActs(), [open, setOpen] = useState<string | null>(null), list = acts.filter((a) => a.date === date).sort((a, b) => Number(a.src === 'auto') - Number(b.src === 'auto') || Number(b.done) - Number(a.done)), s = summary(acts, date, date, today), auto = acts.find((a) => a.id === open && a.src === 'auto');
  const id = 'reflect:' + date, rec = store.useRec<'reflect'>(id), save = (k: string, v: string) => { const r = store.get<'reflect'>(id); store.put('reflect', id, { ...DEFAULTS.reflect, ...r, date, fields: { ...(r?.fields ?? {}), [k]: v } }); };
  return <>
    <div className="flex justify-center"><Stepper name="күн" label={date === today ? 'Бүгін' : shortDate(date)} onPrev={() => setDate(addDays(date, -1))} onNext={() => date < today && setDate(addDays(date, 1))} /></div>
    <Card title="Күн қорытындысы · 2 минут"><DayMain key={date} date={date} />
      {([['q3', 'Бүгін не тиімсіз болды?'], ['q5', 'Ертең нені жақсырақ жасаймын?']] as const).map(([k, l]) => <Field key={k} id={'day-' + k} label={l} rows={1} value={rec?.fields[k] ?? ''} onChange={(v) => save(k, v)} />)}
      <p className="text-xs text-mute">Соңғы екі жауап Рефлексиядағы «{QUESTIONS[2][1]}» және «{QUESTIONS[4][1]}» сұрақтарымен бір жазба. Екі рет жазудың керегі жоқ.</p></Card>
    <Card title={date === today ? 'Бүгінгі әрекеттер' : longDate(date)} action={<button className="btn primary" onClick={() => setOpen('')}><Plus size={16} />Әрекет</button>}>
      {s.timed > 0 && <p className="text-sm text-mute" data-day-sum>{[s.planned !== null && `Жоспар ${hm(s.planned)}`, `нақты ${hm(s.actual!)}`, s.pairs > 0 && `айырмасы ${s.pairFact > s.pairPlan ? '+' : ''}${hm(s.pairFact - s.pairPlan)}`].filter(Boolean).join(' · ')}</p>}
      {list.map((a) => <ActRow key={a.id} a={a} day open={() => setOpen(a.id)} />)}{!list.length && <Empty>Бұл күнде іс жоқ. Күнтізбедегі істер осында өзі шығады.</Empty>}</Card>
    {open !== null && (auto ? <AutoForm a={auto} onClose={() => setOpen(null)} /> : <ActForm key={open} id={open} date={date} onClose={() => setOpen(null)} />)}
  </>;
}

// ── уақыт және салыстыру ──
function TimeStats({ r, span, today }: Props) {
  const { now, prev } = r, [kind, setKind] = useState<'useful' | 'imp' | 'time'>('imp'), t = trend(r.acts, span, today), b = before(span, today), procs = store.useList('proc').filter((p) => !p.archived && Object.keys(p.changes).length);
  const tracks = useTracks().filter((x) => !x.archived && !x.negative), marks = store.useList('mark'), habit = (from: string, to: string) => { const ids = new Set(tracks.map((x) => x.id)), m: Marks = new Map(); marks.forEach((x) => { if (ids.has(x.habit)) m.set(`${x.date}|${x.habit}`, x.status as 'done'); }); return stats(m, from, to + '|~').pct; };
  if (!now.timed && !now.due) return <Card><Empty>Бұл кезеңде уақыты жазылған әрекет жоқ.</Empty></Card>;
  const both = now.weighed >= ENOUGH && prev.weighed >= ENOUGH, name = `${shortDate(b.from)} – ${shortDate(b.to)}`;
  return <>
    <Card title="Жоспар және нақты уақыт">
      <div><Line2 label="Жоспарланған уақыт" value={now.planned === null ? '—' : hm(now.planned)} /><Line2 label="Жазылған нақты уақыт" value={now.actual === null ? '—' : hm(now.actual)} note={now.untimed ? `${now.untimed} орындалған істің уақыты жазылмаған` : undefined} />
        <Line2 label="Уақыт үнемі" value={now.saving === null ? '—' : pct(now.saving)} note={now.pairs ? `${now.pairs} іс: жоспар ${hm(now.pairPlan)}, нақты ${hm(now.pairFact)}. Бұл жылдамдық, сапа емес` : 'Жоспары да, нақты уақыты да жазылған іс жоқ'} />
        <Line2 label="Жоспардың орындалуы" value={pct(now.fulfil)} note={now.due ? `мерзімі келген ${now.due} істің ${now.dueDone}-і` : 'Мерзімі келген іс жоқ'} /><Line2 label="Нақты нәтиже берген іс" value={now.results} /><Line2 label="Әдеттердің тұрақтылығы" value={pct(habit(span.from, span.to < today ? span.to : today))} note="белгіленген күндер бойынша" /></div>
    </Card>
    <Card title="Маңызды және қосалқы іс">{now.impPct === null ? <Empty>Істің маңызы мен уақыты қойылғанда шығады.</Empty> : <><div className="flex h-3 overflow-hidden rounded-full bg-line" role="img" aria-label={`Маңызды ${pct(now.impPct)}`}><div className="bg-ok" style={{ width: `${now.impPct}%` }} /></div><p className="text-sm">Маңызды: <b>{hm(now.impMins!)} ({pct(now.impPct)})</b> · қосалқы: {hm(now.secMins!)} ({pct(100 - Math.round(now.impPct))})</p></>}
      <p className="text-sm text-mute" data-compare>{both ? <>Алдыңғы кезеңде ({name}) маңызды іске {pct(prev.impPct)} кеткен, қазір {pct(now.impPct)}. Өзгеріс: <Delta full now={now.impPct} was={prev.impPct} /></> : `Салыстыру үшін екі кезеңде де кемі ${ENOUGH} істің маңызы мен уақыты керек.`}</p></Card>
    <Card title="Уақыт неге кетті">{now.cats.length ? now.cats.map(([c, n]) => <div key={c} className="flex flex-col gap-1" data-cat={c}><div className="flex justify-between gap-3 text-sm"><span>{catName(c)}</span><span className="tabular-nums"><b>{hm(n)}</b> <span className="text-mute">{pct(ratio(n, now.actual!))}</span></span></div><div className="h-2 rounded-full bg-line"><div className="h-full rounded-full bg-accent" style={{ width: `${(n / now.cats[0][1]) * 100}%` }} /></div></div>) : <Empty>Уақыт жазылмаған.</Empty>}</Card>
    <Card title="Динамика"><Tabs value={kind} onChange={setKind} items={[['imp', 'Маңызды'], ['useful', 'Пайдалы'], ['time', 'Жоспар/нақты']]} /><Trend data={t} kind={kind} />
      {t.best && <p className="text-sm" data-best>Ең жақсы: <b>{t.best.label}</b> ({pct(t.best.sum.usefulPct)}). Ең әлсіз: <b>{t.worst!.label}</b> ({pct(t.worst!.sum.usefulPct)}). Пайдалы уақыт бойынша, кемі 3 бағасы барлар.</p>}</Card>
    {procs.length > 0 && <Card title="Оңтайландыру нәтижесі">{procs.map((p) => <div key={p.id}><b className="block text-sm">{p.title}</b><Gain p={p} /></div>)}</Card>}
  </>;
}

// ── әрекеттер ──
function Acts({ r, today }: Props) {
  const gs = groupsOf(r.now.list), [open, setOpen] = useState(''), [cls, setCls] = useState<Cls | ''>(''), shown = cls ? gs.filter((g) => g.list.some((a) => classify(a)?.cls === cls)) : gs, [rows, more] = usePage(shown, 20, cls);
  const old = new Map(groupsOf(r.prev.list).map((g) => [g.key, g])), rated = r.now.classes.reduce((n, c) => n + c[1], 0);
  return <>
    <div className="grid grid-cols-2 gap-2">{r.now.classes.map(([c, n]) => <button key={c} aria-pressed={cls === c} onClick={() => setCls(cls === c ? '' : c)} data-cls={c} className={`rounded-xl px-3 py-2 text-left ${c === 'low' || c === 'none' ? `border border-line bg-card ${c === 'none' ? 'text-bad' : 'text-warn'}` : TONE[c]} ${cls === c ? 'ring-2 ring-accent' : ''}`}><span className="block text-xs">{CLS[c]}</span><b className="text-lg tabular-nums">{n}</b></button>)}</div>
    {!rated && <p className="muted">Сынып шығу үшін әрекеттің нәтиже сапасы қойылуы керек.</p>}
    {!gs.length && <Card><Empty>Бұл кезеңде әрекет жоқ.</Empty></Card>}
    {rows.map((g) => <GroupCard key={g.key} g={g} old={old.get(g.key)} open={setOpen} />)}{more}
    {gs.length > 0 && <details className="muted"><summary className="cursor-pointer font-semibold text-accent">Сынып қалай шығады?</summary><p className="pt-2">Нәтиже = сапасы мен мақсатқа жақындатуының орташасы. 4-тен бастап жоғары, 3-тен бастап орташа, 1,5-тен жоғары болса төмен, қалғаны пайдасыз. Оңайырақ жолы болса не уақыт жоспардан 1,5 есе асса, бір саты төмендейді. Құндылық ұпайы = маңызы × (нәтиже − 1) ÷ 4, яғни 0-ден 5-ке дейін. Уақыт, ақша және күш бөлек есептеледі.</p></details>}
    {open && <ActForm key={open} id={open} date={today} onClose={() => setOpen('')} />}
  </>;
}
function GroupCard({ g, old, open }: { g: Group; old?: Group; open: (id: string) => void }) {
  const [show, set] = useState(false), per = (now: number | null, was: number | null | undefined) => now === null ? null : `${dec(now)}${was !== null && was !== undefined ? ` (бұрын ${dec(was)})` : ''}`;
  const cells: [string, string | null][] = [['Нәтиже', g.value === null ? null : `${dec(g.value)}/5${old?.value ? ` (бұрын ${dec(old.value)})` : ''}`], ['Орташа уақыты', g.avg === null ? null : `${hm(g.avg)}${old?.avg ? ` (бұрын ${hm(old.avg)})` : ''}`], ['1 сағаттағы ұпай', per(g.perHour, old?.perHour)], ['1000 ₸-ге ұпай', per(g.perCash, old?.perCash)], ['Шығын', g.cost === null ? null : fmt(g.cost)], ['Кеткен күш', g.energy === null ? null : `${dec(g.energy)}/5`]];
  return <section className="card" data-group-act={g.key}><button className="flex items-start justify-between gap-3 text-left" aria-expanded={show} onClick={() => set(!show)}><b className="min-w-0 [overflow-wrap:anywhere]"><span className="text-accent">{show ? '▾' : '▸'}</span> {g.title}</b><span className="shrink-0 text-sm tabular-nums text-mute">{g.n} рет{g.mins !== null && ` · ${hm(g.mins)}`}</span></button>
    {cells.some((c) => c[1]) && <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">{cells.filter((c) => c[1]).map(([l, v]) => <div key={l}><dt className="text-xs text-mute">{l}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}</dl>}
    {show && g.list.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10).map((a) => <div key={a.id} className="flex flex-col"><ActRow a={a} open={() => open(a.id)} />{classify(a) && <span className="px-2 text-xs text-mute">{CLS[classify(a)!.cls]}: {classify(a)!.why}</span>}</div>)}
  </section>;
}

// ── мақсаттар ──
function Goals({ today, go }: { today: string; go: Go }) {
  const goals = store.useList('goal'), [level, setLevel] = useState<'year' | 'quarter' | 'month'>('year'), year = +today.slice(0, 4), ids = new Map(goals.map((g) => [g.id, g])), order = ['stuck', 'moving', 'new', 'none', 'ahead', 'done'];
  const rows = useGoalRows(today).filter((r) => { const g = ids.get(r.id); return g && r.level === level && g.year === year; }).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || b.progress - a.progress), count = (s: string) => rows.filter((r) => r.state === s).length, [shown, more] = usePage(rows, 15, level);
  return <>
    <Tabs value={level} onChange={setLevel} items={[['year', 'Жылдық'], ['quarter', 'Тоқсандық'], ['month', 'Айлық']]} />
    {rows.length > 0 ? <p className="muted" data-goal-sum>Жылжып жатыр: {count('moving')}. Орнында тұр: {count('stuck')}. Әрекет байланбаған: {count('none')}.</p> : <Card><Empty>{year} жылға мұндай мақсат жоқ.</Empty></Card>}
    {shown.map((r) => <section key={r.id} className="card" data-goalrow={r.title} data-state={r.state}>
      <button className="flex items-start justify-between gap-3 text-left" onClick={() => go('goals/' + r.id)}><b className="min-w-0 [overflow-wrap:anywhere]">{r.title}</b><span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${r.state === 'stuck' ? 'bg-soft text-bad' : r.state === 'moving' || r.state === 'done' ? 'bg-ok-soft text-ok' : 'bg-soft text-mute'}`}>{GSTATE[r.state]}</span></button>
      <Bar pct={Math.min(100, r.progress)} label={r.title} />
      <p className="text-sm">Прогресі <b>{r.progress}%</b>{r.state === 'none' ? '. Байланған іс жоқ, сондықтан баға берілмейді' : r.expected !== null && r.state !== 'done' && <>, уақыт бойынша жоспар {pct(r.expected)}{r.rate !== null && r.rate >= 150 ? <>: <b className="text-ok">жоспардан озып тұр</b></> : r.rate !== null ? <>: жоспардың <b className={r.rate < 70 ? 'text-bad' : 'text-ok'}>{pct(r.rate)}</b>-ы</> : ' (қатынасын айтуға әлі ерте)'}</>}</p>
      {(r.plan || r.fact) && <p className="text-sm text-mute [overflow-wrap:anywhere]">{r.plan && `Күтілетін нәтиже: ${r.plan}`}{r.fact && `. Қазір: ${r.fact}`}</p>}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">{([['Кеткен уақыт', r.mins === null ? 'жазылмаған' : hm(r.mins)], ['Орындалған әрекет', r.actions], ['Тұрақтылығы', `${r.weeks} аптаның ${r.active}-інде қадам бар`], ['Күш пен нәтиже', r.perHour !== null ? `1 сағатқа ${dec(r.perHour)} п.т. прогресс` : r.value !== null ? `нәтиже ${dec(r.value)}/5` : 'дерек аз']] as [string, React.ReactNode][]).map(([l, v]) => <div key={l}><dt className="text-xs text-mute">{l}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
    </section>)}{more}
    {rows.length > 0 && <p className="text-xs text-mute">Іс мақсатқа байланса ғана санға кіреді. Прогресс Мақсаттар бөліміндегімен бірдей есептеледі.</p>}
  </>;
}

// ── жоғалтулар және ұсыныстар ──
function Loss({ r, span, go }: Props) {
  const l = r.list.filter((f) => f.kind === 'loss'), over = r.now.list.reduce((n, a) => n + (a.plan !== null && a.mins !== null ? Math.max(0, a.mins - a.plan) : 0), 0), none = r.now.list.filter((a) => classify(a)?.cls === 'none' && a.mins !== null);
  return <>
    <div className="grid grid-cols-2 gap-2"><Tile label="Пайда бермеген уақыт" value={r.now.rated || none.length ? hm(none.reduce((n, a) => n + a.mins!, 0)) : '—'} note={`${none.length} әрекет`} /><Tile label="Жоспардан асқан уақыт" value={r.now.pairs ? hm(over) : '—'} note={`${r.now.pairs} іс салыстырылды`} /><Tile label="Жоспардан тыс" value={hm(r.now.looseMins)} note={`${r.now.loose} әрекет`} /><Tile label="Өткен кезеңде жоспардан тыс" value={r.prev.timed ? hm(r.prev.looseMins) : '—'} note={r.prev.timed ? `${r.prev.loose} әрекет` : 'дерек жоқ'} /></div>
    <p className="text-xs text-mute">Бұл сандар бір-бірімен қосылмайды: бір әрекет екеуіне де кіруі мүмкін.</p>
    {l.length ? l.map((f) => <FindingCard key={f.key} f={f} span={span} go={go} />) : <Card><Empty>{r.now.timed < ENOUGH ? `Қорытынды жасауға дерек аз: ${r.now.timed} әрекеттің уақыты жазылған.` : 'Айқын жоғалту табылмады.'}</Empty></Card>}
  </>;
}
function Advice({ r, span, go }: Props) {
  const fix = r.list.filter((f) => f.kind !== 'keep'), keep = r.list.filter((f) => f.kind === 'keep'), [all, setAll] = useState(false);
  return <>
    {fix.length > 0 && <h2 className="font-semibold">Келесі аптада алдымен осыны</h2>}
    {(all ? fix : fix.slice(0, 3)).map((f) => <FindingCard key={f.key} f={f} span={span} go={go} />)}
    {fix.length > 3 && <button className="btn justify-center" onClick={() => setAll(!all)}>{all ? 'Жинау' : `Тағы ${fix.length - 3}`}</button>}
    {keep.length > 0 && <><h2 className="font-semibold">Жалғастыру керек</h2>{keep.slice(0, 3).map((f) => <FindingCard key={f.key} f={f} span={span} go={go} />)}</>}
    {!r.list.length && <Card><Empty>{spanLabel(span)}: ұсыныс жасауға негіз болатын дерек жоқ.</Empty></Card>}
    {r.missing.length > 0 && <Card title="Әзірге айта алмаймын"><ul className="flex flex-col gap-1.5 text-sm text-mute" data-missing>{r.missing.map((m) => <li key={m}>{m}</li>)}</ul></Card>}
  </>;
}
