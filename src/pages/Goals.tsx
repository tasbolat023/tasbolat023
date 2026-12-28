import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import * as store from '../lib/store';
import { useList } from '../lib/store';
import { MONTHS, cycles, shortDate, longDate, iso, daysInMonth, todayKZ, addDays } from '../lib/dates';
import { DEFAULTS, STATUS, type Goal, type Task, type Status } from '../lib/types';
import { progressOf, autoProgress } from '../lib/stats';
import GoalBoard, { startOf, withDate } from '../components/GoalBoard';
import { Card, Head, Bar, Tabs, Empty, Drawer, DeleteButton, Stepper, useToday } from '../components/ui';

type G = Goal & { id: string };
const LEVEL = { year: 'Жылдық мақсат', quarter: 'Тоқсандық мақсат', month: 'Айлық мақсат', week: 'Апталық мақсат', day: 'Күндік мақсат' } as const;
// қай деңгей қайсысына байланыса алады
const UP: Record<Goal['level'], Goal['level'][]> = { year: [], quarter: ['year'], month: ['quarter', 'year'], week: ['month', 'quarter'], day: ['week'] };
const DOWN: Record<Goal['level'], Goal['level'][]> = { year: ['quarter', 'month'], quarter: ['month', 'week'], month: ['week'], week: ['day'], day: [] };
const dated = (l: Goal['level']) => l === 'week' || l === 'day';
const byTime = (a: Goal, b: Goal) => (dated(a.level) || dated(b.level) ? a.deadline.localeCompare(b.deadline) : a.quarter - b.quarter || a.month - b.month);
const deadlineFor = (g: Goal) => dated(g.level) ? todayKZ() : g.level === 'year' ? `${g.year}-12-31` : g.level === 'quarter' ? cycles(g.year)[g.quarter - 1].workEnd : iso(g.year, g.month, daysInMonth(g.year, g.month));

// апта/күн мақсатының бастапқы күні: бүгін ата-кезеңге кірсе бүгін, әйтпесе кезең басы
const childDate = (g: Goal) => {
  const today = todayKZ();
  if (g.level === 'month') return today.startsWith(iso(g.year, g.month, 1).slice(0, 7)) ? today : iso(g.year, g.month, 7);
  return today <= g.deadline && today > addDays(g.deadline, -7) ? today : addDays(g.deadline, -6);
};

export function GoalForm({ id, preset, onDone }: { id?: string; preset: Partial<Goal>; onDone: () => void }) {
  const goals = useList('goal'), tasks = useList('task');
  const [g, setG] = useState<Goal>(() => {
    const base = { ...DEFAULTS.goal, ...preset };
    return { ...base, deadline: base.deadline || deadlineFor(base) };
  });
  const set = (p: Partial<Goal>) => setG({ ...g, ...p });
  const parents = goals.filter((x) => UP[g.level].includes(x.level) && x.year === g.year);
  const auto = !!id && autoProgress({ ...g, id }, goals, tasks);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!g.title.trim()) return;
    store.put('goal', id ?? store.newId('goal'), { ...g, title: g.title.trim() });
    onDone();
  };
  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <label className="lbl">Атауы<input id="g-title" className="input" required autoFocus value={g.title} onChange={(e) => set({ title: e.target.value })} /></label>
      <label className="lbl">{g.level === 'year' ? 'Сипаттамасы' : 'Негізгі әрекеттер (сипаттама)'}<textarea id="g-desc" className="input" rows={2} value={g.description} onChange={(e) => set({ description: e.target.value })} /></label>
      {g.level === 'year' && <>
        <label className="lbl">Санаты<input id="g-cat" className="input" value={g.category} onChange={(e) => set({ category: e.target.value })} placeholder="Денсаулық, Жұмыс, Білім…" /></label>
        <label className="lbl">Неге маңызды?<textarea id="g-why" className="input" rows={2} value={g.why} onChange={(e) => set({ why: e.target.value })} /></label>
      </>}
      {(g.level === 'year' || g.level === 'quarter') && <label className="lbl">{g.level === 'year' ? 'Өлшенетін нәтиже' : 'Нәтиже'}<textarea id="g-result" className="input" rows={2} value={g.result} onChange={(e) => set({ result: e.target.value })} /></label>}
      <div className="grid grid-cols-3 gap-2">
        <label className="lbl">Өлшем: қазір<input id="g-current" type="number" className="input" value={g.current || ''} onChange={(e) => set({ current: Number(e.target.value) })} /></label>
        <label className="lbl">Мақсатты мән<input id="g-target" type="number" min={0} className="input" value={g.target || ''} onChange={(e) => set({ target: Number(e.target.value) })} /></label>
        <label className="lbl">Бірлігі<input id="g-unit" className="input" value={g.unit} onChange={(e) => set({ unit: e.target.value })} placeholder="сөз, кг…" /></label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {g.level === 'quarter' && <label className="lbl">Цикл<select id="g-q" className="input" value={g.quarter} onChange={(e) => { const next = { ...g, quarter: +e.target.value }; set({ quarter: next.quarter, deadline: deadlineFor(next) }); }}>{cycles(g.year).map((c) => <option key={c.q} value={c.q}>{c.q}-цикл · {shortDate(c.start).slice(0, 5)}–{shortDate(c.end).slice(0, 5)}</option>)}</select></label>}
        {g.level === 'month' && <label className="lbl">Ай<select id="g-m" className="input" value={g.month} onChange={(e) => { const next = { ...g, month: +e.target.value }; set({ month: next.month, deadline: deadlineFor(next) }); }}>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></label>}
        {g.level !== 'year' && <label className="lbl">Байланысты мақсат
          <select id="g-parent" className="input" value={g.parentId ?? ''} onChange={(e) => set({ parentId: e.target.value || null })}><option value="">Байланыссыз</option>{parents.map((p) => <option key={p.id} value={p.id}>{LEVEL[p.level].split(' ')[0]}: {p.title}</option>)}</select></label>}
        {g.level !== 'day' && <label className="lbl">Басталуы<input id="g-start" type="date" className="input" value={startOf(g)} onChange={(e) => set({ start: e.target.value })} /></label>}
        <label className="lbl">{g.level === 'day' ? 'Күні' : g.level === 'week' ? 'Апта соңы' : 'Мерзімі'}<input id="g-deadline" type="date" className="input" value={g.deadline} onChange={(e) => { const d = e.target.value; set(dated(g.level) && d ? { deadline: d, year: +d.slice(0, 4), month: +d.slice(5, 7) } : { deadline: d }); }} /></label>
        <label className="lbl">Күйі<select id="g-status" className="input" value={g.status} onChange={(e) => set({ status: e.target.value as Status })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      {auto || g.target > 0 ? <p className="muted">Прогресс бағынышты мақсаттардан, тапсырмалардан және өлшемнен автоматты есептеледі.</p> : (
        <label className="lbl">Прогресс: {g.progress}%<input id="g-progress" type="range" min={0} max={100} step={5} value={g.progress} onChange={(e) => set({ progress: +e.target.value, status: +e.target.value === 100 ? 'done' : +e.target.value > 0 ? 'progress' : g.status === 'done' ? 'progress' : g.status })} /></label>
      )}
      <div className="flex flex-wrap gap-2">
        <button className="btn primary">Сақтау</button>
        <button type="button" className="btn" onClick={onDone}>Бас тарту</button>
        {id && <DeleteButton onDelete={() => {
          // бағыныштылар өшпейді, тек байланысы үзіледі
          goals.filter((x) => x.parentId === id).forEach((x) => store.patch('goal', x.id, { parentId: null }));
          tasks.filter((t) => t.goalId === id).forEach((t) => store.patch('task', t.id, { goalId: null }));
          store.remove(id); onDone();
        }} />}
      </div>
    </form>
  );
}

export function TaskList({ tasks, goalId, defaultDue = '', showGoal }: { tasks: (Task & { id: string })[]; goalId?: string | null; defaultDue?: string; showGoal?: boolean }) {
  const goals = useList('goal');
  const today = useToday();
  const [title, setTitle] = useState(''), [due, setDue] = useState(defaultDue), [link, setLink] = useState(goalId ?? '');
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    store.put('task', store.newId('task'), { title: title.trim(), due, done: false, goalId: goalId ?? (link || null) });
    setTitle('');
  };
  const sorted = [...tasks].sort((a, b) => Number(a.done) - Number(b.done) || (a.due || '9').localeCompare(b.due || '9'));
  return (
    <div className="flex flex-col gap-1">
      {sorted.map((t) => (
        <div key={t.id} className="row">
          <input type="checkbox" className="h-5 w-5 shrink-0" aria-label={t.title} checked={t.done} onChange={() => store.patch('task', t.id, { done: !t.done })} />
          <span className="min-w-0 flex-1">
            <input className={`w-full bg-transparent ${t.done ? 'text-mute line-through' : ''}`} aria-label="Тапсырма атауы" defaultValue={t.title} key={t.title} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.title) store.patch('task', t.id, { title: v }); }} />
            <span className={`block text-xs ${!t.done && t.due && t.due < today ? 'text-bad' : 'text-mute'}`}>
              <input type="date" aria-label="Мерзімі" className="bg-transparent" value={t.due} onChange={(e) => store.patch('task', t.id, { due: e.target.value })} />
              {showGoal && goals.find((g) => g.id === t.goalId)?.title}
            </span>
            <textarea className="input mt-1 w-full text-sm" rows={t.note ? 2 : 1} aria-label={'Комментарий: ' + t.title} placeholder="Комментарий…" value={t.note ?? ''} onChange={(e) => store.patch('task', t.id, { note: e.target.value })} />
          </span>
          <DeleteButton label="" onDelete={() => store.remove(t.id)} />
        </div>
      ))}
      {!sorted.length && <Empty>Тапсырма жоқ.</Empty>}
      <form onSubmit={add} className="mt-1 flex flex-wrap gap-2">
        <input id="task-title" className="input min-w-0 flex-[2_1_12rem]" placeholder="Жаңа тапсырма…" aria-label="Жаңа тапсырма" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input id="task-due" type="date" className="input" aria-label="Тапсырма мерзімі" value={due} onChange={(e) => setDue(e.target.value)} />
        {showGoal && <select id="task-goal" aria-label="Айлық мақсат" className="input max-w-full" value={link} onChange={(e) => setLink(e.target.value)}><option value="">Мақсатсыз</option>{goals.filter((g) => g.level === 'month').map((g) => <option key={g.id} value={g.id}>{MONTHS[g.month - 1]}: {g.title}</option>)}</select>}
        <button className="btn primary"><Plus size={16} />Қосу</button>
      </form>
    </div>
  );
}

export function GoalRow({ g, go, depth = 0 }: { g: G; go: (p: string) => void; depth?: number }) {
  const goals = useList('goal'), tasks = useList('task');
  const pr = progressOf(g, goals, tasks);
  return (
    <button className="row flex-col !items-stretch text-left" style={{ marginLeft: depth * 16 }} onClick={() => go('goals/' + g.id)}>
      <span className="flex justify-between gap-2"><span className="min-w-0 break-words"><b>{g.title}</b></span><b className="tabular-nums">{pr}%</b></span>
      <Bar pct={pr} label={g.title} />
      <span className="text-xs text-mute">{dated(g.level) ? '' : g.level === 'month' ? MONTHS[g.month - 1] + ' · ' : g.level === 'quarter' ? g.quarter + '-цикл · ' : g.category ? g.category + ' · ' : ''}{STATUS[g.status]} · {g.level === 'day' ? 'күні ' : shortDate(startOf(g)) + ' – '}{shortDate(g.deadline)}</span>
    </button>
  );
}

// тізімдегі мақсат: қасында галочка
function CheckRow({ g, go }: { g: G; go: (p: string) => void }) {
  const done = g.status === 'done';
  return (
    <div data-check className="flex items-start gap-2">
      <input type="checkbox" className="mt-3 h-5 w-5 shrink-0" aria-label={'Орындалды: ' + g.title} checked={done} onChange={() => store.patch('goal', g.id, done ? { status: 'todo', progress: g.progress === 100 ? 0 : g.progress } : { status: 'done' })} />
      <div className={`flex min-w-0 flex-1 flex-col ${done ? 'text-mute [&_b]:line-through' : ''}`}><GoalRow g={g} go={go} /></div>
    </div>
  );
}

function GoalDetail({ g, go }: { g: G; go: (p: string) => void }) {
  const goals = useList('goal'), tasks = useList('task');
  const [edit, setEdit] = useState(false), [child, setChild] = useState<Goal['level'] | null>(null);
  const kids = goals.filter((x) => x.parentId === g.id).sort(byTime);
  const parent = goals.find((x) => x.id === g.parentId);
  const pr = progressOf(g, goals, tasks);
  const ups = goals.filter((x) => UP[g.level].includes(x.level) && x.year === g.year);
  const free = goals.filter((x) => DOWN[g.level].includes(x.level) && x.year === g.year && !x.parentId);
  return (
    <Drawer title={g.title} sub={`${LEVEL[g.level]} · ${STATUS[g.status]} · ${g.deadline ? longDate(g.deadline) + ' дейін' : 'күні қойылмаған'}`} onClose={() => go('goals')}>
      {edit ? <GoalForm id={g.id} preset={g} onDone={() => setEdit(false)} /> : (
        <>
          {parent && <button className="self-start text-sm font-semibold text-accent" onClick={() => go('goals/' + parent.id)}>↑ {parent.title}</button>}
          <Bar pct={pr} label="Прогресс" /><b>{pr}%</b>
          <label className="lbl">Жазбалар<textarea id="g-notes" className="input grow-area" rows={4} placeholder="Осында жазыңыз…" value={g.description} onChange={(e) => store.patch('goal', g.id, { description: e.target.value })} /></label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="lbl">Басталуы<input id="g-start-date" type="date" className="input" value={startOf(g)} onChange={(e) => store.patch('goal', g.id, { start: e.target.value })} /></label>
            <label className="lbl">Аяқталуы<input id="g-date" type="date" className="input" value={g.deadline} onChange={(e) => store.patch('goal', g.id, withDate(g.level, e.target.value))} /></label>
            <label className="lbl">Күйі<select id="g-state" className="input" value={g.status} onChange={(e) => store.patch('goal', g.id, { status: e.target.value as Status })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            {g.level === 'quarter' && <label className="lbl">Цикл<select id="g-cycle" className="input" value={g.quarter} onChange={(e) => store.patch('goal', g.id, { quarter: +e.target.value, order: 0 })}>{cycles(g.year).map((c) => <option key={c.q} value={c.q}>{c.q}-цикл</option>)}</select></label>}
            {g.level === 'month' && <label className="lbl">Ай<select id="g-month" className="input" value={g.month} onChange={(e) => { const m = +e.target.value; store.patch('goal', g.id, { month: m, order: 0, deadline: iso(g.year, m, daysInMonth(g.year, m)) }); }}>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></label>}
            {UP[g.level].length > 0 && <label className="lbl">{g.level === 'quarter' ? 'Жылдық мақсатпен байланыс' : 'Байланысты мақсат'}
              <select id="g-up" className="input" value={g.parentId ?? ''} onChange={(e) => store.patch('goal', g.id, { parentId: e.target.value || null })}><option value="">Байланыссыз</option>{ups.map((p) => <option key={p.id} value={p.id}>{LEVEL[p.level].split(' ')[0]}: {p.title}</option>)}</select></label>}
          </div>
          {g.category && <p><span className="text-mute">Санаты: </span>{g.category}</p>}
          {g.why && <p className="whitespace-pre-wrap break-words"><span className="text-mute">Неге маңызды: </span>{g.why}</p>}
          {g.result && <p className="whitespace-pre-wrap break-words"><span className="text-mute">Нәтиже: </span>{g.result}</p>}
          {g.target > 0 && <p><span className="text-mute">Өлшем: </span>{g.current} / {g.target} {g.unit}</p>}
          <button className="btn self-start" onClick={() => setEdit(true)}>Өзгерту</button>
          {DOWN[g.level].length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="font-semibold">Байланысты мақсаттар</h3>
              {kids.map((k) => <React.Fragment key={k.id}><GoalRow g={k} go={go} />{goals.filter((x) => x.parentId === k.id).map((m) => <GoalRow key={m.id} g={m} go={go} depth={1} />)}</React.Fragment>)}
              {!kids.length && <Empty>Әзірге байланысқан мақсат жоқ.</Empty>}
              {child ? <GoalForm key={child} preset={{ level: child, parentId: g.id, year: g.year, quarter: g.quarter, month: g.level === 'quarter' ? Number(cycles(g.year)[g.quarter - 1].start.slice(5, 7)) : g.month, ...(dated(child) && { deadline: childDate(g) }) }} onDone={() => setChild(null)} />
                : <div className="flex flex-wrap gap-2">{DOWN[g.level].map((l) => <button key={l} className="btn" onClick={() => setChild(l)}><Plus size={16} />{LEVEL[l]} қосу</button>)}</div>}
              {free.length > 0 && <select aria-label="Бар мақсатты байланыстыру" className="input" value="" onChange={(e) => e.target.value && store.patch('goal', e.target.value, { parentId: g.id })}>
                <option value="">Бар мақсатты байланыстыру…</option>{free.map((x) => <option key={x.id} value={x.id}>{LEVEL[x.level].split(' ')[0]}: {x.title}</option>)}</select>}
            </div>
          )}
          <h3 className="font-semibold">Чек-лист</h3>
          <TaskList tasks={tasks.filter((t) => t.goalId === g.id)} goalId={g.id} />
        </>
      )}
    </Drawer>
  );
}

export default function Goals({ arg, go }: { arg?: string; go: (p: string) => void }) {
  const goals = useList('goal'), tasks = useList('task');
  const [tab, setTab] = useState<Goal['level'] | 'tasks'>(arg === 'tasks' ? 'tasks' : 'year');
  const [year, setYear] = useState(2027);
  const [form, setForm] = useState(false);
  const selected = goals.find((g) => g.id === arg);
  const list = goals.filter((g) => g.level === tab && g.year === year).sort((a, b) => byTime(a, b) || a.title.localeCompare(b.title));
  return (
    <>
      <Head title="Мақсаттар" sub="Жыл → Тоқсан → Ай → Апта → Күн"><Stepper name="жыл" label={year} onPrev={() => setYear(year - 1)} onNext={() => setYear(year + 1)} /></Head>
      <Tabs value={tab} onChange={(t) => { setTab(t); setForm(false); }} items={[['year', 'Жылдық'], ['quarter', 'Тоқсандық'], ['month', 'Айлық'], ['week', 'Апталық'], ['day', 'Күндік'], ['tasks', 'Тапсырмалар']]} />
      {tab !== 'tasks' && tab !== 'day' && (form ? <Card title={'Жаңа: ' + LEVEL[tab]}><GoalForm preset={{ level: tab, year }} onDone={() => setForm(false)} /></Card>
        : <button className="btn primary self-start" onClick={() => setForm(true)}><Plus size={16} />{LEVEL[tab]} қосу</button>)}
      {tab === 'tasks' ? <Card><TaskList tasks={tasks} showGoal />
        {tasks.length > 0 && <div className="flex flex-col gap-1 border-t border-line pt-3">
          <div className="self-start"><DeleteButton label={`Бәрін өшіру (${tasks.length})`} confirm={`Растау: ${tasks.length} тапсырманы өшіру`} onDelete={() => tasks.forEach((t) => store.remove(t.id))} /></div>
          <p className="muted text-sm">Мақсаттардың чек-листтері мен проблемалардың пункттері де өшеді. Өшірілгендер «Баптаулар → Себет» ішінде сақталады.</p>
        </div>}
      </Card> : tab !== 'day' ? <GoalBoard key={tab + year} level={tab} year={year} go={go} /> : (
        <>
          {form ? <Card title={'Жаңа: ' + LEVEL[tab]}><GoalForm preset={{ level: tab, year }} onDone={() => setForm(false)} /></Card>
            : <button className="btn primary self-start" onClick={() => setForm(true)}><Plus size={16} />{LEVEL[tab]} қосу</button>}
          {list.length ? <Card>{list.filter((g) => g.status !== 'done').map((g) => <CheckRow key={g.id} g={g} go={go} />)}{list.every((g) => g.status === 'done') && <Empty>Бәрі орындалды.</Empty>}</Card> : <Empty>Бұл деңгейде мақсат әлі жоқ.</Empty>}
          {list.some((g) => g.status === 'done') && <Card title="Орындалды" className="!bg-ok-soft">{list.filter((g) => g.status === 'done').map((g) => <CheckRow key={g.id} g={g} go={go} />)}</Card>}
        </>
      )}
      {selected && <GoalDetail key={selected.id} g={selected} go={go} />}
    </>
  );
}
