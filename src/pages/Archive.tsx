import React, { useState } from 'react';
import { useList } from '../lib/store';
import { MONTHS, WEEKDAYS, weekday, shortDate, longDate, parse, calQuarter } from '../lib/dates';
import { ENTRY_FIELDS, OLD_ENTRY_FIELDS, ENTRY_TYPES } from '../lib/types';
import { Plus, Copy } from 'lucide-react';
import { useToday } from '../components/ui';
import { newId } from '../lib/store';
import { Card, Head, Empty } from '../components/ui';
import { EntryDrawer } from '../components/EntryEditor';

export default function Archive({ go }: { go: (p: string) => void }) {
  const entries = useList('entry');
  const [q, setQ] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [year, setYear] = useState(''), [month, setMonth] = useState(''), [quarter, setQuarter] = useState('');
  const [open, setOpen] = useState<{ date: string; id: string } | null>(null);
  const [type, setType] = useState('');
  const today = useToday();
  const [limit, setLimit] = useState(50);
  const years = [...new Set(entries.map((e) => e.date.slice(0, 4)))].sort();
  const needle = q.trim().toLowerCase();
  const list = entries.filter((e) =>
    (!needle || [e.text, ...Object.values(e.fields)].join('\n').toLowerCase().includes(needle)) &&
    (!from || e.date >= from) && (!to || e.date <= to) && (!year || e.date.startsWith(year)) &&
    (!month || parse(e.date).m === +month) && (!quarter || calQuarter(e.date) === +quarter) && (!type || e.type === type),
  ).sort((a, b) => b.date.localeCompare(a.date));
  const [msg, setMsg] = useState('');
  const asText = (e: (typeof list)[number]) => [`${shortDate(e.date)}, ${WEEKDAYS[weekday(e.date)]} · ${e.type}`, e.text,
    ...[...ENTRY_FIELDS, ...OLD_ENTRY_FIELDS].filter(([k]) => e.fields[k]?.trim()).map(([k, label]) => `${label} ${e.fields[k]}`)].filter(Boolean).join('\n');
  const copy = (items: typeof list) => {
    const fail = () => setMsg('Көшіру мүмкін болмады.');
    try { navigator.clipboard.writeText(items.map(asText).join('\n\n')).then(() => setMsg(`${items.length} жазба көшірілді.`), fail); } catch { fail(); }
    setTimeout(() => setMsg(''), 3000);
  };
  const [picked, setPicked] = useState<string[]>([]);
  const chosen = entries.filter((e) => picked.includes(e.id)).sort((a, b) => b.date.localeCompare(a.date));
  const reset = () => { setQ(''); setFrom(''); setTo(''); setYear(''); setMonth(''); setQuarter(''); setType(''); };
  return (
    <>
      <Head title="Ескі заметкалар" sub={`${list.length} / ${entries.length} жазба · жаңасынан ескісіне`}>
        <button className="btn primary" onClick={() => setOpen({ date: today, id: newId('entry') })}><Plus size={16} />Жаңа заметка</button>
      </Head>
      <Card>
        <input id="search" type="search" className="input" placeholder="Мәтін бойынша іздеу…" aria-label="Іздеу" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <label className="lbl">Басынан<input id="from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="lbl">Дейін<input id="to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <label className="lbl">Жыл<select id="year" className="input" value={year} onChange={(e) => setYear(e.target.value)}><option value="">Бәрі</option>{years.map((v) => <option key={v}>{v}</option>)}</select></label>
          <label className="lbl">Ай<select id="month" className="input" value={month} onChange={(e) => setMonth(e.target.value)}><option value="">Бәрі</option>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></label>
          <label className="lbl">Тоқсан<select id="quarter" className="input" value={quarter} onChange={(e) => setQuarter(e.target.value)}><option value="">Бәрі</option>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}-тоқсан</option>)}</select></label>
        </div>
        <select id="type" aria-label="Жазба түрі" className="input" value={type} onChange={(e) => setType(e.target.value)}><option value="">Барлық түр</option>{ENTRY_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        <button className="self-start text-sm font-semibold text-accent" onClick={reset}>Сүзгіні тазарту</button>
      </Card>
      {list.length > 0 && (
        <div className="sticky top-2 z-10 flex flex-wrap gap-2 rounded-xl border border-line bg-card p-2">
          <button className="btn" onClick={() => copy(list)}><Copy size={16} />Бәрін көшіру ({list.length})</button>
          {chosen.length > 0 && <>
            <button className="btn primary" onClick={() => copy(chosen)}><Copy size={16} />Таңдалғанын көшіру ({chosen.length})</button>
            <button className="btn" onClick={() => setPicked([])}>Белгіні алу</button>
          </>}
          {msg && <p role="status" className="w-full text-sm font-semibold">{msg}</p>}
        </div>
      )}
      {!list.length && <Empty>{entries.length ? 'Сүзгіге сай жазба табылмады.' : 'Күнтізбеде жазған әр жазбаңыз осында пайда болады.'}</Empty>}
      {list.slice(0, limit).map((e) => (
        <div key={e.id} className="flex flex-col gap-1">
        <button className="card !gap-1 text-left" data-entry={e.date} onClick={() => setOpen({ date: e.date, id: e.id })}>
          <b>{longDate(e.date)} <span className="font-normal text-mute">· {WEEKDAYS[weekday(e.date)]} · {e.type}</span></b>
          {e.text && <p className="line-clamp-4 whitespace-pre-wrap break-words">{e.text}</p>}
          {[...ENTRY_FIELDS, ...OLD_ENTRY_FIELDS].filter(([k]) => e.fields[k]?.trim()).map(([k, label]) => (
            <p key={k} className="line-clamp-2 break-words text-sm"><span className="text-mute">{label} </span>{e.fields[k]}</p>
          ))}
        </button>
        <label className="btn self-end">
          <input type="checkbox" className="h-5 w-5" data-pick={e.date} checked={picked.includes(e.id)} onChange={() => setPicked((p) => (p.includes(e.id) ? p.filter((x) => x !== e.id) : [...p, e.id]))} />
          Белгілеу
        </label>
        </div>
      ))}
      {list.length > limit && <button className="btn self-center" onClick={() => setLimit(limit + 50)}>Тағы көрсету</button>}
      {open && <EntryDrawer date={open.date} entryId={open.id} go={go} onClose={() => setOpen(null)} />}
    </>
  );
}
