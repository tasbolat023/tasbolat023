import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useList, remove } from '../lib/store';
import { MONTHS, parse, iso, longDate, shortDate, calQuarter, addMonths } from '../lib/dates';
import { ALG_FIELDS, type Algorithm } from '../lib/types';
import { Card, Head, Stat, Stepper, Tabs, Empty, Drawer, DeleteButton, useToday } from '../components/ui';
import { Month, Months } from '../components/Calendar';
import { AlgorithmForm } from '../components/AlgorithmForm';

export default function Kaizen({ arg, go }: { arg?: string; go: (p: string) => void }) {
  const tab = arg === 'history' || arg === 'library' ? arg : 'calendar';
  return (
    <>
      <Head title="Kaizen Session" sub="Қате тәжірибеге, мәселе шешімге, шешім алгоритмге айналады" />
      <Tabs value={tab} onChange={(t) => go(t === 'calendar' ? 'kaizen' : 'kaizen/' + t)} items={[['calendar', 'Күнтізбе'], ['history', 'Тарих'], ['library', 'Алгоритмдер']]} />
      {tab === 'calendar' ? <KCalendar go={go} /> : tab === 'history' ? <History go={go} /> : <Library />}
    </>
  );
}
function KCalendar({ go }: { go: (p: string) => void }) {
  const today = useToday();
  const [cur, setCur] = useState(today < '2027-01-01' ? '2027-01-01' : today);
  const [view, setView] = useState<'month' | 'year'>('month');
  const sessions = useList('session');
  const by = new Map(sessions.map((s) => [s.date, s.status]));
  const { y, m } = parse(cur);
  const mark = (d: string) => ({ cls: `${by.get(d) === 'done' ? 'past' : by.get(d) ? 'start' : ''} ${d === today ? 'today' : ''}`, label: by.get(d) === 'done' ? 'аяқталған' : by.get(d) ? 'орындалуда' : 'басталмаған' });
  const open = (d: string) => go('kaizen/' + d);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={view} onChange={setView} items={[['month', 'Ай'], ['year', 'Жыл']]} />
        {view === 'month'
          ? <Stepper name="ай" label={`${MONTHS[m - 1]} ${y}`} onPrev={() => setCur(addMonths(iso(y, m, 1), -1))} onNext={() => setCur(addMonths(iso(y, m, 1), 1))} />
          : <Stepper name="жыл" label={y} onPrev={() => setCur(iso(y - 1, 1, 1))} onNext={() => setCur(iso(y + 1, 1, 1))} />}
        <button className="btn primary" onClick={() => open(today)}>Бүгінгі сессия</button>
      </div>
      <p className="muted">Жасыл: аяқталған · сары жиек: орындалуда · белгісіз: басталмаған</p>
      {view === 'year' ? <Months year={y} onSelect={open} mark={mark} /> : <div className="max-w-xl"><Month big year={y} month={m} onSelect={open} mark={mark} /></div>}
    </>
  );
}
function History({ go }: { go: (p: string) => void }) {
  const sessions = useList('session'), algorithms = useList('algorithm');
  const [q, setQ] = useState(''), [period, setPeriod] = useState(''), [year, setYear] = useState('');
  const done = sessions.filter((s) => s.status === 'done');
  const inPeriod = (d: string) => (!year || d.startsWith(year)) && (!period || (period[0] === 'q' ? calQuarter(d) === +period.slice(1) : parse(d).m === +period));
  const needle = q.trim().toLowerCase();
  const list = sessions.filter((s) => inPeriod(s.date) && (!needle || Object.values(s.fields).join('\n').toLowerCase().includes(needle))).sort((a, b) => b.date.localeCompare(a.date));
  const hours = (list.filter((s) => s.status === 'done').reduce((a, s) => a + s.minutes, 0) / 60);
  const years = [...new Set(sessions.map((s) => s.date.slice(0, 4)))].sort();
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Кайдзен сағаты" value={+hours.toFixed(1)} />
        <Stat good label="Аяқталған сессия" value={list.filter((s) => s.status === 'done').length} />
        <Stat label="Алгоритм" value={algorithms.filter((a) => inPeriod(a.date)).length} />
      </div>
      <p className="muted">Жалпы сессия саны: {list.length}</p>
      <Periods sessions={sessions} algorithms={algorithms} year={year || [...years].pop() || '2027'} />
      <Card>
        <input id="ksearch" type="search" className="input" placeholder="Мәселе мен шешім бойынша іздеу…" aria-label="Іздеу" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <select id="kyear" aria-label="Жыл" className="input" value={year} onChange={(e) => setYear(e.target.value)}><option value="">Барлық жыл</option>{years.map((v) => <option key={v}>{v}</option>)}</select>
          <select id="kperiod" aria-label="Кезең" className="input" value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="">Барлық кезең</option>
            {[1, 2, 3, 4].map((n) => <option key={'q' + n} value={'q' + n}>{n}-тоқсан</option>)}
            {MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
          </select>
        </div>
      </Card>
      <p className="muted">Барлығы аяқталған: {done.length}. Аяқталмаған сессия сағатқа қосылмайды.</p>
      {!list.length && <Empty>Сессия табылмады.</Empty>}
      {list.map((s) => (
        <button key={s.id} className="card !gap-1 text-left" onClick={() => go('kaizen/' + s.date)}>
          <b className="flex justify-between gap-2">{longDate(s.date)}<span className={`chip ${s.status === 'done' ? '!bg-ok-soft !text-ok' : ''}`}>{s.status === 'done' ? `Аяқталған · ${s.minutes} мин` : 'Орындалуда'}</span></b>
          {[['Мәселе', s.fields.keyProblem || s.fields.mainProblem], ['Шешім', s.fields.decision || s.fields.solution], ['Қорытынды', s.fields.conclusion]].map(([l, v]) => v ? <p key={l} className="break-words text-sm"><span className="text-mute">{l}: </span>{v}</p> : null)}
        </button>
      ))}
    </>
  );
}
function Library() {
  const algorithms = useList('algorithm');
  const [q, setQ] = useState(''), [form, setForm] = useState(false), [open, setOpen] = useState<string | null>(null), [cat, setCat] = useState('');
  const cats = [...new Set(algorithms.map((a) => a.category).filter(Boolean))].sort();
  const needle = q.trim().toLowerCase();
  const list = algorithms.filter((a) => [a.title, ...Object.values(a.fields)].join('\n').toLowerCase().includes(needle) && (!cat || a.category === cat)).sort((a, b) => b.date.localeCompare(a.date));
  const current = algorithms.find((a) => a.id === open);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <input id="asearch" type="search" className="input min-w-0 flex-1" placeholder="Алгоритм іздеу…" aria-label="Іздеу" value={q} onChange={(e) => setQ(e.target.value)} />
        <select id="acat" aria-label="Санат" className="input !w-auto" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Барлық санат</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
        <button className="btn primary" onClick={() => setForm(true)}><Plus size={16} />Жаңа алгоритм</button>
      </div>
      {form && <AlgorithmForm onDone={() => setForm(false)} />}
      {!list.length && <Empty>Алгоритм жоқ. Kaizen Session ішінде немесе осы жерде жасаңыз.</Empty>}
      <div className="grid gap-3 md:grid-cols-2">
        {list.map((a) => (
          <button key={a.id} className="card !gap-1 text-left" onClick={() => setOpen(a.id)}>
            <b className="break-words">{a.title}</b><p className="muted line-clamp-2">{a.fields.problem}</p><p className="text-xs text-mute">{a.category ? a.category + ' · ' : ''}{shortDate(a.date)}</p>
          </button>
        ))}
      </div>
      {current && <AlgorithmView a={current} onClose={() => setOpen(null)} />}
    </>
  );
}
function AlgorithmView({ a, onClose }: { a: Algorithm & { id: string }; onClose: () => void }) {
  const [edit, setEdit] = useState(false);
  const [checked, setChecked] = useState<number[]>([]);
  const steps = (a.fields.steps ?? '').split('\n').map((s) => s.trim()).filter(Boolean);
  return (
    <Drawer title={a.title} sub={shortDate(a.date) + (a.sessionDate ? ' · Kaizen Session' : '')} onClose={onClose}>
      {edit ? <AlgorithmForm id={a.id} initial={a} onDone={() => setEdit(false)} /> : (
        <>
          {ALG_FIELDS.filter(([k]) => k !== 'steps' && a.fields[k]?.trim()).map(([k, l]) => <div key={k}><div className="text-sm text-mute">{l}</div><p className="whitespace-pre-wrap break-words">{a.fields[k]}</p></div>)}
          {steps.length > 0 && (
            <div className="flex flex-col gap-1">
              <div className="text-sm text-mute">Қазір қолдану: қадамдарды белгілеңіз ({checked.length}/{steps.length})</div>
              {steps.map((s, i) => <label key={i} className="row"><input type="checkbox" className="h-5 w-5 shrink-0" checked={checked.includes(i)} onChange={() => setChecked(checked.includes(i) ? checked.filter((x) => x !== i) : [...checked, i])} /><span className="break-words">{i + 1}. {s}</span></label>)}
            </div>
          )}
          <div className="flex gap-2"><button className="btn primary" onClick={() => setEdit(true)}>Өзгерту</button><DeleteButton onDelete={() => { remove(a.id); onClose(); }} /></div>
        </>
      )}
    </Drawer>
  );
}

function Periods({ sessions, algorithms, year }: { sessions: { date: string; status: string; minutes: number }[]; algorithms: { date: string }[]; year: string }) {
  const row = (label: string, match: (d: string) => boolean) => {
    const all = sessions.filter((s) => s.date.startsWith(year) && match(s.date)), done = all.filter((s) => s.status === 'done');
    return <tr key={label} className="border-t border-line"><td className="py-1">{label}</td><td>{all.length}</td><td>{done.length}</td><td>{+(done.reduce((a, s) => a + s.minutes, 0) / 60).toFixed(1)}</td><td>{algorithms.filter((a) => a.date.startsWith(year) && match(a.date)).length}</td></tr>;
  };
  return (
    <details className="card"><summary className="cursor-pointer font-semibold">{year}: айлық, тоқсандық, жылдық статистика</summary>
      <div className="overflow-x-auto"><table className="w-full text-sm tabular-nums">
        <thead className="text-left text-mute"><tr><th>Кезең</th><th>Сессия</th><th>Аяқталған</th><th>Сағат</th><th>Алгоритм</th></tr></thead>
        <tbody>{MONTHS.map((n, i) => row(n, (d) => parse(d).m === i + 1))}{[1, 2, 3, 4].map((q) => row(q + '-тоқсан', (d) => calQuarter(d) === q))}{row('Жыл', () => true)}</tbody>
      </table></div>
    </details>
  );
}
