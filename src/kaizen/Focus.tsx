// Негізгі проблема: біреуін таңдасаңыз, нүкте қойылғанша күн сайын сессияда тұрады
import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import * as store from '../lib/store';
import { shortDate } from '../lib/dates';
import { Card, Field } from '../components/ui';
import { addLog, byPriority, dayNo, focusOf, focusOn, nextStep, notesOf, startFocus, workDays, type P } from './model';

const run = (l: [string, Partial<P>][]) => l.forEach(([id, p]) => store.patch('problem', id, p));
export const useFocus = () => focusOf(store.useList('problem') as P[]);

// Тізімдегі түйме. Басқасы жүріп жатса, екі рет басу керек, бұрынғысының жазбалары сақталады
export function FocusButton({ p, date, onStart }: { p: P; date: string; onStart?: () => void }) {
  const now = useFocus(), [ask, setAsk] = useState(false);
  if (p.status === 'solved') return null;
  if (now?.id === p.id) return <span className="self-start text-sm font-semibold text-ok">● Қазір осымен айналысып жатырсыз</span>;
  return <button type="button" className={`self-start text-left text-sm font-semibold ${ask ? 'text-bad' : 'text-accent'}`} aria-label={`Осымен айналысамын: ${p.title}`} onBlur={() => setAsk(false)} onClick={() => { if (now && !ask) return setAsk(true); setAsk(false); onStart?.(); run(startFocus(store.list('problem') as P[], p.id, date, Date.now())); }}>{ask ? 'Қазіргісі аяқталмаған, ол кейінге қалады. Ауыстыру үшін қайта басыңыз' : '→ Осымен айналысамын'}</button>;
}

export function FocusBrief({ date, onGo, action }: { date: string; onGo: () => void; action: string }) {
  const p = useFocus(); if (!p || !focusOn(p, date)) return null;
  const next = nextStep(p, date);
  return <section className="card !gap-2 !border-accent" data-focus-brief><p className="text-xs text-mute">Негізгі проблема · {dayNo(p, date)}-күн</p><b className="[overflow-wrap:anywhere]">{p.title}</b>{next && <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]"><span className="text-mute">Бүгін неден жалғастыру: </span>{next.text}</p>}<button className="btn primary self-start" onClick={onGo}>{action}<ArrowRight size={16} /></button></section>;
}

export function FocusCard({ date, onOpen, onStart }: { date: string; onOpen: (id: string) => void; onStart: () => void }) {
  const problems = store.useList('problem') as P[], p = focusOf(problems), [end, setEnd] = useState(false), [out, setOut] = useState(''), [done, setDone] = useState('');
  if (!p) {
    const open = problems.filter((x) => x.status !== 'solved').sort(byPriority);
    return <Card title="Негізгі проблема">{done && <p role="status" className="text-sm font-semibold text-ok">{done}</p>}<p className="muted">Бір проблеманы таңдаңыз. Нүкте қойғанша ол күн сайын осы жерде тұрады.</p>
      {open.length > 0 && <select className="input" aria-label="Негізгі проблеманы таңдау" value="" onChange={(e) => { if (!e.target.value) return; setDone(''); onStart(); run(startFocus(problems, e.target.value, date, Date.now())); }}><option value="">Проблеманы таңдаңыз</option>{open.map((x) => <option key={x.id} value={x.id}>{x.title.slice(0, 80)}</option>)}</select>}</Card>;
  }
  if (!focusOn(p, date)) return null;
  const past = notesOf(p).filter((n) => n.date !== date), before = past.filter((n) => n.date < date), next = nextStep(p, date);
  const write = (k: 'days' | 'nexts') => (v: string) => { onStart(); store.patch('problem', p.id, { [k]: { ...(p[k] ?? {}), [date]: v }, log: addLog(p, date, '') }); };
  const finish = () => { onStart(); store.patch('problem', p.id, { status: 'solved', focus: 0, outcome: out.trim(), log: addLog(p, date, 's') }); setDone(`Нүкте қойылды: «${p.title}». Бастағаннан ${dayNo(p, date)} күн.`); setEnd(false); setOut(''); };
  return (
    <section className="card !border-2 !border-accent" data-focus={p.title}>
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs text-mute">Негізгі проблема</p><h2 className="text-lg font-bold [overflow-wrap:anywhere]">{p.title}</h2></div><span className="shrink-0 rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent" data-day-no>{dayNo(p, date)}-күн</span></div>
      <p className="text-sm text-mute">Басталды: {shortDate(p.from || date)} · жұмыс істелген: {workDays(p)} күн</p>
      {next && <p className="whitespace-pre-wrap rounded-xl bg-soft p-3 text-sm [overflow-wrap:anywhere]" data-from-yesterday><span className="text-mute">{shortDate(next.date)} жоспарлағаныңыз: </span>{next.text}</p>}
      <Field id="focus-day" key={'d' + p.id + date} label="Бүгін не істедім, не түсіндім?" rows={3} value={p.days?.[date] ?? ''} onChange={write('days')} />
      <Field id="focus-next" key={'n' + p.id + date} label="Бітпесе, ертең неден жалғастырамын?" rows={2} value={p.nexts?.[date] ?? ''} onChange={write('nexts')} />
      {before.length > 0 && <details data-focus-past><summary className="min-h-[32px] cursor-pointer text-sm font-semibold text-accent">Алдыңғы күндер ({before.length})</summary><Notes list={before} /></details>}
      {end ? <div className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-focus-end><Field id="focus-out" label="Немен бітті? (міндетті емес)" rows={2} value={out} onChange={setOut} /><div className="flex flex-wrap gap-2"><button className="btn primary" onClick={finish}>Иә, нүкте қою</button><button className="btn" onClick={() => setEnd(false)}>Әлі бітпеді</button></div></div>
        : <div className="flex flex-wrap gap-2"><button className="btn primary" onClick={() => onOpen(p.id)}>Талдау мен шешім</button><button className="btn" onClick={() => setEnd(true)}>Нүкте қою</button></div>}
      <p className="text-xs text-mute">Жазғаныңыз өзі сақталады. Нүкте қоймасаңыз, келесі сессияда да осы тұрады.</p>
    </section>
  );
}
export const Notes = ({ list }: { list: { date: string; day: string; next: string }[] }) => <div className="mt-2 flex flex-col gap-2">{list.map((n) => <div key={n.date} className="rounded-xl bg-soft p-3 text-sm" data-note-day={n.date}><b className="tabular-nums">{shortDate(n.date)}</b>{n.day && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{n.day}</p>}{n.next && <p className="whitespace-pre-wrap text-mute [overflow-wrap:anywhere]">Келесі қадам: {n.next}</p>}</div>)}</div>;
