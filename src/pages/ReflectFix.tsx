import React, { useState } from 'react';
import { Copy } from 'lucide-react';
import { shortDate, weekday, WEEKDAYS } from '../lib/dates';
import { periodOf, periodLabel, shiftPeriod, type Period } from '../lib/period';
import { useFixes } from '../reflect/fix';
import { Card, Empty, Stepper, Tabs } from '../components/ui';

export default function ReflectFix({ today, go }: { today: string; go: (p: string) => void }) {
  const all = useFixes();
  const [p, setP] = useState<Period>(() => periodOf('m', today)), [every, setEvery] = useState(true), [q, setQ] = useState(''), [limit, setLimit] = useState(60), [msg, setMsg] = useState('');
  const need = q.trim().toLowerCase(), whole = every || !!need; // іздегенде барлық уақыт қаралады
  const list = [...all].map(([date, text]) => ({ date, text })).filter((r) => (whole || (r.date >= p.from && r.date <= p.to)) && r.text.trim() && (!need || r.text.toLowerCase().includes(need) || shortDate(r.date).includes(need))).sort((a, b) => b.date.localeCompare(a.date));
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${need ? `Іздеу: ${q.trim()}` : every ? 'Барлық фиксация' : periodLabel(p)}\n` + list.map((r) => `${shortDate(r.date)} – ${r.text.trim()}`).join('\n')); setMsg(`${list.length} жазба көшірілді.`); }
    catch { setMsg('Көшіру мүмкін болмады.'); }
  };
  return (
    <>
      <input type="search" className="input" aria-label="Фиксациядан іздеу" placeholder="Барлық жазбадан іздеу" value={q} onChange={(e) => { setQ(e.target.value); setMsg(''); setLimit(60); }} />
      {!need && <Tabs value={every ? 'all' : p.unit} onChange={(u) => { setMsg(''); setLimit(60); setEvery(u === 'all'); if (u !== 'all') setP(periodOf(u as 'w' | 'm' | 'y', today)); }} items={[['all', 'Барлығы'], ['w', 'Апталық'], ['m', 'Айлық'], ['y', 'Жылдық']]} />}
      {!whole && <div className="flex justify-center"><Stepper name="кезең" label={p.unit === 'w' ? `${shortDate(p.from).slice(0, 5)} – ${shortDate(p.to).slice(0, 5)}` : periodLabel(p)} onPrev={() => { setMsg(''); setP(shiftPeriod(p, -1)); }} onNext={() => { setMsg(''); setP(shiftPeriod(p, 1)); }} /></div>}
      <Card title={`Фиксациялар: ${list.length}`}>
        {!list.length && <Empty>{need ? 'Ештеңе табылмады.' : every ? 'Әзірге жазба жоқ.' : 'Бұл кезеңде фиксация жоқ.'}</Empty>}
        {list.length > 0 && <button className="btn self-start" onClick={() => void copy()}><Copy size={16} />Бәрін көшіру</button>}
        {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
        {list.slice(0, limit).map((r) => (
          <button key={r.date} className="row items-start gap-3 text-left" data-fix={r.date} onClick={() => go('reflect/d/' + r.date)}>
            <span className="shrink-0 text-sm tabular-nums text-mute">{shortDate(r.date).slice(0, 5)}<br />{whole && <>{r.date.slice(0, 4)}<br /></>}{WEEKDAYS[weekday(r.date)].slice(0, 3)}</span>
            <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm">{r.text}</span>
          </button>
        ))}
        {list.length > limit && <button className="btn self-center" onClick={() => setLimit(limit + 60)}>Тағы көрсету ({list.length - limit})</button>}
      </Card>
    </>
  );
}
