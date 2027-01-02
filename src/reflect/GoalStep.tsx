// «Мақсатқа қадам» (q8) көмекшісі: қай мақсат, бүгін не істелді, ертең не істеледі.
// Таңдалған мақсат reflect.goal өрісінде. Ертеңгі қадам — кәдімгі іс (task:step:күні), сондықтан ертең «Бүгін» тізімінде өзі шығады.
// Қадамға goalId қойылмайды: әйтпесе күнделікті ұсақ іс жылдық мақсаттың пайызын бұрмалайды.
import React, { useState } from 'react';
import * as store from '../lib/store';
import { DEFAULTS } from '../lib/types';
import { addDays } from '../lib/dates';
import { show, unitOf } from '../lib/amount';
import { useTracker } from '../habits/Tracker';
import { rank } from '../components/Priority';
import { useToday } from '../components/ui';

const FEW = 6;
export const stepId = (date: string) => `task:step:${date}`;

// бұл күннің мақсаты: өзі таңдағаны, болмаса алдыңғы күндерде соңғы таңдалғаны
export function goalOf(date: string) {
  const own = store.get<'reflect'>('reflect:' + date)?.goal;
  if (own) return store.get<'goal'>(own) ? own : '';
  const last = store.list('reflect').filter((r) => r.date < date && r.goal).sort((a, b) => b.date.localeCompare(a.date))[0]?.goal ?? '';
  const g = last && store.get<'goal'>(last);
  return g && g.status !== 'done' && g.year === +date.slice(0, 4) ? last : '';
}

const pill = (on: boolean) => `min-h-[38px] max-w-full rounded-2xl border px-3 py-1.5 text-left text-sm [overflow-wrap:anywhere] ${on ? 'border-accent bg-accent text-white' : 'border-line bg-card'}`;

export function GoalStep({ date, text, onText, go }: { date: string; text: string; onText: (v: string) => void; go: (p: string) => void }) {
  const today = useToday(), { items, by, amt } = useTracker(), tasks = store.useList('task'), all = store.useList('goal');
  store.useVersion();
  const [more, setMore] = useState(false), [wide, setWide] = useState(false);
  const goal = goalOf(date), planned = store.get<'task'>(stepId(date)), next = addDays(date, 1), step = store.get<'task'>(stepId(next));
  const goals = all.filter((g) => g.id === goal || (g.level === 'year' && g.year === +date.slice(0, 4) && g.status !== 'done')).sort((a, b) => Number(b.id === goal) - Number(a.id === goal) || rank(a.priority) - rank(b.priority) || (a.order || 1e9) - (b.order || 1e9));
  const pick = (id: string) => { store.put('reflect', 'reflect:' + date, { ...DEFAULTS.reflect, ...store.get<'reflect'>('reflect:' + date), date, goal: id }); };
  // орындалған істер мен әдеттер; әдеттен өзі белгіленген іс екі рет шықпайды
  const facts = [...new Set([
    ...tasks.filter((t) => t.done && !t.auto && (t.doneAt || t.due) === date).map((t) => t.title.trim()),
    ...items.filter((x) => !x.archived && !x.negative && by.get(x.id)?.get(date) === 'done').map((x) => { const n = amt.get(x.id)?.get(date) ?? 0; return x.title + (n && unitOf(x) ? `: ${show(n)} ${unitOf(x)}` : ''); }),
  ])].filter(Boolean);
  const lines = text.split('\n'), on = (f: string) => lines.includes('✓ ' + f);
  const toggle = (f: string) => onText(on(f) ? lines.filter((l) => l !== '✓ ' + f).join('\n') : [text.trimEnd(), '✓ ' + f].filter(Boolean).join('\n'));
  const plan = (title: string) => { if (!title.trim()) store.remove(stepId(next)); else if (step) store.patch('task', stepId(next), { title }); else store.put('task', stepId(next), { ...DEFAULTS.task, title, due: next }); };
  const rest = (n: number, open: boolean, set: (v: boolean) => void) => n > FEW && <button type="button" className="min-h-[38px] px-2 text-sm font-semibold text-accent" aria-expanded={open} onClick={() => set(!open)}>{open ? 'Жинау' : `Тағы ${n - FEW}`}</button>;
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-soft p-3" data-goalstep={date}>
      <div className="flex flex-col gap-1.5" role="group" aria-label="Қай мақсат">
        <b className="text-sm">Қай мақсат?</b>
        {!goals.length && <button type="button" className="self-start text-sm font-semibold text-accent" onClick={() => go('goals')}>Жылдық мақсат жоқ. Мақсат қосу →</button>}
        <div className="flex flex-wrap gap-1.5">{(wide ? goals : goals.slice(0, FEW)).map((g) => <button key={g.id} type="button" aria-pressed={g.id === goal} className={pill(g.id === goal)} onClick={() => pick(g.id)}>{g.title}</button>)}{rest(goals.length, wide, setWide)}</div>
      </div>
      {planned && <label className="flex items-center gap-2 text-sm" data-planned><input type="checkbox" className="h-5 w-5 shrink-0" checked={planned.done} onChange={(e) => store.patch('task', stepId(date), { done: e.target.checked, auto: '' })} /><span className="min-w-0 [overflow-wrap:anywhere]"><span className="text-mute">Жоспарлаған қадам: </span>{planned.title}</span></label>}
      <div className="flex flex-col gap-1.5" role="group" aria-label="Не істедім">
        <b className="text-sm">Не істедім?</b>
        <p className="text-xs text-mute">{facts.length ? 'Мақсатқа қатысты болғанын басыңыз, жауапқа қосылады.' : 'Орындалған іс пен әдет белгіленсе, осында шығады.'}</p>
        {facts.length > 0 && <div className="flex flex-wrap gap-1.5">{(more ? facts : facts.slice(0, FEW)).map((f) => <button key={f} type="button" aria-pressed={on(f)} className={pill(on(f))} data-fact={f} onClick={() => toggle(f)}>{f}</button>)}{rest(facts.length, more, setMore)}</div>}
      </div>
      {next >= today && <label className="flex flex-col gap-1.5"><b className="text-sm">{next === today ? 'Бүгінгі' : 'Ертеңгі'} ең кіші қадам</b><input id="step" className="input" placeholder="Мысалы: 2 минут ағылшынша сөйлеу" value={step?.title ?? ''} onChange={(e) => plan(e.target.value)} /><span className="text-xs text-mute">{next === today ? 'Бүгін' : 'Ертең'} басты беттегі «Бүгін» тізімінде өзі шығады.</span></label>}
    </div>
  );
}
