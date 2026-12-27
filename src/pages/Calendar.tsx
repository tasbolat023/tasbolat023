import React, { useState } from 'react';
import { useList } from '../lib/store';
import { MONTHS, parse, iso, addMonths, isDate, yearStats, daysInYear } from '../lib/dates';
import { HabitStats } from '../components/Habits';
import { Card, Bar, Stat, Pct } from '../components/ui';
import { Head, Stepper, Tabs, useToday } from '../components/ui';
import { Month, Months } from '../components/Calendar';
import { EntryDrawer } from '../components/EntryEditor';

export default function CalendarPage({ arg, go }: { arg?: string; go: (p: string) => void }) {
  const today = useToday();
  const start = isDate(arg) ? arg : today < '2027-01-01' ? '2027-01-01' : today;
  const [cur, setCur] = useState(start);
  const [view, setView] = useState<'month' | 'year'>('month');
  const entries = useList('entry'), sessions = useList('session');
  const has = new Set(entries.map((e) => e.date)), kz = new Set(sessions.map((s) => s.date));
  const sel = isDate(arg) ? arg : null;
  const { y, m } = parse(cur);
  const mark = (d: string) => ({ cls: `${d === today ? 'today' : ''} ${d === sel ? 'selected' : ''}`, dot: has.has(d), dot2: kz.has(d), label: [has.has(d) && 'жазба бар', kz.has(d) && 'Kaizen бар'].filter(Boolean).join(', ') });
  const open = (d: string) => go('calendar/' + d);
  return (
    <>
      <Head title={y === 2027 ? '2027 күнтізбесі' : 'Жалпы күнтізбе'} sub={`${[...has].filter((d) => d.startsWith(String(y))).length} күнде жазба бар · көк нүкте: жазба, жасыл: Kaizen`} />
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={view} onChange={setView} items={[['month', 'Ай'], ['year', 'Жыл']]} />
        {view === 'month'
          ? <Stepper name="ай" label={`${MONTHS[m - 1]} ${y}`} onPrev={() => setCur(addMonths(iso(y, m, 1), -1))} onNext={() => setCur(addMonths(iso(y, m, 1), 1))} />
          : <Stepper name="жыл" label={y} onPrev={() => setCur(iso(y - 1, 1, 1))} onNext={() => setCur(iso(y + 1, 1, 1))} />}
        <button className="btn" onClick={() => { setCur(today); setView('month'); }}>Бүгін</button>
        <button className="btn" onClick={() => { setCur('2027-01-01'); setView('year'); }}>2027 жыл</button>
        <button className="btn" onClick={() => go('archive')}>Жалпы заметки</button>
        <button className="btn primary" onClick={() => open(today)}>Бүгінді жазу</button>
      </div>
      {view === 'year' && (() => {
        const t = today.startsWith(String(y)) ? yearStats(today) : { passed: y < parse(today).y ? daysInYear(y) : 0, left: y < parse(today).y ? 0 : daysInYear(y), pct: y < parse(today).y ? 100 : 0 };
        return (
          <Card>
            <div className="grid grid-cols-2 gap-2"><Stat good label="Өткен күндер" value={t.passed} /><Stat label="Қалған күндер" value={t.left} /></div>
            <Bar pct={t.pct} label="Жылдық прогресс" /><Pct pct={t.pct} />
          </Card>);
      })()}
      {view === 'year' && <HabitStats manage anchor={today.startsWith(String(y)) ? today : `${y}-01-01`} />}
      {view === 'year' ? <Months year={y} onSelect={open} mark={mark} /> : <div className="max-w-xl"><Month big year={y} month={m} onSelect={open} mark={mark} /></div>}
      {sel && <EntryDrawer date={sel} go={go} onDate={(d) => { setCur(d); open(d); }} onClose={() => go('calendar')} />}
    </>
  );
}
