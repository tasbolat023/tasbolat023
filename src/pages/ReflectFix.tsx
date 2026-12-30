import React, { useState } from 'react';
import { Copy } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, ENTRY_FIELDS, OLD_ENTRY_FIELDS, type Entry } from '../lib/types';
import { shortDate, weekday, WEEKDAYS, todayKZ } from '../lib/dates';
import { periodOf, periodLabel, shiftPeriod, type Period } from '../lib/period';
import { exportJSON } from '../lib/backup';
import { Card, Empty, Stepper, Tabs } from '../components/ui';

const textOf = (e: Entry) => [e.text, ...[...ENTRY_FIELDS, ...OLD_ENTRY_FIELDS].filter(([k]) => e.fields[k]?.trim()).map(([k, label]) => `${label} ${e.fields[k]}`)].map((x) => x?.trim()).filter(Boolean).join('\n');

// ескі «Жалпы заметки» жазбаларын бос тұрған күндердің фиксациясына көшіру; түпнұсқа өзгермейді
function CopyOld() {
  const entries = store.useList('entry'), reflects = store.useList('reflect');
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const has = new Set(reflects.filter((r) => r.fields.fix?.trim()).map((r) => r.date));
  const byDate = new Map<string, string[]>();
  for (const e of [...entries].sort((a, b) => a.id.localeCompare(b.id))) {
    const text = textOf(e);
    if (text && !has.has(e.date)) byDate.set(e.date, [...(byDate.get(e.date) ?? []), text]);
  }
  const run = async () => {
    setBusy(true);
    try {
      const count = store.allRecords().filter((r) => !r.deleted).length;
      await store.saveSnapshot({ name: `${todayKZ()} заметкаларды көшіру алдында`, json: exportJSON(), count }, true);
      store.putMany('reflect', [...byDate].map(([date, texts]) => {
        const id = `reflect:${date}`, old = store.get<'reflect'>(id);
        return [id, { ...DEFAULTS.reflect, ...old, date, fields: { ...old?.fields, fix: texts.join('\n') } }];
      }));
      setMsg(`${byDate.size} күннің жазбасы көшірілді.`);
    } catch { setMsg('Көшіру орындалмады, ештеңе өзгерген жоқ.'); }
    setBusy(false);
  };
  if (!byDate.size && !msg) return null;
  return (
    <Card title="Ескі заметкалар">
      {byDate.size > 0 && <><p className="muted">«Жалпы заметки» ішіндегі {byDate.size} күннің жазбасын осында көшіруге болады. Түпнұсқасы өшпейді.</p>
        <button className="btn self-start" disabled={busy} onClick={() => void run()}>Фиксацияға көшіру</button></>}
      {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
    </Card>
  );
}

export default function ReflectFix({ today, go }: { today: string; go: (p: string) => void }) {
  const all = store.useList('reflect');
  const [p, setP] = useState<Period>(() => periodOf('m', today)), [msg, setMsg] = useState('');
  const list = all.filter((r) => r.date >= p.from && r.date <= p.to && r.fields.fix?.trim()).sort((a, b) => a.date.localeCompare(b.date));
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${periodLabel(p)}\n` + list.map((r) => `${shortDate(r.date)} – ${r.fields.fix.trim()}`).join('\n')); setMsg(`${list.length} жазба көшірілді.`); }
    catch { setMsg('Көшіру мүмкін болмады.'); }
  };
  return (
    <>
      <Tabs value={p.unit} onChange={(u) => { setMsg(''); setP(periodOf(u as 'w' | 'm' | 'y', today)); }} items={[['w', 'Апталық'], ['m', 'Айлық'], ['y', 'Жылдық']]} />
      <div className="flex justify-center"><Stepper name="кезең" label={p.unit === 'w' ? `${shortDate(p.from).slice(0, 5)} – ${shortDate(p.to).slice(0, 5)}` : periodLabel(p)} onPrev={() => { setMsg(''); setP(shiftPeriod(p, -1)); }} onNext={() => { setMsg(''); setP(shiftPeriod(p, 1)); }} /></div>
      <Card title={`Фиксациялар: ${list.length}`}>
        {!list.length && <Empty>Бұл кезеңде фиксация жоқ.</Empty>}
        {list.map((r) => (
          <button key={r.date} className="row items-start gap-3 text-left" data-fix={r.date} onClick={() => go('reflect/d/' + r.date)}>
            <span className="shrink-0 text-sm tabular-nums text-mute">{shortDate(r.date).slice(0, 5)}<br />{WEEKDAYS[weekday(r.date)].slice(0, 3)}</span>
            <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm">{r.fields.fix}</span>
          </button>
        ))}
        {list.length > 0 && <button className="btn self-start" onClick={() => void copy()}><Copy size={16} />Бәрін көшіру</button>}
        {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
      </Card>
      <CopyOld />
    </>
  );
}
