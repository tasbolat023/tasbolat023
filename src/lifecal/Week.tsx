// Аптаның бағасы: жексенбілік қорытындыда бір сұрақпен қойылады, өмір торын бояйды. Жауабы summary:sunday:<дүйсенбі> ішінде (fields.mark).
import React, { useEffect, useMemo, useState } from 'react';
import * as store from '../lib/store';
import { addDays, shortDate } from '../lib/dates';
import { hoursLeft, weekOf, type Rate } from './model';

export const RATES: [Rate, string, string, string][] = [['good', 'Иә', 'Жақсы', 'var(--ok)'], ['mid', 'Жартылай', 'Орташа', 'var(--mid)'], ['bad', 'Жоқ', 'Өткізіп алдым', 'var(--bad)']];
// бұдан бұрынғы апталар бағаланбайды: жадтан қойылған баға шынайы болмайды
export const RATE_FROM = '2026-12-28';
const id = (week: string) => 'summary:sunday:' + week, isRate = (v: unknown): v is Rate => RATES.some((r) => r[0] === v);
export function useRates() {
  const all = store.useList('summary');
  return useMemo(() => new Map(all.filter((s) => s.id.startsWith('summary:sunday:') && isRate(s.fields?.mark)).map((s) => [s.id.slice(15), s.fields!.mark as Rate])), [all]);
}
export function WeekRate({ week }: { week: string }) {
  const rec = store.useRec<'summary'>(id(week)), cur = rec?.fields?.mark;
  const pick = (v: Rate) => store.put('summary', id(week), { period: week, text: rec?.text ?? '', fields: { ...(rec?.fields ?? {}), mark: cur === v ? '' : v } });
  return (
    <div className="flex flex-col gap-1.5" data-week-rate={week}><b>Өзім үшін маңызды істі істедім бе?</b>
      <div className="grid grid-cols-3 gap-2">{RATES.map(([v, l, , c]) => <button key={v} type="button" aria-pressed={cur === v} className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-soft px-1 text-sm font-semibold" style={{ boxShadow: cur === v ? `inset 0 0 0 2.5px ${c}` : undefined }} onClick={() => pick(v)}><i className="h-3.5 w-3.5 shrink-0 rounded-sm" style={{ background: c }} />{l}</button>)}</div></div>
  );
}
// шаршының ішінде: сол аптаның бағасы мен жексенбіде жазылғаны
export function WeekInfo({ from, to, today }: { from: string; to: string; today: string }) {
  const week = weekOf(from, to), f = store.useRec<'summary'>(id(week))?.fields ?? {};
  if (week < RATE_FROM || week > today) return null;
  return <div className="flex flex-col gap-2 rounded-xl border border-line p-3" data-week-info><span className="text-xs text-mute">Апта: {shortDate(week)} – {shortDate(addDays(week, 6))}</span><WeekRate week={week} />{([['good', 'Не жақсы болды'], ['hard', 'Не бөгет болды']] as const).map(([k, l]) => f[k]?.trim() && <p key={k} className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]"><b>{l}:</b> {f[k].trim()}</p>)}</div>;
}
export function WeekSum({ rates }: { rates: Map<string, Rate> }) {
  const [now, setNow] = useState(() => Date.now()); useEffect(() => { const i = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(i); }, []);
  const years = new Map<string, Record<Rate, number>>(); rates.forEach((r, w) => { const y = addDays(w, 3).slice(0, 4), c = years.get(y) ?? { good: 0, mid: 0, bad: 0 }; c[r]++; years.set(y, c); });
  const h = hoursLeft(now), d = Math.floor(h / 24);
  return (
    <div className="flex flex-col gap-1 text-sm" data-week-sum>
      {[...years].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 3).map(([y, c]) => <p key={y} className="flex flex-wrap items-center gap-x-3"><b>{y}</b>{RATES.map(([v, , l, color]) => <span key={v} className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm" style={{ background: color }} />{l}: <b className="tabular-nums">{c[v]}</b></span>)}</p>)}
      <p data-hours>Осы аптадан <b className="tabular-nums">{h < 1 ? '1 сағаттан аз' : [d && `${d} күн`, h % 24 && `${h % 24} сағат`].filter(Boolean).join(' ')}</b> қалды.</p>
    </div>
  );
}
