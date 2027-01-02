// «Жұмыс» экрандарының ортақ бөлшектері
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, ListChecks, Paperclip, Plus, Repeat as Loop, Bell, Zap, X } from 'lucide-react';
import { isDate } from '../lib/dates';
import { addDays } from '../lib/dates';
import type { WTask } from './types';
import { IMPS, dm, impOf, isOver, type T } from './model';
import { addTask, toggle, type Work } from './data';

export interface Ctx extends Work { today: string; go: (p: string) => void; open: (id: string) => void; add: (p?: Partial<WTask>) => void; say: (text: string, undo?: () => void) => void; clicked?: () => boolean }
export const WorkCtx = createContext<Ctx>(null!);
export const useCtx = () => useContext(WorkCtx);

// Мәтін өрісі: теріп тоқтағанда, өрістен шыққанда және бет жабылғанда өзі сақталады
export function Txt({ id, label, value, onSave, rows, placeholder, list, strong, hide, type }: { id: string; label: string; value: string; onSave: (v: string) => void; rows?: number; placeholder?: string; list?: string[]; strong?: boolean; hide?: boolean; type?: string }) {
  const [v, setV] = useState(value), dirty = useRef<string | null>(null), timer = useRef(0), save = useRef(onSave); save.current = onSave;
  const flush = useRef(() => { clearTimeout(timer.current); if (dirty.current !== null) { const x = dirty.current; dirty.current = null; save.current(x); } }).current;
  useEffect(() => { if (dirty.current === null) setV(value); }, [value]);
  useEffect(() => { const h = () => flush(); addEventListener('pagehide', h); document.addEventListener('visibilitychange', h); return () => { removeEventListener('pagehide', h); document.removeEventListener('visibilitychange', h); flush(); }; }, [flush]);
  const change = (x: string) => { setV(x); dirty.current = x; clearTimeout(timer.current); timer.current = window.setTimeout(flush, 500); };
  const common = { id, value: v, placeholder, 'aria-label': hide ? label : undefined, onBlur: flush };
  return (
    <label className="lbl min-w-0" htmlFor={id}>{!hide && <span>{label}</span>}
      {rows ? <textarea {...common} rows={rows} className={`input grow-area ${strong ? '!text-lg font-semibold' : ''}`} onChange={(e) => change(e.target.value)} />
        : <><input {...common} type={type} list={list ? id + '-l' : undefined} className="input" onChange={(e) => change(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && flush()} />{list && <datalist id={id + '-l'}>{list.map((x) => <option key={x} value={x} />)}</datalist>}</>}
    </label>
  );
}
// Күн өрісі: жылын теріп жатқандағы «0002» сияқты аралық мән сақталмайды
export function DateIn({ id, label, value, onSave }: { id: string; label: string; value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value); useEffect(() => setV(value), [value]);
  const ok = (x: string) => x === '' || (isDate(x) && x >= '2000-01-01' && x < '2200-01-01');
  return <label className="lbl min-w-0" htmlFor={id}><span>{label}</span><span className="flex items-center gap-1"><input id={id} type="date" className="input" value={v} onChange={(e) => { setV(e.target.value); if (e.target.value && ok(e.target.value)) onSave(e.target.value); }} onBlur={() => { if (!ok(v)) setV(value); else if (v !== value) onSave(v); }} />{value && <button type="button" className="icon-btn" aria-label={`${label}: алып тастау`} onClick={() => { setV(''); onSave(''); }}><X size={15} /></button>}</span></label>;
}
export const Sel = ({ id, label, value, onChange, items, none }: { id: string; label: string; value: string; onChange: (v: string) => void; items: (readonly [string, string])[]; none?: string }) => (
  <label className="lbl min-w-0" htmlFor={id}>{label}<select id={id} className="input min-h-[42px]" value={value} onChange={(e) => onChange(e.target.value)}>{none !== undefined && <option value="">{none}</option>}{items.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
);
export const Dot = ({ color }: { color: string }) => <i aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />;
export const Tag = ({ children, color }: { children: React.ReactNode; color?: string }) => <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-soft px-1.5 py-0.5 text-[11px] font-semibold leading-4 text-mute" style={color ? { color } : undefined}>{children}</span>;

export const when = (d: string, today: string) => (d === today ? 'бүгін' : d === addDays(today, 1) ? 'ертең' : d === addDays(today, -1) ? 'кеше' : d.slice(0, 4) === today.slice(0, 4) ? dm(d) : `${dm(d)} ${d.slice(0, 4)}`);
// карточка белгілері: тек толтырылғаны ғана көрінеді
export function Badges({ t, date = true, lite }: { t: T; date?: boolean; lite?: boolean }) {
  const { today, projs } = useCtx(), imp = impOf(t.imp), p = projs.find((x) => x.id === t.project), n = t.checks.filter((c) => c.done).length, late = isOver(t, today);
  const list = [
    t.meet && <Tag key="m">Кездесу</Tag>,
    t.time && <Tag key="t">{t.time}</Tag>,
    date && (t.due || t.start) && <Tag key="d" color={late ? 'var(--bad)' : undefined}><CalendarDays size={11} />{late ? 'Өтті: ' : ''}{when(t.due || t.start, today)}</Tag>,
    (t.imp === 'top' || t.imp === 'high') && <Tag key="i" color={imp[2]}>{imp[1]}</Tag>, t.urgent && <Tag key="u" color="var(--bad)"><Zap size={11} />Шұғыл</Tag>,
    ...(lite ? [] : [
    p && <Tag key="p"><span className="truncate">{p.title}</span></Tag>, t.cat && <Tag key="c">{t.cat}</Tag>, t.who && <Tag key="w">{t.who}</Tag>,
    t.checks.length > 0 && <Tag key="k"><ListChecks size={11} />{n}/{t.checks.length}</Tag>, t.urls.length > 0 && <Tag key="f"><Paperclip size={11} />{t.urls.length}</Tag>, t.repeat && <Tag key="r"><Loop size={11} /></Tag>, t.remind && t.col !== 'done' && <Tag key="b"><Bell size={11} /></Tag>,
    ...t.tags.map((x) => <Tag key={'#' + x}>#{x}</Tag>)]),
  ].filter(Boolean);
  return list.length ? <span className="flex min-w-0 flex-wrap gap-1">{list}</span> : null;
}
export function Tick({ t }: { t: T }) {
  const { say } = useCtx(), on = t.col === 'done';
  return <button type="button" role="checkbox" aria-checked={on} aria-label={`${t.title}: аяқталды`} data-tick className="grid h-10 w-9 shrink-0 place-items-center" onClick={(e) => { e.stopPropagation(); toggle(t); say(on ? 'Қайта ашылды' : 'Аяқталды', () => toggle({ ...t, col: on ? 'plan' : 'done' })); }}>
    <span className={`grid h-5 w-5 place-items-center rounded-md border-2 ${on ? 'border-ok bg-ok text-white' : 'border-mute'}`}>{on && <Check size={14} strokeWidth={3} />}</span></button>;
}
export function Row({ t, date, end }: { t: T; date?: boolean; end?: React.ReactNode }) {
  const { open } = useCtx();
  return <div className="flex min-w-0 items-start gap-1 rounded-lg hover:bg-soft" data-task={t.title}>
    <Tick t={t} />
    <button type="button" className="flex min-h-[40px] min-w-0 flex-1 flex-col justify-center gap-1 py-1.5 text-left" onClick={() => open(t.id)}><span className={`min-w-0 break-words leading-snug ${t.col === 'done' || t.col === 'cancel' ? 'text-mute line-through' : ''}`}>{t.title}</span><Badges t={t} date={date} /></button>{end}
  </div>;
}
// Бір жолдық қосу: жазып, Enter басса болды
export function AddLine({ preset, label = 'Тапсырма қосу', onAdd }: { preset?: Partial<WTask>; label?: string; onAdd?: (v: string) => void }) {
  const [v, setV] = useState(''), ready = v.trim();
  return <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (!ready) return; if (onAdd) onAdd(ready); else addTask({ ...preset, title: ready }); setV(''); }}>
    <input className="input" aria-label={label} placeholder={`+ ${label}`} value={v} onChange={(e) => setV(e.target.value)} />{ready && <button className="btn primary shrink-0" aria-label={`${label}: сақтау`}><Plus size={16} /></button>}
  </form>;
}
export function Fold({ title, children, open = false, count }: { title: string; children: React.ReactNode; open?: boolean; count?: number | string }) {
  const [on, set] = useState(open);
  return <section className="flex flex-col gap-2" data-fold={title}><button type="button" aria-expanded={on} className="flex min-h-[36px] items-center gap-2 text-left text-sm font-semibold" onClick={() => set(!on)}><span className="text-accent">{on ? '▾' : '▸'}</span>{title}{count !== undefined && count !== 0 && <span className="tabular-nums text-mute">{count}</span>}</button>{on && children}</section>;
}
export const Num = ({ label, value, tone, sub }: { label: string; value: React.ReactNode; tone?: 'ok' | 'bad'; sub?: string }) => (
  <div className="min-w-0 rounded-xl bg-soft px-3 py-2" data-num={label}><div className="text-xs leading-tight text-mute">{label}</div><div className={`text-xl font-bold tabular-nums ${tone === 'ok' ? 'text-ok' : tone === 'bad' ? 'text-bad' : ''}`}>{value}</div>{sub && <div className="text-[11px] leading-tight text-mute">{sub}</div>}</div>
);
export const pc = (n: number | null) => (n === null ? '—' : n + '%');
// Маңыздылық таңдауы: телефонда да төртеуі толық көрінеді
export const ImpPick = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="group" aria-label="Маңыздылығы">{IMPS.map(([k, l, c]) => <button key={k} type="button" aria-pressed={value === k} className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border px-2 text-sm font-semibold ${value === k ? 'border-accent bg-accent-soft text-accent' : 'border-line text-mute'}`} onClick={() => onChange(k)}><Dot color={c} />{l}</button>)}</div>;
