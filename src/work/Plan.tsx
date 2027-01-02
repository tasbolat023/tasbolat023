// Күндік және апталық жоспар
import React from 'react';
import { Plus, Star } from 'lucide-react';
import * as store from '../lib/store';
import { Card, Empty, Head, Stepper, Tabs } from '../components/ui';
import { WEEKDAYS, addDays, isDate, longDate, weekday } from '../lib/dates';
import { useDrag } from '../trello/useDrag';
import { DAY, byTime, dayInfo, dm, doneDay, forToday, isOpen, keyLabel, keyOf, onDay, planFact, type T } from './model';
import { TOP, moveDay, review, setDay, setMain, setReview } from './data';
import { Badges, Dot, Num, Row, Tick, Txt, useCtx } from './parts';
import { GoalList } from './Goals';

function DayView({ date }: { date: string }) {
  const c = useCtx(), { tasks, today, set, days, say, add } = c, info = dayInfo(date, set, days), d = days.get(date);
  const list = tasks.filter((t) => t.col !== 'cancel' && !t.archived && (date === today ? forToday(t, date) : onDay(t, date) || t.main === date || doneDay(t) === date)).sort(byTime);
  // әр тапсырма бір ғана топта тұрады
  const main = list.filter((t) => t.main === date), meets = list.filter((t) => t.meet && t.main !== date), rest = list.filter((t) => !t.meet && t.main !== date && isOpen(t)), done = list.filter((t) => !t.meet && t.main !== date && !isOpen(t));
  const star = (t: T) => <button type="button" className="icon-btn mt-0.5 !bg-transparent" aria-label={`${t.title}: негізгі`} aria-pressed={t.main === date} onClick={() => { const e = setMain(t, date, tasks); if (e) say(e); }}><Star size={17} fill={t.main === date ? 'var(--warn)' : 'none'} color={t.main === date ? 'var(--warn)' : 'var(--mute)'} /></button>;
  const rows = (l: T[]) => <div className="flex flex-col">{l.map((t) => <Row key={t.id} t={t} date={!onDay(t, date)} end={star(t)} />)}</div>;
  return <>
    <p className="flex flex-wrap items-center gap-2 text-sm">{info.status ? <><Dot color={DAY[info.status][1]} /><b>{DAY[info.status][0]}</b>{info.title}{info.from && <span className="text-mute">{info.from}–{info.to}</span>}</> : <span className="text-mute">Бұл күнге жұмыс кестесі қойылмаған.</span>}</p>
    <Card title={`Негізгі ${TOP} тапсырма`}>{main.length ? rows(main) : <Empty>Төмендегі тізімнен жұлдызшаны басып таңдаңыз.</Empty>}</Card>
    {meets.length > 0 && <Card title="Кездесулер">{rows(meets)}</Card>}
    <Card title="Қосымша тапсырмалар" action={<button className="btn" onClick={() => add({ due: date })}><Plus size={15} />Қосу</button>}>{rest.length ? rows(rest) : <Empty>{list.length ? 'Басқа ашық тапсырма жоқ.' : 'Бұл күнге тапсырма жоқ.'}</Empty>}</Card>
    {done.length > 0 && <Card title={`Орындалған жұмыстар (${done.length})`}>{rows(done)}</Card>}
    <Card title="Күн соңындағы нәтиже"><p className="muted">{list.length ? `${list.length} тапсырманың ${list.filter((t) => t.col === 'done').length} орындалды.` : ''}</p><Txt hide id={`res-${date}`} label="Күннің нәтижесі" rows={2} placeholder="Бүгін не шықты? Ертеңге не қалды?" value={d?.result ?? ''} onSave={(result) => setDay(date, { result })} /></Card>
  </>;
}
function WeekView({ from }: { from: string }) {
  const c = useCtx(), { tasks, goalMap, today, set, days, go, add, open } = c, to = addDays(from, 6), pf = planFact(tasks, goalMap, from, to);
  const { root, drag, clicked } = useDrag((d) => { const [src, id] = d.id.split(/~(.*)/); moveDay(id, src, d.listId); });
  const at = (d: string) => tasks.filter((t) => t.col !== 'cancel' && !t.archived && onDay(t, d)).sort(byTime);
  const ghost = drag && tasks.find((t) => t.id === drag.id.split(/~(.*)/)[1]);
  store.useVersion();
  return <>
    <GoalList level="week" k={from} title="Аптаның басты мақсаты" />
    <div ref={root} data-vertical="" data-week className="grid grid-cols-1 gap-2 md:grid-cols-7">{Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => { const info = dayInfo(d, set, days), list = at(d);
      return <section key={d} data-col={d} className={`flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-2 ${drag?.listId === d ? 'border-accent' : 'border-line'}`} aria-label={longDate(d)}>
        <header className="flex items-center justify-between gap-1"><button type="button" className={`min-w-0 text-left text-sm font-semibold leading-tight ${d === today ? 'text-accent' : ''}`} onClick={() => go('plan/day/' + d)}><span className="md:block">{WEEKDAYS[weekday(d)]}</span> <span className="text-xs font-normal text-mute">{dm(d)}</span></button><span className="flex items-center gap-1">{info.status && <span role="img" aria-label={DAY[info.status][0]} title={DAY[info.status][0]}><Dot color={DAY[info.status][1]} /></span>}<button type="button" className="icon-btn !h-8 !w-8" aria-label={`${longDate(d)}: қосу`} onClick={() => add({ due: d })}><Plus size={14} /></button></span></header>
        <div data-cards className="flex flex-col gap-1.5">{list.map((t) => <div key={t.id} data-card={`${d}~${t.id}`} data-drag={`card:${d}~${t.id}`} data-title={t.title} role="button" tabIndex={0} className={`tcard !px-1.5 ${drag?.id === `${d}~${t.id}` ? 'opacity-30' : ''}`} onClick={() => clicked() && open(t.id)} onKeyDown={(e) => e.target === e.currentTarget && e.key === 'Enter' && open(t.id)}><div className="flex items-start"><div className="-my-1 -ml-1"><Tick t={t} /></div><div className="flex min-w-0 flex-1 flex-col gap-1 pt-1 text-sm leading-snug"><span className={`break-words ${t.col === 'done' ? 'text-mute line-through' : ''}`}>{t.title}</span><Badges t={t} date={false} lite /></div></div></div>)}</div>
      </section>; })}</div>
    {drag && ghost && <div className="tcard pointer-events-none fixed z-40 rotate-2 text-sm shadow-xl" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w }}>{ghost.title}</div>}
    <Card title="Жоспар мен нақты орындалғаны"><div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-planfact><Num label="Жоспарланған" value={pf.plan.length} /><Num label="Соның орындалғаны" value={pf.done.length} tone="ok" /><Num label="Орындалмағаны" value={pf.left.length} tone={pf.left.length && to < today ? 'bad' : undefined} /><Num label="Жоспардан тыс істелді" value={pf.extra.length} /></div></Card>
    <Card title="Апта қорытындысы"><Txt hide id={`rev-${from}`} label="Апта қорытындысы" rows={3} placeholder="Не жақсы шықты? Келесі аптада нені өзгертемін?" value={review(from)} onSave={(v) => setReview(from, v)} /></Card>
  </>;
}
export default function Plan({ arg, sub }: { arg?: string; sub?: string }) {
  const { today, go } = useCtx(), week = arg === 'week', date = isDate(sub) ? sub : today, from = keyOf('week', date), to = (d: string) => go(`plan/${week ? 'week' : 'day'}/${d}`);
  return <>
    <Head title="Жоспар" sub={week ? undefined : WEEKDAYS[weekday(date)]}><Tabs value={week ? 'week' : 'day'} onChange={(v) => go(`plan/${v}/${date}`)} items={[['day', 'Күн'], ['week', 'Апта']]} /></Head>
    <div className="flex flex-wrap items-center gap-2"><Stepper name={week ? 'апта' : 'күн'} label={week ? keyLabel('week', from) : longDate(date)} onPrev={() => to(addDays(week ? from : date, week ? -7 : -1))} onNext={() => to(addDays(week ? from : date, week ? 7 : 1))} />{(week ? from !== keyOf('week', today) : date !== today) && <button className="btn" onClick={() => to(today)}>{week ? 'Осы апта' : 'Бүгін'}</button>}</div>
    {week ? <WeekView key={from} from={from} /> : <DayView key={date} date={date} />}
  </>;
}
