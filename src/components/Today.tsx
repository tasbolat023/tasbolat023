import React, { useState } from 'react';
import { X } from 'lucide-react';
import * as store from '../lib/store';
import { shortDate, weekday } from '../lib/dates';
import { DEFAULTS } from '../lib/types';
import { toggleCheck } from './Habits';
import { Card, useToday } from './ui';

function Add({ label, onAdd }: { label: string; onAdd: (title: string) => void }) {
  const [v, set] = useState('');
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); set(''); } }}>
      <input className="input min-w-0 flex-1" aria-label={label} placeholder={label} value={v} onChange={(e) => set(e.target.value)} />
      <button className="btn shrink-0">Қосу</button>
    </form>
  );
}

// «Бүгін» блогы. Алып тастау үшін Dashboard-тан <Today /> жолын өшіру жеткілікті.
export function Today() {
  const today = useToday();
  const all = store.useList('task'), habits = store.useList('habit'), checks = store.useList('check');
  const todays = all.filter((t) => t.due === today);
  const overdue = all.filter((t) => !t.done && t.due && t.due < today);
  const done = all.filter((t) => t.done && t.due < today).sort((a, b) => b.due.localeCompare(a.due));
  const due = habits.filter((h) => h.start <= today && h.days.includes(weekday(today)));
  const task = (t: (typeof all)[number]) => (
    <div key={t.id} className="row" data-today-task={t.title}>
      <label className="flex min-w-0 flex-1 items-center gap-2">
        <input type="checkbox" className="h-5 w-5 shrink-0" checked={t.done} onChange={() => store.patch('task', t.id, { done: !t.done })} />
        <span className={`min-w-0 break-words ${t.done ? 'text-mute line-through' : ''}`}>{t.title}</span>
      </label>
      {t.due < today && <span className={`shrink-0 text-xs ${t.done ? 'text-mute' : 'text-bad'}`}>{shortDate(t.due)}</span>}
      <button type="button" className="icon-btn shrink-0" aria-label="Өшіру" onClick={() => store.remove(t.id)}><X size={14} /></button>
    </div>
  );
  return (
    <Card title="Бүгін">
      <b className="text-sm">3 басты іс</b>
      {todays.map(task)}
      {todays.length < 3 && <Add label="Бүгінгі іс" onAdd={(title) => store.put('task', store.newId('task'), { ...DEFAULTS.task, title, due: today })} />}
      {overdue.length > 0 && <><b className="text-sm text-bad">Кешіккен</b>{overdue.map(task)}</>}
      {done.length > 0 && (
        <details data-done>
          <summary className="cursor-pointer py-1 text-sm font-semibold">Істелгендер ({done.length})</summary>
          {done.map(task)}
        </details>
      )}
      <b className="text-sm">Әдеттер</b>
      {due.map((h) => (
        <label key={h.id} className="row" data-today-habit={h.title}>
          <input type="checkbox" className="h-5 w-5 shrink-0" checked={checks.some((c) => c.habitId === h.id && c.date === today)} onChange={() => toggleCheck(h.id, today)} />
          <span className="min-w-0 break-words">{h.title}</span>
        </label>
      ))}
      <Add label="Жаңа күнделікті әдет" onAdd={(title) => store.put('habit', store.newId('habit'), { ...DEFAULTS.habit, title, start: today })} />
    </Card>
  );
}
