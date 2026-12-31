import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Plus } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, STAGES, type Session } from '../lib/types';
import { addDays, longDate, shortDate, todayKZ, WEEKDAYS, weekday } from '../lib/dates';
import { Card, Head, Field, Stat, Empty, DeleteButton, useToday } from '../components/ui';
import { AlgorithmForm } from '../components/AlgorithmForm';
import { KQ, addLog, dayCounts, daySummary, byPriority, isAuto, madeOn, workedOn, ANALYSIS, DECISIONS } from '../kaizen/model';
import { ProblemRow, ProblemView, addProblem, CopyButton } from '../kaizen/parts';
import { claudeText } from '../kaizen/model';
import { FocusBrief, FocusCard } from '../kaizen/Focus';
import { DayFood } from '../food/Food';
import { YesterdayReflect } from '../components/Yesterday';

const STEPS = ['Талдау', 'Проблемалар', 'Шешімдер', 'Ресурстар', 'Қорытынды'];

export default function SessionPage({ date, go }: { date: string; go: (p: string) => void }) {
  const today = useToday();
  const id = 'session:' + date;
  const rec = store.useRec<'session'>(id);
  const s: Session = rec ?? { ...DEFAULTS.session, date };
  const problems = store.useList('problem'), algorithms = store.useList('algorithm'), resources = store.useList('resource');
  const mine = problems.filter((p) => workedOn(p, date));
  // барлық күннің проблемалары маңыздылық ретімен көрініп тұрады
  const all = [...problems].sort(byPriority);
  const [step, setStep] = useState(() => (rec?.status === 'done' ? 4 : Math.min(rec?.step ?? 0, 4)));
  const [q, setQ] = useState(() => { const i = KQ.findIndex(([k]) => !rec?.fields[k]?.trim()); return i < 0 ? 0 : i; });
  const [open, setOpen] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [form, setForm] = useState(() => !!localStorage.getItem('tos:alg-draft:' + date));
  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  // күн сессияның кілтінде тұрады, сондықтан ешқашан басқа күнге ауыспайды
  const save = (part: Partial<Session>) => store.put('session', id, { ...DEFAULTS.session, ...store.get<'session'>(id), ...part, date });
  const field = (k: string, v: string) => save({ fields: { ...(store.get<'session'>(id)?.fields ?? {}), [k]: v } });
  const goStep = (i: number) => { setStep(i); if (rec) save({ step: i }); };
  const status = !rec ? 'Басталмаған' : rec.status === 'done' ? 'Аяқталған' : 'Орындалуда';
  const counts = dayCounts(date, s, problems, algorithms, resources);
  const auto = daySummary(date, s, problems, algorithms, resources);
  const text = isAuto(s.fields.summary) ? auto : s.fields.summary ?? auto;
  const add = () => { if (!title.trim()) return; if (!rec) save({}); setOpen(addProblem(title, date)); setTitle(''); };
  const old = Object.entries(s.fields).filter(([k, v]) => v.trim() && STAGES.some((st) => st.fields.some((f) => f[0] === k)));
  return (
    <>
      <button className="flex items-center gap-1 self-start text-sm font-semibold text-accent" onClick={() => go('kaizen')}><ArrowLeft size={16} />Kaizen Hour</button>
      <Head title={longDate(date)} sub={`${WEEKDAYS[weekday(date)]} · Проблеманы шешу · ${status}${date === today ? '' : ' · бүгін емес'}`} />
      <nav className="flex gap-1 overflow-x-auto" aria-label="Кезеңдер">
        {STEPS.map((n, i) => <button key={n} aria-current={i === step ? 'step' : undefined} onClick={() => goStep(i)} className={`chip min-h-[36px] whitespace-nowrap ${i === step ? '!bg-accent !text-white' : ''}`}>{i + 1}. {n}</button>)}
      </nav>
      <YesterdayReflect date={date} />
      {step === 0 && <DayFood date={addDays(date, -1)} kaizen />}
      {step === 0 && (
        <Card title={`Кешегі күнді талдау · ${q + 1}/${KQ.length}`}>
          <Field id={KQ[q][0]} key={KQ[q][0]} label={KQ[q][1]} rows={4} value={s.fields[KQ[q][0]] ?? ''} onChange={(v) => field(KQ[q][0], v)} />
          <div className="flex justify-between gap-2">
            <button className="btn" disabled={!q} onClick={() => setQ(q - 1)}>Артқа</button>
            <button className="btn primary" onClick={() => (q < KQ.length - 1 ? setQ(q + 1) : goStep(1))}>{q < KQ.length - 1 ? 'Келесі сұрақ' : 'Проблемаларға өту'}</button>
          </div>
          <p className="muted">Жазғаныңыз автоматты сақталады. Бос қалдыруға болады.</p>
        </Card>
      )}
      {step === 0 && <FocusBrief date={date} onGo={() => goStep(1)} action="Осыған өту" />}
      {(step === 1 || step === 2) && (
        <>
          <FocusCard date={date} onOpen={setOpen} onStart={() => { if (!store.get('session:' + date)) save({}); }} />
          <p className="muted">{step === 1 ? 'Әр проблеманы бөлек жазыңыз, сосын басып талдаңыз.' : 'Проблеманы басып, шешім сұрақтарына жауап беріңіз.'}</p>
          {step === 1 && (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
              <input className="input" aria-label="Жаңа проблема" placeholder="Жаңа проблема" value={title} onChange={(e) => setTitle(e.target.value)} />
              <button className="btn primary shrink-0"><Plus size={16} />Қосу</button>
            </form>
          )}
          {!all.length && <Empty>Проблема жоқ.</Empty>}
          {all.map((p) => <ProblemRow key={p.id} p={p} onOpen={setOpen} date={date} onStart={() => { if (!store.get('session:' + date)) save({}); }} />)}
        </>
      )}
      {step === 3 && (
        <>
          <p className="muted">Барлық проблемадан алгоритм жасау міндетті емес. Алгоритм атауы «Как…» деп басталады.</p>
          {mine.map((p) => <ProblemRow key={p.id} p={p} onOpen={setOpen} />)}
          {algorithms.filter((a) => madeOn(a, date)).map((a) => <div key={a.id} className="row bg-soft"><b className="min-w-0 break-words">{a.title}</b></div>)}
          {form ? <AlgorithmForm sessionDate={date} onSaved={() => { if (!rec) save({}); }} onDone={() => setForm(false)} /> : <button className="btn self-start" onClick={() => setForm(true)}><Plus size={16} />Жеке алгоритм қосу</button>}
        </>
      )}
      {step === 4 && <Missed date={date} onAdd={() => { if (!rec) save({}); }} />}
      {step === 4 && (
        <Card title="Сессия қорытындысы">
          <div className="grid grid-cols-3 gap-2" data-counts>
            <Stat label="Талдау жауабы" value={`${counts.answers}/${KQ.length}`} /><Stat label="Проблема" value={counts.problems} /><Stat label="Шешім" value={counts.decisions} />
            <Stat label="Алгоритм" value={counts.algorithms} /><Stat label="Ереже" value={counts.rules} /><Stat label="Инсайт" value={counts.insights} />
          </div>
          <Field id="summary" label="Қысқаша қорытынды (өзгертуге болады)" rows={4} value={text} onChange={(v) => field('summary', v)} />
          {text !== auto && <button className="btn self-start" onClick={() => field('summary', auto)}>Қайта құрастыру</button>}
          <Field id="next" label="Келесі күнге арналған әрекеттер" rows={3} value={s.fields.next ?? ''} onChange={(v) => field('next', v)} />
          <label className="lbl w-40">Ұзақтығы (минут)
            <input id="minutes" type="number" min={1} max={600} className="input" value={s.minutes || ''} onChange={(e) => save({ minutes: Math.min(600, Math.max(0, Math.round(+e.target.value))) })} />
          </label>
          <button className="btn primary self-start" onClick={() => { save({ status: 'done', step: 4, fields: { ...s.fields, summary: text } }); go('kaizen'); }}><Check size={16} />{s.status === 'done' ? 'Өзгерістерді сақтау' : 'Сессияны аяқтау'}</button>
          <CopyButton text={() => claudeText(longDate(date), [{ ...s, id }], mine)} />
        </Card>
      )}
      {old.length > 0 && (
        <details className="card"><summary className="cursor-pointer text-sm font-semibold">Бұрынғы нұсқадағы жауаптар</summary>
          {old.map(([k, v]) => <p key={k} className="whitespace-pre-wrap break-words text-sm"><span className="text-mute">{STAGES.flatMap((st) => st.fields).find((f) => f[0] === k)![1]} </span>{v}</p>)}
        </details>
      )}
      {rec && (
        <div className="flex flex-wrap gap-2">
          {rec.status === 'done' && <button className="btn" onClick={() => save({ status: 'progress' })}>Аяқталмаған деп белгілеу</button>}
          <DeleteButton label="Сессияны өшіру" onDelete={() => { store.remove(id); go('kaizen'); }} />
        </div>
      )}
      {open && <ProblemView id={open} onClose={() => setOpen(null)} day={date} />}
    </>
  );
}

// Сол күні өзгертілген, бірақ басқа күнге тіркелген жазбалар: пайдаланушы өзі қосады, ештеңе өздігінен өзгермейді
export function Missed({ date, onAdd = () => {} }: { date: string; onAdd?: () => void }) {
  const problems = store.useList('problem'), algorithms = store.useList('algorithm'), resources = store.useList('resource');
  const touched = (id: string) => todayKZ(store.rawRecord(id)?.updatedAt ?? 0) === date;
  const rows = [
    ...problems.filter((p) => !workedOn(p, date) && touched(p.id) && (p.status !== 'new' || !!p.algorithmId || [...ANALYSIS, ...DECISIONS].some(([k]) => String(p[k]).trim()))).map((p) => ({ id: p.id, kind: 'Проблема', title: p.title, date: p.date, add: () => store.patch('problem', p.id, { log: addLog(p, date, DECISIONS.some(([k]) => String(p[k]).trim()) ? 'd' : '') }) })),
    ...algorithms.filter((a) => !madeOn(a, date) && touched(a.id)).map((a) => ({ id: a.id, kind: 'Алгоритм', title: a.title, date: a.sessionDate || a.date, add: () => store.patch('algorithm', a.id, { sessionDate: date }) })),
    ...resources.filter((r) => r.date !== date && touched(r.id)).map((r) => ({ id: r.id, kind: r.type === 'insight' ? 'Инсайт' : 'Ереже', title: r.title, date: r.date, add: () => store.patch('resource', r.id, { date }) })),
  ];
  if (!rows.length) return null;
  const run = (l: typeof rows) => { onAdd(); l.forEach((r) => r.add()); };
  return (
    <div data-missed><Card title="Осы күні өзгерткен жазбаларыңыз">
      <p className="muted">Бұлар басқа күнге тіркеліп қалған. Осы сессияда жұмыс істегеніңізді қосыңыз.</p>
      {rows.map((r) => <div key={r.id} className="row justify-between bg-soft"><span className="min-w-0 text-sm [overflow-wrap:anywhere]"><b>{r.kind}: </b>{r.title}<span className="block text-xs text-mute">{shortDate(r.date)}</span></span><button className="btn shrink-0" aria-label={`Сессияға қосу: ${r.title}`} onClick={() => run([r])}>Қосу</button></div>)}
      {rows.length > 1 && <button className="btn primary self-start" onClick={() => run(rows)}>Бәрін қосу ({rows.length})</button>}
    </Card></div>
  );
}
