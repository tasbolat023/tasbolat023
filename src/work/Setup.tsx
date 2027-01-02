// Баптау: жұмыс кестесі, мерекелер, хабарлама, деректер
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Download, Upload } from 'lucide-react';
import { Card, DeleteButton, Empty, Head, Tabs } from '../components/ui';
import * as store from '../lib/store';
import * as sync from '../lib/sync';
import { WEEKDAYS, WD, isDate, parse, shortDate } from '../lib/dates';
import { fileName, saveFile } from '../lib/export';
import { when } from '../lib/log';
import { isPhotos } from '../lib/backup';
import { holidays } from './model';
import type { WPlan } from './types';
import { importWork, restoreWork, saveSet, setDay, setDays, tasksCSV, workJSON } from './data';
import { DateIn, useCtx } from './parts';

export const planText = (p: WPlan) => `${p.mode === 'cycle' ? `${p.on} күн жұмыс, ${p.off} күн демалыс` : p.days.length ? `${p.days.map((d) => WD[d]).join(', ')} (${p.days.length} жұмыс, ${7 - p.days.length} демалыс)` : 'жұмыс күні жоқ'}${p.start && p.end ? ` · ${p.start}–${p.end}` : ''}`;
function Schedule() {
  const { set, today, say } = useCtx(), plans = [...set.plans].sort((a, b) => b.from.localeCompare(a.from)), last = plans[0], [edit, setEdit] = useState(!last), [err, setErr] = useState('');
  const [p, setP] = useState<WPlan>(() => last ?? { from: `${today.slice(0, 4)}-01-01`, mode: 'week', days: [], on: 2, off: 2, start: '09:00', end: '18:00', lunch: 60 }), up = (x: Partial<WPlan>) => { setP({ ...p, ...x }); setErr(''); };
  const save = () => { if (!isDate(p.from)) return setErr('Қай күннен басталатынын көрсетіңіз.'); if (p.mode === 'week' && !p.days.length) return setErr('Жұмыс істейтін күндеріңізді белгілеңіз.'); saveSet({ plans: [...set.plans.filter((x) => x.from !== p.from), p].sort((a, b) => a.from.localeCompare(b.from)) }); setEdit(false); say('Кесте сақталды'); };
  const num = (id: string, label: string, v: number, f: (n: number) => void, min: number) => <label className="lbl" htmlFor={id}>{label}<input id={id} type="number" inputMode="numeric" min={min} max={31} className="input" value={v} onChange={(e) => f(Math.min(31, Math.max(min, Math.round(+e.target.value) || min)))} /></label>;
  return <Card title="Жұмыс кестесі" action={!edit && <button className="btn" onClick={() => { setP(last ? { ...last, from: today } : p); setEdit(true); }}>Өзгерту</button>}>
    {!edit && plans.map((x, i) => <div key={x.from} className="row justify-between bg-soft" data-plan><span className="min-w-0 text-sm"><b>{planText(x)}</b><span className="block text-mute">{shortDate(x.from)} бастап{i === 0 ? ', қазіргі' : ''}</span></span>{plans.length > 1 && <DeleteButton onDelete={() => saveSet({ plans: set.plans.filter((y) => y.from !== x.from) })} />}</div>)}
    {edit && <div className="flex flex-col gap-3">
      <Tabs value={p.mode} onChange={(mode) => up({ mode })} items={[['week', 'Апта күндерімен'], ['cycle', 'Ауысыммен (2/2, 3/1…)']]} />
      {p.mode === 'week' ? <div className="flex flex-col gap-1.5"><span className="text-sm text-mute">Жұмыс істейтін күндерім</span><div className="grid grid-cols-7 gap-1" role="group" aria-label="Жұмыс күндері">{WD.map((w, i) => <button key={w} type="button" aria-label={WEEKDAYS[i]} aria-pressed={p.days.includes(i)} className={`min-h-[44px] rounded-lg text-sm font-semibold ${p.days.includes(i) ? 'bg-ok text-white dark:text-black' : 'bg-soft text-mute'}`} onClick={() => up({ days: p.days.includes(i) ? p.days.filter((d) => d !== i) : [...p.days, i].sort() })}>{w}</button>)}</div><p className="text-sm">Аптасына <b>{p.days.length}</b> күн жұмыс, <b>{7 - p.days.length}</b> күн демалыс.</p></div>
        : <div className="grid grid-cols-2 gap-2">{num('s-on', 'Қатарынан жұмыс күні', p.on, (on) => up({ on }), 1)}{num('s-off', 'Қатарынан демалыс күні', p.off, (off) => up({ off }), 0)}</div>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3"><label className="lbl" htmlFor="s-start">Басталуы<input id="s-start" type="time" className="input" value={p.start} onChange={(e) => up({ start: e.target.value })} /></label><label className="lbl" htmlFor="s-end">Аяқталуы<input id="s-end" type="time" className="input" value={p.end} onChange={(e) => up({ end: e.target.value })} /></label><label className="lbl" htmlFor="s-lunch">Үзіліс, мин<input id="s-lunch" type="number" inputMode="numeric" min={0} max={240} className="input" value={p.lunch} onChange={(e) => up({ lunch: Math.min(240, Math.max(0, Math.round(+e.target.value) || 0)) })} /></label></div>
      <DateIn id="s-from" label={p.mode === 'cycle' ? 'Бірінші жұмыс күні (ауысым осыдан саналады)' : 'Қай күннен бастап'} value={p.from} onSave={(from) => up({ from })} />{plans.length > 0 && <p className="muted">Бұл күнге дейінгі есеп бұрынғы кестемен қалады.</p>}
      {err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}<div className="flex gap-2"><button className="btn primary" onClick={save}>Кестені сақтау</button>{last && <button className="btn" onClick={() => setEdit(false)}>Болдырмау</button>}</div>
    </div>}
  </Card>;
}
function Holidays() {
  const { set, days, today, say } = useCtx(), [y, setY] = useState(String(Math.max(2027, parse(today).y))), list = holidays(+y, set), [off, setOff] = useState<string[]>([]), [open, setOpen] = useState(false), fresh = list.filter((h) => !days.get(h.date)?.status), pick = fresh.filter((h) => !off.includes(h.date));
  const mine = [...days.values()].filter((d) => d.date.startsWith(y) && (d.status === 'holiday' || d.status === 'moved' || d.status === 'extra')).sort((a, b) => a.date.localeCompare(b.date));
  return <Card title="Мерекелер" action={<Tabs value={y} onChange={(v) => { setY(v); setOff([]); }} items={[0, 1].map((i) => String(Math.max(2027, parse(today).y) + i)).map((v) => [v, v])} />}>
    {!set.plans.length ? <Empty>Алдымен жұмыс кестесін сақтаңыз: демалысқа түскен мерекенің қай күнге ауысатыны соған байланысты.</Empty> : <>
      {fresh.length > 0 && !open && <button className="btn self-start" onClick={() => setOpen(true)}>Қазақстан мерекелерін қосу ({fresh.length})</button>}
      {open && fresh.length > 0 && <div className="flex flex-col gap-1" data-holidays>{fresh.map((h) => <label key={h.date} className="row"><input type="checkbox" className="h-5 w-5 shrink-0" checked={!off.includes(h.date)} onChange={() => setOff(off.includes(h.date) ? off.filter((x) => x !== h.date) : [...off, h.date])} /><span className="min-w-0 flex-1 text-sm">{h.status === 'moved' ? '🟡' : '🔵'} {h.title}</span><span className="shrink-0 text-sm tabular-nums text-mute">{shortDate(h.date).slice(0, 5)}</span></label>)}
        <p className="muted">{y === '2027' ? 'Құрбан айт күні алдын ала есеп бойынша, бір күнге жылжуы мүмкін. Үкімет қосымша ауыстырған күндерді күнтізбеден қолмен белгілеңіз.' : 'Құрбан айт пен үкімет ауыстырған күндер бұл тізімде жоқ: жарияланғанда күнтізбеден қолмен белгілеңіз.'}</p>
        <button className="btn primary self-start" disabled={!pick.length} onClick={() => { setDays(pick.map((h) => ({ date: h.date, status: h.status, title: h.title }))); setOpen(false); say(`${pick.length} күн қосылды`); }}>Таңдалғанын қосу ({pick.length})</button></div>}
      {mine.length > 0 && <div className="flex flex-col">{mine.map((d) => <div key={d.date} className="row justify-between"><span className="min-w-0 text-sm">{d.status === 'holiday' ? '🔵' : d.status === 'moved' ? '🟡' : '🔴'} {d.title || 'Атаусыз'} <span className="tabular-nums text-mute">· {shortDate(d.date).slice(0, 5)}</span></span><button className="btn" aria-label={`${shortDate(d.date)}: алып тастау`} onClick={() => { setDay(d.date, { status: '', title: '' }); say('Алынды', () => setDay(d.date, { status: d.status, title: d.title })); }}>Алу</button></div>)}</div>}
    </>}
  </Card>;
}
function Notify() {
  const { set } = useCtx(), can = 'Notification' in window, [perm, setPerm] = useState(can ? Notification.permission : 'denied');
  return <Card title="Хабарламалар"><label className="flex min-h-[40px] items-center gap-2"><input id="s-notify" type="checkbox" className="h-5 w-5" checked={set.notify} onChange={async () => { if (!set.notify && can && Notification.permission === 'default') setPerm(await Notification.requestPermission()); saveSet({ notify: !set.notify }); }} />Күн басында мерзімдерді еске салу</label>
    {set.notify && perm !== 'granted' && <p className="text-sm text-warn">Бұл құрылғы хабарлама шығаруға рұқсат бермеген. Ескерту тек қосымшаның ішінде көрінеді.</p>}<p className="muted">Хабарлама қосымша ашық тұрғанда келеді. Жабық кезде де еске салсын десеңіз, тапсырмадағы «Телефон күнтізбесіне қосу» батырмасын пайдаланыңыз.</p></Card>;
}
function Data() {
  const c = useCtx(), { say } = c, file = useRef<HTMLInputElement>(null), [snaps, setSnaps] = useState<store.SnapshotInfo[]>([]), [msg, setMsg] = useState(''), [show, setShow] = useState(false), s = useSyncExternalStore(sync.subscribeSync, sync.syncState);
  const load = () => store.snapshotList().then((l) => setSnaps(l.filter((x) => !isPhotos(x.name)).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))), () => {}); useEffect(() => { void load(); }, []);
  const read = async (f?: File) => { if (!f) return; try { const n = await importWork(await f.text()); setMsg(n ? `${n} жазба қосылды не жаңартылды.` : 'Жаңа ештеңе жоқ: бәрі бұрыннан бар.'); void load(); } catch { setMsg('Бұл файл танылмады. Осы қосымшадан алынған JSON файлын таңдаңыз.'); } };
  return <Card title="Деректер">
    <p className="text-sm">{s.email ? `Құрылғылар арасында синхрондалады${s.last ? `, соңғысы ${when(s.last)}` : ''}.` : 'Дерек осы құрылғыда сақталады.'} Қосымша ашық кезде өзгеріс болса, әр 5 минут сайын көшірме жасалады.</p>
    <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => void saveFile(fileName('jumys', 'json'), workJSON(), 'application/json').then((x) => say(x))}><Download size={15} />Толық көшірме (JSON)</button><button className="btn" onClick={() => void saveFile(fileName('jumys', 'csv'), tasksCSV(c), 'text/csv').then((x) => say(x))}><Download size={15} />Тапсырмалар (Excel, CSV)</button><button className="btn" onClick={() => file.current?.click()}><Upload size={15} />Файлдан енгізу</button><input ref={file} type="file" accept=".json,application/json" className="sr-only" aria-label="Жұмыс көшірмесін енгізу" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} /></div>
    <p className="muted">Енгізгенде қайталанған жазба пайда болмайды: бірдей жазбаның жаңарағы қалады. Жеке бөлімдерге тиіспейді.</p>
    <button className="btn self-start" aria-expanded={show} onClick={() => setShow(!show)}>Бұрынғы күйге қайтару</button>
    {show && <div className="flex flex-col gap-1" data-snaps>{!snaps.length && <Empty>Әзірге көшірме жоқ.</Empty>}{snaps.slice(0, 20).map((x) => <div key={x.name} className="row justify-between bg-soft"><span className="text-sm">{x.name}</span><DeleteButton label="Қайтару" confirm="Растау: тек жұмыс" onDelete={() => void restoreWork(x.name).then(() => { setMsg('Жұмыс бөлімі сол күйге қайтты. Артық жазбалар себетте.'); void load(); }, () => setMsg('Қайтару мүмкін болмады.'))} /></div>)}</div>}
    {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
  </Card>;
}
export default function Setup({ theme, setTheme }: { theme: string; setTheme: (t: string) => void }) {
  return <><Head title="Баптау" /><Schedule /><Holidays /><Notify /><Data /><Card title="Түсі"><Tabs value={theme} onChange={setTheme} items={[['light', 'Жарық'], ['dark', 'Қараңғы']]} /></Card></>;
}
