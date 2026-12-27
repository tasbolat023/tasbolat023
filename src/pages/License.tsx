import React, { useState } from 'react';
import { useRec } from '../lib/store';
import { DEFAULTS } from '../lib/types';
import { termStats, shortDate, longDate, parse, iso, addMonths, addDays, fmtPct, WEEKDAYS, weekday, MONTHS } from '../lib/dates';
import { Card, Head, Bar, Pct, Stat, Stepper, Tabs, Drawer, useToday } from '../components/ui';
import { Month, Months } from '../components/Calendar';

function Parts({ s }: { s: ReturnType<typeof termStats> }) {
  const row = (title: string, v: string, good?: boolean) => { const n = v.match(/\d+/g)!; return ['жыл', 'ай', 'күн'].map((u, i) => <Stat key={title + u} good={good} label={`${title} ${u}`} value={n[i]} />); };
  return (
    <div className="grid grid-cols-3 gap-2">
      {row('Өткен', s.passedYMD, true)}{row('Қалған', s.leftYMD)}
      <div className="col-span-3 grid grid-cols-2 gap-2"><Stat good label="Жалпы өткен күн" value={s.passed} /><Stat label="Жалпы қалған күн" value={s.left} /></div>
    </div>
  );
}
export default function License() {
  const today = useToday();
  const term = useRec<'settings'>('settings') ?? DEFAULTS.settings;
  const [view, setView] = useState<'month' | 'year'>(window.innerWidth < 700 ? 'month' : 'year');
  const [cur, setCur] = useState(today);
  const [sel, setSel] = useState<string | null>(null);
  const p = termStats(term.start, term.end, today);
  const s = sel ? termStats(term.start, term.end, sel) : null;
  const { y, m } = parse(cur);
  const mark = (d: string) => ({
    cls: [d < term.start || d > term.end ? 'out' : d < today ? 'past' : '', d === term.start && 'start', d === term.end && 'end', d === today && 'today', d === sel && 'selected'].filter(Boolean).join(' '),
    label: d === term.end ? 'аяқталу күні' : d === term.start ? 'басталу күні' : d === today ? 'бүгін' : '',
  });
  const step = (n: number) => { const d = addDays(sel!, n); setSel(d); setCur(d); };
  return (
    <>
      <Head title="Құқықтар күнтізбесі" sub={`${shortDate(term.start)} – ${shortDate(term.end)} · ${p.total} күн`} />
      {p.done && <div className="banner">Мерзім аяқталды.</div>}
      <Card>
        <div className="big-num">{p.left}<small>күн мерзім соңына дейін қалды</small></div>
        <Bar pct={p.pct} label="Құқықтар мерзімі" /><Pct pct={p.pct} />
        <Parts s={p} />
      </Card>
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={view} onChange={setView} items={[['month', 'Ай'], ['year', 'Жыл']]} />
        {view === 'month' && <Stepper name="ай" label={MONTHS[m - 1]} onPrev={() => setCur(addMonths(iso(y, m, 1), -1))} onNext={() => setCur(addMonths(iso(y, m, 1), 1))} />}
        <Stepper name="жыл" label={y} onPrev={() => setCur(iso(y - 1, m, 1))} onNext={() => setCur(iso(y + 1, m, 1))} />
        <button className="btn" onClick={() => setCur(today)}>Бүгін</button>
        <button className="btn" onClick={() => setCur(term.end)}>Соңғы күн</button>
      </div>
      <p className="muted">Жасыл: өткен · көк: бүгін · сұр: қалған · қызыл жиек: аяқталу · сары жиек: басталу</p>
      {view === 'year' ? <Months year={y} onSelect={setSel} mark={mark} /> : <div className="max-w-xl"><Month big year={y} month={m} onSelect={setSel} mark={mark} /></div>}
      {sel && s && (
        <Drawer title={longDate(sel)} sub={WEEKDAYS[weekday(sel)]} onClose={() => setSel(null)}>
          <div className="flex justify-between"><button className="btn" onClick={() => step(-1)}>← Алдыңғы күн</button><button className="btn" onClick={() => step(1)}>Келесі күн →</button></div>
          {sel >= term.end && <div className="banner">Мерзім аяқталды.</div>}
          {sel < term.start && <div className="banner">Бұл күн мерзім басталғанға дейін.</div>}
          <Bar pct={s.pct} label="Таңдалған күндегі прогресс" />
          <Parts s={s} />
          <div className="grid grid-cols-2 gap-2"><Stat good label="Өткен пайыз" value={fmtPct(s.pct)} /><Stat label="Қалған пайыз" value={fmtPct(100 - s.pct)} /></div>
        </Drawer>
      )}
    </>
  );
}
