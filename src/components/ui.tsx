import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Trash2, X } from 'lucide-react';
import { fmtPct, todayKZ } from '../lib/dates';

export const Card = ({ title, action, children, className = '' }: { title?: React.ReactNode; action?: React.ReactNode; children?: React.ReactNode; className?: string }) => (
  <section className={`card ${className}`}>
    {(title || action) && <div className="flex items-center justify-between gap-2"><h2 className="text-base font-semibold">{title}</h2>{action}</div>}
    {children}
  </section>
);
export const Head = ({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) => (
  <header className="flex flex-wrap items-center justify-between gap-3">
    <div className="min-w-0"><h1 className="text-2xl font-bold tracking-tight">{title}</h1>{sub && <p className="muted">{sub}</p>}</div>
    {children}
  </header>
);
export const Bar = ({ pct, label }: { pct: number; label: string }) => (
  <div className="h-2.5 shrink-0 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
    <div className="h-full bg-ok" style={{ width: `${pct}%` }} />
  </div>
);
export const Stat = ({ label, value, good }: { label: string; value: React.ReactNode; good?: boolean }) => (
  <div className={`rounded-xl px-3 py-2 ${good ? 'bg-ok-soft' : 'bg-soft'}`}>
    <div className="text-xs text-mute">{label}</div>
    <div className={`text-lg font-semibold tabular-nums ${good ? 'text-ok' : ''}`}>{value}</div>
  </div>
);
export const Pct = ({ pct }: { pct: number }) => (
  <div className="flex justify-between text-sm tabular-nums"><span className="font-semibold text-ok">{fmtPct(pct)} өтті</span><span className="text-mute">{fmtPct(100 - pct)} қалды</span></div>
);
export const Stepper = ({ label, onPrev, onNext, name }: { label: React.ReactNode; onPrev: () => void; onNext: () => void; name: string }) => (
  <div className="flex items-center gap-1 rounded-xl bg-card p-1">
    <button className="icon-btn" onClick={onPrev} aria-label={`Алдыңғы ${name}`}><ChevronLeft size={18} /></button>
    <strong className="min-w-[6.5rem] text-center text-sm tabular-nums">{label}</strong>
    <button className="icon-btn" onClick={onNext} aria-label={`Келесі ${name}`}><ChevronRight size={18} /></button>
  </div>
);
export function Tabs<T extends string | number>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <div className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-line p-1">
      {items.map(([v, l]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold ${value === v ? 'bg-card text-accent' : 'text-mute'}`}>{l}</button>
      ))}
    </div>
  );
}
export const Field = ({ label, id, value, onChange, rows = 2, strong }: { label: string; id: string; value: string; onChange: (v: string) => void; rows?: number; strong?: boolean }) => (
  <label className="flex flex-col gap-1" htmlFor={id}>
    <span className={`text-sm ${strong ? 'font-semibold text-accent' : 'text-mute'}`}>{label}</span>
    <textarea id={id} className="input grow-area" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
  </label>
);
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="muted py-2">{children}</p>;

// Екі рет басу арқылы өшіру (браузердің confirm терезесінсіз)
export function DeleteButton({ onDelete, label = 'Жою', confirm = 'Растау: өшіру' }: { onDelete: () => void; label?: string; confirm?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 3000); return () => clearTimeout(t); }, [armed]);
  return (
    <button type="button" className={`btn danger ${armed ? '!bg-bad !text-white' : ''}`} onClick={() => (armed ? onDelete() : setArmed(true))}>
      <Trash2 size={15} />{armed ? confirm : label}
    </button>
  );
}

// Десктопта оң жақ панель, телефонда толық экран
export function Drawer({ title, sub, onClose, children }: { title: string; sub?: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    ref.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  }, []);
  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-black/40" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="drawer flex h-full w-full max-w-xl flex-col bg-card outline-none">
        <div className="safe-top flex items-start justify-between gap-2 border-b border-line px-4 pb-3">
          <div className="min-w-0"><h2 className="text-lg font-bold">{title}</h2>{sub && <div className="muted">{sub}</div>}</div>
          <button className="icon-btn" onClick={onClose} aria-label="Жабу"><X size={18} /></button>
        </div>
        <div className="safe-bottom flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-4">{children}</div>
      </div>
    </div>
  );
}
export function useToday() {
  const [t, set] = useState(() => todayKZ());
  useEffect(() => {
    const tick = () => set(todayKZ());
    const i = setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', tick); };
  }, []);
  return t;
}

// Ұзын тізім бөліп көрсетіледі: мың жазбада да бет бірден ашылады
export function usePage<T>(list: T[], size = 20, key: unknown = '') {
  const [n, setN] = useState(size), last = useRef(key);
  if (last.current !== key) { last.current = key; if (n !== size) setN(size); }
  return [list.slice(0, n), list.length > n ? <button type="button" className="btn justify-center" data-more-list onClick={() => setN(n + size)}>Тағы көрсету ({list.length - n})</button> : null] as const;
}

// Екі деңгейлі қойынды: жоғарыда топтар, астында сол топтың беттері. Сілтемелер бұрынғыдай қалады
export function GroupTabs({ value, onChange, groups }: { value: string; onChange: (v: string) => void; groups: [string, [string, string][]][] }) {
  const at = Math.max(0, groups.findIndex((g) => g[1].some((t) => t[0] === value))), sub = groups[at][1];
  return <div className="flex flex-col gap-2" data-group={groups[at][0]}>
    <div className="flex gap-1 rounded-xl bg-line p-1">{groups.map(([name, l], i) => <button key={name} aria-pressed={at === i} onClick={() => onChange(l[0][0])} className={`min-w-0 flex-auto whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[13px] font-semibold sm:px-3 sm:text-sm ${at === i ? 'bg-card text-accent' : 'text-mute'}`}>{name}</button>)}</div>
    {sub.length > 1 && <div className="flex max-w-full gap-1.5 overflow-x-auto">{sub.map(([k, l]) => <button key={k} aria-pressed={value === k} onClick={() => onChange(k)} className={`min-h-[34px] whitespace-nowrap rounded-full border px-3 text-sm font-semibold ${value === k ? 'border-accent bg-accent-soft text-accent' : 'border-line text-mute'}`}>{l}</button>)}</div>}
  </div>;
}
