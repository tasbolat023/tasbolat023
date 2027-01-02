// Жұмыстың басты беті: бүгін не істеу керек және жағдай қалай
import React, { useState } from 'react';
import { Card, Empty, Head, Bar, Tabs } from '../components/ui';
import { WEEKDAYS, longDate, weekday } from '../lib/dates';
import { periodOf } from '../lib/period';
import { DAY, byTime, calStats, dayInfo, forToday, inPeriod, isOpen, isOver, metrics, periodFor, type Level } from './model';
import { Dot, Num, Row, pc, useCtx } from './parts';

const hm = (m: number) => `${Math.floor(m / 60)} сағ${m % 60 ? ` ${m % 60} мин` : ''}`;
export default function Home() {
  const c = useCtx(), { today, tasks, goalMap, set, days, go, add } = c, [span, setSpan] = useState<'day' | Level>('day');
  const info = dayInfo(today, set, days), list = tasks.filter((t) => t.col !== 'cancel' && !t.archived && forToday(t, today) && !isOver(t, today)).sort((a, b) => Number(!isOpen(a)) - Number(!isOpen(b)) || Number(b.main === today) - Number(a.main === today) || byTime(a, b));
  const late = tasks.filter((t) => isOver(t, today)).sort((a, b) => a.due.localeCompare(b.due)), week = periodFor('week', today), wm = metrics(inPeriod(tasks, goalMap, week.from, week.to), today);
  const p = span === 'day' ? periodOf('c', today) : periodFor(span, today), m = metrics(inPeriod(tasks, goalMap, p.from, p.to), today), month = periodFor('month', today), cal = calStats(month.from, month.to, today, set, days);
  const todo = list.filter(isOpen).length, inbox = tasks.filter((t) => t.col === 'inbox' && !t.archived).length;
  return <>
    <Head title={longDate(today)} sub={<span className="flex flex-wrap items-center gap-x-2">{WEEKDAYS[weekday(today)]}{info.status ? <><Dot color={DAY[info.status][1]} /><b data-day-status>{DAY[info.status][0]}</b>{info.title && <span>{info.title}</span>}{info.from && <span>{info.from}–{info.to}</span>}</> : <button className="font-semibold text-accent" onClick={() => go('setup')}>Жұмыс кестесін баптау →</button>}</span>} />
    <div className="card !p-3"><div className="grid grid-cols-3 gap-2"><Num label="Бүгін қалды" value={todo} /><Num label="Мерзімі өткен" value={late.length} tone={late.length ? 'bad' : undefined} /><Num label="Апта прогресі" value={pc(wm.pct)} tone={wm.pct !== null ? 'ok' : undefined} sub={wm.total ? `${wm.done} / ${wm.total}` : undefined} /></div></div>
    {late.length > 0 && <Card title={<span className="text-bad">Мерзімі өтіп кеткен</span>}><div className="flex flex-col">{late.slice(0, 5).map((t) => <Row key={t.id} t={t} />)}</div>{late.length > 5 && <button className="btn self-start" onClick={() => go('tasks/list/over')}>Бәрін көру ({late.length})</button>}</Card>}
    <Card title="Бүгінгі тапсырмалар" action={<button className="text-sm font-semibold text-accent" onClick={() => go('plan')}>Күндік жоспар →</button>}>
      {list.length ? <div className="flex flex-col">{list.map((t) => <Row key={t.id} t={t} date={t.due !== today && t.start !== today} />)}</div> : <Empty>Бүгінге тапсырма жоқ.</Empty>}
      <button className="btn self-start" onClick={() => add({ due: today })}>+ Бүгінге қосу</button>
      {inbox > 0 && <button className="muted self-start text-left" onClick={() => go('tasks')}>📥 Кірісте күні қойылмаған {inbox} тапсырма бар →</button>}
    </Card>
    <Card title="Жағдай">
      <Tabs value={span} onChange={setSpan} items={[['day', 'Бүгін'], ['week', 'Апта'], ['month', 'Ай'], ['quarter', 'Тоқсан'], ['year', 'Жыл']]} />
      {m.total || m.cancel ? <><div className="flex items-baseline justify-between gap-2"><b className="text-3xl tabular-nums" data-pct>{pc(m.pct)}</b><span className="muted">{m.done} / {m.total} орындалды</span></div><Bar pct={m.pct ?? 0} label="Орындалу" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" data-metrics><Num label="Барлығы" value={m.total} /><Num label="Аяқталды" value={m.done} /><Num label="Орындалуда" value={m.doing} /><Num label="Кейінге қалды" value={m.moved} /><Num label="Мерзімі өтті" value={m.over} tone={m.over ? 'bad' : undefined} /></div></> : <Empty>Бұл кезеңге мерзімі қойылған тапсырма жоқ.</Empty>}
    </Card>
    {cal.work > 0 && <button className="card !flex-row items-center justify-between gap-3 text-left" onClick={() => go('calendar')}><span>Осы айда <b>{cal.work}</b> жұмыс күні: {cal.passedWork} өтті, {cal.leftWork} қалды{info.mins > 0 && <span className="block text-sm text-mute">Бүгінгі жұмыс уақыты: {hm(info.mins)}</span>}</span><span className="text-accent">→</span></button>}
  </>;
}
