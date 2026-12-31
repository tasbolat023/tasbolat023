import { PriorityBadge, PriorityPick } from '../components/Priority';
import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, ALG_FIELDS, type Problem, type Resource } from '../lib/types';
import { longDate, shortDate, todayKZ } from '../lib/dates';
import { Drawer, DeleteButton, Field, Empty } from '../components/ui';
import { TaskList } from '../pages/Goals';
import { ResearchButton } from '../habits/ResearchButton';
import { AlgorithmForm, hasDraft } from '../components/AlgorithmForm';
import { FocusButton, Notes } from './Focus';
import { notesOf, addLog, ANALYSIS, DECISIONS, CHANCE, CATS, PSTATUS, RTYPES, label, similar, guessCategory, rootId, claudeText, type P } from './model';

export function CopyButton({ text, label: title = 'Claude-ға көшіру', done = 'Көшірілді. Claude чатына қойып жіберіңіз.' }: { text: () => string; label?: string; done?: string }) {
  const [msg, setMsg] = useState('');
  return (
    <>
      <button type="button" className="btn self-start" onClick={async () => { try { await navigator.clipboard.writeText(text()); setMsg(done); } catch { setMsg('Көшіру мүмкін болмады.'); } }}>{title}</button>
      {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
    </>
  );
}

export function addProblem(title: string, date: string) {
  const id = store.newId('problem');
  store.put('problem', id, { ...DEFAULTS.problem, title: title.trim(), date, category: guessCategory(title) });
  return id;
}

// проблеманың астындағы пункттер: тапсырма ретінде сақталады (goalId = проблема)
function Points({ id }: { id: string }) {
  const tasks = store.useList('task').filter((t) => t.goalId === id);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="self-start text-sm font-semibold text-accent" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '▾' : '▸'} Пункттер{tasks.length ? ` (${tasks.filter((t) => t.done).length}/${tasks.length})` : ''}</button>
      {open && <TaskList tasks={tasks} goalId={id} />}
    </>
  );
}

export const ProblemRow = ({ p, onOpen, date = todayKZ(), onStart }: { p: P; onOpen: (id: string) => void; date?: string; onStart?: () => void }) => (
  <div className="flex min-w-0 flex-col gap-1">
  <button className={`card !gap-1 text-left ${p.priority === 'do' && p.status !== 'solved' ? '!border-2 !border-bad' : ''}`} data-problem={p.title} data-priority={p.priority} onClick={() => onOpen(p.id)}>
    <PriorityBadge value={p.priority} />
    <span className="flex items-start justify-between gap-2"><b className="min-w-0 break-words">{p.title}</b><span className={`chip shrink-0 ${p.status === 'solved' ? '!bg-ok-soft !text-ok' : ''}`}>{label(PSTATUS, p.status)}</span></span>
    <span className="text-xs text-mute">{shortDate(p.date)} · {p.category}{p.parentId ? ' · қайталанған' : ''}</span>
  </button>
  <FocusButton p={p} date={date} onStart={onStart} />
  <Points id={p.id} />
  </div>
);

// day: жұмыс қай сессияға жазылады (сессиядан ашылса сол күн, әйтпесе бүгін)
export function ProblemView({ id, onClose, day = todayKZ() }: { id: string; onClose: () => void; day?: string }) {
  const p = store.useRec<'problem'>(id);
  const problems = store.useList('problem'), algorithms = store.useList('algorithm'), resources = store.useList('resource');
  const points = store.useList('task').filter((t) => t.goalId === id);
  const [form, setForm] = useState(() => !!p && hasDraft('p:' + p.title));
  const [res, setRes] = useState({ type: 'rule', title: '', text: '' });
  if (!p) return null;
  const set = (part: Partial<Problem>) => store.patch('problem', id, part);
  // жазу кезінде статус өзі алға жылжиды; қолмен қойылған соңғы статустарға тиіспейді
  const write = (k: keyof Problem, v: string) => {
    const early = p.status === 'new' || p.status === 'analysis';
    set({ [k]: v, log: addLog(p, day, DECISIONS.some((d) => d[0] === k) ? 'd' : ''), ...(early && v.trim() && { status: DECISIONS.some((d) => d[0] === k) && k === 'solution' ? 'decided' : p.status === 'new' ? 'analysis' : p.status }) });
  };
  const byId = new Map(problems.map((x) => [x.id, x]));
  const me = { ...p, id };
  const chain = problems.filter((x) => x.id !== id && rootId(x, byId) === rootId(me, byId)).sort((a, b) => a.date.localeCompare(b.date));
  const like = p.parentId ? [] : problems.filter((x) => x.id !== id && x.date <= p.date && rootId(x, byId) !== id && similar(p.title, x.title)).sort((a, b) => b.date.localeCompare(a.date));
  const link = (old: P) => { set({ parentId: old.id }); if (old.status === 'solved') store.patch('problem', old.id, { status: 'repeated' }); };
  const alg = algorithms.find((a) => a.id === p.algorithmId);
  const mine = resources.filter((r) => r.problemId === id);
  const save = () => {
    if (!res.title.trim()) return;
    store.put('resource', store.newId('resource'), { ...res, title: res.title.trim(), date: day, problemId: id } as Resource);
    set({ log: addLog(p, day, '') });
    setRes({ type: res.type, title: '', text: '' });
  };
  return (
    <Drawer title={p.title} sub={longDate(p.date)} onClose={onClose}>
      {like.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border border-accent p-3" data-similar>
          <b className="text-sm">Бұл проблема бұрын да тіркелген. Алдыңғы шешімді қарайық:</b>
          {like.slice(0, 3).map((o) => <div key={o.id} className="text-sm"><p><span className="text-mute">{shortDate(o.date)}: </span>{o.title}</p><p className="whitespace-pre-wrap break-words">{o.solution || 'Шешім жазылмаған.'}</p><button className="btn mt-1" onClick={() => link(o)}>Осымен байланыстыру</button></div>)}
        </div>
      )}
      {chain.length > 0 && (
        <details className="rounded-xl bg-soft p-3" open><summary className="cursor-pointer text-sm font-semibold">Тарихы: тағы {chain.length} рет тіркелген</summary>
          {chain.map((o) => <p key={o.id} className="mt-1 text-sm"><span className="text-mute">{shortDate(o.date)}: </span>{o.title}. {o.solution || 'Шешім жазылмаған.'}</p>)}
          {p.parentId && <button className="btn mt-2" onClick={() => set({ parentId: null })}>Байланысты алу</button>}
        </details>
      )}
      <Field id="p-title" label="Проблеманың атауы" rows={1} value={p.title} onChange={(v) => set({ title: v })} />
      <PriorityPick value={p.priority} onChange={(priority) => set({ priority })} />
      <div className="grid grid-cols-2 gap-2">
        <label className="lbl">Статус<select id="p-status" className="input" value={p.status} onChange={(e) => set({ status: e.target.value, ...(e.target.value === 'solved' && { focus: 0 }), log: addLog(p, day, e.target.value === 'solved' ? 's' : '') })}>{PSTATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="lbl">Санат<select id="p-category" className="input" value={p.category} onChange={(e) => set({ category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      {notesOf(p).length > 0 && <details open data-days><summary className="cursor-pointer font-semibold">Күндер бойынша ({notesOf(p).length})</summary><Notes list={notesOf(p)} /></details>}
      {p.status === 'solved' && <Field id="p-outcome" label="Немен бітті?" value={p.outcome ?? ''} onChange={(v) => set({ outcome: v })} />}
      <h3 className="font-semibold">Пункттер</h3>
      <TaskList tasks={points} goalId={id} />
      <h3 className="font-semibold">Талдау</h3>
      {ANALYSIS.map(([k, q]) => <Field key={k} id={'p-' + k} label={q} value={String(p[k])} onChange={(v) => write(k, v)} />)}
      <label className="lbl">Қайталану ықтималдығы<select id="p-chance" className="input" value={p.chance} onChange={(e) => set({ chance: e.target.value })}>{CHANCE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <h3 className="font-semibold">Шешім</h3>
      {DECISIONS.map(([k, q]) => <Field key={k} id={'p-' + k} label={q} value={String(p[k])} onChange={(v) => write(k, v)} />)}
      <h3 className="font-semibold">Ресурс (міндетті емес)</h3>
      {alg ? <p className="rounded-xl bg-soft p-2 text-sm"><b>Алгоритм: </b>{alg.title}</p>
        : form ? <AlgorithmForm initial={{ title: 'Как ', category: p.category, date: day, sessionDate: day, fields: { [ALG_FIELDS[0][0]]: p.title, do: p.solution, dont: p.stop } }}
          onSaved={(a) => set({ algorithmId: a, log: addLog(p, day, ''), ...(!['solved', 'repeated'].includes(p.status) && { status: 'algorithm' }) })} onDone={() => setForm(false)} />
          : <button className="btn self-start" onClick={() => setForm(true)}><Plus size={16} />Алгоритм жасау</button>}
      {mine.map((r) => <div key={r.id} className="row justify-between bg-soft"><span className="min-w-0 break-words text-sm"><b>{label(RTYPES, r.type)}: </b>{r.title}{r.text && <span className="block whitespace-pre-wrap text-mute">{r.text}</span>}</span><DeleteButton onDelete={() => store.remove(r.id)} /></div>)}
      <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
        <select aria-label="Ресурс түрі" className="input" value={res.type} onChange={(e) => setRes({ ...res, type: e.target.value })}>{RTYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <input aria-label="Ресурс атауы" className="input" placeholder="Қысқаша атауы" value={res.title} onChange={(e) => setRes({ ...res, title: e.target.value })} />
        <textarea aria-label="Ресурс мәтіні" className="input grow-area" rows={2} placeholder="Толығырақ (міндетті емес)" value={res.text} onChange={(e) => setRes({ ...res, text: e.target.value })} />
        <button className="btn self-start" disabled={!res.title.trim()} onClick={save}>Ресурсты сақтау</button>
      </div>
      <ResearchButton source={id} title={p.title} behavior={p.what || p.title} />
      <CopyButton label="Claude-тан ұсыныс алу үшін көшіру" text={() => claudeText('бір проблема', [], [me, ...chain])} />
      <div className="flex flex-wrap gap-2">
        <button className="btn primary" onClick={onClose}>Дайын</button>
        <DeleteButton onDelete={() => { onClose(); store.remove(id); }} />
      </div>
    </Drawer>
  );
}

function ResourceItem({ r }: { r: ReturnType<typeof store.useList<'resource'>>[number] }) {
  const [edit, setEdit] = useState(false);
  return (
    <details className="card !gap-2" data-resource>
      <summary className="cursor-pointer break-words font-semibold">{r.title}</summary>
      {edit ? (
        <>
          <input className="input" aria-label="Атауы" value={r.title} onChange={(e) => store.patch('resource', r.id, { title: e.target.value })} />
          <textarea className="input" aria-label="Мәтіні" rows={12} value={r.text} onChange={(e) => store.patch('resource', r.id, { text: e.target.value })} />
          <button className="btn primary self-start" onClick={() => setEdit(false)}>Дайын</button>
        </>
      ) : (
        <>
          {r.text && <p className="whitespace-pre-wrap break-words text-sm">{r.text}</p>}
          <p className="text-xs text-mute">{label(RTYPES, r.type)} · {shortDate(r.date)}</p>
          <div className="flex gap-2"><button className="btn" onClick={() => setEdit(true)}>Өзгерту</button><DeleteButton onDelete={() => store.remove(r.id)} /></div>
        </>
      )}
    </details>
  );
}

export function ResourceList({ q = '' }: { q?: string }) {
  const resources = store.useList('resource');
  const [type, setType] = useState('');
  const needle = q.trim().toLowerCase();
  const list = resources.filter((r) => (!type || r.type === type) && (r.title + '\n' + r.text).toLowerCase().includes(needle)).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  return (
    <>
      <h2 className="font-semibold">Ережелер ({list.length})</h2>
      <select aria-label="Ресурс түрі бойынша сүзу" className="input" value={type} onChange={(e) => setType(e.target.value)}><option value="">Барлық түрі</option>{RTYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      {!list.length && <Empty>Ереже, әдет, инсайт проблеманың ішінен қосылады.</Empty>}
      {list.map((r) => <ResourceItem key={r.id} r={r} />)}
    </>
  );
}
