import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Plus } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, STAGES, type Session } from '../lib/types';
import { longDate, WEEKDAYS, weekday } from '../lib/dates';
import { Card, Head, Field, Stat, Empty, DeleteButton, useToday } from '../components/ui';
import { AlgorithmForm } from '../components/AlgorithmForm';
import { KQ, dayCounts, daySummary } from '../kaizen/model';
import { ProblemRow, ProblemView, addProblem, CopyButton } from '../kaizen/parts';
import { claudeText } from '../kaizen/model';
import { YesterdayReflect } from '../components/Yesterday';

const STEPS = ['Талдау', 'Проблемалар', 'Шешімдер', 'Ресурстар', 'Қорытынды'];

export default function SessionPage({ date, go }: { date: string; go: (p: string) => void }) {
  const today = useToday();
  const id = 'session:' + date;
  const rec = store.useRec<'session'>(id);
  const s: Session = rec ?? { ...DEFAULTS.session, date };
  const problems = store.useList('problem'), algorithms = store.useList('algorithm'), resources = store.useList('resource');
  const mine = problems.filter((p) => p.date === date);
  // басқа күндердің проблемалары да көрініп тұрады: алдымен шешілмегені, жаңасынан ескісіне
  const others = problems.filter((p) => p.date !== date).sort((a, b) => Number(a.status === 'solved') - Number(b.status === 'solved') || b.date.localeCompare(a.date));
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
      {(step === 1 || step === 2) && (
        <>
          <p className="muted">{step === 1 ? 'Әр проблеманы бөлек жазыңыз, сосын басып талдаңыз.' : 'Проблеманы басып, шешім сұрақтарына жауап беріңіз.'}</p>
          {step === 1 && (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
              <input className="input" aria-label="Жаңа проблема" placeholder="Жаңа проблема" value={title} onChange={(e) => setTitle(e.target.value)} />
              <button className="btn primary shrink-0"><Plus size={16} />Қосу</button>
            </form>
          )}
          {!mine.length && <Empty>Бұл күнге проблема тіркелмеген.</Empty>}
          {mine.map((p) => <ProblemRow key={p.id} p={p} onOpen={setOpen} />)}
          {others.length > 0 && (
            <section className="flex flex-col gap-3" data-others>
              <h2 className="font-bold">Басқа күндердің проблемалары ({others.length})</h2>
              {others.map((p) => <ProblemRow key={p.id} p={p} onOpen={setOpen} />)}
            </section>
          )}
        </>
      )}
      {step === 3 && (
        <>
          <p className="muted">Барлық проблемадан алгоритм жасау міндетті емес. Алгоритм атауы «Как…» деп басталады.</p>
          {mine.map((p) => <ProblemRow key={p.id} p={p} onOpen={setOpen} />)}
          {algorithms.filter((a) => a.sessionDate === date).map((a) => <div key={a.id} className="row bg-soft"><b className="min-w-0 break-words">{a.title}</b></div>)}
          {form ? <AlgorithmForm sessionDate={date} onSaved={() => { if (!rec) save({}); }} onDone={() => setForm(false)} /> : <button className="btn self-start" onClick={() => setForm(true)}><Plus size={16} />Жеке алгоритм қосу</button>}
        </>
      )}
      {step === 4 && (
        <Card title="Сессия қорытындысы">
          <div className="grid grid-cols-3 gap-2" data-counts>
            <Stat label="Оқиға" value={counts.events} /><Stat label="Проблема" value={counts.problems} /><Stat label="Шешім" value={counts.decisions} />
            <Stat label="Алгоритм" value={counts.algorithms} /><Stat label="Ереже" value={counts.rules} /><Stat label="Инсайт" value={counts.insights} />
          </div>
          <Field id="summary" label="Қысқаша қорытынды (өзгертуге болады)" rows={4} value={s.fields.summary ?? auto} onChange={(v) => field('summary', v)} />
          {s.fields.summary !== undefined && <button className="btn self-start" onClick={() => field('summary', auto)}>Қайта құрастыру</button>}
          <Field id="next" label="Келесі күнге арналған әрекеттер" rows={3} value={s.fields.next ?? ''} onChange={(v) => field('next', v)} />
          <label className="lbl w-40">Ұзақтығы (минут)
            <input id="minutes" type="number" min={1} max={600} className="input" value={s.minutes || ''} onChange={(e) => save({ minutes: Math.min(600, Math.max(0, Math.round(+e.target.value))) })} />
          </label>
          <button className="btn primary self-start" onClick={() => { save({ status: 'done', step: 4, fields: { ...s.fields, summary: s.fields.summary ?? auto } }); go('kaizen'); }}><Check size={16} />{s.status === 'done' ? 'Өзгерістерді сақтау' : 'Сессияны аяқтау'}</button>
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
      {open && <ProblemView id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
