import React, { useSyncExternalStore } from 'react';
import * as store from '../lib/store';
import { planShift, type Shift } from '../lib/goals';
import type { Goal } from '../lib/types';

let pending: Shift | null = null;
const subs = new Set<() => void>();
const set = (v: Shift | null) => { pending = v; subs.forEach((f) => f()); };

// мақсатты өзгертеді; астындағылар ескі мерзімде қалса, алдымен сұрайды
export function patchGoal(id: string, p: Partial<Goal>) {
  const goals = store.list('goal'), g = goals.find((x) => x.id === id);
  if (!g) return;
  const plan = planShift(g, p, goals, store.list('task'));
  store.patch('goal', id, p);
  if (plan.goals.length || plan.tasks.length) set(plan);
}

export default function ShiftAsk() {
  const plan = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => pending);
  if (!plan) return null;
  const apply = () => {
    plan.goals.forEach(([id, p]) => store.patch('goal', id, p));
    plan.tasks.forEach(([id, p]) => store.patch('task', id, p));
    set(null);
  };
  return (
    <div role="alertdialog" aria-label="Астындағыларды жылжыту" className="fixed inset-x-3 bottom-24 z-[70] mx-auto flex max-w-md flex-col gap-2 rounded-2xl border border-accent bg-card p-4 shadow-xl">
      <b>Астындағыларды да жаңа мерзімге жылжытайын ба?</b>
      <span className="text-sm text-mute">{[plan.goals.length && `${plan.goals.length} мақсат`, plan.tasks.length && `${plan.tasks.length} әрекет`].filter(Boolean).join(', ')}. Орындалғандары орнында қалады.</span>
      <div className="flex gap-2"><button className="btn primary" onClick={apply}>Иә, жылжыт</button><button className="btn" onClick={() => set(null)}>Жоқ, қалсын</button></div>
    </div>
  );
}
