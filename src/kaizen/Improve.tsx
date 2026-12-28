// Жетілдіру және оңтайландыру: проблема сессиясынан бөлек дерек (improve, idea) және бөлек логика
import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Search, Sparkles } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type Idea, type Improve } from '../lib/types';
import { longDate, WEEKDAYS, weekday } from '../lib/dates';
import { Card, Head, Empty, Drawer, DeleteButton, Field, useToday } from '../components/ui';
import { CopyButton } from './parts';

type Go = (p: string) => void;
type I = Idea & { id: string };
export const IQ = ['Что мне улучшить?', 'Что мне нужно сделать?', 'Как мне повысить эффективность?', 'Как мне уменьшить энергозатраты?', 'Что мне нужно автоматизировать или оптимизировать?', 'Что мне нужно подправить?', 'Что мне нужно изучить?', 'Что можно упростить?', 'Что я могу делать лучше?', 'Какие возможности я сейчас упускаю?'];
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
  return `Бұл менің жетілдіру сессиям (${longDate(date)}). Мақсат проблема іздеу емес: жақсы істеп тұрған процестерді одан әрі жақсарту, уақыт пен энергия үнемдеу. Менімен кезектесіп сөйлес: бір ретте тек бір нақтылау сұрағын қой, жауабымды талда, жалпылама кеңес берме. Әр анықталған жетілдіру үшін жаз: ${FIELDS.map((f) => f[1].replace('?', '')).join('; ')}. Соңында мына санаттарға бөл: ${ICATS.join(', ')}. Қазақша жаз.\n\n`
    + IQ.map((q, i) => (s.answers[i]?.trim() ? `${i + 1}. ${q}\n${s.answers[i].trim()}${s.more[i]?.trim() ? `\nНақтылау: ${s.more[i].trim()}` : ''}` : '')).filter(Boolean).join('\n\n')
    + (ideas.length ? '\n\n## Жазылған жетілдірулер\n' + ideas.map((x) => `- ${x.title} [${x.category}]`).join('\n') : '');
}

export function Choose({ go }: { go: Go }) {
  const today = useToday();
  const problem = store.useRec<'session'>('session:' + today), better = store.useRec<'improve'>('improve:' + today);
  const card = (Icon: typeof Search, title: string, text: string, s: { status: string } | undefined, to: string) => (
    <button className="card min-h-[11rem] !items-start !gap-3 text-left" onClick={() => go(to)}>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent"><Icon size={26} /></span>
      <b className="text-lg uppercase leading-tight">{title}</b>
      <span className="muted">{text}</span>
      <span className="mt-auto flex items-center gap-1 text-sm font-semibold text-accent">{!s ? 'Бастау' : s.status === 'done' ? 'Бүгінгісін ашу' : 'Жалғастыру'}<ArrowRight size={16} /></span>
    </button>
  );
  return (
    <>
      <button className="flex items-center gap-1 self-start text-sm font-semibold text-accent" onClick={() => go('kaizen')}><ArrowLeft size={16} />Kaizen Hour</button>
      <Head title="Сессия бағытын таңдаңыз" sub={longDate(today)} />
      <div className="grid gap-3 sm:grid-cols-2">
        {card(Search, 'Проблеманы анықтау', 'Кешегі күнді талдау, проблема мен шешім табу, алгоритм жасау.', problem, 'kaizen/' + today)}
        {card(Sparkles, 'Жетілдіру және оңтайландыру', 'Жақсы істеп тұрғанды одан әрі жақсарту: уақыт пен энергия үнемдеу.', better, 'kaizen/improve/' + today)}
      </div>
    </>
  );
}

function IdeaDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const x = store.useRec<'idea'>(id);
  if (!x) return null;
  const set = (p: Partial<Idea>) => store.patch('idea', id, p);
  return (
    <Drawer title={x.title || 'Жетілдіру'} sub={`${x.category} · ${longDate(x.date)}`} onClose={onClose}>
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
      <button className="btn primary self-start" onClick={() => go('kaizen/improve/' + today)}><Sparkles size={16} />Жетілдіру сессиясы</button>
      {!ideas.length && <Empty>Әзірге жетілдіру жазылмаған.</Empty>}
      <ByCategory ideas={sorted} onOpen={setOpen} />
      {sessions.length > 0 && <Card title="Сессиялар">{[...sessions].sort((a, b) => b.date.localeCompare(a.date)).map((s) => (
        <button key={s.id} className="row bg-soft" onClick={() => go('kaizen/improve/' + s.date)}><b>{longDate(s.date)}</b><span className="text-sm text-mute">{s.status === 'done' ? 'Аяқталған' : 'Орындалуда'}</span></button>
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
  const [step, setStep] = useState(() => (rec?.status === 'done' ? 1 : 0));
  const [q, setQ] = useState(() => { const i = IQ.findIndex((_, n) => !rec?.answers[n]?.trim()); return i < 0 ? 0 : i; });
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { window.scrollTo(0, 0); }, [step, q]);
  const save = (p: Partial<Improve>) => store.put('improve', id, { ...DEFAULTS.improve, ...store.get<'improve'>(id), ...p, date });
  const set = (k: 'answers' | 'more', v: string) => save({ [k]: { ...(store.get<'improve'>(id)?.[k] ?? {}), [q]: v } });
  const addIdea = (from: boolean) => {
    if (!rec) save({});
    const nid = store.newId('idea'), answer = from ? (s.answers[q] ?? '').trim() : '';
    store.put('idea', nid, { ...DEFAULTS.idea, date, title: answer.split('\n')[0].slice(0, 80), better: answer, how: from ? (s.more[q] ?? '').trim() : '', category: ICATS[from ? CAT_OF_Q[q] : 0] });
    setOpen(nid);
  };
  const answer = s.answers[q] ?? '';
  const bubble = (text: string) => <p className="max-w-[90%] self-start rounded-2xl rounded-tl-sm bg-accent-soft px-3 py-2 font-semibold">{text}</p>;
  return (
    <>
      <button className="flex items-center gap-1 self-start text-sm font-semibold text-accent" onClick={() => go('kaizen')}><ArrowLeft size={16} />Kaizen Hour</button>
      <Head title="Жетілдіру және оңтайландыру" sub={`${longDate(date)} · ${WEEKDAYS[weekday(date)]} · ${!rec ? 'Басталмаған' : rec.status === 'done' ? 'Аяқталған' : 'Орындалуда'}`} />
      <nav className="flex gap-1" aria-label="Кезеңдер">{['Сұхбат', 'Қорытынды'].map((n, i) => <button key={n} aria-current={i === step ? 'step' : undefined} onClick={() => setStep(i)} className={`chip min-h-[36px] ${i === step ? '!bg-accent !text-white' : ''}`}>{i + 1}. {n}</button>)}</nav>
      {step === 0 ? (
        <Card title={`Сұрақ ${q + 1}/${IQ.length}`}>
          {bubble(IQ[q])}
          <textarea key={'a' + q} id="i-answer" aria-label="Жауабыңыз" className="input grow-area" rows={3} placeholder="Жауабыңыз…" value={answer} onChange={(e) => set('answers', e.target.value)} />
          {answer.trim() && <>
            {bubble(followUp(answer))}
            <textarea key={'m' + q} id="i-more" aria-label="Нақтылау" className="input grow-area" rows={2} placeholder="Нақтылап жазыңыз…" value={s.more[q] ?? ''} onChange={(e) => set('more', e.target.value)} />
            <button className="btn self-start" onClick={() => addIdea(true)}><Plus size={16} />Жетілдіру ретінде жазу</button>
          </>}
          {ideas.length > 0 && <p className="muted">Бүгін жазылған жетілдіру: {ideas.length}</p>}
          <div className="flex justify-between gap-2">
            <button className="btn" disabled={!q} onClick={() => setQ(q - 1)}>Артқа</button>
            <button className="btn primary" onClick={() => (q < IQ.length - 1 ? setQ(q + 1) : setStep(1))}>{q < IQ.length - 1 ? 'Келесі сұрақ' : 'Қорытындыға өту'}</button>
          </div>
        </Card>
      ) : (
        <>
          {!ideas.length && <Empty>Бұл сессияда жетілдіру әлі жазылмаған.</Empty>}
          <ByCategory ideas={ideas} onOpen={setOpen} />
          <button className="btn self-start" onClick={() => addIdea(false)}><Plus size={16} />Жетілдіру қосу</button>
          <button className="btn primary self-start" onClick={() => { save({ status: 'done' }); go('kaizen/improve'); }}>Сессияны аяқтау</button>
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
