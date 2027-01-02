// Тордағы бір шаршының (апта, ай не жыл) толық ақпараты. Бәрі туған күннен есептеледі.
import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { WEEKDAYS, diffDays, fmtPct, longDate, parse, shortDate, weekday, addDays, ymd } from '../lib/dates';
import { Drawer, Stat } from '../components/ui';
import { PEOPLE, ageAt, birthday, okBirth, stats, type Design, type Who } from './model';
import { EventForm, EventList, useProf, type Ev } from './parts';
import { WeekInfo } from './Week';

const num = (n: number) => n.toLocaleString('ru-RU');
const SHORT = WEEKDAYS.map((w) => w.slice(0, 3));
export function CellCard({ title, who, birth, span, from, to, today, design, events, onMove, onDay, onCalendar, onClose }: { title: string; who: Who; birth: string; span: number; from: string; to: string; today: string; design: Design; events: Ev[]; onMove: (n: number) => void; onDay: (d: string) => void; onCalendar: () => void; onClose: () => void }) {
  const [adding, setAdding] = useState(false), me = useProf('me'), dad = useProf('dad'), mom = useProf('mom'), all = { me, dad, mom };
  const s = stats(birth, span, from), n = diffDays(from, to) + 1, y0 = birthday(birth, s.age), y1 = birthday(birth, s.age + 1), yearDays = diffDays(y0, y1), inYear = diffDays(y0, from), a = parse(from).y, b = parse(to).y;
  const state = to < today ? 'past' : from > today ? 'left' : 'now', here = events.filter((e) => e.date >= from && e.date <= to), full = birthday(birth, s.age) === from;
  const away = state === 'past' ? `${num(diffDays(to, today))} күн бұрын` : `${num(diffDays(today, from))} күннен кейін`, awayText = state === 'past' ? ymd(to, today) : ymd(today, from);
  const others = PEOPLE.filter(([w]) => w !== who && okBirth(all[w].birth, today)).map(([w, l]) => [w === 'me' ? 'Мен' : l, all[w].birth] as const);
  const days = design === 'years' ? [] : Array.from({ length: n }, (_, i) => addDays(from, i));
  return (
    <Drawer title={title} sub={`${longDate(from)} – ${longDate(to)}`} onClose={onClose}>
      <div className="flex justify-between"><button className="btn" onClick={() => onMove(-1)}><ChevronLeft size={16} />Алдыңғы</button><button className="btn" onClick={() => onMove(1)}>Келесі<ChevronRight size={16} /></button></div>
      {who === 'me' && design === 'weeks' && <WeekInfo from={from} to={to} today={today} />}
      <div className="flex flex-col gap-2" data-cell-info>
        <p className="banner">{state === 'now' ? 'Қазір осы уақыттасыз' : state === 'past' ? `Өтіп кеткен уақыт: ${away} аяқталды` : `Алдағы уақыт: ${away} басталады`}{state !== 'now' && ` (${awayText})`}</p>
        {full && <p className="text-sm font-semibold">{from === birth ? 'Дүниеге келген күннен басталады' : `Басында ${s.age} жасқа толады`}</p>}
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2"><Stat label={`Басындағы жасы, ${shortDate(from)}`} value={s.text} good /></div>
          {n > 1 && <div className="col-span-2"><Stat label={`Соңындағы жасы, ${shortDate(to)}`} value={ymd(birth, to)} /></div>}
          <Stat label="Қай жыл" value={a === b ? a : `${a}–${b}`} /><Stat label="Мұнда неше күн" value={`${n} күн`} />
          <div className="col-span-2"><Stat label="Өмірінің нешінші күндері" value={n > 1 ? `${num(s.lived + 1)} – ${num(s.lived + n)}` : num(s.lived + 1)} /></div>
          <Stat label="Осыған дейін өмір сүргені" value={`${num(s.lived)} күн`} /><Stat label="Аптамен санағанда" value={`${num(Math.floor(s.lived / 7))} апта`} />
          <Stat label={`${span} жасқа дейін (болжам)`} value={from > s.end ? 'асып кетті' : `${num(s.left)} күн`} /><Stat label="Болжамнан өткені" value={fmtPct(s.pct)} />
        </div>
      </div>
      <div className="flex flex-col gap-1 rounded-xl bg-soft p-3 text-sm" data-age-year><b>{s.age} жас жылы</b><p>{shortDate(y0)} – {shortDate(addDays(y1, -1))}, барлығы {yearDays} күн.</p>{design !== 'years' && <p>Осы жылдан {inYear} күн өткен, {s.age + 1} жасқа дейін {yearDays - inYear} күн.</p>}</div>
      {others.length > 0 && <div className="flex flex-col gap-1 rounded-xl bg-soft p-3 text-sm" data-others><b>{shortDate(from)} күні басқалар неше жаста</b>{others.map(([l, d]) => <p key={l}>{l}: {from < d ? 'әлі туылмаған' : `${ageAt(d, from)} жас`}</p>)}</div>}
      {days.length > 0 && <><b className="text-sm">Күндері ({n})</b><div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7" data-cell-days>{days.map((d) => <button key={d} className={`flex min-h-[52px] flex-col items-center justify-center rounded-xl text-sm ${d === today ? 'bg-accent text-white' : 'bg-soft'}`} aria-label={longDate(d)} onClick={() => onDay(d)}><b className="tabular-nums">{shortDate(d).slice(0, 5)}</b><span className={`text-xs ${d === today ? '' : 'text-mute'}`}>{SHORT[weekday(d)]}{events.some((e) => e.date === d) ? ' •' : ''}</span></button>)}</div><p className="muted">Күнді бассаңыз, сол күннің өзі ашылады.</p></>}
      <b className="text-sm">Маңызды оқиғалар ({here.length})</b><EventList items={here} onOpen={onDay} />
      {adding ? <EventForm key={from} who={who} date={from} onDone={() => setAdding(false)} /> : <button className="btn self-start" onClick={() => setAdding(true)}>Осы уақытқа оқиға қосу</button>}
      <button className="btn self-start" onClick={onCalendar}>Күнтізбеден көру</button>
    </Drawer>
  );
}
