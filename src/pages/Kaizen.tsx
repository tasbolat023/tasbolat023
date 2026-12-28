import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { useList, remove } from '../lib/store';
import { MONTHS, parse, iso, addDays, addMonths, daysInMonth, longDate, shortDate, isDate } from '../lib/dates';
import { ALG_FIELDS, type Algorithm } from '../lib/types';
import { Card, Head, Stat, Stepper, Tabs, Empty, Drawer, DeleteButton, useToday } from '../components/ui';
import { Month } from '../components/Calendar';
import { AlgorithmForm } from '../components/AlgorithmForm';
import { range, spanLabel } from '../reflect/stats';
import { Choose, ImproveList, ImproveSession } from '../kaizen/Improve';
import { WorkBoard } from '../kaizen/WorkBoard';
import { CATS, PSTATUS, groups, problemStats, sessionStats, isSolved, claudeText, type P, type S } from '../kaizen/model';
import { ProblemRow, ProblemView, ResourceList, CopyButton, addProblem } from '../kaizen/parts';
import { csv, saveFile, fileName } from '../lib/export';

type Go = (p: string) => void;
type Span = 'week' | 'month' | 'quarter' | 'year';
const span = (s: Span, a: string): [string, string] => (s === 'year' ? [iso(parse(a).y, 1, 1), iso(parse(a).y, 12, 31)] : range(s, a));
const TABS: [string, string][] = [['home', 'Басты'], ['board', 'Доска'], ['problems', 'Проблемалар'], ['improve', 'Жетілдіру'], ['library', 'Алгоритмдер'], ['stats', 'Аналитика']];

export default function Kaizen({ arg, sub, go }: { arg?: string; sub?: string; go: Go }) {
  const today = useToday();
  const tab = TABS.some((t) => t[0] === arg) ? arg! : 'home';
  if (arg === 'choose') return <Choose go={go} />;
  if (arg === 'improve' && sub && isDate(sub)) return <ImproveSession key={sub} date={sub} go={go} />;
  return (
    <>
      <Head title="Kaizen Hour" sub="Оқиға → талдау → шешім → алгоритм → тұрақты ресурс" />
      <Tabs value={tab} onChange={(t) => go(t === 'home' ? 'kaizen' : 'kaizen/' + t)} items={TABS} />
      {tab === 'home' && <Home today={today} go={go} />}
      {tab === 'board' && <WorkBoard cardId={sub} go={go} />}
      {tab === 'problems' && <Problems />}
      {tab === 'library' && <Library />}
      {tab === 'improve' && <ImproveList go={go} />}
      {tab === 'stats' && <Analytics today={today} go={go} />}
    </>
  );
}

function Home({ today, go }: { today: string; go: Go }) {
  const sessions = useList('session'), algorithms = useList('algorithm'), problems = useList('problem');
  const [month, setMonth] = useState(() => span('month', today)[0]);
  const [open, setOpen] = useState<string | null>(null);
  const map = new Map(sessions.map((s) => [s.date, s]));
  const now = map.get(today);
  const [from, to] = span('month', month);
  const st = sessionStats(sessions, from, to, today);
  const algs = algorithms.filter((a) => a.date >= from && a.date <= to);
  const solved = problems.filter((p) => isSolved(p) && p.date >= from && p.date <= to);
  const recent = [...sessions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  return (
    <>
      <Card title={`Бүгінгі сессия · ${longDate(today)}`}>
        <p className="muted" data-today>{!now ? 'Әлі басталмаған.' : now.status === 'done' ? `Аяқталды · ${now.minutes} минут.` : 'Басталды, аяқталмаған.'}</p>
        <button className="btn primary self-start" onClick={() => go('kaizen/choose')}>Сессияны бастау</button>
      </Card>
      <div className="flex justify-center"><Stepper name="ай" label={spanLabel('month', from)} onPrev={() => setMonth(addMonths(from, -1))} onNext={() => setMonth(addMonths(from, 1))} /></div>
      <div className="grid grid-cols-3 gap-2" data-month-stats>
        <Stat good label="Орындалу" value={st.planned ? `${st.pct}%` : '—'} />
        <Stat label="Сессия" value={`${st.done}/${st.total}`} />
        <Stat label="Шешілген проблема" value={solved.length} />
      </div>
      <div>
      <Month year={parse(from).y} month={parse(from).m} big onSelect={(d) => { if (d <= today || map.has(d)) go('kaizen/' + d); }} mark={(d) => {
        const s = map.get(d);
        return { cls: s ? (s.status === 'done' ? '!bg-ok !text-white' : '!bg-ok-soft !text-ok') : d === today ? 'ring-2 ring-accent' : d > today ? 'opacity-40' : '', label: s ? (s.status === 'done' ? 'аяқталған' : 'орындалуда') : 'сессия жоқ' };
      }} />
      </div>
      <p className="muted">Қою жасыл: аяқталған. Ашық жасыл: аяқталмаған. Күнді басса, сол күннің жазбасы ашылады.</p>
      <Card title={`Осы айдағы алгоритмдер (${algs.length})`}>
        {!algs.length && <Empty>Әзірге жоқ.</Empty>}
        {algs.map((a) => <button key={a.id} className="row bg-soft" onClick={() => go('kaizen/library')}><b className="min-w-0 break-words">{a.title}</b></button>)}
      </Card>
      {solved.length > 0 && <><h2 className="font-semibold">Шешілген проблемалар</h2>{solved.map((p) => <ProblemRow key={p.id} p={p} onOpen={setOpen} />)}</>}
      <h2 className="font-semibold">Соңғы сессиялар</h2>
      {!recent.length && <Empty>Сессия әлі жоқ.</Empty>}
      {recent.map((s) => (
        <button key={s.id} className="card !gap-1 text-left" data-session={s.date} onClick={() => go('kaizen/' + s.date)}>
          <b className="flex justify-between gap-2">{longDate(s.date)}<span className={`chip ${s.status === 'done' ? '!bg-ok-soft !text-ok' : ''}`}>{s.status === 'done' ? `Аяқталған · ${s.minutes} мин` : 'Орындалуда'}</span></b>
          {(s.fields.summary || s.fields.conclusion || s.fields.k1) && <p className="line-clamp-2 break-words text-sm">{s.fields.summary || s.fields.conclusion || s.fields.k1}</p>}
        </button>
      ))}
      <button className="btn self-start" onClick={() => go('kaizen/stats')}>Толық аналитика</button>
      {open && <ProblemView id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Problems() {
  const problems = useList('problem');
  const today = useToday();
  const [title, setTitle] = useState('');
  const [q, setQ] = useState(''), [status, setStatus] = useState(''), [cat, setCat] = useState(''), [open, setOpen] = useState<string | null>(null);
  const needle = q.trim().toLowerCase();
  const list = problems.filter((p) => (!status || p.status === status) && (!cat || p.category === cat) && (!needle || [p.title, p.what, p.why, p.root, p.solution, p.prevent].join('\n').toLowerCase().includes(needle))).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <input type="search" className="input" placeholder="Проблема мен шешім бойынша іздеу" aria-label="Проблема іздеу" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <select aria-label="Статус бойынша" className="input" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Барлық статус</option>{PSTATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select aria-label="Санат бойынша" className="input" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Барлық санат</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!title.trim()) return; addProblem(title, today); setTitle(''); setQ(''); setStatus(''); setCat(''); }}>
        <input className="input min-w-0 flex-1" aria-label="Жаңа проблема" placeholder="Жаңа проблема…" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className="btn primary shrink-0"><Plus size={16} />Қосу</button>
      </form>
      <p className="muted">Табылды: {list.length}. Өзгерту үшін проблеманың үстін басыңыз.</p>
      {list.map((p) => <ProblemRow key={p.id} p={p} onOpen={setOpen} />)}
      {open && <ProblemView id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

const Ranking = ({ title, rows }: { title: string; rows: [string, number][] }) => (
  <Card title={title}>
    {!rows.length && <Empty>Әзірге дерек жоқ.</Empty>}
    {rows.slice(0, 10).map(([t, n]) => (
      <div key={t} className="flex flex-col gap-1">
        <span className="flex justify-between gap-2 text-sm"><span className="min-w-0 break-words">{t}</span><b className="tabular-nums">{n}</b></span>
        <div className="h-2 rounded-full bg-line"><div className="h-full rounded-full bg-ok" style={{ width: `${(n / rows[0][1]) * 100}%` }} /></div>
      </div>
    ))}
  </Card>
);

function Analytics({ today, go }: { today: string; go: Go }) {
  const sessions = useList('session') as S[], algorithms = useList('algorithm'), problems = useList('problem') as P[], resources = useList('resource');
  const [s, setS] = useState<Span>('month'), [anchor, setAnchor] = useState(today);
  const [open, setOpen] = useState<string | null>(null), [msg, setMsg] = useState('');
  const [from, to] = span(s, anchor);
  const title = s === 'year' ? `${parse(from).y} жыл` : spanLabel(s, from);
  const shift = (n: number) => setAnchor(s === 'week' ? addDays(from, 7 * n) : addMonths(from, n * (s === 'month' ? 1 : s === 'quarter' ? 3 : 12)));
  const st = sessionStats(sessions, from, to, today), ps = problemStats(problems, from, to);
  const algs = algorithms.filter((a) => a.date >= from && a.date <= to);
  const done = sessions.filter((x) => x.status === 'done');
  const months = Array.from({ length: 6 }, (_, i) => addMonths(span('month', to < today ? to : today)[0], i - 5));
  const chart = months.map((m) => { const x = problemStats(problems, ...span('month', m)); return { name: MONTHS[parse(m).m - 1].slice(0, 3), Анықталған: x.mine.length, Шешілген: x.solved.length, Қайталанған: x.repeated.length }; });
  const groupRows = groups(ps.mine).filter((g) => g.length > 1).map((g) => [g[0].title, g.length] as [string, number]).sort((a, b) => b[1] - a[1]);
  const download = async () => setMsg(await saveFile(fileName('problemalar', 'csv'), csv([['Күні', 'Проблема', 'Санат', 'Статус', 'Не болды', 'Неге', 'Себебі', 'Әсері', 'Шешім', 'Алдын алу', 'Қайта кездессе', 'Шара', 'Тоқтату', 'Алгоритм'],
    ...problems.map((p) => [p.date, p.title, p.category, PSTATUS.find((x) => x[0] === p.status)?.[1], p.what, p.why, p.root, p.effect, p.solution, p.prevent, p.ifAgain, p.precaution, p.stop, algorithms.find((a) => a.id === p.algorithmId)?.title ?? ''])]), 'text/csv'));
  return (
    <>
      <Tabs value={s} onChange={setS} items={[['week', 'Апталық'], ['month', 'Айлық'], ['quarter', 'Тоқсандық'], ['year', 'Жылдық']]} />
      <div className="flex justify-center"><Stepper name="кезең" label={title} onPrev={() => shift(-1)} onNext={() => shift(1)} /></div>
      <Card title="Сессиялар">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-session-stats>
          <Stat label="Жоспарланған күн" value={st.planned} /><Stat label="Жасалған" value={st.done} />
          <Stat label="Жасалмаған" value={st.missed} /><Stat good label="Орындалу" value={st.planned ? `${st.pct}%` : '—'} />
          <Stat label="Жалпы уақыт" value={`${+(st.minutes / 60).toFixed(1)} сағ`} /><Stat label="Орташа" value={`${st.avg} мин`} />
        </div>
        <p className="muted">Болашақ күндер есепке кірмейді. Бүгін тек сессия аяқталса ғана қосылады.</p>
      </Card>
      <Card title="Проблемалар">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-problem-stats>
          <Stat label="Анықталған" value={ps.mine.length} /><Stat good label="Шешілген" value={ps.solved.length} />
          <Stat label="Шешілмеген" value={ps.open.length} /><Stat label="Қайталанған" value={ps.repeated.length} />
          <Stat label="Шешімі бар" value={ps.withSolution.length} /><Stat label="Алгоритм" value={algs.length} />
        </div>
      </Card>
      <Ranking title="Ең жиі кездесетін проблемалар" rows={groupRows} />
      <Ranking title="Қай бағытта проблема көп" rows={ps.byCat} />
      <Ranking title="Қай бағытта көп шештім" rows={ps.solvedByCat} />
      <Card title="Динамика (6 ай)">
        <div className="h-56 text-xs"><ResponsiveContainer><BarChart data={chart} margin={{ left: -24, right: 4 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" stroke="var(--mute)" tickLine={false} /><YAxis allowDecimals={false} stroke="var(--mute)" tickLine={false} />
          <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10 }} cursor={{ fill: 'var(--soft)' }} /><Legend />
          <RBar dataKey="Анықталған" fill="var(--accent)" isAnimationActive={false} /><RBar dataKey="Шешілген" fill="var(--ok)" isAnimationActive={false} /><RBar dataKey="Қайталанған" fill="var(--warn)" isAnimationActive={false} />
        </BarChart></ResponsiveContainer></div>
      </Card>
      <h2 className="font-semibold">Қайталанып жүргендері</h2>
      {!ps.repeated.length && <Empty>Қайталанған проблема жоқ.</Empty>}
      {ps.repeated.map((g) => <ProblemRow key={g[g.length - 1].id} p={g[g.length - 1]} onOpen={setOpen} />)}
      <h2 className="font-semibold">Шешіліп, қайталанбағандары</h2>
      {!ps.gone.length && <Empty>Әзірге жоқ.</Empty>}
      {ps.gone.map((p) => <ProblemRow key={p.id} p={p} onOpen={setOpen} />)}
      <Card title="Барлық уақыттағы жинағым">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-total>
          <Stat label="Kaizen жасаған күн" value={done.length} /><Stat label="Сағат" value={+(done.reduce((a, x) => a + x.minutes, 0) / 60).toFixed(1)} />
          <Stat label="Проблема" value={problems.length} /><Stat label="Шешілген" value={problems.filter(isSolved).length} />
          <Stat label="Алгоритм" value={algorithms.length} /><Stat label="Басқа ресурс" value={resources.length} />
        </div>
      </Card>
      <Card title="Талдау мен экспорт">
        <CopyButton text={() => claudeText(title, sessions.filter((x) => x.date >= from && x.date <= to).sort((a, b) => a.date.localeCompare(b.date)), ps.mine)} />
        <button className="btn self-start" onClick={download}>Проблемаларды CSV жүктеу</button>
        {msg && <p role="status" className="text-sm">{msg}</p>}
      </Card>
      {open && <ProblemView id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
function Library() {
  const algorithms = useList('algorithm');
  const [col, setCol] = useState<'alg' | 'rule'>('alg');
  const rules = useList('resource').length;
  const [q, setQ] = useState(''), [form, setForm] = useState(false), [open, setOpen] = useState<string | null>(null), [cat, setCat] = useState('');
  const cats = [...new Set(algorithms.map((a) => a.category).filter(Boolean))].sort();
  const needle = q.trim().toLowerCase();
  const list = algorithms.filter((a) => [a.title, ...Object.values(a.fields)].join('\n').toLowerCase().includes(needle) && (!cat || a.category === cat)).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const current = algorithms.find((a) => a.id === open);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <input id="asearch" type="search" className="input min-w-0 flex-1 basis-full sm:basis-0" placeholder="Алгоритм мен ереже іздеу…" aria-label="Іздеу" value={q} onChange={(e) => setQ(e.target.value)} />
        <select id="acat" aria-label="Санат" className="input !w-auto" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Барлық санат</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
        <button className="btn primary" onClick={() => setForm(true)}><Plus size={16} />Жаңа алгоритм</button>
      </div>
      {form && <AlgorithmForm onDone={() => setForm(false)} />}
      <div className="grid grid-cols-2 gap-2 lg:hidden" role="tablist" aria-label="Колонка">
        {([['alg', `Алгоритмдер (${algorithms.length})`], ['rule', `Ережелер (${rules})`]] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={col === k} className={'btn justify-center' + (col === k ? ' primary' : '')} onClick={() => setCol(k)}>{l}</button>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <section aria-label="Алгоритмдер" className={'min-w-0 flex-col gap-3 lg:flex ' + (col === 'alg' ? 'flex' : 'hidden')}>
      <h2 className="hidden font-semibold lg:block">Алгоритмдер ({list.length})</h2>
      {!list.length && <Empty>Алгоритм жоқ. Kaizen Session ішінде немесе осы жерде жасаңыз.</Empty>}
        {list.map((a) => (
          <button key={a.id} className="card !gap-1 text-left" onClick={() => setOpen(a.id)}>
            <b className="break-words">{a.title}</b><p className="muted line-clamp-2">{a.fields.problem || a.fields.do || a.fields.note}</p><p className="text-xs text-mute">{a.category ? a.category + ' · ' : ''}{shortDate(a.date)}</p>
          </button>
        ))}
      </section>
      <section aria-label="Ережелер" className={'min-w-0 flex-col gap-3 lg:flex ' + (col === 'rule' ? 'flex' : 'hidden')}>
        <ResourceList q={q} />
      </section>
      </div>
      {current && <AlgorithmView a={current} onClose={() => setOpen(null)} />}
    </>
  );
}
function AlgorithmView({ a, onClose }: { a: Algorithm & { id: string }; onClose: () => void }) {
  const [edit, setEdit] = useState(false);
  const [checked, setChecked] = useState<number[]>([]);
  const steps = (a.fields.steps ?? '').split('\n').map((s) => s.trim()).filter(Boolean);
  return (
    <Drawer title={a.title} sub={shortDate(a.date) + (a.sessionDate ? ' · Kaizen Session' : '')} onClose={onClose}>
      {edit ? <AlgorithmForm id={a.id} initial={a} onDone={() => setEdit(false)} /> : (
        <>
          {ALG_FIELDS.filter(([k]) => k !== 'steps' && a.fields[k]?.trim()).map(([k, l]) => <div key={k}><div className="text-sm text-mute">{l}</div><p className="whitespace-pre-wrap break-words">{a.fields[k]}</p></div>)}
          {steps.length > 0 && (
            <div className="flex flex-col gap-1">
              <div className="text-sm text-mute">Қазір қолдану: қадамдарды белгілеңіз ({checked.length}/{steps.length})</div>
              {steps.map((s, i) => <label key={i} className="row"><input type="checkbox" className="h-5 w-5 shrink-0" checked={checked.includes(i)} onChange={() => setChecked(checked.includes(i) ? checked.filter((x) => x !== i) : [...checked, i])} /><span className="break-words">{i + 1}. {s}</span></label>)}
            </div>
          )}
          <div className="flex gap-2"><button className="btn primary" onClick={() => setEdit(true)}>Өзгерту</button><DeleteButton onDelete={() => { remove(a.id); onClose(); }} /></div>
        </>
      )}
    </Drawer>
  );
}

