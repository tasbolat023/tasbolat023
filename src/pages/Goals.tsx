import React, { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import * as store from '../lib/store';
import { useList, useRec, useVersion } from '../lib/store';
import { LIFT, liftsOf } from '../lib/lifts';
import { MONTHS, cycles, shortDate, longDate, iso, daysInMonth, todayKZ, addDays } from '../lib/dates';
import { DEFAULTS, STATUS, type Goal, type Task, type Status } from '../lib/types';
import { progressOf, autoProgress, shareOf, isDown } from '../lib/stats';
import { AddEnglish, EnglishPanel } from '../components/English';
import { AddTurnik, TurnikPanel } from '../components/Turnik';
import ShiftAsk, { patchGoal } from '../components/ShiftAsk';
import { UP, fits, sunday, weeksIn } from '../lib/goals';
import GoalBoard, { startOf, withDate } from '../components/GoalBoard';
import { PriorityBadge, PriorityPick, PrioritySelect, rank } from '../components/Priority';
import { YEARS, faceTitle, shown, sorted, type S } from '../plan/model';
import Important from '../components/Important';
import { Card, Head, Bar, Tabs, Empty, Drawer, DeleteButton, Stepper, usePage, useToday } from '../components/ui';

type G = Goal & { id: string };
const AIM = ['mission', 'b', ...YEARS];
const LEVEL = { year: 'Жылдық мақсат', quarter: 'Тоқсандық мақсат', month: 'Айлық мақсат', week: 'Апталық мақсат', day: 'Күндік мақсат' } as const;
const DOWN: Record<Goal['level'], Goal['level'][]> = { year: ['quarter', 'month'], quarter: ['month', 'week'], month: ['week'], week: [], day: [] };
const dated = (l: Goal['level']) => l === 'week' || l === 'day';
const byTime = (a: Goal, b: Goal) => (dated(a.level) || dated(b.level) ? a.deadline.localeCompare(b.deadline) : a.quarter - b.quarter || a.month - b.month);
export const deadlineFor = (g: Goal) => g.level === 'week' ? sunday(todayKZ()) : g.level === 'day' ? todayKZ() : g.level === 'year' ? `${g.year}-12-31` : g.level === 'quarter' ? cycles(g.year)[g.quarter - 1].workEnd : iso(g.year, g.month, daysInMonth(g.year, g.month));

// жаңа бағынышты мақсат: санаты көшеді, бос тұрған келесі кезең ұсынылады
function childPreset(g: G, level: Goal['level'], goals: G[]): Partial<Goal> {
  const same = goals.filter((x) => x.parentId === g.id && x.level === level);
  const months = g.level === 'quarter' ? [1, 2, 3].map((i) => (g.quarter - 1) * 3 + i) : g.level === 'month' ? [g.month] : MONTHS.map((_, i) => i + 1);
  const base: Partial<Goal> = { level, parentId: g.id, year: g.year, category: g.category, quarter: g.quarter, month: g.month };
  if (level === 'quarter') { const q = [1, 2, 3, 4].find((n) => !same.some((k) => k.quarter === n)) ?? 1; return { ...base, quarter: q }; }
  if (level === 'month') { const m = months.find((n) => !same.some((k) => k.month === n)) ?? months[0]; return { ...base, month: m, quarter: Math.ceil(m / 3) }; }
  const weeks = months.flatMap((m) => weeksIn(g.year, m)), free = weeks.filter((w) => !same.some((k) => k.deadline && sunday(k.deadline) === w));
  const d = free.find((w) => w >= todayKZ()) ?? free[0] ?? weeks[0];
  return { ...base, month: +d.slice(5, 7), deadline: d };
}

export function GoalForm({ id, preset, onDone }: { id?: string; preset: Partial<Goal>; onDone: () => void }) {
  const goals = useList('goal'), tasks = useList('task');
  const [g, setG] = useState<Goal>(() => {
    const base = { ...DEFAULTS.goal, ...preset };
    return { ...base, deadline: base.deadline || deadlineFor(base) };
  });
  const set = (p: Partial<Goal>) => setG({ ...g, ...p });
  const aims = sorted(shown(useList('sitem') as S[])).filter((x) => x.status !== 'stopped' && (x.places.some((p) => AIM.includes(p)) || x.id === g.aim));
  // өлшем алғаш енгізілгенде қазіргі мән мақсаттан үлкен болса (салмақ 95 → 80), «азайту» деп ұсынылады
  const first = useRef(!g.current || !g.target), picked = useRef(false);
  const guessDown = () => { if (first.current && !picked.current && !g.plan && !g.from && g.target > 0 && g.current > g.target) set({ from: g.current }); };
  const parents = goals.filter((x) => fits(g, x) || x.id === g.parentId);
  // кезең ауысқанда сәйкес келмей қалған байланыс алынады
  const move = (next: Goal) => { const p = goals.find((x) => x.id === next.parentId); setG(p && !fits(next, p) ? { ...next, parentId: null } : next); };
  const auto = !!id && autoProgress({ ...g, id }, goals, tasks);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!g.title.trim()) return;
    const next = { ...g, title: g.title.trim() };
    if (id) patchGoal(id, next); else store.put('goal', store.newId('goal'), next);
    onDone();
  };
  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <label className="lbl">Атауы<input id="g-title" className="input" required autoFocus value={g.title} onChange={(e) => set({ title: e.target.value })} /></label>
      <label className="lbl">{g.level === 'year' ? 'Сипаттамасы' : 'Негізгі әрекеттер (сипаттама)'}<textarea id="g-desc" className="input" rows={2} value={g.description} onChange={(e) => set({ description: e.target.value })} /></label>
      {g.level === 'year' && <>
        {aims.length > 0 && <label className="lbl">Қай стратегиялық мақсатқа қызмет етеді<select id="g-aim" className="input" value={g.aim ?? ''} onChange={(e) => set({ aim: e.target.value })}><option value="">Байланыссыз</option>{aims.map((x) => <option key={x.id} value={x.id}>{faceTitle(x).slice(0, 80)}</option>)}</select></label>}
        <label className="lbl">Санаты<input id="g-cat" className="input" value={g.category} onChange={(e) => set({ category: e.target.value })} placeholder="Денсаулық, Жұмыс, Білім…" /></label>
        <label className="lbl">Неге маңызды?<textarea id="g-why" className="input" rows={2} value={g.why} onChange={(e) => set({ why: e.target.value })} /></label>
      </>}
      {(g.level === 'year' || g.level === 'quarter') && <label className="lbl">{g.level === 'year' ? 'Өлшенетін нәтиже' : 'Нәтиже'}<textarea id="g-result" className="input" rows={2} value={g.result} onChange={(e) => set({ result: e.target.value })} /></label>}
      <div className="grid grid-cols-3 gap-2">
        <label className="lbl">Өлшем: қазір<input id="g-current" type="number" className="input" value={g.current || ''} onChange={(e) => set({ current: Number(e.target.value) })} onBlur={guessDown} /></label>
        <label className="lbl">Мақсатты мән<input id="g-target" type="number" min={0} className="input" value={g.target || ''} onChange={(e) => set({ target: Number(e.target.value) })} onBlur={guessDown} /></label>
        <label className="lbl">Бірлігі<input id="g-unit" className="input" value={g.unit} onChange={(e) => set({ unit: e.target.value })} placeholder="сөз, кг…" /></label>
      </div>
      {g.target > 0 && !g.plan && <div className="grid grid-cols-2 gap-2">
        <label className="lbl">Бағыты<select id="g-dir" className="input" value={isDown(g) ? 'down' : 'up'} onChange={(e) => { picked.current = true; set({ from: e.target.value === 'down' ? Math.max(g.current, g.target + 1) : 0 }); }}><option value="up">Көбейту (көп болса жақсы)</option><option value="down">Азайту (аз болса жақсы)</option></select></label>
        {isDown(g) && <label className="lbl">Бастапқы мән<input id="g-from" type="number" className="input" key={g.from} defaultValue={g.from} onBlur={(e) => { const n = Number(e.target.value); if (n > g.target) set({ from: n }); else e.target.value = String(g.from); }} /></label>}
      </div>}
      <div className="grid grid-cols-2 gap-2">
        {g.level === 'quarter' && <label className="lbl">Цикл<select id="g-q" className="input" value={g.quarter} onChange={(e) => { const next = { ...g, quarter: +e.target.value }; move({ ...next, deadline: deadlineFor(next) }); }}>{cycles(g.year).map((c) => <option key={c.q} value={c.q}>{c.q}-цикл · {shortDate(c.start).slice(0, 5)}–{shortDate(c.end).slice(0, 5)}</option>)}</select></label>}
        {g.level === 'month' && <label className="lbl">Ай<select id="g-m" className="input" value={g.month} onChange={(e) => { const next = { ...g, month: +e.target.value }; move({ ...next, deadline: deadlineFor(next) }); }}>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></label>}
        {g.level !== 'year' && <label className="lbl">Байланысты мақсат
          <select id="g-parent" className="input" value={g.parentId ?? ''} onChange={(e) => set({ parentId: e.target.value || null, category: g.category || goals.find((x) => x.id === e.target.value)?.category || '' })}><option value="">Байланыссыз</option>{parents.map((p) => <option key={p.id} value={p.id}>{LEVEL[p.level].split(' ')[0]}: {p.title}</option>)}</select></label>}
        {g.level !== 'day' && <label className="lbl">Басталуы<input id="g-start" type="date" className="input" value={startOf(g)} onChange={(e) => set({ start: e.target.value })} /></label>}
        <label className="lbl">{g.level === 'day' ? 'Күні' : g.level === 'week' ? 'Апта соңы' : 'Мерзімі'}<input id="g-deadline" type="date" className="input" value={g.deadline} onChange={(e) => { const d = g.level === 'week' && e.target.value ? sunday(e.target.value) : e.target.value; if (dated(g.level) && d) move({ ...g, deadline: d, year: +d.slice(0, 4), month: +d.slice(5, 7) }); else set({ deadline: d }); }} /></label>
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

// ұзын атау толық көрінуі үшін биіктігі мәтінге қарай өседі
const fit = (el: HTMLTextAreaElement | null) => { if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } };

export function TaskList({ tasks, goalId, defaultDue = '', showGoal, noAdd }: { tasks: (Task & { id: string })[]; goalId?: string | null; defaultDue?: string; showGoal?: boolean; noAdd?: boolean }) {
  const goals = useList('goal');
  const today = useToday();
  const [title, setTitle] = useState(''), [due, setDue] = useState(defaultDue), [link, setLink] = useState(goalId ?? '');
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    store.put('task', store.newId('task'), { title: title.trim(), due, done: false, goalId: goalId ?? (link || null) });
    setTitle('');
  };
  const sorted = [...tasks].sort((a, b) => Number(a.done) - Number(b.done) || (a.done ? (b.doneAt || b.due).localeCompare(a.doneAt || a.due) : 0) || rank(a.priority) - rank(b.priority) || (a.due || '9').localeCompare(b.due || '9'));
  const [shown, rest] = usePage(sorted, 20);
  return (
    <div className="flex flex-col gap-1">
      {shown.map((t) => (
        <div key={t.id} className="row" data-task>
          <input type="checkbox" className="h-5 w-5 shrink-0" aria-label={t.title} checked={t.done} onChange={() => store.patch('task', t.id, { done: !t.done, auto: '' })} />
          <span className="min-w-0 flex-1">
            <textarea rows={1} ref={fit} onInput={(e) => fit(e.currentTarget)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} className={`block w-full resize-none overflow-hidden bg-transparent [overflow-wrap:anywhere] ${t.done ? 'text-mute line-through' : ''}`} aria-label="Тапсырма атауы" defaultValue={t.title} key={t.title} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.title) store.patch('task', t.id, { title: v }); }} />
            <span className={`block text-xs ${!t.done && t.due && t.due < today ? 'text-bad' : 'text-mute'}`}>
              <input type="date" aria-label="Мерзімі" className="bg-transparent" value={t.due} onChange={(e) => store.patch('task', t.id, { due: e.target.value })} />
              {showGoal && goals.find((g) => g.id === t.goalId)?.title}
            </span>
            <PrioritySelect value={t.priority} label={t.title} onChange={(priority) => store.patch('task', t.id, { priority })} />
            {!!t.minutes && <label className="mt-1 flex items-center gap-2 text-xs text-mute">Нақты уақыт
              <input type="number" min={0} inputMode="numeric" className="input !min-h-[32px] w-20 !py-1" aria-label={'Нақты минут: ' + t.title} placeholder={t.done ? String(t.minutes) : '0'} value={t.spent || ''} onChange={(e) => store.patch('task', t.id, { spent: Math.max(0, Number(e.target.value)), auto: '' })} />мин</label>}
            <textarea className="input mt-1 w-full text-sm" rows={t.note ? 2 : 1} aria-label={'Комментарий: ' + t.title} placeholder="Комментарий…" value={t.note ?? ''} onChange={(e) => store.patch('task', t.id, { note: e.target.value })} />
          </span>
          <DeleteButton label="" onDelete={() => store.remove(t.id)} />
        </div>
      ))}
      {rest}
      {!sorted.length && <Empty>Тапсырма жоқ.</Empty>}
      {!noAdd && <form onSubmit={add} className="mt-1 flex flex-wrap gap-2">
        <input id="task-title" className="input min-w-0 flex-[2_1_12rem]" placeholder="Жаңа тапсырма…" aria-label="Жаңа тапсырма" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input id="task-due" type="date" className="input" aria-label="Тапсырма мерзімі" value={due} onChange={(e) => setDue(e.target.value)} />
        {showGoal && <select id="task-goal" aria-label="Мақсат" className="input max-w-full" value={link} onChange={(e) => setLink(e.target.value)}><option value="">Мақсатсыз</option>{goals.filter((g) => (g.level === 'week' || g.level === 'month') && g.status !== 'done').sort((a, b) => a.deadline.localeCompare(b.deadline)).map((g) => <option key={g.id} value={g.id}>{g.level === 'week' ? 'Апта ' + shortDate(g.deadline).slice(0, 5) : MONTHS[g.month - 1]}: {g.title}</option>)}</select>}
        <button className="btn primary"><Plus size={16} />Қосу</button>
      </form>}
    </div>
  );
}

export function GoalRow({ g, go, depth = 0 }: { g: G; go: (p: string) => void; depth?: number }) {
  const goals = useList('goal'), tasks = useList('task');
  const pr = progressOf(g, goals, tasks);
  return (
    <button className="row flex-col !items-stretch text-left" style={{ marginLeft: depth * 16 }} onClick={() => go('goals/' + g.id)}>
      <span className="flex justify-between gap-2"><span className="min-w-0 break-words"><b>{g.title}</b></span><b className="tabular-nums">{pr}%</b></span>
      <PriorityBadge value={g.priority} />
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

// бағыныштылардың толық тізбегі
function Tree({ kids, go, depth = 0 }: { kids: G[]; go: (p: string) => void; depth?: number }) {
  const goals = useList('goal');
  return <>{kids.map((k) => <React.Fragment key={k.id}><GoalRow g={k} go={go} depth={depth} />{depth < 3 && <Tree kids={goals.filter((x) => x.parentId === k.id).sort(byTime)} go={go} depth={depth + 1} />}</React.Fragment>)}</>;
}
// «Қазір қай кезеңдемін»: әр деңгейден тек бүгінгісі (болмаса, ең жақыны). Қалғаны батырманың астында
function current(kids: G[], today: string): G[] {
  const on = kids.filter((k) => k.status !== 'done' && startOf(k) <= today && today <= k.deadline); if (on.length) return on;
  const next = kids.filter((k) => k.status !== 'done' && startOf(k) > today).sort((a, b) => startOf(a).localeCompare(startOf(b)))[0]; return next ? [next] : [];
}
function Now({ g, goals, go, depth = 0 }: { g: G; goals: G[]; go: (p: string) => void; depth?: number }) {
  return <>{current(goals.filter((x) => x.parentId === g.id).sort(byTime), todayKZ()).map((k) => <React.Fragment key={k.id}><GoalRow g={k} go={go} depth={depth} />{depth < 3 && <Now g={k} goals={goals} go={go} depth={depth + 1} />}</React.Fragment>)}</>;
}
function Lifts({ g }: { g: G }) {
  useVersion(); const l = liftsOf(g); if (!l.length) return null;
  return <div className="flex flex-col gap-3 rounded-xl border border-line p-3" data-lifts><b>Қайда келдім</b>{l.map((x) => <div key={x.key} className="flex flex-col gap-1" data-lift={x.key}><span className="flex justify-between gap-3"><span>{LIFT[x.key]}</span><b className="tabular-nums">{x.now} / {x.target}</b></span><Bar pct={x.pct} label={LIFT[x.key]} /></div>)}<p className="text-xs text-mute">Бір подходтағы ең көп саныңыз. Әдетке жазғаныңыздан өзі алынады. Межесі мақсаттың атауынан алынады.</p></div>;
}
// ең жақын орындалмаған қадам
function nextStep(g: G, goals: G[], tasks: (Task & { id: string })[], depth = 0): string {
  const own = tasks.filter((t) => t.goalId === g.id && !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'))[0];
  if (own && (g.level === 'week' || g.level === 'day')) return own.title + (own.due ? ' · ' + shortDate(own.due) : '');
  const kid = goals.filter((x) => x.parentId === g.id && x.status !== 'done').sort((a, b) => a.deadline.localeCompare(b.deadline))[0];
  if (kid && depth < 4) return nextStep(kid, goals, tasks, depth + 1) || kid.title;
  if (own) return own.title;
  if (g.level === 'week') return depth ? `«${g.title}» аптасына күнделікті әрекет қосу` : 'Күнделікті әрекет қосу';
  if (g.level === 'day') return '';
  return `${depth ? `«${g.title}»: ` : ''}${LEVEL[DOWN[g.level][0]].toLowerCase()} қосу`;
}

function GoalDetail({ g, go }: { g: G; go: (p: string) => void }) {
  const goals = useList('goal'), tasks = useList('task');
  const [edit, setEdit] = useState(false), [child, setChild] = useState<Goal['level'] | null>(null), [every, setEvery] = useState(false);
  const kids = goals.filter((x) => x.parentId === g.id).sort(byTime);
  const parent = goals.find((x) => x.id === g.parentId);
  const chain: G[] = [];
  for (let p = parent; p && !chain.includes(p); p = goals.find((x) => x.id === p!.parentId)) chain.unshift(p);
  const next = nextStep(g, goals, tasks);
  const weekEnd = g.level === 'week' && g.deadline ? sunday(g.deadline) : '';
  const today = todayKZ(), defaultDue = !weekEnd ? '' : sunday(today) === weekEnd ? today : addDays(weekEnd, -6);
  const pr = progressOf(g, goals, tasks), aimed = useRec<'sitem'>(g.aim || '-');
  const ups = goals.filter((x) => fits(g, x) || x.id === g.parentId);
  const free = goals.filter((x) => DOWN[g.level].includes(x.level) && fits(x, g) && !x.parentId);
  return (
    <Drawer title={g.title} sub={`${LEVEL[g.level]} · ${STATUS[g.status]} · ${g.deadline ? longDate(g.deadline) + ' дейін' : 'күні қойылмаған'}`} onClose={() => go('goals')}>
      {edit ? <GoalForm id={g.id} preset={g} onDone={() => setEdit(false)} /> : (
        <>
          {aimed && <button className="text-left text-sm font-semibold text-accent" data-aim onClick={() => go('strategy/board')}>↑ Стратегия: {faceTitle({ ...aimed, id: g.aim })}</button>}
          {chain.length > 0 && <nav aria-label="Жоғарғы мақсаттар" className="flex flex-col items-start gap-0.5">{chain.map((p, i) => <button key={p.id} className="text-left text-sm font-semibold text-accent" style={{ marginLeft: i * 12 }} onClick={() => go('goals/' + p.id)}>↑ {LEVEL[p.level].split(' ')[0]}: {p.title}</button>)}</nav>}
          <Bar pct={pr} label="Прогресс" /><b>{pr}%</b>
          {parent && <p className="text-sm text-mute">«{parent.title}» мақсатына қосқан үлесі: <b data-share>{String(shareOf(g, parent, goals, tasks)).replace('.', ',')}%</b></p>}
          <Lifts g={g} />
          {kids.length > 0 && <div className="flex flex-col gap-2" data-stages><h3 className="font-semibold">{every ? 'Барлық кезең' : 'Қазіргі кезең'}</h3><p className="text-sm text-mute">{every ? 'Үлкен мақсат кішкене кезеңдерге бөлінген.' : 'Үлкен мақсат кезеңдерге бөлінген. Дәл қазір осылар маңызды.'}</p>{every ? <Tree kids={kids} go={go} /> : <Now g={g} goals={goals} go={go} />}<button className="self-start text-sm font-semibold text-accent" aria-expanded={every} onClick={() => setEvery(!every)}>{every ? '▾ Тек қазіргісін көрсету' : '▸ Барлық кезеңді көрсету'}</button></div>}
          {g.status !== 'done' && next && !liftsOf(g).length && <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm" data-next><b>Келесі қадам: </b>{next}</p>}
          <label className="lbl">Атауы<textarea key={g.id} id="g-name" className="input grow-area font-semibold" rows={2} defaultValue={g.title} onChange={(e) => e.target.value.trim() && store.patch('goal', g.id, { title: e.target.value.replace(/\n/g, ' ') })} onBlur={(e) => { e.target.value = store.get<'goal'>(g.id)?.title ?? g.title; }} /></label>
          <PriorityPick value={g.priority} onChange={(priority) => store.patch('goal', g.id, { priority })} />
          <label className="lbl">Жазбалар<textarea id="g-notes" className="input grow-area" rows={4} placeholder="Осында жазыңыз…" value={g.description} onChange={(e) => store.patch('goal', g.id, { description: e.target.value })} /></label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="lbl">Басталуы<input id="g-start-date" type="date" className="input" value={startOf(g)} onChange={(e) => store.patch('goal', g.id, { start: e.target.value })} /></label>
            <label className="lbl">Аяқталуы<input id="g-date" type="date" className="input" value={g.deadline} onChange={(e) => patchGoal(g.id, withDate(g.level, g.level === 'week' && e.target.value ? sunday(e.target.value) : e.target.value))} /></label>
            <label className="lbl">Күйі<select id="g-state" className="input" value={g.status} onChange={(e) => store.patch('goal', g.id, { status: e.target.value as Status })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            {g.level === 'quarter' && <label className="lbl">Цикл<select id="g-cycle" className="input" value={g.quarter} onChange={(e) => { const q = +e.target.value; patchGoal(g.id, { quarter: q, order: 0, start: '', deadline: cycles(g.year)[q - 1].workEnd }); }}>{cycles(g.year).map((c) => <option key={c.q} value={c.q}>{c.q}-цикл</option>)}</select></label>}
            {g.level === 'month' && <label className="lbl">Ай<select id="g-month" className="input" value={g.month} onChange={(e) => { const m = +e.target.value; patchGoal(g.id, { month: m, order: 0, deadline: iso(g.year, m, daysInMonth(g.year, m)) }); }}>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></label>}
            {UP[g.level].length > 0 && <label className="lbl">{g.level === 'quarter' ? 'Жылдық мақсатпен байланыс' : 'Байланысты мақсат'}
              <select id="g-up" className="input" value={g.parentId ?? ''} onChange={(e) => store.patch('goal', g.id, { parentId: e.target.value || null })}><option value="">Байланыссыз</option>{ups.map((p) => <option key={p.id} value={p.id}>{LEVEL[p.level].split(' ')[0]}: {p.title}</option>)}</select></label>}
          </div>
          {g.category && <p><span className="text-mute">Санаты: </span>{g.category}</p>}
          {g.why && <p className="whitespace-pre-wrap break-words"><span className="text-mute">Неге маңызды: </span>{g.why}</p>}
          {g.result && <p className="whitespace-pre-wrap break-words"><span className="text-mute">Нәтиже: </span>{g.result}</p>}
          {g.target > 0 && !liftsOf(g).length && <p><span className="text-mute">Өлшем: </span>{g.current} / {g.target} {g.unit}</p>}
          <button className="btn self-start" onClick={() => setEdit(true)}>Өзгерту</button>
          <EnglishPanel g={g} />
          <TurnikPanel g={g} />
          {(DOWN[g.level].length > 0 || kids.length > 0) && (
            <div className="flex flex-col gap-2">
              <h3 className="font-semibold">Жаңа кезең қосу</h3>
              {!kids.length && <p className="text-sm text-mute">Мақсатты кішкене кезеңдерге бөлуге болады. Міндетті емес.</p>}
              {child ? <GoalForm key={child} preset={childPreset(g, child, goals)} onDone={() => setChild(null)} />
                : <div className="flex flex-wrap gap-2">{DOWN[g.level].map((l) => <button key={l} className="btn" onClick={() => setChild(l)}><Plus size={16} />{LEVEL[l]} қосу</button>)}</div>}
              {free.length > 0 && <select aria-label="Бар мақсатты байланыстыру" className="input" value="" onChange={(e) => e.target.value && store.patch('goal', e.target.value, { parentId: g.id })}>
                <option value="">Бар мақсатты байланыстыру…</option>{free.map((x) => <option key={x.id} value={x.id}>{LEVEL[x.level].split(' ')[0]}: {x.title}</option>)}</select>}
            </div>
          )}
          <h3 className="font-semibold">{g.level === 'week' ? 'Күнделікті әрекеттер' : 'Чек-лист'}</h3>
          <TaskList key={defaultDue} tasks={tasks.filter((t) => t.goalId === g.id)} goalId={g.id} defaultDue={defaultDue} />
        </>
      )}
    </Drawer>
  );
}

export default function Goals({ arg, go }: { arg?: string; go: (p: string) => void }) {
  const goals = useList('goal'), tasks = useList('task');
  const [tab, setTab] = useState<Goal['level'] | 'top'>(arg === 'tasks' ? 'day' : arg === 'top' ? 'top' : 'year');
  const [year, setYear] = useState(2027);
  const [form, setForm] = useState(false);
  const selected = goals.find((g) => g.id === arg);
  const personal = tasks.filter((t) => !t.goalId);
  const list = goals.filter((g) => g.level === tab && g.year === year).sort((a, b) => byTime(a, b) || a.title.localeCompare(b.title));
  return (
    <>
      <Head title="Мақсаттар" sub="Жыл → Тоқсан → Ай → Апта → Күн"><Stepper name="жыл" label={year} onPrev={() => setYear(year - 1)} onNext={() => setYear(year + 1)} /></Head>
      <Tabs value={tab} onChange={(t) => { setTab(t); setForm(false); }} items={[['top', '❗ Маңызды'], ['year', 'Жылдық'], ['quarter', 'Тоқсандық'], ['month', 'Айлық'], ['week', 'Апталық'], ['day', 'Күнделікті']]} />
      {tab === 'top' ? <Important year={year} go={go} /> : <>
      {tab !== 'day' && (form ? <Card title={'Жаңа: ' + LEVEL[tab]}><GoalForm preset={{ level: tab, year }} onDone={() => setForm(false)} /></Card>
        : <button className="btn primary self-start" onClick={() => setForm(true)}><Plus size={16} />{LEVEL[tab]} қосу</button>)}
      {tab === 'year' && year === 2027 && !form && <AddEnglish />}
      {tab === 'year' && year === 2027 && !form && <AddTurnik />}
      {tab !== 'day' ? <GoalBoard key={tab + year} level={tab} year={year} go={go} /> : (
        <>
          <Card title="Күнделікті әрекеттер"><TaskList tasks={tasks.filter((t) => !t.done)} showGoal />
            {personal.length > 0 && <div className="flex flex-col gap-1 border-t border-line pt-3">
              <div className="self-start"><DeleteButton label={`Жеке істерді өшіру (${personal.length})`} confirm={`Растау: ${personal.length} жеке істі өшіру`} onDelete={() => personal.forEach((t) => store.remove(t.id))} /></div>
              <p className="muted text-sm">Тек мақсатқа байланбаған істер өшеді. Мақсаттар мен проблемалардың пункттері қалады. Өшірілгендер «Баптаулар → Себет» ішінде сақталады.</p>
            </div>}
          </Card>
          {list.some((g) => g.status !== 'done') && <Card title="Бұрынғы күндік мақсаттар">{list.filter((g) => g.status !== 'done').map((g) => <CheckRow key={g.id} g={g} go={go} />)}</Card>}
          {(tasks.some((t) => t.done) || list.some((g) => g.status === 'done')) && <Card title="Орындалды" className="!bg-ok-soft">
            {tasks.some((t) => t.done) && <TaskList tasks={tasks.filter((t) => t.done)} showGoal noAdd />}
            {list.filter((g) => g.status === 'done').map((g) => <CheckRow key={g.id} g={g} go={go} />)}
          </Card>}
        </>
      )}
      </>}
      <ShiftAsk />
      {selected && <GoalDetail key={selected.id} g={selected} go={go} />}
    </>
  );
}
