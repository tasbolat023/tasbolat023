// Жетілдіру және оңтайландыру: проблема сессиясынан бөлек дерек (improve, idea) және бөлек логика
import { ResearchButton } from '../habits/ResearchButton';
import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Search, Sparkles } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type Idea, type Improve } from '../lib/types';
import { longDate, WEEKDAYS, weekday } from '../lib/dates';
import { Card, Head, Empty, Drawer, DeleteButton, Field, useToday } from '../components/ui';
import { CopyButton } from './parts';
import { STAGE, label } from './model';
import { TaskList } from '../pages/Goals';

type Go = (p: string) => void;
type I = Idea & { id: string };
// жауаптар сұрақ нөмірімен сақталады (10.7-дегі жауаптар өз сұрағында қалады)
import { YesterdayReflect } from '../components/Yesterday';
export const IQ: [number, string][] = [[0, 'Нені жақсарта аламын?'], [1, 'Қандай әрекет жасауым керек?'], [2, 'Қалай тиімділікті арттырамын?'], [3, 'Қалай энергия шығынын азайтамын?'], [4, 'Нені автоматтандыруға болады?'], [7, 'Нені оңтайландыру немесе жеңілдету керек?'], [5, 'Қандай нәрсені түзету қажет?'], [6, 'Нені үйренуім керек?']];
const PLAN_FIELDS: [keyof Improve, string][] = [['current', 'Қазіргі жағдайды талдау'], ['weak', 'Жақсартуды қажет ететін тұс'], ['options', 'Ұсынылған шешімдер'], ['chosen', 'Таңдалған шешім']];
export const ICATS = ['Тиімділікті арттыру', 'Уақытты үнемдеу', 'Энергияны үнемдеу', 'Автоматтандыру', 'Оңтайландыру', 'Дағдылар мен білімді дамыту', 'Процестерді жеңілдету'];
// сұраққа сай алғашқы санат (кейін өзгертуге болады)
const CAT_OF_Q = [0, 0, 0, 2, 3, 4, 5, 6, 0, 0];
const FIELDS: [keyof Idea, string][] = [['current', 'Қазіргі жағдай'], ['better', 'Нені жақсартуға болады?'], ['change', 'Қандай өзгеріс енгізу керек?'], ['how', 'Қалай жүзеге асырамын?'], ['tool', 'Қандай құрал немесе білім қажет?'], ['saving', 'Қанша уақыт пен энергия үнемдеуге болады?'], ['result', 'Күтілетін нәтиже'], ['firstStep', 'Бірінші нақты қадам']];

// Нақтылау сұрағы: жауаптың толықтығына қарай. Бұл жасанды интеллект емес, дайын ереже.
export function followUp(a: string) {
  if (a.trim().split(/\s+/).length < 4) return 'Нақтырақ жазыңызшы: қай жұмыс, процесс не әдет туралы?';
  if (!/\d|күн|апта|сағат|минут|раз|час|рет|ылғи|жиі/i.test(a)) return 'Бұл қазір қалай жүріп жатыр: қаншалықты жиі, қанша уақыт не күш алады?';
  return 'Мұны өзгерту үшін бірінші қандай нақты қадам жасайсыз және қашан?';
}
export function improveText(date: string, s: Improve, ideas: Idea[]) {
  return `Бұл менің оптимизация сессиям (${longDate(date)}). Мақсат проблема іздеу емес: жақсы істеп тұрған процестерді одан әрі жақсарту, уақыт пен энергия үнемдеу. Менімен кезектесіп сөйлес: бір ретте тек бір нақтылау сұрағын қой, жауабымды талда, жалпылама кеңес берме. Әр анықталған өзгеріс үшін жаз: ${FIELDS.map((f) => f[1].replace('?', '')).join('; ')}. Соңында мына санаттарға бөл: ${ICATS.join(', ')}. Қазақша жаз.\n\n`
    + IQ.map(([i, q], n) => (s.answers[i]?.trim() ? `${n + 1}. ${q}\n${s.answers[i].trim()}${s.more[i]?.trim() ? `\nНақтылау: ${s.more[i].trim()}` : ''}` : '')).filter(Boolean).join('\n\n')
    + PLAN_FIELDS.filter(([k]) => String(s[k]).trim()).map(([k, l]) => `\n\n${l}: ${s[k]}`).join('')
    + (ideas.length ? '\n\n## Жазылған ұсыныстар\n' + ideas.map((x) => `- ${x.title} [${x.category}]`).join('\n') : '');
}

export function Choose({ date, go }: { date: string; go: Go }) {
  const today = useToday();
  const problem = store.useRec<'session'>('session:' + date), better = store.useRec<'improve'>('improve:' + date);
  const card = (Icon: typeof Search, title: string, text: string, s: { status: string } | undefined, to: string) => (
    <button className="card min-h-[11rem] !items-start !gap-3 text-left" onClick={() => go(to)}>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent"><Icon size={26} /></span>
      <b className="text-lg uppercase leading-tight">{title}</b>
      <span className="muted">{text}</span>
      <span className="mt-auto flex items-center gap-1 text-sm font-semibold text-accent">{!s ? 'Бастау' : s.status === 'done' ? 'Ашу' : 'Жалғастыру'}<ArrowRight size={16} /></span>
    </button>
  );
  return (
    <>
      <button className="flex items-center gap-1 self-start text-sm font-semibold text-accent" onClick={() => go('kaizen')}><ArrowLeft size={16} />Kaizen Hour</button>
      <Head title="Сессия бағытын таңдаңыз" sub={longDate(date) + (date === today ? '' : ' · бүгін емес')} />
      <div className="grid gap-3 sm:grid-cols-2">
        {card(Search, 'Проблеманы шешу', 'Кешегі күнді талдау, проблеманың түпкі себебін табу, шешім қабылдау.', problem, 'kaizen/' + date)}
        {card(Sparkles, 'Оптимизация', 'Процестерді, әдеттерді, жүйелерді одан әрі жетілдіру.', better, 'kaizen/improve/' + date)}
      </div>
    </>
  );
}

function IdeaDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const x = store.useRec<'idea'>(id);
  if (!x) return null;
  const set = (p: Partial<Idea>) => store.patch('idea', id, p);
  return (
    <Drawer title={x.title || 'Ұсыныс'} sub={`${x.category} · ${longDate(x.date)}`} onClose={onClose}>
      <label className="lbl">Атауы<input id="i-title" className="input" value={x.title} onChange={(e) => set({ title: e.target.value })} /></label>
      <label className="lbl">Санаты<select id="i-cat" className="input" value={x.category} onChange={(e) => set({ category: e.target.value })}>{ICATS.map((c) => <option key={c}>{c}</option>)}</select></label>
      {FIELDS.map(([k, label]) => <Field key={k} id={'i-' + k} label={label} strong={k === 'firstStep'} value={String(x[k])} onChange={(v) => set({ [k]: v })} />)}
      <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={x.done} onChange={(e) => set({ done: e.target.checked })} />Бірінші қадам жасалды</label>
      <div className="flex gap-2"><button className="btn primary" onClick={onClose}>Дайын</button><DeleteButton onDelete={() => { store.remove(id); onClose(); }} /></div>
    </Drawer>
  );
}

function IdeaRow({ x, onOpen }: { x: I; onOpen: (id: string) => void }) {
  return (
    <div data-idea className="row !items-start gap-2">
      <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" aria-label={'Жасалды: ' + x.title} checked={x.done} onChange={() => store.patch('idea', x.id, { done: !x.done })} />
      <button className="min-w-0 flex-1 text-left" onClick={() => onOpen(x.id)}>
        <b className={`block [overflow-wrap:anywhere] ${x.done ? 'text-mute line-through' : ''}`}>{x.title || 'Атаусыз'}</b>
        <span className={`block text-xs [overflow-wrap:anywhere] ${x.firstStep.trim() ? 'text-mute' : 'font-semibold text-warn'}`}>{x.firstStep.trim() ? 'Қадам: ' + x.firstStep : 'Бірінші нақты қадам жазылмаған'}</span>
      </button>
    </div>
  );
}
const ByCategory = ({ ideas, onOpen }: { ideas: I[]; onOpen: (id: string) => void }) => (
  <>{ICATS.filter((c) => ideas.some((x) => x.category === c)).map((c) => (
    <Card key={c} title={`${c} (${ideas.filter((x) => x.category === c).length})`}>{ideas.filter((x) => x.category === c).map((x) => <IdeaRow key={x.id} x={x} onOpen={onOpen} />)}</Card>
  ))}</>
);

export function ImproveList({ go }: { go: Go }) {
  const ideas = store.useList('idea'), sessions = store.useList('improve');
  const today = useToday();
  const [open, setOpen] = useState<string | null>(null);
  const sorted = [...ideas].sort((a, b) => Number(a.done) - Number(b.done) || b.date.localeCompare(a.date));
  return (
    <>
      <button className="btn primary self-start" onClick={() => go('kaizen/improve/' + today)}><Sparkles size={16} />Оптимизация сессиясы</button>
      {!ideas.length && !sessions.length && <Empty>Әзірге жазба жоқ.</Empty>}
      <ByCategory ideas={sorted} onOpen={setOpen} />
      {sessions.length > 0 && <Card title="Сессиялар">{[...sessions].sort((a, b) => b.date.localeCompare(a.date)).map((s) => (
        <button key={s.id} data-opt={s.date} className="row !items-start bg-soft text-left" onClick={() => go('kaizen/improve/' + s.date)}><span className="min-w-0 flex-1"><b className="block [overflow-wrap:anywhere]">{s.title || longDate(s.date)}</b><span className="text-xs text-mute">{longDate(s.date)} · {s.status === 'done' ? `Аяқталған · ${s.minutes} мин` : 'Орындалуда'} · {label(STAGE, s.stage)}{s.score ? ` · баға ${s.score}/5` : ''}</span></span></button>
      ))}</Card>}
      {open && <IdeaDrawer id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

export function ImproveSession({ date, go }: { date: string; go: Go }) {
  const id = 'improve:' + date;
  const rec = store.useRec<'improve'>(id);
  const s: Improve = rec ?? { ...DEFAULTS.improve, date };
  const ideas = store.useList('idea').filter((x) => x.date === date);
  const plan = store.useList('task').filter((t) => t.goalId === id);
  const [step, setStep] = useState(() => (rec?.status === 'done' ? 1 : 0));
  const [q, setQ] = useState(() => { const i = IQ.findIndex(([n]) => !rec?.answers[n]?.trim()); return i < 0 ? 0 : i; });
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { window.scrollTo(0, 0); }, [step, q]);
  const save = (p: Partial<Improve>) => store.put('improve', id, { ...DEFAULTS.improve, ...store.get<'improve'>(id), ...p, date });
  const key = IQ[q][0];
  const set = (k: 'answers' | 'more', v: string) => save({ [k]: { ...(store.get<'improve'>(id)?.[k] ?? {}), [key]: v } });
  // жоспарға пункт қосылса, сессия тіркеледі
  useEffect(() => { if (!rec && plan.length) save({}); }, [plan.length]);
  const addIdea = (from: boolean) => {
    if (!rec) save({});
    const nid = store.newId('idea'), answer = from ? (s.answers[key] ?? '').trim() : '';
    store.put('idea', nid, { ...DEFAULTS.idea, date, title: answer.split('\n')[0].slice(0, 80), better: answer, how: from ? (s.more[key] ?? '').trim() : '', category: ICATS[from ? CAT_OF_Q[key] : 0] });
    setOpen(nid);
  };
  const answer = s.answers[key] ?? '';
  const bubble = (text: string) => <p className="max-w-[90%] self-start rounded-2xl rounded-tl-sm bg-accent-soft px-3 py-2 font-semibold">{text}</p>;
  return (
    <>
      <button className="flex items-center gap-1 self-start text-sm font-semibold text-accent" onClick={() => go('kaizen')}><ArrowLeft size={16} />Kaizen Hour</button>
      <Head title="Оптимизация" sub={`${longDate(date)} · ${WEEKDAYS[weekday(date)]} · ${!rec ? 'Басталмаған' : rec.status === 'done' ? 'Аяқталған' : 'Орындалуда'}`} />
      <nav className="flex gap-1" aria-label="Кезеңдер">{['Сұхбат', 'Талдау мен шешім', 'Қорытынды'].map((n, i) => <button key={n} aria-current={i === step ? 'step' : undefined} onClick={() => setStep(i)} className={`chip min-h-[36px] ${i === step ? '!bg-accent !text-white' : ''}`}>{i + 1}. {n}</button>)}</nav>
      <YesterdayReflect date={date} />
      {step === 0 && (
        <Card title={`Сұрақ ${q + 1}/${IQ.length}`}>
          {bubble(IQ[q][1])}
          <textarea key={'a' + q} id="i-answer" aria-label="Жауабыңыз" className="input grow-area" rows={3} placeholder="Жауабыңыз…" value={answer} onChange={(e) => set('answers', e.target.value)} />
          {answer.trim() && <>
            {bubble(followUp(answer))}
            <textarea key={'m' + q} id="i-more" aria-label="Нақтылау" className="input grow-area" rows={2} placeholder="Нақтылап жазыңыз…" value={s.more[key] ?? ''} onChange={(e) => set('more', e.target.value)} />
            <button className="btn self-start" onClick={() => addIdea(true)}><Plus size={16} />Оптимизация ретінде жазу</button>
          </>}
          {ideas.length > 0 && <p className="muted">Жазылған ұсыныс: {ideas.length}</p>}
          <div className="flex justify-between gap-2">
            <button className="btn" disabled={!q} onClick={() => setQ(q - 1)}>Артқа</button>
            <button className="btn primary" onClick={() => (q < IQ.length - 1 ? setQ(q + 1) : setStep(1))}>{q < IQ.length - 1 ? 'Келесі сұрақ' : 'Талдауға өту'}</button>
          </div>
        </Card>
      )}
      {step === 1 && (
        <>
          <Card title="Талдау мен шешім">
            <label className="lbl">Сессия тақырыбы<input id="o-title" className="input" value={s.title} onChange={(e) => save({ title: e.target.value })} placeholder="Мысалы: таңғы уақытты оңтайландыру" /></label>
            {PLAN_FIELDS.map(([k, l]) => <Field key={k} id={'o-' + k} label={l} value={String(s[k])} onChange={(v) => save({ [k]: v })} />)}
            {(s.title || s.current).trim() && <ResearchButton source={id} title={s.title || s.current.split('\n')[0].slice(0, 60)} behavior={s.current} />}
          </Card>
          <Card title="Нақты әрекеттер жоспары"><TaskList tasks={plan} goalId={id} /></Card>
          <Card title="Нәтиже">
            <Field id="o-expected" label="Күтілетін нәтиже" value={s.expected} onChange={(v) => save({ expected: v })} />
            <label className="lbl">Іске асыру статусы<select id="o-stage" className="input" value={s.stage} onChange={(e) => save({ stage: e.target.value })}>{STAGE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <Field id="o-evaluation" label="Нәтижені бағалау (не өзгерді?)" value={s.evaluation} onChange={(v) => save({ evaluation: v })} />
            <div className="flex items-center gap-1"><span className="mr-1 text-sm text-mute">Баға:</span>{[1, 2, 3, 4, 5].map((n) => <button key={n} aria-pressed={s.score === n} aria-label={`Баға ${n}`} className={`btn w-11 justify-center ${s.score === n ? 'primary' : ''}`} onClick={() => save({ score: s.score === n ? 0 : n })}>{n}</button>)}</div>
          </Card>
          <button className="btn primary self-start" onClick={() => setStep(2)}>Қорытындыға өту</button>
        </>
      )}
      {step === 2 && (
        <>
          {!ideas.length && <Empty>Бөлек ұсыныс жазылмаған.</Empty>}
          <ByCategory ideas={ideas} onOpen={setOpen} />
          <button className="btn self-start" onClick={() => addIdea(false)}><Plus size={16} />Ұсыныс қосу</button>
          <label className="lbl w-40">Ұзақтығы (минут)<input id="o-minutes" type="number" min={1} max={600} className="input" value={s.minutes || ''} onChange={(e) => save({ minutes: Math.min(600, Math.max(0, Math.round(+e.target.value))) })} /></label>
          <button className="btn primary self-start" onClick={() => { save({ status: 'done' }); go('kaizen/improve'); }}>{s.status === 'done' ? 'Өзгерістерді сақтау' : 'Сессияны аяқтау'}</button>
        </>
      )}
      <Card title="AI-мен талқылау">
        <p className="muted">Жауаптарыңызды көшіріп, Claude чатына қойыңыз: ол бір-бірден нақтылау сұрағын қойып талдайды.</p>
        <CopyButton text={() => improveText(date, s, ideas)} />
      </Card>
      {rec && <div className="self-start"><DeleteButton label="Сессияны өшіру" onDelete={() => { store.remove(id); go('kaizen'); }} /></div>}
      {open && <IdeaDrawer id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
