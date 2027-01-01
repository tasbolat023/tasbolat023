import React, { useEffect, useState } from 'react';
import { Copy, GripVertical, MessageSquare, Plus, Trash2 } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type Task } from '../lib/types';
import { shortDate } from '../lib/dates';
import { useDrag } from '../trello/useDrag';
import { PrioritySelect, rank } from './Priority';

// «Бүгін» тізімі: осы жерде жазу, астына комментарий, жеке не бәрін бірге көшіру
export function TodayList({ today }: { today: string }) {
  const tasks = store.useList('task'), goals = store.useList('goal');
  const [text, setText] = useState(''), [open, setOpen] = useState(''), [msg, setMsg] = useState(''), [armed, arm] = useState('');
  useEffect(() => { if (!armed) return; const x = setTimeout(() => arm(''), 3000); return () => clearTimeout(x); }, [armed]);
  // ашық (бүгін не мерзімі өткен) + бүгін белгіленгендер (мерзімі өткені де «Орындалдыға» түседі)
  const list = tasks.filter((t) => (t.done ? t.due === today || t.doneAt === today : !!t.due && t.due <= today)).sort((a, b) => Number(a.done) - Number(b.done) || (a.order || 1e9) - (b.order || 1e9) || rank(a.priority) - rank(b.priority) || a.due.localeCompare(b.due));
  const waiting = list.filter((t) => !t.done);
  const reorder = (ids: string[], patch: Record<string, Partial<Task>> = {}) => ids.forEach((id, i) => { const t = tasks.find((x) => x.id === id)!; if (t.order !== i + 1 || patch[id]) store.patch('task', id, { ...patch[id], order: i + 1 }); });
  const { root, drag } = useDrag((d) => { const ids = waiting.map((t) => t.id).filter((id) => id !== d.id); ids.splice(d.index, 0, d.id); reorder(ids); });
  // «шұғыл және маңызды» деп белгіленгені бірден ең үстіне шығады; кейін қолмен жылжытуға болады
  const mark = (id: string, priority: string) => (priority === 'do' ? reorder([id, ...waiting.map((t) => t.id).filter((x) => x !== id)], { [id]: { priority } }) : store.patch('task', id, { priority }));
  const held = drag && waiting.find((t) => t.id === drag.id);
  const line = (t: Task) => t.title + (t.done ? ' ✅' : '') + (t.note?.trim() ? '\n   ' + t.note.trim().replace(/\n/g, '\n   ') : '');
  const copy = async (s: string) => { try { await navigator.clipboard.writeText(s); setMsg('Көшірілді.'); } catch { setMsg('Көшіру мүмкін болмады.'); } };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    // әр жол — бөлек пункт
    text.split('\n').map((x) => x.trim()).filter(Boolean).forEach((title) => store.put('task', store.newId('task'), { ...DEFAULTS.task, title, due: today }));
    setText(''); setMsg('');
  };
  return (
    <div ref={root} data-vertical="" className="flex flex-col gap-3">
      <form className="flex items-end gap-2" onSubmit={add}>
        <textarea id="today-new" aria-label="Жаңа пункт" className="input grow-area min-w-0 flex-1" rows={1} placeholder="Бүгін не істеймін?" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn primary shrink-0" disabled={!text.trim()}><Plus size={16} />Қосу</button>
      </form>
      {([['', list.filter((t) => !t.done)], ['Орындалды', list.filter((t) => t.done)]] as const).map(([head, part]) => part.length > 0 && (
        <React.Fragment key={head || 'open'}>
          {head && <b className="text-sm text-mute" data-done-head>{head} ({part.length})</b>}
          <div data-col={head ? undefined : 'today'}><div data-cards className="flex flex-col gap-3">
          {part.map((t, n) => {
        const goal = goals.find((g) => g.id === t.goalId), show = open === t.id;
        const rest = part.filter((x) => x.id !== drag?.id), gap = <div className="rounded-xl border-2 border-dashed border-accent bg-accent-soft" style={{ height: drag?.h }} />;
        return (
          <React.Fragment key={t.id}>
          {!head && drag && rest[drag.index]?.id === t.id && gap}
          <div className={`flex flex-col gap-1 rounded-xl bg-soft p-2 ${t.done ? '' : 'cursor-grab select-none'} ${!t.done && t.priority === 'do' ? 'ring-1 ring-bad' : ''} ${drag?.id === t.id ? 'hidden' : ''}`} data-today={t.title} {...(!t.done && { 'data-card': t.id, 'data-drag': 'card:' + t.id })}>
            <div className="flex items-start gap-2">
              {!t.done && <GripVertical size={18} className="mt-1 shrink-0 text-mute" aria-hidden />}
              <input type="checkbox" aria-label={t.title} className="mt-1 h-5 w-5 shrink-0" checked={t.done} onChange={(e) => store.patch('task', t.id, { done: e.target.checked, auto: '' })} />
              <span className="min-w-0 flex-1 break-words">
                <span className={t.done ? 'text-mute line-through' : ''}>{t.title}</span>
                {goal && <span className="block truncate text-xs text-mute">↑ {goal.title}</span>}
                {t.due && t.due < today && <span className="block text-xs text-bad">{shortDate(t.due)}</span>}
              </span>
              <button type="button" className="btn shrink-0 !px-2" aria-label="Комментарий" aria-expanded={show} onClick={() => setOpen(show ? '' : t.id)}><MessageSquare size={16} /></button>
              <button type="button" className="btn shrink-0 !px-2" aria-label="Пунктты көшіру" onClick={() => void copy(line(t))}><Copy size={16} /></button>
              <button type="button" className={'btn danger shrink-0 !px-2' + (armed === t.id ? ' !bg-bad !text-white' : '')} aria-label={armed === t.id ? 'Растау: пунктты жою' : 'Пунктты жою'} onClick={() => (armed === t.id ? store.remove(t.id) : arm(t.id))}><Trash2 size={16} /></button>
            </div>
            {!t.done && <div className="pl-14"><PrioritySelect value={t.priority} label={t.title} onChange={(v) => mark(t.id, v)} /></div>}
            {armed === t.id && <p className="text-xs text-bad">Өшіру үшін тағы бір рет басыңыз.</p>}
            {show ? (
                <textarea aria-label="Комментарий мәтіні" autoFocus className="input grow-area" rows={2} placeholder="Комментарий" value={t.note ?? ''} onChange={(e) => store.patch('task', t.id, { note: e.target.value })} />
            ) : t.note?.trim() && <p className="whitespace-pre-wrap break-words pl-7 text-sm text-mute">{t.note}</p>}
          </div>
          {!head && drag && !rest[drag.index] && n === part.length - 1 && gap}
          </React.Fragment>
        );
          })}
          </div></div>
        </React.Fragment>
      ))}
      {list.length > 0 && <button type="button" className="btn self-start" onClick={() => void copy(`Бүгін — ${shortDate(today)}\n` + list.map((t, i) => `${i + 1}. ${line(t)}`).join('\n'))}><Copy size={16} />Барлығын көшіру</button>}
      {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
      {drag && held && <div className="pointer-events-none fixed z-50 rotate-1 rounded-xl border border-accent bg-card p-3 font-bold shadow-xl [overflow-wrap:anywhere]" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w }}>{held.title}</div>}
    </div>
  );
}
