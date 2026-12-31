import { CapitalNumber } from './CapitalNumber';
import React, { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { SlidersHorizontal } from 'lucide-react';
import { MONTHS, addMonths, shortDate } from '../../lib/dates';
import { balanceOf, catName, fmt, sum, type A, type M } from '../../lib/money';
import { UNIT_NAME, cumulative, periodLabel, periodOf, shiftPeriod, shortLabel, type Period, type Unit } from '../../lib/period';
import { leafOf, lookOf, parentOf } from '../../lib/category';
import { CatIcon, useCats } from './Category';
import { chartBox } from './Capital';
import { Card, Tabs, Stepper, Empty, useToday } from '../ui';

export interface Filter { offAccounts: string[]; cats: string[]; mode: 'only' | 'except' }
export const NO_FILTER: Filter = { offAccounts: [], cats: [], mode: 'only' };
export const applyFilter = (list: M[], f: Filter) => list.filter((t) => {
  if (f.offAccounts.includes(t.account)) return false;
  return !f.cats.length || f.cats.includes(parentOf(t.category)) === (f.mode === 'only');
});

function Ring({ pct, color }: { pct: number; color: string }) {
  return (
    <svg width="40" height="40" viewBox="0 0 36 36" className="shrink-0" aria-hidden>
      <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--line)" strokeWidth="3" />
      <circle cx="18" cy="18" r="15.9" fill="none" stroke={color} strokeWidth="3" strokeDasharray={`${pct} ${100 - pct}`} transform="rotate(-90 18 18)" />
      <text x="18" y="22" textAnchor="middle" fontSize="11" fill="var(--ink)">{pct < 10 ? pct.toFixed(1) : Math.round(pct)}</text>
    </svg>
  );
}

function FilterPanel({ list, accounts, filter, setFilter }: { list: M[]; accounts: A[]; filter: Filter; setFilter: (f: Filter) => void }) {
  const cats = [...new Set(list.filter((t) => t.type !== 'transfer').map((t) => parentOf(t.category)))].sort((a, b) => a.localeCompare(b));
  const flip = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
  const chip = (on: boolean) => `chip min-h-[36px] ${on ? '!bg-accent !text-white' : ''}`;
  return (
    <Card title="Сүзгі">
      <p className="text-sm text-mute">Шоттар</p>
      <div className="flex flex-wrap gap-1">{accounts.map((a) => <button key={a.id} aria-pressed={!filter.offAccounts.includes(a.id)} className={chip(!filter.offAccounts.includes(a.id))} onClick={() => setFilter({ ...filter, offAccounts: flip(filter.offAccounts, a.id) })}>{a.name}</button>)}</div>
      <p className="text-sm text-mute">Санаттар</p>
      <Tabs value={filter.mode} onChange={(mode) => setFilter({ ...filter, mode })} items={[['only', 'Тек таңдалғаны'], ['except', 'Таңдалғансыз']]} />
      <div className="flex flex-wrap gap-1">{cats.map((c) => <button key={c} aria-pressed={filter.cats.includes(c)} className={chip(filter.cats.includes(c))} onClick={() => setFilter({ ...filter, cats: flip(filter.cats, c) })}>{c}</button>)}</div>
      <button className="self-start text-sm text-accent underline" onClick={() => setFilter(NO_FILTER)}>Сүзгіні тазалау</button>
    </Card>
  );
}

export function Overview({ list: all, accounts, period, setPeriod, filter, setFilter, openCat }: { list: M[]; accounts: A[]; period: Period; setPeriod: (p: Period) => void; filter: Filter; setFilter: (f: Filter) => void; openCat: (c: string) => void }) {
  const today = useToday(), meta = useCats();
  const [kind, setKind] = useState<'expense' | 'income'>('expense'), [opened, setOpened] = useState(''), [filtering, setFiltering] = useState(false);
  const list = useMemo(() => applyFilter(all, filter), [all, filter]);
  const prev = shiftPeriod(period, -1), name = UNIT_NAME[period.unit];
  const of = (p: Period, type: string) => list.filter((t) => t.type === type && t.date >= p.from && t.date <= p.to);
  const inc = sum(of(period, 'income')), out = sum(of(period, 'expense')), rest = inc - out;
  const pinc = sum(of(prev, 'income')), pout = sum(of(prev, 'expense'));
  const share = inc ? Math.round((out / inc) * 100) : null, pshare = pinc ? Math.round((pout / pinc) * 100) : null;
  const max = Math.max(inc, out, 1);

  const cum = useMemo(() => cumulative(list.filter((t) => t.type === 'expense'), period, prev, today), [list, period, today]);
  const diff = cum.now - cum.before;

  const group = (rows: M[], key: (c: string) => string) => { const c = new Map<string, M[]>(); rows.forEach((t) => c.set(key(t.category), [...(c.get(key(t.category)) ?? []), t])); return new Map([...c].map(([k, v]) => [k, sum(v)])); };
  const rows = of(period, kind), total = sum(rows);
  const now = group(rows, parentOf), before = group(of(prev, kind), parentOf), cats = [...now].sort((a, b) => b[1] - a[1]);
  const strip = period.unit === 'c' ? [] : Array.from({ length: 8 }, (_, i) => shiftPeriod(period, i - 7)).map((p) => ({ p, v: sum(of(p, kind)) }));
  const top = Math.max(...strip.map((s) => s.v), 1);

  const known = accounts.filter((a) => a.kind !== 'debt').map((a) => balanceOf(a, all, today));
  const have = known.filter((v): v is number => v !== null);
  const year = Array.from({ length: 12 }, (_, i) => { const m = addMonths(period.to.slice(0, 7) + '-01', i - 11).slice(0, 7); const p = periodOf('m', m + '-01'); return { name: MONTHS[+m.slice(5) - 1].slice(0, 3), 'Кіріс': sum(of(p, 'income')), 'Шығыс': sum(of(p, 'expense')) }; });
  const filtered = !!(filter.offAccounts.length || filter.cats.length);
  const bar = (label: string, v: number, color: string) => (
    <div className="grid grid-cols-[64px_1fr_auto] items-center gap-2 text-sm">
      <span>{label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full" style={{ width: `${(Math.max(0, v) / max) * 100}%`, background: color }} /></span>
      <b className="whitespace-nowrap tabular-nums">{v < 0 ? '−' : ''}{fmt(Math.abs(v))}</b>
    </div>
  );
  return (
    <>
      <Card>
        <CapitalNumber title="Қолдағы ақша" auto={have.length ? have.reduce((a, b) => a + b, 0) : null}>
          {!have.length && <p className="muted">Қалдық енгізілмеген. «Тағы → Шоттар» бетінде қазіргі қалдықты жазыңыз.</p>}
          {have.length > 0 && have.length < known.length && <p className="muted text-sm">{known.length - have.length} шоттың қалдығы енгізілмеген, ол қосылмады.</p>}
        </CapitalNumber>
      </Card>

      <div className="flex flex-col items-center gap-2" data-period>
        <Tabs<Unit> value={period.unit} onChange={(u) => setPeriod(u === 'c' ? { ...period, unit: 'c' } : periodOf(u, period.to > today && period.from <= today ? today : period.to))} items={[['w', 'Апта'], ['m', 'Ай'], ['q', 'Тоқсан'], ['y', 'Жыл'], ['c', 'Аралық']]} />
        {period.unit === 'c'
          ? <div className="grid w-full grid-cols-2 gap-2">
              <input type="date" className="input min-w-0" aria-label="Басталуы" value={period.from} onChange={(e) => e.target.value && setPeriod(periodOf('c', e.target.value, period.to))} />
              <input type="date" className="input min-w-0" aria-label="Аяқталуы" value={period.to} onChange={(e) => e.target.value && setPeriod(periodOf('c', period.from, e.target.value))} />
            </div>
          : <Stepper name={name} label={periodLabel(period)} onPrev={() => setPeriod(prev)} onNext={() => setPeriod(shiftPeriod(period, 1))} />}
        <button className={`btn ${filtered ? '!text-accent' : ''}`} aria-expanded={filtering} onClick={() => setFiltering(!filtering)}><SlidersHorizontal size={16} />Сүзгі{filtered ? ' (қосулы)' : ''}</button>
      </div>
      {filtering && <FilterPanel list={all} accounts={accounts} filter={filter} setFilter={setFilter} />}

      <Card title="Кіріс пен шығыс">
        <div data-share><p className="text-3xl font-bold tabular-nums">{share === null ? '—' : share + '%'}</p><p className="text-sm text-mute">Кірістің қанша бөлігі жұмсалды</p></div>
        {bar('Кіріс', inc, 'var(--ok)')}{bar('Шығыс', out, 'var(--accent)')}{bar('Қалды', rest, '#14b8a6')}
        {share !== null && <p className="rounded-xl bg-soft p-3 text-sm">Осы кезеңде кірістің <b>{share}%</b>-ы жұмсалды.{pshare !== null && <> Өткен кезеңде <b>{pshare}%</b> болған.</>}</p>}
      </Card>

      <Card title="Шығыс: кезеңдерді салыстыру">
        <div data-compare>
          <p className="text-3xl font-bold tabular-nums">{diff > 0 ? '+' : diff < 0 ? '−' : ''}{fmt(Math.abs(diff))}</p>
          <p className={`text-sm font-semibold ${diff > 0 ? 'text-bad' : 'text-ok'}`}>{cum.before ? `${diff > 0 ? '+' : ''}${Math.round((diff / cum.before) * 100)}%` : 'Салыстыратын дерек жоқ'}</p>
          <p className="text-xs text-mute">{cum.partial ? `Өткен ${name}дың осы күніне дейінгі шығысымен` : `Өткен ${name} шығысымен`}</p>
        </div>
        <div className="h-40 text-xs"><ResponsiveContainer><LineChart data={cum.points} margin={{ left: 4, right: 8, top: 8 }}>
          <XAxis dataKey="date" stroke="var(--mute)" tickLine={false} tickFormatter={(d) => `${d.slice(8)}.${d.slice(5, 7)}`} minTickGap={48} /><YAxis hide />
          <Tooltip formatter={(v: number) => fmt(v)} labelFormatter={(d) => shortDate(String(d))} {...chartBox} />
          <Line name="Өткен" dataKey="before" stroke="var(--mute)" strokeWidth={2} dot={false} isAnimationActive={false} />
          <Line name="Қазіргі" dataKey="now" stroke="var(--accent)" strokeWidth={3} dot={false} isAnimationActive={false} />
        </LineChart></ResponsiveContainer></div>
      </Card>

      <Card title="Санаттар бойынша">
        <Tabs value={kind} onChange={(k) => { setKind(k); setOpened(''); }} items={[['expense', 'Шығыс'], ['income', 'Кіріс']]} />
        <div className="relative mx-auto h-56 w-full max-w-[260px]" data-donut>
          <ResponsiveContainer><PieChart><Pie data={cats.length ? cats.map(([c, v]) => ({ name: c, value: v })) : [{ name: '', value: 1 }]} dataKey="value" innerRadius="72%" outerRadius="98%" startAngle={90} endAngle={-270} stroke="none" isAnimationActive={false}>
            {cats.length ? cats.map(([c]) => <Cell key={c} fill={lookOf(c, meta).color} />) : <Cell fill="var(--line)" />}
          </Pie></PieChart></ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-xs text-mute">{period.unit === 'c' ? 'Аралық' : periodLabel(period)}</span><b className="text-2xl tabular-nums">{fmt(total)}</b></div>
        </div>
        {strip.length > 0 && <div className="grid grid-cols-8 gap-1" data-strip>{strip.map(({ p, v }, i) => (
          <button key={p.from} aria-label={`${periodLabel(p)}: ${fmt(v)}`} aria-pressed={i === 7} onClick={() => setPeriod(p)} className="flex min-w-0 flex-col items-center gap-1">
            <span className="flex h-16 w-full items-end overflow-hidden rounded bg-soft"><span className="block w-full" style={{ height: `${(v / top) * 100}%`, background: i === 7 ? 'var(--accent)' : '#60a5fa' }} /></span>
            <span className={`w-full truncate text-center text-[10px] ${i === 7 ? 'font-bold text-accent' : 'text-mute'}`}>{shortLabel(p)}</span>
          </button>))}</div>}
        {!cats.length && <Empty>Бұл кезеңде {kind === 'expense' ? 'шығыс' : 'кіріс'} жоқ.</Empty>}
        {cats.map(([c, v]) => {
          const inside = rows.filter((t) => parentOf(t.category) === c), subs = [...group(inside, catName)].sort((a, b) => b[1] - a[1]);
          const hasSubs = subs.some(([n]) => n !== c), was = before.get(c);
          return (
            <div key={c} className="flex flex-col gap-1">
              <button className="flex items-center gap-2 text-left" aria-expanded={hasSubs ? opened === c : undefined} onClick={() => (hasSubs ? setOpened(opened === c ? '' : c) : openCat(c))} data-break={c}>
                <Ring pct={total ? (v / total) * 100 : 0} color={lookOf(c, meta).color} />
                <CatIcon name={c} cats={meta} />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm">{c}{hasSubs ? ' ▾' : ''}</span>{was ? <span className="block truncate text-xs text-mute">өткен {name} {fmt(was)}</span> : null}</span>
                <b className="shrink-0 text-sm tabular-nums">{fmt(v)}</b>
              </button>
              {opened === c && <>
                {subs.map(([n, x]) => <p key={n} className="ml-12 flex items-center gap-2 text-sm"><CatIcon name={n} cats={meta} size={24} /><span className="min-w-0 flex-1 truncate">{leafOf(n) || 'Ішкі санатсыз'}</span><span className="tabular-nums">{fmt(x)}</span></p>)}
                <button className="ml-12 self-start text-sm text-accent underline" onClick={() => openCat(c)}>Операцияларын көру</button>
              </>}
            </div>
          );
        })}
      </Card>

      <Card title="12 ай: кіріс пен шығыс">
        <div className="h-52 text-xs"><ResponsiveContainer><BarChart data={year} margin={{ left: -10, right: 4 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" stroke="var(--mute)" tickLine={false} /><YAxis stroke="var(--mute)" tickLine={false} tickFormatter={(v) => v / 1000 + 'k'} />
          <Tooltip formatter={(v: number) => fmt(v)} {...chartBox} cursor={{ fill: 'var(--soft)' }} /><Legend />
          <Bar dataKey="Кіріс" fill="var(--ok)" isAnimationActive={false} /><Bar dataKey="Шығыс" fill="var(--accent)" isAnimationActive={false} />
        </BarChart></ResponsiveContainer></div>
      </Card>
    </>
  );
}
