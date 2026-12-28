import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useList, remove } from '../lib/store';
import { parse, addMonths, longDate, shortDate, isDate } from '../lib/dates';
import { ALG_FIELDS, type Algorithm } from '../lib/types';
import { Card, Head, Stat, Stepper, Tabs, Empty, Drawer, DeleteButton, useToday } from '../components/ui';
import { Month } from '../components/Calendar';
import { AlgorithmForm } from '../components/AlgorithmForm';
import { range, spanLabel } from '../reflect/stats';
import Analytics from '../kaizen/Analytics';
import Results from '../kaizen/Results';
import { Choose, ImproveList, ImproveSession } from '../kaizen/Improve';
import { WorkBoard } from '../kaizen/WorkBoard';
import { CATS, PSTATUS, sessionStats, heldStats, hours, isSolved, type S } from '../kaizen/model';
import { ProblemRow, ProblemView, ResourceList, addProblem } from '../kaizen/parts';

type Go = (p: string) => void;
const span = (s: 'month', a: string): [string, string] => range(s, a);
const TABS: [string, string][] = [['home', 'Басты'], ['results', 'Нәтижелер'], ['board', 'Доска'], ['problems', 'Проблемалар'], ['improve', 'Оптимизация'], ['library', 'Алгоритмдер'], ['stats', 'Аналитика']];

export default function Kaizen({ arg, sub, go }: { arg?: string; sub?: string; go: Go }) {
  const today = useToday();
  const tab = TABS.some((t) => t[0] === arg) ? arg! : 'home';
  if (arg === 'choose') return <Choose date={sub && isDate(sub) ? sub : today} go={go} />;
  if (arg === 'improve' && sub && isDate(sub)) return <ImproveSession key={sub} date={sub} go={go} />;
  return (
    <>
      <Head title="Kaizen Hour" sub="Оқиға → талдау → шешім → алгоритм → тұрақты ресурс" />
      <Tabs value={tab} onChange={(t) => go(t === 'home' ? 'kaizen' : 'kaizen/' + t)} items={TABS} />
      {tab === 'home' && <Home today={today} go={go} />}
      {tab === 'results' && <Results go={go} />}
      {tab === 'board' && <WorkBoard cardId={sub} go={go} />}
      {tab === 'problems' && <Problems />}
      {tab === 'library' && <Library />}
      {tab === 'improve' && <ImproveList go={go} />}
      {tab === 'stats' && <Analytics today={today} />}
    </>
  );
}

function Home({ today, go }: { today: string; go: Go }) {
  const sessions = useList('session'), algorithms = useList('algorithm'), problems = useList('problem'), opt = useList('improve');
  const [month, setMonth] = useState(() => span('month', today)[0]);
  const [open, setOpen] = useState<string | null>(null);
  const map = new Map(sessions.map((s) => [s.date, s])), omap = new Map(opt.map((s) => [s.date, s]));
  const now = map.get(today), nowOpt = omap.get(today);
  const state = (x?: { status: string; minutes: number }) => (!x ? 'басталмаған' : x.status === 'done' ? `аяқталды, ${x.minutes} минут` : 'орындалуда');
  const [from, to] = span('month', month);
  const st = sessionStats([...sessions, ...opt] as unknown as S[], from, to, today), h = heldStats(sessions, opt, from, to, today);
  const algs = algorithms.filter((a) => a.date >= from && a.date <= to);
  const solved = problems.filter((p) => isSolved(p) && p.date >= from && p.date <= to);
  const recent = [...sessions.map((s) => ({ ...s, dir: 'problem' as const })), ...opt.map((s) => ({ ...s, dir: 'opt' as const }))].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  return (
    <>
      <Card title={`Бүгінгі сессия · ${longDate(today)}`}>
        <p className="muted" data-today>Проблеманы шешу: {state(now)}.<br />Оптимизация: {state(nowOpt)}.</p>
        <button className="btn primary self-start" onClick={() => go('kaizen/choose')}>Сессияны бастау</button>
      </Card>
      <div className="flex justify-center"><Stepper name="ай" label={spanLabel('month', from)} onPrev={() => setMonth(addMonths(from, -1))} onNext={() => setMonth(addMonths(from, 1))} /></div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-month-stats>
        <Stat good label="Орындалу" value={st.planned ? `${st.pct}%` : '—'} />
        <Stat label="Кайдзен сағаты" value={hours(h.minutes)} />
        <Stat label={`Сессия (${h.problem.count} + ${h.opt.count})`} value={h.count} />
        <Stat label="Шешілген проблема" value={solved.length} />
      </div>
      <div>
      <Month year={parse(from).y} month={parse(from).m} big onSelect={(d) => {
        const p = map.has(d), o = omap.has(d);
        if (p !== o) go(p ? 'kaizen/' + d : 'kaizen/improve/' + d); else if (d <= today || p) go('kaizen/choose/' + d);
      }} mark={(d) => {
        const both = [map.get(d), omap.get(d)].filter(Boolean), done = both.some((x) => x!.status === 'done');
        return { cls: both.length ? (done ? '!bg-ok !text-white' : '!bg-ok-soft !text-ok') : d === today ? 'ring-2 ring-accent' : d > today ? 'opacity-40' : '', label: both.length ? (done ? 'аяқталған' : 'орындалуда') : 'сессия жоқ' };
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
      {recent.map((s) => {
        const text = s.dir === 'opt' ? s.title || s.chosen || s.answers['0'] : s.fields.summary || s.fields.conclusion || s.fields.k1;
        return (
          <button key={s.id} className="card !gap-1 text-left" data-session={s.date} data-dir={s.dir} onClick={() => go(s.dir === 'opt' ? 'kaizen/improve/' + s.date : 'kaizen/' + s.date)}>
            <b className="flex justify-between gap-2">{longDate(s.date)}<span className={`chip ${s.status === 'done' ? '!bg-ok-soft !text-ok' : ''}`}>{s.status === 'done' ? `Аяқталған · ${s.minutes} мин` : 'Орындалуда'}</span></b>
            <span className={`text-xs font-semibold ${s.dir === 'opt' ? 'text-ok' : 'text-accent'}`}>{s.dir === 'opt' ? 'Оптимизация' : 'Проблеманы шешу'}</span>
            {text && <p className="line-clamp-2 break-words text-sm">{text}</p>}
          </button>
        );
      })}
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

