// «Кешкі 3 минут»: бөлек дерек сақтамайды. Әдет, «Жаңа мен» сұрағы және рефлексия жауабы өз бөліміне тікелей жазылады.
import React, { useState } from 'react';
import { ArrowRight, Check, Moon } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS } from '../lib/types';
import { addDays, longDate } from '../lib/dates';
import { Card, Head, useToday } from '../components/ui';
import { EveningHabits } from '../habits/Tracker';
import { DayCheck } from '../self/Self';
import { QUESTIONS, written } from './stats';
import { useFixes } from './fix';
import { TodayAsk } from '../effect/Simple';
import { GoalStep, goalOf } from './GoalStep';

type Go = (p: string) => void;
export const MAIN_Q = ['q1', 'q5', 'q8'];
// 18:00-ден бастап бүгін, түн ортасынан кейін 05:00-ге дейін кешегі күн
export const eveningDate = (now: number, today: string) => { const h = new Date(now + 5 * 3600000).getUTCHours(); return h >= 18 ? today : h < 5 ? addDays(today, -1) : ''; };

export function EveningPage({ date, go }: { date: string; go: Go }) {
  const id = `reflect:${date}`, rec = store.useRec<'reflect'>(id) ?? { ...DEFAULTS.reflect, date }, fix = useFixes().get(date) ?? '', [more, setMore] = useState(false);
  const save = (k: string, v: string) => { const r = store.get<'reflect'>(id); store.put('reflect', id, { ...DEFAULTS.reflect, ...r, date, fields: { ...(r?.fields ?? {}), [k]: v }, ...(k === 'q8' && goalOf(date) && { goal: goalOf(date) }) }); };
  const ask = ([q, title, hint]: [string, string, string]) => <div key={q} className="flex flex-col gap-1.5"><label htmlFor={q} className="font-semibold">{title}</label>{more && <p className="text-sm text-mute">{hint}</p>}{q === 'q8' && <GoalStep date={date} text={rec.fields.q8 || ''} onText={(v) => save('q8', v)} go={go} />}<textarea id={q} className="input grow-area" rows={2} value={rec.fields[q] || ''} onChange={(e) => save(q, e.target.value)} /></div>;
  const finish = () => { const r = store.get<'reflect'>(id); if (r && written(r) && !r.done) store.patch('reflect', id, { done: true, doneAt: new Date().toISOString() }); go('dashboard'); };
  return <div className="flex flex-col gap-3" data-evening-page={date}>
    <Head title="Кешкі 3 минут" sub={`${longDate(date)}. Бір жерде жазасыз, жауаптар өз бөліміне өзі түседі`} />
    <EveningHabits key={date} date={date} />
    <DayCheck date={date} />
    <Card title="Күннің басты ісі"><TodayAsk date={date} /></Card>
    <Card title="Күннің 3 сұрағы"><div className="flex flex-col gap-4">{QUESTIONS.filter(([q]) => MAIN_Q.includes(q)).map(ask)}</div></Card>
    <button className="self-start text-sm font-semibold text-accent" aria-expanded={more} onClick={() => setMore(!more)}>{more ? '▾ Қысқарту' : '▸ Толық жазу: фиксация және тағы 5 сұрақ'}</button>
    {more && <Card><div className="flex flex-col gap-4"><div className="flex flex-col gap-1.5"><label htmlFor="fix" className="font-semibold">Фиксация дня</label><textarea id="fix" className="input grow-area" rows={3} value={fix} onChange={(e) => save('fix', e.target.value)} /></div>{QUESTIONS.filter(([q]) => !MAIN_Q.includes(q)).map(ask)}</div></Card>}
    <p className="text-xs text-mute">Бәрін толтыру міндет емес. Жазғаныңыз өзі сақталады.</p>
    <button className="btn primary justify-center" onClick={finish}><Check size={16} />Күнді аяқтау</button>
  </div>;
}

export function EveningButton({ go, always = false }: { go: Go; always?: boolean }) {
  const today = useToday(), date = eveningDate(Date.now(), today) || (always ? today : ''), rec = store.useRec<'reflect'>('reflect:' + (date || today));
  if (!date || (rec?.done && !always)) return null;
  return <button className="card !flex-row items-center gap-3 !border-accent text-left" data-evening-open={date} onClick={() => go('reflect/evening/' + date)}><Moon size={20} className="shrink-0 text-accent" /><span className="min-w-0 flex-1"><b className="block">Кешкі 3 минут</b><span className="text-sm text-mute">{date === today ? 'Әдеттер және 3 сұрақ бір бетте' : `Кешегі күнге: ${longDate(date)}`}</span></span><ArrowRight size={18} className="shrink-0 text-accent" /></button>;
}
