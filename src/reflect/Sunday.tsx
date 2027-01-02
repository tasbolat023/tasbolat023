// «Жексенбілік 10 минут»: сандар өзі жиналады, адам үш-ақ нәрсе жазады. Жауабы summary:sunday:<дүйсенбі> жазбасында.
import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarCheck, Check } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type Algorithm } from '../lib/types';
import { addDays, diffDays, shortDate, weekday } from '../lib/dates';
import { collect, lifeSpan, pair, verdict } from '../lib/life';
import { fmt } from '../lib/money';
import { status } from '../lib/protect';
import { kg, sum as bodySum, type B } from '../body/model';
import { similar } from '../kaizen/model';
import { Card, Empty, Head, Stat, useToday } from '../components/ui';
import { WeekRate } from '../lifecal/Week';
import { useLife } from '../pages/useLife';
import { CATEGORIES } from './themes';
import { PROBLEMS, between, prepare, rank } from './stats';

type Go = (p: string) => void;
const key = (week: string) => 'summary:sunday:' + week, monday = (d: string) => addDays(d, -weekday(d));
const label = (week: string) => `${shortDate(week).slice(0, 5)} – ${shortDate(addDays(week, 6)).slice(0, 5)}`;
// жексенбіде осы апта, дүйсенбіде өткен апта
export const sundayWeek = (today: string) => (weekday(today) === 6 ? monday(today) : weekday(today) === 0 ? addDays(today, -7) : '');
export const algorithmFor = <T extends Algorithm>(topic: string, list: T[]) => list.find((a) => similar(topic, a.title) || similar(topic, a.category) || similar(topic, a.fields.problem ?? ''));

export function SundayPage({ week, go }: { week: string; go: Go }) {
  const today = useToday(), from = monday(week), to = addDays(from, 6), id = key(from), rec = store.useRec<'summary'>(id), f = rec?.fields ?? {};
  const { ready } = useLife(), body = store.useList('body') as B[], algorithms = store.useList('algorithm'), reflects = store.useList('reflect');
  const p = pair(lifeSpan('w', from), today), a = useMemo(() => collect(ready, ...p.now), [ready, from, today]), b = useMemo(() => collect(ready, ...p.before), [ready, from, today]), v = verdict(a, b);
  const w = bodySum(body, ...p.now), last = bodySum(body, '', addDays(from, -1)).last, again = useMemo(() => rank(between(prepare(reflects), addDays(to, -13), to), PROBLEMS).filter((x) => x[1] >= 3 && !CATEGORIES.includes(x[0])).slice(0, 3), [reflects, to]);
  const save = (k: string, x: string) => store.put('summary', id, { period: from, text: rec?.text ?? '', fields: { ...(store.get<'summary'>(id)?.fields ?? {}), [k]: x } });
  const plan = (f.next ?? '').split('\n').map((x) => x.trim()).filter(Boolean), due = addDays(from, 7);
  const stats: [string, string][] = [
    a.habits.pct !== null && ['Әдеттер', `${a.habits.pct}%`], a.health.sportDays !== null && ['Спорт', `${a.health.sportDays} күн`], a.reflect.days !== null && ['Рефлексия', `${a.reflect.days} күн`],
    a.kaizen.minutes !== null && ['Kaizen', `${Math.round((a.kaizen.minutes / 60) * 10) / 10}`.replace('.', ',') + ' сағ'], a.money.expense !== null && ['Шығын', fmt(a.money.expense)], a.tasks !== null && ['Біткен іс', String(a.tasks)],
    w.last !== null && ['Салмақ', `${kg(w.last)} кг${last !== null && last !== w.last ? ` (${w.last > last ? '+' : '−'}${kg(Math.round(Math.abs(w.last - last) * 10) / 10)})` : ''}`],
  ].filter(Boolean) as [string, string][];
  const finish = () => {
    const have = store.list('task');
    plan.slice(0, 3).forEach((title) => { if (!have.some((t) => t.title === title && t.due === due)) store.put('task', store.newId('task'), { ...DEFAULTS.task, title, due }); });
    const text = [f.good?.trim() && `Не жақсы болды: ${f.good.trim()}`, f.hard?.trim() && `Не бөгет болды: ${f.hard.trim()}`, plan.length && `Келесі апта: ${plan.slice(0, 3).join('; ')}`].filter(Boolean).join('\n');
    store.put('summary', id, { period: from, text: text || 'Аяқталды', fields: { ...f, done: '1' } });
    // апта қорытындысы бос болса ғана толтырылады: бұрын жазылған мәтінге тимейді
    const ref = `summary:ref:week:${from}`; if (text && !store.get<'summary'>(ref)?.text.trim()) store.put('summary', ref, { period: from, text });
    go('dashboard');
  };
  const ask = (k: string, title: string, hint: string, rows = 2) => <div className="flex flex-col gap-1.5"><label htmlFor={'sun-' + k} className="font-semibold">{title}</label><textarea id={'sun-' + k} className="input grow-area" rows={rows} placeholder={hint} value={f[k] ?? ''} onChange={(e) => save(k, e.target.value)} /></div>;
  const lines = (title: string, l: string[], color: string) => l.length > 0 && <div className="flex flex-col gap-1"><b className={`text-sm ${color}`}>{title}</b>{l.slice(0, 4).map((x) => <p key={x} className="text-sm [overflow-wrap:anywhere]">• {x}</p>)}</div>;
  return <div className="flex flex-col gap-3" data-sunday={from}>
    <Head title="Жексенбілік 10 минут" sub={`${label(from)}. Сандар өзі жиналды, сіз аптаны бағалап, үш-ақ нәрсе жазасыз`} />
    <Card title="Апта қалай өтті">
      {!stats.length ? <Empty>Бұл аптада жазба аз. Сонда да төмендегі үш сұраққа жауап беруге болады.</Empty> : <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-sun-stats>{stats.map(([l, x]) => <Stat key={l} label={l} value={x} />)}</div>}
      {lines('Өткен аптадан жақсы', v.good, 'text-ok')}{lines('Назар аударатын', [...v.bad, ...v.watch], 'text-warn')}
    </Card>
    {again.length > 0 && <Card title="Қайталанып жүргені"><div className="flex flex-col gap-3" data-sun-again>{again.map(([t, n]) => { const x = algorithmFor(t, algorithms), steps = (x?.fields.steps || x?.fields.do || '').trim(); return <div key={t} className="flex flex-col gap-1 text-sm"><span><b>{t}</b>: соңғы 2 аптада {n} күн</span>{x ? <details className="rounded-lg bg-soft p-2"><summary className="cursor-pointer font-semibold text-accent">Өз алгоритміңіз бар: {x.title}</summary>{steps && <p className="mt-1 whitespace-pre-wrap">{steps}</p>}</details> : <button className="self-start font-semibold text-accent" onClick={() => go('kaizen/problems')}>Kaizen-де талдау →</button>}</div>; })}</div></Card>}
    <Card><div className="flex flex-col gap-4"><WeekRate week={from} />{ask('good', 'Не жақсы болды?', 'Бір-екі сөйлем')}{ask('hard', 'Не бөгет болды?', 'Ең үлкен біреуі')}{ask('next', 'Келесі аптаның 1–3 ісі', 'Әр жол бөлек іс', 3)}{plan.length > 3 && <p className="text-sm font-semibold text-warn">Алғашқы үшеуі ғана жоспарға қосылады.</p>}<p className="text-xs text-mute">Істер дүйсенбіге ({shortDate(due)}) қосылады.</p></div></Card>
    {Date.now() - status().downloaded > 7 * 86400_000 && <button className="row justify-between gap-3 bg-soft text-left text-sm" onClick={() => go('settings')}><span>Аптасына бір рет: шифрланған көшірме файлын алыңыз.</span><span className="shrink-0 font-semibold text-accent">Алу →</span></button>}
    <button className="btn primary min-h-[46px] justify-center" onClick={finish}><Check size={16} />Аптаны аяқтау</button>
  </div>;
}

export function SundayButton({ week, go }: { week: string; go: Go }) {
  const done = store.useRec<'summary'>(key(week))?.fields?.done;
  return <button className={`card !flex-row items-center gap-3 text-left ${done ? '' : '!border-accent'}`} data-sunday-open={week} onClick={() => go('reflect/sunday/' + week)}><CalendarCheck size={20} className="shrink-0 text-accent" /><span className="min-w-0 flex-1"><b className="block">Жексенбілік 10 минут</b><span className="text-sm text-mute">{label(week)}{done ? ' · аяқталды' : ' · апта қорытындысы'}</span></span><ArrowRight size={18} className="shrink-0 text-accent" /></button>;
}
export function SundayDash({ go }: { go: Go }) {
  const today = useToday(), week = sundayWeek(today), rec = store.useRec<'summary'>(key(week || today)), any = store.useList('mark').some((m) => m.date >= week && m.date <= addDays(week, 6));
  return !week || rec?.fields?.done || !any ? null : <SundayButton week={week} go={go} />;
}

// 3 күн не одан көп үзіліс: өткенді толтыртпай, қайта бастауды жеңілдетеді
export function ComeBack({ today }: { today: string }) {
  const marks = store.useList('mark'), meals = store.useList('meal'), reflects = store.useList('reflect'), [hide, setHide] = useState(false);
  const last = useMemo(() => { let x = ''; for (const l of [marks, meals, reflects] as { date: string }[][]) for (const r of l) if (r.date > x && r.date <= today) x = r.date; return x; }, [marks, meals, reflects, today]), gap = last ? diffDays(last, today) - 1 : 0;
  if (hide || gap < 3) return null;
  return <section className="card !border-accent" data-back><b>Қайта келгеніңіз жақсы болды</b><p className="text-sm">{gap} күн үзіліс болды. Оны толтырудың қажеті жоқ, бүгіннен бастаңыз. Бір әдетті белгілесеңіз де жетеді.</p><button className="btn self-start" onClick={() => setHide(true)}>Жарайды</button></section>;
}
