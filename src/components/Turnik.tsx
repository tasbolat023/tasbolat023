import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useList } from '../lib/store';
import { shortDate, todayKZ, addDays } from '../lib/dates';
import { sunday } from '../lib/goals';
import { syncAll } from '../lib/link';
import { FROM_HABIT, withHabits, addWeek, advice, best, createPlan, isTurnik, nextWeek, removePlan, removeWorkout, reps, saveWorkout, total } from '../lib/pullup';
import type { Goal } from '../lib/types';
import { Card, DeleteButton } from './ui';
type G = Goal & { id: string };

export function AddTurnik() {
  const goals = useList('goal');
  const [open, setOpen] = useState(false), [to, setTo] = useState('');
  if (goals.some(isTurnik)) return null;
  const years = goals.filter((g) => g.level === 'year' && g.year === 2027 && !g.plan);
  if (!open) return <button className="btn self-start" onClick={() => setOpen(true)}><Plus size={16} />Турник 2027 дайын жоспары</button>;
  return (
    <Card title="Турник 2027 дайын жоспары">
      <p className="text-sm">4 тоқсандық және 12 айлық мақсат қосылады. Апта (2 жаттығу күні) кейін бір-бірден қосылады.</p>
      <label className="lbl">Қай жылдық мақсаттың астына?<select id="tu-year" className="input" value={to} onChange={(e) => setTo(e.target.value)}>
        <option value="">Жаңа жылдық мақсат жасау</option>{years.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select></label>
      <div className="flex gap-2"><button className="btn primary" onClick={() => createPlan(to || undefined)}>Қосу</button><button className="btn" onClick={() => setOpen(false)}>Бас тарту</button></div>
    </Card>
  );
}

export function TurnikPanel({ g }: { g: G }) {
  const goals = useList('goal'), manual = useList('workout'), tracks = useList('track'), marks = useList('mark'), all = withHabits(manual, tracks, marks);
  const today = todayKZ();
  const [date, setDate] = useState(today), [band, setBand] = useState(false), [help, setHelp] = useState('');
  const [sets, setSets] = useState(''), [note, setNote] = useState(''), [test, setTest] = useState(false), [more, setMore] = useState(false);
  if (!isTurnik(g)) return null;
  const list = [...all].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const dates = [...new Set(list.map((w) => w.date))], week = dates.filter((x) => sunday(x) === sunday(today)).length;
  const next = g.level === 'year' || g.level === 'month' ? nextWeek(goals) : null;
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reps({ sets }).length || !date) return;
    saveWorkout({ date, band, help: band ? help.trim() : '', sets: reps({ sets }).join(', '), note: note.trim(), test });
    setSets(''); setNote(''); setTest(false);
  };
  const stat = (label: string, value: string | number) => <span className="flex justify-between gap-2 text-sm"><span>{label}</span><b className="tabular-nums">{value}</b></span>;
  return (
    <>
      <div className="flex flex-col gap-1 rounded-xl border border-line p-3" data-turnik>
        <b>Турник көрсеткіштері</b>
        {stat('Ең жоғары таза тартылу', best(list, false))}
        {stat('Резинкамен ең жоғары', best(list, true))}
        {stat('Жалпы жаттығу', dates.length)}
        {stat('Осы аптада', `${week} / 2`)}
      </div>
      {next && (g.level === 'year' || next.month.id === g.id) && <button className="btn primary self-start" onClick={() => { addWeek(); syncAll(); }}><Plus size={16} />Апта қосу: {shortDate(addDays(next.end, -6)).slice(0, 5)}–{shortDate(next.end).slice(0, 5)}</button>}
      <form onSubmit={save} className="flex flex-col gap-2 rounded-xl border border-line p-3">
        <b>Жаттығуды тіркеу</b>
        <p className="text-sm text-mute">«Турник» әдетіне подходпен жазсаңыз, осында өзі шығады. Бұл жерде тек тест не басқа жаттығуды жазыңыз.</p>
        <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm" data-advice><b>Ұсыныс: </b>{advice(all)}</p>
        <label className="lbl">Күні<input type="date" className="input" id="wo-date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="lbl">Түрі<select className="input" id="wo-band" value={band ? '1' : ''} onChange={(e) => setBand(!!e.target.value)}><option value="">Резинкасыз</option><option value="1">Резинкамен</option></select></label>
        {band && <label className="lbl">Резинка түрі / көмек деңгейі<input className="input" id="wo-help" value={help} onChange={(e) => setHelp(e.target.value)} placeholder="қызыл, қалың…" /></label>}
        <label className="lbl">Әр сеттегі қайталау<input className="input" id="wo-sets" inputMode="decimal" value={sets} onChange={(e) => setSets(e.target.value)} placeholder="мысалы: 5 4 3" /></label>
        {reps({ sets }).length > 0 && <span className="text-sm text-mute">{reps({ sets }).length} сет, барлығы {total({ sets })} рет</span>}
        <label className="lbl">Техника туралы ескертпе<input className="input" id="wo-note" value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={test} onChange={(e) => setTest(e.target.checked)} />Бұл максимум тесті</label>
        <button className="btn primary self-start">Жаттығуды сақтау</button>
      </form>
      {list.length > 0 && <div className="flex flex-col gap-1 rounded-xl border border-line p-3">
        <b>Жаттығу тарихы</b>
        {(more ? list : list.slice(0, 5)).map((w) => (
          <div key={w.id} className="row" data-workout><span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]"><b>{shortDate(w.date)}</b> · {w.band ? `резинкамен${w.help ? ' (' + w.help + ')' : ''}` : 'таза'} · {w.sets} = {total(w)} рет{w.test ? ' · тест' : ''}{w.note && <span className="block text-mute">{w.note}</span>}</span>
            {w.id.startsWith(FROM_HABIT) ? <span className="shrink-0 text-xs text-mute">әдеттен</span> : <DeleteButton label="" onDelete={() => removeWorkout(w.id)} />}</div>
        ))}
        {list.length > 5 && <button className="btn self-start" onClick={() => setMore(!more)}>{more ? 'Жию' : `Барлығы (${list.length})`}</button>}
      </div>}
      {g.level === 'year' && <div className="self-start"><DeleteButton label="Турник жоспарын өшіру" confirm="Растау: жоспарды өшіру" onDelete={removePlan} /></div>}
    </>
  );
}
