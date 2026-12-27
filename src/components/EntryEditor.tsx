import React, { useState } from 'react';
import { Check, Target, Plus } from 'lucide-react';
import { useDraft } from '../lib/useDraft';
import { ENTRY_FIELDS, OLD_ENTRY_FIELDS, ENTRY_TYPES, type Entry } from '../lib/types';
import { WEEKDAYS, weekday, addDays, longDate } from '../lib/dates';
import { useRec, useList, newId } from '../lib/store';
import { Drawer, Field, DeleteButton } from './ui';
import { DayHabits } from './Habits';

export const entryEmpty = (e: Entry) => !e.text.trim() && !Object.values(e.fields).some((v) => v.trim());
const preview = (e: Entry) => e.text || Object.values(e.fields).find((v) => v.trim()) || '';

// Күннің жеке парағы. Күнтізбе мен архив бір ғана жазбаны өзгертеді.
export function EntryDrawer({ date, entryId, onClose, onDate, go }: { date: string; entryId?: string; onClose: () => void; onDate?: (d: string) => void; go: (p: string) => void }) {
  return (
    <Drawer title={longDate(date)} sub={WEEKDAYS[weekday(date)]} onClose={onClose}>
      <Day key={date + (entryId ?? '')} date={date} entryId={entryId} onDate={onDate} go={go} />
    </Drawer>
  );
}
function Day({ date, entryId, onDate, go }: { date: string; entryId?: string; onDate?: (d: string) => void; go: (p: string) => void }) {
  const session = useRec<'session'>('session:' + date);
  const entries = useList('entry').filter((e) => e.date === date).sort((a, b) => a.id.localeCompare(b.id));
  const [open, setOpen] = useState<string>(() => entryId ?? entries[0]?.id ?? newId('entry'));
  return (
    <>
      <button className="btn w-full justify-center" onClick={() => go('kaizen/' + date)}>
        <Target size={16} />Kaizen Session · {session ? (session.status === 'done' ? 'Аяқталған' : 'Процесте') : 'Басталмаған'}
      </button>
      {onDate && (
        <div className="flex justify-between gap-2">
          <button className="btn" onClick={() => onDate(addDays(date, -1))}>← Алдыңғы күн</button>
          <button className="btn" onClick={() => onDate(addDays(date, 1))}>Келесі күн →</button>
        </div>
      )}
      <DayHabits date={date} />
      {entries.filter((e) => e.id !== open).map((e) => (
        <button key={e.id} className="row bg-soft" data-day-entry onClick={() => setOpen(e.id)}>
          <span className="chip !bg-card">{e.type}</span><span className="min-w-0 truncate text-sm">{preview(e)}</span>
        </button>
      ))}
      <EntryForm key={open} id={open} date={date} onDeleted={() => setOpen(entries.find((e) => e.id !== open)?.id ?? newId('entry'))} />
      {entries.some((e) => e.id === open) && <button className="btn self-start" onClick={() => setOpen(newId('entry'))}><Plus size={16} />Тағы жазба қосу</button>}
    </>
  );
}
function EntryForm({ id, date, onDeleted }: { id: string; date: string; onDeleted: () => void }) {
  const { value, update, flush, discard, exists, saved } = useDraft('entry', id, { date }, entryEmpty);
  const [all, setAll] = useState(() => Object.values(value.fields).some((v) => v.trim()));
  const [clicked, setClicked] = useState(false);
  const fields = [...ENTRY_FIELDS, ...OLD_ENTRY_FIELDS.filter(([k]) => value.fields[k])];
  return (
    <>
      <label className="lbl">Жазба түрі<select id="entry-type" className="input" value={value.type} onChange={(e) => update({ type: e.target.value })}>{ENTRY_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
      <Field id="entry-text" label="Еркін заметка" rows={5} strong value={value.text} onChange={(text) => { setClicked(false); update({ text }); }} />
      <button className="self-start text-sm font-semibold text-accent" onClick={() => setAll(!all)} aria-expanded={all}>{all ? 'Сұрақтарды жасыру' : 'Сұрақтар бойынша жазу (міндетті емес)'}</button>
      {all && fields.map(([k, label]) => <Field key={k} id={'entry-' + k} label={label} value={value.fields[k] ?? ''} onChange={(v) => { setClicked(false); update((d) => ({ fields: { ...d.fields, [k]: v } })); }} />)}
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn primary" onClick={() => { flush(); setClicked(true); }}><Check size={16} />Сақтау</button>
        {exists && <DeleteButton onDelete={() => { discard(); onDeleted(); }} />}
        <span className="muted" role="status">{clicked || saved ? 'Сақталды' : 'Автоматты сақталады'}</span>
      </div>
    </>
  );
}
