// «Өзіңді бақыла»: кез келген сәтте тіркеу, күнтізбе, қайталанатын сценарийлер; «Меняю!» — сол жазбаның жылдам түрі
import React, { useState } from 'react';
import * as store from '../lib/store';
import { addMonths, daysInMonth, iso, isDate, longDate, MONTHS, parse, weekday, WD, shortDate } from '../lib/dates';
import { Card, DeleteButton, Empty, Field, Stepper, useToday } from '../components/ui';
import { addProblem } from '../kaizen/parts';
import { EMOTIONS } from './content';
import { LOGF, actsOf, fits, has, mainOf, scenes, type Data, type Log, type Pat } from './model';
import { addLog } from './data';

export const toKaizen = (title: string, date: string, part: { what?: string; why?: string; effect?: string; solution?: string }) => { const id = addProblem(title, date); store.patch('problem', id, part); return id; };

// бұрынғы әрекетті қайта жазбай, бір басып таңдау: сөзі бірдей болса, санау да дәл шығады
const Acts = ({ list, on, pick }: { list: string[]; on?: string; pick: (t: string) => void }) => <div className="flex flex-wrap gap-1.5" data-acts role="group" aria-label="Бұрынғы әрекеттер">{list.map((t) => <button key={t} type="button" aria-pressed={on === t} className={`btn !h-auto !min-h-[40px] whitespace-normal !px-3 py-1.5 text-left text-sm ${on === t ? 'primary' : ''}`} onClick={() => pick(on === t ? '' : t)}>{t}</button>)}</div>;

export function LogForm({ id, onDone }: { id: string; onDone: () => void }) {
  const r = store.useRec<'nlog'>(id), logs = store.useList('nlog'), pats = store.useList('npattern'); if (!r) return null;
  const acts = actsOf(logs.filter((l) => l.run === r.run) as Log[], (pats as Pat[]).filter((p) => p.run === r.run), store.get<'nprog'>(r.run)?.fields.main, id);
  const set = (p: Partial<Log>) => store.patch('nlog', id, p), f = (k: string, v: string) => set({ fields: { ...store.get<'nlog'>(id)!.fields, [k]: v } }), own = r.emotion && !EMOTIONS.includes(r.emotion);
  const text = (k: string) => { const l = LOGF.find((x) => x[0] === k)![1]; return <Field key={k} id={'nl-' + k} label={l} rows={1} value={r.fields[k] ?? ''} onChange={(v) => f(k, v)} />; };
  return <div className="flex flex-col gap-3 rounded-xl bg-soft p-3" data-log-form>
    <div className="grid grid-cols-2 gap-2"><label className="lbl min-w-0">Күні<input type="date" className="input" value={r.date} onChange={(e) => isDate(e.target.value) && set({ date: e.target.value })} /></label><label className="lbl min-w-0">Уақыты<input id="nl-time" type="time" className="input" value={r.time} onChange={(e) => /^\d\d:\d\d$/.test(e.target.value) && set({ time: e.target.value })} /></label></div>
    {text('situation')}{text('thought')}
    <div className="flex flex-col gap-1.5"><span className="text-sm text-mute">Эмоция</span><div className="flex flex-wrap gap-1.5">{EMOTIONS.map((e) => <button key={e} type="button" aria-pressed={r.emotion === e} className={`btn !min-h-[36px] !px-3 text-sm ${r.emotion === e ? 'primary' : ''}`} onClick={() => set({ emotion: r.emotion === e ? '' : e })}>{e}</button>)}</div><input className="input" aria-label="Басқа эмоция" placeholder="Басқасын жазу" value={own ? r.emotion : ''} onChange={(e) => set({ emotion: e.target.value })} /></div>
    <div className="flex flex-col gap-1.5"><span className="text-sm text-mute">Күші: {r.power ? `${r.power}/10` : 'белгіленбеген'}</span><div className="grid grid-cols-10 gap-1" role="group" aria-label="Эмоцияның күші">{Array.from({ length: 10 }, (_, i) => <button key={i} type="button" aria-label={`Күші ${i + 1}`} aria-pressed={r.power === i + 1} className={`min-h-[40px] rounded-lg text-sm font-semibold ${i < r.power ? 'bg-accent text-white' : 'bg-card'}`} onClick={() => set({ power: r.power === i + 1 ? 0 : i + 1 })}>{i + 1}</button>)}</div></div>
    {text('body')}{text('auto')}{acts.length > 0 && (!has(r.fields.auto) || acts.includes(r.fields.auto)) && <Acts list={acts} on={r.fields.auto} pick={(t) => f('auto', t)} />}{text('fresh')}
    <div className="flex flex-col gap-1.5"><span className="text-sm text-mute">Ақыры қалай жасадым?</span><div className="grid grid-cols-2 gap-2">{([['old', 'Ескіше'], ['new', 'Жаңаша']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={r.took === k} className={`btn justify-center ${r.took === k ? 'primary' : ''}`} onClick={() => set({ took: r.took === k ? '' : k })}>{l}</button>)}</div></div>
    {text('result')}
    <p className="text-xs text-mute">Бәрін толтыру міндет емес. Жазғаныңыз өзі сақталады.</p>
    <div className="flex flex-wrap gap-2"><button className="btn primary" onClick={onDone}>Дайын</button><DeleteButton onDelete={() => { store.remove(id); onDone(); }} /></div>
  </div>;
}

// бір басу: «байқадым». Дайын баламасы бірден шығады
export function ShiftButton({ d }: { d: Data }) {
  const today = useToday(), [id, setId] = useState(''), [full, setFull] = useState(false), r = store.useRec<'nlog'>(id), n = d.logs.filter((l) => l.date === today).length;
  const main = mainOf(d)?.p.id, hit = (p: Pat) => (fits(p, r?.fields.auto) ? 2 : p.id === main ? 1 : 0), acts = actsOf(d.logs, d.patterns, main, id);
  const plans = [...new Set([...d.patterns].sort((a, b) => hit(b) - hit(a)).filter((p) => has(p.fields.replace)).map((p) => p.fields.replace.trim()))].slice(0, 3);
  if (r && full) return <LogForm id={id} onDone={() => { setFull(false); setId(''); }} />;
  return <div className="flex flex-col gap-2" data-shift>
    <div className="flex flex-wrap items-center gap-3"><button className="btn primary" onClick={() => setId(addLog(d.run.id))}>Меняю!</button><span className="text-sm text-mute">{n ? `Бүгін ${n} жазба` : 'Ескі ой келсе, басыңыз'}</span></div>
    {r && <div className="flex flex-col gap-2 rounded-xl bg-soft p-3" role="status"><b className="text-sm">Байқадыңыз. Бір терең дем алыңыз.</b>
      {acts.length > 0 && <><span className="text-sm text-mute">Не шықты?</span><Acts list={acts} on={r.fields.auto} pick={(t) => store.patch('nlog', id, { fields: { ...r.fields, auto: t } })} /></>}
      {plans.length ? <><span className="text-sm text-mute">Дайын баламаңыз:</span>{plans.map((p) => <button key={p} className="btn !h-auto whitespace-normal py-2 text-left" onClick={() => { store.patch('nlog', id, { took: 'new', fields: { ...r.fields, fresh: p } }); setId(''); }}>{p}</button>)}</> : <p className="text-sm">Қазір жаңа мен не істер еді? Соны істеңіз.</p>}
      <div className="grid grid-cols-2 gap-2"><button className="btn justify-center" onClick={() => { store.patch('nlog', id, { took: 'new' }); setId(''); }}>Жаңаша жасадым</button><button className="btn justify-center" onClick={() => { store.patch('nlog', id, { took: 'old' }); setId(''); }}>Ескіше кетті</button></div>
      <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => setFull(true)}>Толық жазу</button><button className="btn" onClick={() => { store.remove(id); setId(''); }}>Қате басылды</button></div></div>}
  </div>;
}

export function LogRow({ l }: { l: Log }) {
  const [open, setOpen] = useState(false); if (open) return <LogForm id={l.id} onDone={() => setOpen(false)} />;
  return <button className="row items-start gap-3 text-left" data-log={l.id} onClick={() => setOpen(true)}><span className="shrink-0 text-sm tabular-nums text-mute">{l.time}</span><span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]"><b>{l.emotion || 'Меняю!'}{l.power > 0 && ` ${l.power}/10`}</b>{LOGF.filter(([k]) => has(l.fields[k])).map(([k, t]) => <span key={k} className="block"><span className="text-mute">{t}: </span>{l.fields[k]}</span>)}</span>{l.took && <span className={`shrink-0 text-xs font-semibold ${l.took === 'new' ? 'text-ok' : 'text-mute'}`}>{l.took === 'new' ? 'жаңаша' : 'ескіше'}</span>}</button>;
}

export function Watch({ d }: { d: Data }) {
  const today = useToday(), [id, setId] = useState(''), [month, setMonth] = useState(today), [day, setDay] = useState(today), { y, m } = parse(month), first = iso(y, m, 1), sc = scenes(d.logs), [sent, setSent] = useState<string[]>([]);
  const on = (x: string) => ({ logs: d.logs.filter((l) => l.date === x).sort((a, b) => a.time.localeCompare(b.time)), sess: d.sess.filter((s) => s.date === x), fin: [...d.days.values()].filter((z) => z.doneAt && new Date(Date.parse(z.doneAt) + 5 * 3600000).toISOString().slice(0, 10) === x) }), sel = on(day);
  return <>
    <Card title="Өзіңді бақыла">{id ? <LogForm id={id} onDone={() => setId('')} /> : <><p className="text-sm text-mute">Сезім, ой не ескі әрекет шыққан сәтті жазыңыз. Бір ғана өрісін толтырсаңыз да болады.</p><button className="btn primary self-start" onClick={() => setId(addLog(d.run.id))}>Жаңа жазба</button></>}</Card>
    <Card title="Қайталанатын сценарийлер">{!sc.length && <Empty>Бір автоматты әрекет кемінде екі рет тіркелсе, осында өзі шығады.</Empty>}
      {sc.map((s) => <div key={s.logs[0].id} className="row flex-col !items-stretch gap-1" data-scene={s.count}><div className="flex justify-between gap-3"><b className="min-w-0 [overflow-wrap:anywhere]">{s.text}</b><span className="shrink-0 tabular-nums">{s.count} рет</span></div><span className="text-sm text-mute">{[s.emotion && `эмоциясы: ${s.emotion.toLowerCase()}`, s.slot && `жиі ${s.slot}`, `жаңаша жауап ${s.fresh} рет`].filter(Boolean).join(' · ')}</span>{sent.includes(s.logs[0].id) ? <span role="status" className="text-sm font-semibold text-ok">Кайдзен проблемаларына қосылды.</span> : <button className="self-start text-sm font-semibold text-accent" onClick={() => { const l = s.logs[s.logs.length - 1]; toKaizen(s.text, today, { what: l.fields.situation ?? '', why: l.fields.thought ?? '' }); setSent([...sent, s.logs[0].id]); }}>Кайдзенге жіберу</button>}</div>)}</Card>
    <Card title="Күнтізбе"><div className="flex justify-center"><Stepper name="ай" label={`${MONTHS[m - 1]} ${y}`} onPrev={() => setMonth(addMonths(first, -1))} onNext={() => setMonth(addMonths(first, 1))} /></div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-mute">{WD.map((w) => <span key={w}>{w}</span>)}</div>
      <div className="grid grid-cols-7 gap-1">{Array.from({ length: weekday(first) }, (_, i) => <span key={'e' + i} />)}{Array.from({ length: daysInMonth(y, m) }, (_, i) => { const x = iso(y, m, i + 1), o = on(x), some = o.logs.length + o.sess.length + o.fin.length > 0; return <button key={x} data-cal={x} disabled={x > today} aria-label={`${longDate(x)}: ${o.logs.length} бақылау, ${o.sess.length} медитация`} className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg text-sm ${day === x ? 'bg-accent text-white' : some ? 'bg-accent-soft font-semibold' : x > today ? 'text-mute opacity-50' : 'bg-soft'}`} onClick={() => setDay(x)}>{i + 1}<span className="flex h-1.5 gap-0.5" aria-hidden>{o.logs.length > 0 && <i className="h-1.5 w-1.5 rounded-full bg-amber-500" />}{o.sess.length > 0 && <i className="h-1.5 w-1.5 rounded-full bg-violet-500" />}{o.fin.length > 0 && <i className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}</span></button>; })}</div>
      <div className="flex flex-wrap gap-3 text-xs text-mute">{[['bg-amber-500', 'бақылау'], ['bg-violet-500', 'медитация'], ['bg-emerald-500', 'аяқталған күн']].map(([c, l]) => <span key={l} className="flex items-center gap-1"><i className={`h-2 w-2 rounded-full ${c}`} />{l}</span>)}</div>
      <b className="text-sm">{longDate(day)}</b>{!sel.logs.length && !sel.sess.length && !sel.fin.length && <Empty>Бұл күні жазба жоқ.</Empty>}
      {sel.fin.map((x) => <p key={x.n} className="text-sm">✓ {x.n}-күн аяқталды</p>)}{sel.sess.map((s) => <p key={s.id} className="text-sm [overflow-wrap:anywhere]">Медитация: {s.title}, {s.minutes} мин</p>)}{sel.logs.map((l) => <LogRow key={l.id} l={l} />)}</Card>
  </>;
}
