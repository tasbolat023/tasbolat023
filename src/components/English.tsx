import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import * as store from '../lib/store';
import { useList } from '../lib/store';
import { shortDate, todayKZ, addDays } from '../lib/dates';
import { syncAll } from '../lib/link';
import { PLAN, addWeek, createPlan, removePlan, hours, nextWeek, tasksUnder, timeOf } from '../lib/english';
import type { Goal } from '../lib/types';
import { Card, Bar, DeleteButton } from './ui';
type G = Goal & { id: string };

export const mins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} сағ${m % 60 ? ' ' + (m % 60) + ' мин' : ''}` : `${m} мин`);

// жылдық бөлімде: жоспарды бір рет қосу
export function AddEnglish() {
  const goals = useList('goal');
  const [open, setOpen] = useState(false), [to, setTo] = useState('');
  if (goals.some((g) => g.plan?.startsWith(PLAN))) return null;
  const years = goals.filter((g) => g.level === 'year' && g.year === 2027 && !g.plan);
  if (!open) return <button className="btn self-start" onClick={() => setOpen(true)}><Plus size={16} />English 2027 дайын жоспары</button>;
  return (
    <Card title="English 2027 дайын жоспары">
      <p className="text-sm">4 тоқсандық және 12 айлық мақсат қосылады. Апталық тапсырмалар кейін бір аптадан қосылады.</p>
      <label className="lbl">Қай жылдық мақсаттың астына?<select id="en-year" className="input" value={to} onChange={(e) => setTo(e.target.value)}>
        <option value="">Жаңа жылдық мақсат жасау</option>{years.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select></label>
      <div className="flex gap-2"><button className="btn primary" onClick={() => createPlan(to || undefined)}>Қосу</button><button className="btn" onClick={() => setOpen(false)}>Бас тарту</button></div>
    </Card>
  );
}

// мақсат ішінде: уақыт, келесі апта, Speaking тесттері
export function EnglishPanel({ g }: { g: G }) {
  const goals = useList('goal'), tasks = useList('task');
  const [date, setDate] = useState(todayKZ()), [min, setMin] = useState(''), [note, setNote] = useState('');
  const list = tasksUnder(g.id, goals, tasks), t = timeOf(list);
  const next = g.plan?.startsWith(PLAN) && (g.level === 'year' || g.level === 'month') ? nextWeek(goals) : null;
  const canAdd = next && (g.level === 'year' || next.month.id === g.id);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!min) return;
    store.patch('goal', g.id, { tests: [...(g.tests ?? []), { id: String(Date.now()), label: date, text: `${min} мин${note.trim() ? ' · ' + note.trim() : ''}` }] });
    setMin(''); setNote('');
  };
  return (
    <>
      {(t.plan > 0 || t.spent > 0) && (
        <div className="flex flex-col gap-1 rounded-xl border border-line p-3" data-time>
          <b>Оқу уақыты</b>
          <span className="flex justify-between gap-2 text-sm"><span>Барлығы</span><span className="tabular-nums">нақты <b>{mins(t.spent)}</b> / жоспар {mins(t.plan)}</span></span>
          {t.skills.map((s) => <span key={s.name} className="flex justify-between gap-2 text-sm"><span>{s.name}</span><span className="tabular-nums">нақты <b>{mins(s.spent)}</b> / жоспар {mins(s.plan)}</span></span>)}
          {g.plan?.startsWith(PLAN) && g.level === 'year' && <><Bar pct={Math.min(100, Math.round((t.spent / (hours * 60)) * 100))} label="180 сағат" /><span className="text-xs text-mute">{mins(t.spent)} / {hours} сағат</span></>}
        </div>
      )}
      {canAdd && <button className="btn primary self-start" onClick={() => { addWeek(); syncAll(); }}><Plus size={16} />Апта қосу: {shortDate(addDays(next.end, -6)).slice(0, 5)}–{shortDate(next.end).slice(0, 5)}</button>}
      {g.plan?.startsWith(PLAN) && g.level === 'year' && (
        <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
          <b>Speaking тесттері</b>
          {[...(g.tests ?? [])].sort((a, b) => b.label.localeCompare(a.label)).map((x) => (
            <div key={x.id} className="row" data-test><span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><b>{shortDate(x.label)}</b> — {x.text}</span>
              <DeleteButton label="" onDelete={() => store.patch('goal', g.id, { tests: (g.tests ?? []).filter((y) => y.id !== x.id) })} /></div>
          ))}
          <form onSubmit={save} className="flex flex-wrap gap-2">
            <input type="date" className="input" aria-label="Тест күні" value={date} onChange={(e) => setDate(e.target.value)} />
            <input type="number" min={1} inputMode="numeric" className="input w-28" id="test-min" aria-label="Неше минут сөйледім" placeholder="минут" value={min} onChange={(e) => setMin(e.target.value)} />
            <input className="input min-w-0 flex-1" id="test-note" aria-label="Ескертпе" placeholder="Қалай өтті?" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn">Тестті сақтау</button>
          </form>
        </div>
      )}
      {g.plan?.startsWith(PLAN) && g.level === 'year' && <div className="self-start"><DeleteButton label="English жоспарын өшіру" confirm="Растау: жоспарды түгел өшіру" onDelete={removePlan} /></div>}
    </>
  );
}
