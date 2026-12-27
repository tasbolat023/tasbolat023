import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Plus } from 'lucide-react';
import { useDraft } from '../lib/useDraft';
import { useList, useRec, remove } from '../lib/store';
import { STAGES, type Session } from '../lib/types';
import { longDate, addDays, WEEKDAYS, weekday } from '../lib/dates';
import { Card, Head, Field, DeleteButton } from '../components/ui';
import { AlgorithmForm } from '../components/AlgorithmForm';

const empty = (s: Session) => s.status !== 'done' && !Object.values(s.fields).some((v) => v.trim());

export default function SessionPage({ date, go }: { date: string; go: (p: string) => void }) {
  const { value, update, flush, discard, exists } = useDraft('session', 'session:' + date, { date }, empty);
  const step = Math.min(value.step, STAGES.length - 1);
  const [local, setStep] = useState(step);
  const [form, setForm] = useState(() => !!localStorage.getItem('tos:alg-draft:' + date));
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState('');
  const algorithms = useList('algorithm').filter((a) => a.sessionDate === date);
  const yesterday = useRec<'entry'>('entry:' + addDays(date, -1));
  useEffect(() => { window.scrollTo(0, 0); }, [local]);
  const goStep = (i: number) => { setStep(i); if (exists) update({ step: i }); };
  const status = !exists && empty(value) ? 'Басталмаған' : value.status === 'done' ? 'Аяқталған' : 'Орындалуда';
  const complete = () => {
    const missing = STAGES[5].fields.filter(([k]) => !value.fields[k]?.trim()).map(([, l]) => l);
    if (missing.length) return setError('Аяқтау үшін қорытындыны толтырыңыз: ' + missing.join('; '));
    setError(''); update({ status: 'done', step: local }); flush();
    go('kaizen/history');
  };
  const stage = STAGES[local];
  return (
    <>
      <button className="flex items-center gap-1 self-start text-sm font-semibold text-accent" onClick={() => go('kaizen')}><ArrowLeft size={16} />Kaizen күнтізбесі</button>
      <Head title={longDate(date)} sub={`${WEEKDAYS[weekday(date)]} · Kaizen Session · ${status}`}>
        <button className="btn" onClick={() => go('calendar/' + date)}>Күн жазбасы</button>
      </Head>
      <nav className="flex gap-1 overflow-x-auto" aria-label="Кезеңдер">
        {STAGES.map((s, i) => <button key={s.title} aria-current={i === local ? 'step' : undefined} onClick={() => goStep(i)} className={`chip whitespace-nowrap ${i === local ? '!bg-accent !text-white' : ''}`}>{i + 1}. {s.title}</button>)}
      </nav>
      <Card title={`${local + 1}-кезең. ${stage.title}`}>
        {local === 0 && yesterday && <div className="rounded-xl bg-soft p-3 text-sm"><b>Кешегі жазбаңыз: </b><span className="whitespace-pre-wrap break-words">{[yesterday.text, ...Object.values(yesterday.fields)].filter(Boolean).join('\n')}</span></div>}
        {stage.fields.map(([k, label, strong]) => <Field key={k} id={'s-' + k} label={label} strong={strong} value={value.fields[k] ?? ''} onChange={(v) => update((d) => ({ fields: { ...d.fields, [k]: v } }))} />)}
        {local === 5 && <p className="text-sm"><span className="text-mute">Құрылған алгоритм: </span>{algorithms.map((a) => a.title).join('; ') || 'бұл сессияда жоқ'}</p>}
        {Object.entries(value.fields).filter(([k, v]) => local === 0 && v.trim() && !STAGES.some((s) => s.fields.some((f) => f[0] === k))).map(([k, v]) => <p key={k} className="rounded-xl bg-soft p-2 text-sm"><span className="text-mute">Бұрынғы нұсқадағы жауап: </span>{v}</p>)}
        {local === 3 && <p className="muted">Әр алгоритмнің атауы «Как…» деп басталады. Мысалы: «Как не откладывать будильник утром»</p>}
        {(local === 3 || local === 5) && (
          <>
            {local === 5 && <div className="text-sm text-mute">Осы сессияда жасалған алгоритмдер</div>}
            {algorithms.map((a) => editing === a.id ? <AlgorithmForm key={a.id} id={a.id} initial={a} onDone={() => setEditing(null)} /> : (
              <div key={a.id} className="row justify-between bg-soft"><b className="min-w-0 break-words">{a.title}</b>
                <span className="flex shrink-0 gap-1"><button className="btn" onClick={() => setEditing(a.id)}>Өзгерту</button><DeleteButton onDelete={() => remove(a.id)} /></span></div>
            ))}
            {form ? <AlgorithmForm sessionDate={date} onDone={() => setForm(false)} /> : <button className="btn self-start" onClick={() => setForm(true)}><Plus size={16} />Алгоритм қосу</button>}
          </>
        )}
        {local === 5 && (
          <label className="lbl w-40">Ұзақтығы (минут)
            <input id="minutes" type="number" min={1} max={600} className="input" value={value.minutes || ''} onChange={(e) => update({ minutes: Math.min(600, Math.max(0, Math.round(+e.target.value))) })} />
          </label>
        )}
        {error && <p className="text-sm text-bad" role="alert">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button className="btn" disabled={local === 0} onClick={() => goStep(local - 1)}>Артқа</button>
          {local < 5 ? <button className="btn primary" onClick={() => goStep(local + 1)}>Келесі кезең</button>
            : <button className="btn primary" onClick={complete}><Check size={16} />{value.status === 'done' ? 'Өзгерістерді сақтау' : 'Kaizen Session аяқтау'}</button>}
        </div>
        <p className="muted">Жазғаныңыз автоматты сақталады.</p>
      </Card>
      {exists && (
        <div className="flex flex-wrap gap-2">
          {value.status === 'done' && <button className="btn" onClick={() => update({ status: 'progress' })}>Аяқталмаған деп белгілеу</button>}
          <DeleteButton label="Сессияны өшіру" onDelete={() => { discard(); go('kaizen'); }} />
        </div>
      )}
    </>
  );
}
