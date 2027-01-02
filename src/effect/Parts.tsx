// Ортақ бөлшектер: кезең таңдау, көрсеткіш, график, тұжырым карточкасы
import React, { useState } from 'react';
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import * as store from '../lib/store';
import { addDays, isDate } from '../lib/dates';
import { Card, Empty, Stepper, Tabs } from '../components/ui';
import { chartBox } from '../components/money/Capital';
import { SPANS, dec, hm, moveSpan, pct, points, spanLabel, spanOf, type Finding, type Num, type Span, type SpanUnit } from './model';
import { kaizenId, sendKaizen } from './data';
import type { trend } from './model';

export type Go = (p: string) => void;
export function usePeriod(today: string) { return useState<Span>(() => spanOf('w', today)); }
export function PeriodPick({ span, set, today }: { span: Span; set: (s: Span) => void; today: string }) {
  const at = span.from <= today && today <= span.to ? today : span.to;
  return <div className="flex flex-col gap-2" data-span={`${span.from}/${span.to}`}>
    <Tabs<SpanUnit> value={span.unit} onChange={(u) => set(u === 'c' ? spanOf('c', addDays(at, -29), at) : spanOf(u, at))} items={SPANS} />
    {span.unit === 'c' ? <div className="grid grid-cols-2 gap-2"><label className="lbl">Басы<input type="date" id="span-from" className="input" value={span.from} onChange={(e) => isDate(e.target.value) && set(spanOf('c', e.target.value, span.to))} /></label><label className="lbl">Соңы<input type="date" id="span-to" className="input" value={span.to} onChange={(e) => isDate(e.target.value) && set(spanOf('c', span.from, e.target.value))} /></label></div>
      : <div className="flex justify-center"><Stepper name="кезең" label={spanLabel(span)} onPrev={() => set(moveSpan(span, -1))} onNext={() => { const n = moveSpan(span, 1); if (n.from <= today) set(n); }} /></div>}
  </div>;
}
// Салыстыру тек екі кезеңде де дерек болса көрсетіледі
export const Delta = ({ now, was, full }: { now: Num; was: Num; full?: boolean }) => { const d = points(now, was); return d === null ? null : <span className={`text-xs font-semibold tabular-nums ${!d ? 'text-mute' : d > 0 ? 'text-ok' : 'text-bad'}`}>{d ? `${d > 0 ? '+' : ''}${dec(d)} ${full ? 'пайыздық тармақ' : 'п.т.'}` : 'өзгеріссіз'}</span>; };
export const Tile = ({ label, value, note, children }: { label: string; value: React.ReactNode; note?: React.ReactNode; children?: React.ReactNode }) => <div className="flex min-w-0 flex-col rounded-xl border border-line bg-card px-3 py-2" data-tile={label}><span className="text-xs text-mute">{label}</span><b className="text-lg tabular-nums">{value}</b>{children}{note && <span className="text-xs text-mute">{note}</span>}</div>;
export const Line2 = ({ label, value, note }: { label: string; value: React.ReactNode; note?: React.ReactNode }) => <div className="flex items-baseline justify-between gap-3 border-t border-line py-2 first:border-0 first:pt-0" data-line={label}><span className="min-w-0 text-sm">{label}{note && <span className="block text-xs text-mute">{note}</span>}</span><b className="shrink-0 text-right tabular-nums">{value}</b></div>;

export function Trend({ data, kind }: { data: ReturnType<typeof trend>; kind: 'useful' | 'imp' | 'time' }) {
  const rows = data.rows.map((r) => ({ name: r.label, useful: r.sum.usefulPct === null ? null : Math.round(r.sum.usefulPct), imp: r.sum.impPct === null ? null : Math.round(r.sum.impPct), plan: r.sum.pairs ? r.sum.pairPlan / 60 : null, fact: r.sum.pairs ? r.sum.pairFact / 60 : null }));
  const any = rows.some((r) => (kind === 'time' ? r.fact : r[kind]) !== null);
  if (!any) return <Empty>{kind === 'time' ? 'Жоспары да, нақты уақыты да жазылған іс әзірге жоқ.' : 'График үшін бағаланған әрекет керек.'}</Empty>;
  const time = kind === 'time';
  return <div className="h-52 w-full" data-chart={kind}><ResponsiveContainer><ComposedChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
    <CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--mute)' }} tickLine={false} axisLine={false} /><YAxis domain={time ? [0, 'auto'] : [0, 100]} unit={time ? '' : '%'} tick={{ fontSize: 11, fill: 'var(--mute)' }} tickLine={false} axisLine={false} />
    <Tooltip {...chartBox} formatter={(v: number) => (time ? hm(v * 60) : `${v}%`)} />
    {time ? <><Legend /><Bar dataKey="plan" name="Жоспар" fill="var(--past)" radius={[4, 4, 0, 0]} isAnimationActive={false} /><Bar dataKey="fact" name="Нақты" fill="var(--accent)" radius={[4, 4, 0, 0]} isAnimationActive={false} /></> : <Line dataKey={kind} name={kind === 'useful' ? 'Пайдалы уақыт' : 'Маңызды іске кеткені'} stroke="var(--accent)" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />}
  </ComposedChart></ResponsiveContainer></div>;
}

export function FindingCard({ f, span, go }: { f: Finding; span: Span; go: Go }) {
  const sent = !!store.useRec<'problem'>(kaizenId(f, span)), row = (l: string, v: string) => <p className="text-sm [overflow-wrap:anywhere]"><span className="text-mute">{l}: </span>{v}</p>;
  return <Card title={<span className="[overflow-wrap:anywhere]">{f.title}</span>}><div className="flex flex-col gap-1.5" data-finding={f.key}>{row('Дерек', f.data)}{row('Мүмкін себебі', f.cause)}<p className="text-sm font-semibold [overflow-wrap:anywhere]">{f.tip}</p>{row('Қалай тексеремін', f.check)}</div>
    {f.kind !== 'keep' && (sent ? <button className="self-start text-sm font-semibold text-accent" onClick={() => go('kaizen/problems')}>Kaizen-де тұр. Ашу →</button> : <button className="btn self-start" onClick={() => sendKaizen(f, span)}>Kaizen-ге жіберу</button>)}
  </Card>;
}
export const Short = ({ f }: { f: Finding }) => <div className="border-t border-line pt-2 first:border-0 first:pt-0" data-short={f.key}><b className="block text-sm [overflow-wrap:anywhere]">{f.title}</b><span className="text-sm text-mute [overflow-wrap:anywhere]">{f.kind === 'loss' ? f.data : f.tip}</span></div>;
export { pct };
