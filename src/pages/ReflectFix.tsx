import React, { useState } from 'react';
import { Copy } from 'lucide-react';
import { shortDate, weekday, WEEKDAYS } from '../lib/dates';
import { periodOf, periodLabel, shiftPeriod, type Period } from '../lib/period';
import { useFixes } from '../reflect/fix';
import { Card, Empty, Stepper, Tabs } from '../components/ui';

export default function ReflectFix({ today, go }: { today: string; go: (p: string) => void }) {
  const all = useFixes();
  const [p, setP] = useState<Period>(() => periodOf('m', today)), [msg, setMsg] = useState('');
  const list = [...all].map(([date, text]) => ({ date, text })).filter((r) => r.date >= p.from && r.date <= p.to && r.text.trim()).sort((a, b) => b.date.localeCompare(a.date));
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${periodLabel(p)}\n` + list.map((r) => `${shortDate(r.date)} – ${r.text.trim()}`).join('\n')); setMsg(`${list.length} жазба көшірілді.`); }
    catch { setMsg('Көшіру мүмкін болмады.'); }
  };
  return (
    <>
      <Tabs value={p.unit} onChange={(u) => { setMsg(''); setP(periodOf(u as 'w' | 'm' | 'y', today)); }} items={[['w', 'Апталық'], ['m', 'Айлық'], ['y', 'Жылдық']]} />
      <div className="flex justify-center"><Stepper name="кезең" label={p.unit === 'w' ? `${shortDate(p.from).slice(0, 5)} – ${shortDate(p.to).slice(0, 5)}` : periodLabel(p)} onPrev={() => { setMsg(''); setP(shiftPeriod(p, -1)); }} onNext={() => { setMsg(''); setP(shiftPeriod(p, 1)); }} /></div>
      <Card title={`Фиксациялар: ${list.length}`}>
        {!list.length && <Empty>Бұл кезеңде фиксация жоқ.</Empty>}
        {list.length > 0 && <button className="btn self-start" onClick={() => void copy()}><Copy size={16} />Бәрін көшіру</button>}
        {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
        {list.map((r) => (
          <button key={r.date} className="row items-start gap-3 text-left" data-fix={r.date} onClick={() => go('reflect/d/' + r.date)}>
            <span className="shrink-0 text-sm tabular-nums text-mute">{shortDate(r.date).slice(0, 5)}<br />{WEEKDAYS[weekday(r.date)].slice(0, 3)}</span>
            <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm">{r.text}</span>
          </button>
        ))}
      </Card>
    </>
  );
}
