import React, { useState } from 'react';
import { Plus, Pencil } from 'lucide-react';
import * as store from '../lib/store';
import { WD, periodRange, shortDate, weekday } from '../lib/dates';
import { habitStats } from '../lib/stats';
import { DEFAULTS, type Habit } from '../lib/types';
import { Card, Empty, DeleteButton, useToday } from './ui';

export const toggleCheck = (habitId: string, date: string) => {
  const id = `check:${habitId.slice(6)}:${date}`;
  if (store.get(id)) store.remove(id); else store.put('check', id, { habitId, date });
};
// Күн парағындағы белгілеу
export function DayHabits({ date }: { date: string }) {
  const habits = store.useList('habit'), checks = store.useList('check');
  const today = useToday();
  const list = habits.filter((h) => h.start <= date);
  if (!list.length) return null;
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-line p-2">
      <b className="px-2 text-sm">Қайталанатын әрекеттер</b>
      {list.map((h) => (
        <label key={h.id} className="row">
          <input type="checkbox" className="h-5 w-5" disabled={date > today} checked={checks.some((c) => c.habitId === h.id && c.date === date)} onChange={() => toggleCheck(h.id, date)} />
          <span className="min-w-0 flex-1 truncate">{h.title}</span>
          {!h.days.includes(weekday(date)) && <span className="text-xs text-mute">жоспардан тыс</span>}
        </label>
      ))}
    </div>
  );
}
function HabitForm({ id, initial, onDone }: { id?: string; initial: Habit; onDone: () => void }) {
  const [h, set] = useState(initial);
  return (
    <form className="flex flex-col gap-2 rounded-xl border border-line p-3" onSubmit={(e) => { e.preventDefault(); if (h.title.trim() && h.days.length && h.start) { store.put('habit', id ?? store.newId('habit'), { ...h, title: h.title.trim() }); onDone(); } }}>
      <label className="lbl">Атауы<input id="h-title" className="input" required value={h.title} onChange={(e) => set({ ...h, title: e.target.value })} placeholder="Бассейнге бару" /></label>
      <fieldset><legend className="text-sm text-mute">Жоспарланған күндер</legend>
        <div className="flex flex-wrap gap-1">{WD.map((n, i) => <button type="button" key={n} aria-pressed={h.days.includes(i)} className={`btn ${h.days.includes(i) ? '!bg-accent !text-white' : ''}`} onClick={() => set({ ...h, days: h.days.includes(i) ? h.days.filter((d) => d !== i) : [...h.days, i].sort() })}>{n}</button>)}</div>
      </fieldset>
      <label className="lbl">Қай күннен бастап<input id="h-start" type="date" className="input" value={h.start} onChange={(e) => set({ ...h, start: e.target.value })} /></label>
      <div className="flex flex-wrap gap-2"><button className="btn primary">Сақтау</button><button type="button" className="btn" onClick={onDone}>Бас тарту</button>
        {id && <DeleteButton onDelete={() => { store.remove(id); onDone(); }} />}</div>
    </form>
  );
}
export function HabitStats({ anchor, manage }: { anchor?: string; manage?: boolean }) {
  const habits = store.useList('habit'), checks = store.useList('check');
  const today = useToday();
  const [edit, setEdit] = useState<string | null>(null);
  const at = anchor ?? today;
  const periods = [['week', 'Апта'], ['month', 'Ай'], ['year', 'Жыл']] as const;
  return (
    <Card title="Қайталанатын әрекеттер" action={manage && <button className="btn" onClick={() => setEdit('new')}><Plus size={15} />Қосу</button>}>
      {edit === 'new' && <HabitForm initial={{ ...DEFAULTS.habit, start: today }} onDone={() => setEdit(null)} />}
      {!habits.length && edit !== 'new' && <Empty>Әрекет жоқ. {manage ? '«Қосу» арқылы жасаңыз.' : 'Жылдық күнтізбеде қосыңыз.'}</Empty>}
      {habits.map((h) => edit === h.id ? <HabitForm key={h.id} id={h.id} initial={h} onDone={() => setEdit(null)} /> : (
        <div key={h.id} className="rounded-xl bg-soft p-3" data-habit={h.title}>
          <div className="flex items-center justify-between gap-2"><b className="min-w-0 truncate">{h.title}</b>{manage && <button className="icon-btn" aria-label="Өзгерту" onClick={() => setEdit(h.id)}><Pencil size={14} /></button>}</div>
          <div className="text-xs text-mute">{h.days.length === 7 ? 'Күн сайын' : h.days.map((d) => WD[d]).join(', ')} · {shortDate(h.start)} бастап</div>
          <div className="mt-1 grid grid-cols-3 gap-2 text-sm">
            {periods.map(([p, l]) => { const [a, b] = periodRange(p, at); const s = habitStats(h, checks, a, b, today); return (
              <div key={p}><span className="text-mute">{l}: </span><b className="tabular-nums">{s.pct === null ? '—' : s.pct + '%'}</b><span className="block text-xs text-mute tabular-nums">{s.ok}/{s.planned}</span></div>); })}
          </div>
        </div>
      ))}
      {habits.length > 0 && <p className="muted">Пайыз басталған күннен бүгінге дейінгі жоспарланған күндерден есептеледі. Белгіленбеген күн орындалмаған болып саналады.</p>}
    </Card>
  );
}
