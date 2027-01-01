// Медитация орталығы: 4 санат, толық мәтін, таймер, кейінгі сұрақтар, өз медитациясы
import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Plus, Volume2, VolumeX } from 'lucide-react';
import * as store from '../lib/store';
import { shortDate } from '../lib/dates';
import { Card, DeleteButton, Empty, Field, useToday } from '../components/ui';
import { CATS, LITE_MIN, MEDS, type Med } from './content';
import { advance, isLite, personal, seconds, spentMin, type Data, type Run } from './model';
import { loadMed, markHabit, nowKZ, saveSess } from './data';

type Go = (p: string) => void;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function MedCentre({ d, go }: { d: Data; go: Go }) {
  const own = store.useList('nmed'), [form, setForm] = useState<string | null>(null), last = [...d.sess].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const item = (id: string, title: string, aim: string, min: number, extra?: React.ReactNode) => { const n = d.sess.filter((s) => s.med === id).length; return <div key={id} className="row items-start justify-between gap-3" data-med={id}><button className="min-w-0 flex-1 text-left" onClick={() => go('kaizen/self/m~' + id)}><b className="block [overflow-wrap:anywhere]">{title}</b><span className="block text-sm text-mute">{aim}</span><span className="text-xs text-mute">{min} мин{n > 0 && ` · ${n} рет жасалды`}</span></button>{extra}<button className="btn shrink-0" aria-label={`Ашу: ${title}`} onClick={() => go('kaizen/self/m~' + id)}><Play size={16} /></button></div>; };
  return <>
    {CATS.map((c, i) => <Card key={c} title={c}>{MEDS.filter((m) => m.cat === i).map((m) => item(m.id, m.title, m.aim, m.min))}</Card>)}
    <Card title="Өз медитацияларым">
      {!own.length && form === null && <Empty>Өз мәтініңізді қосып, дәл осы таймермен өтуге болады.</Empty>}
      {own.map((m) => form === m.id ? <MedForm key={m.id} id={m.id} onClose={() => setForm(null)} /> : item(m.id, m.title, m.aim, m.min, <button className="btn shrink-0" onClick={() => setForm(m.id)}>Өзгерту</button>))}
      {form === '' ? <MedForm onClose={() => setForm(null)} /> : <button className="btn self-start" onClick={() => setForm('')}><Plus size={16} />Өз мәтінімді қосу</button>}
    </Card>
    {last.length > 0 && <Card title={`Сессиялар (${last.length})`}>{last.slice(0, 30).map((s) => <div key={s.id} className="flex items-start justify-between gap-3 border-t border-line pt-2 text-sm first:border-0 first:pt-0" data-sess><span className="min-w-0"><b className="[overflow-wrap:anywhere]">{s.title}</b><span className="block text-mute">{shortDate(s.date)} {s.time} · {s.minutes} мин{s.n > 0 && ` · ${s.n}-күн`}</span>{Object.values(s.fields).filter((x) => x.trim()).map((x, i) => <span key={i} className="block whitespace-pre-wrap [overflow-wrap:anywhere]">{x}</span>)}</span><DeleteButton onDelete={() => store.remove(s.id)} /></div>)}</Card>}
  </>;
}

function MedForm({ id, onClose }: { id?: string; onClose: () => void }) {
  const old = id ? store.get<'nmed'>(id) : undefined, [f, setF] = useState({ title: old?.title ?? '', aim: old?.aim ?? '', min: String(old?.min ?? 10), text: old?.text ?? '' });
  const min = Math.round(Number(f.min)), ok = f.title.trim() && f.text.trim() && min >= 1 && min <= 90, set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  return <form className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-med-form onSubmit={(e) => { e.preventDefault(); if (!ok) return; store.put('nmed', id ?? store.newId('nmed'), { title: f.title.trim(), aim: f.aim.trim(), min, text: f.text }); onClose(); }}>
    <Field id="nm-title" label="Атауы" rows={1} value={f.title} onChange={set('title')} /><Field id="nm-aim" label="Мақсаты" rows={1} value={f.aim} onChange={set('aim')} />
    <label className="lbl">Ұзақтығы, минут<input id="nm-min" className="input" inputMode="numeric" value={f.min} onChange={(e) => set('min')(e.target.value)} /></label>
    <Field id="nm-text" label="Мәтіні: бөліктердің арасына бос жол қалдырыңыз" rows={8} value={f.text} onChange={set('text')} />
    <div className="flex flex-wrap gap-2"><button className="btn primary" disabled={!ok}>Сақтау</button><button type="button" className="btn" onClick={onClose}>Бас тарту</button>{id && <DeleteButton onDelete={() => { store.remove(id); onClose(); }} />}</div>
  </form>;
}

export function MedPage({ id, n, d, go }: { id: string; n: number; d: Data; go: Go }) { const m = loadMed(id); return m ? <Player m={m} n={n} d={d} go={go} /> : <Card title="Медитация табылмады"><button className="btn self-start" onClick={() => go('kaizen/self/med')}>Медитациялар</button></Card>; }

function Player({ m, n, d, go }: { m: Med; n: number; d: Data; go: Go }) {
  const today = useToday(), [min, setMin] = useState(n && isLite(n, d) ? LITE_MIN : m.min), [sound, setSound] = useState(true), [voice, setVoice] = useState(false), [run, setRun] = useState<Run | null>(null), [pause, setPause] = useState(0), [now, setNow] = useState(() => Date.now()), [end, setEnd] = useState<{ id: string; min: number; habit: string } | null>(null), [parts] = useState(() => personal(m.parts, d));
  const audio = useRef<AudioContext | null>(null), lock = useRef<any>(null), sec = seconds(parts, min), back = () => go(n ? `kaizen/self/d${n}` : 'kaizen/self/med');
  const kk = typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis.getVoices().find((v) => /^kk/i.test(v.lang));
  const chime = (hz = 528) => { const a = audio.current; if (!a || !sound) return; try { void a.resume(); const o = a.createOscillator(), g = a.createGain(); o.frequency.value = hz; g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.2, a.currentTime + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 1.8); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 1.9); } catch { /* дыбыссыз да жұмыс істейді */ } };
  const awake = () => { (navigator as any).wakeLock?.request('screen').then((x: any) => { lock.current = x; }, () => {}); };
  const hush = () => { try { speechSynthesis.cancel(); } catch { /* дауыс жоқ */ } };
  useEffect(() => () => { lock.current?.release?.().catch?.(() => {}); audio.current?.close().catch(() => {}); hush(); }, []);
  const live = !!run && !pause && !end, step = run?.i ?? -1, finish = (r: Run) => { if (end) return; const k = Math.max(1, spentMin(r, Date.now(), sec)), t = nowKZ(); hush(); const habit = markHabit(t.slice(0, 10), k); setEnd({ id: saveSess({ run: d.run.id, med: m.id, title: m.title, n, date: t.slice(0, 10), time: t.slice(11, 16), minutes: k }), min: k, habit }); };
  useEffect(() => {
    if (!live) return;
    const tick = () => { const t = Date.now(); setNow(t); setRun((r) => (r ? advance(r, t, sec) : r)); }, seen = () => { if (document.visibilityState === 'visible') { awake(); tick(); } };
    const id = setInterval(tick, 500); document.addEventListener('visibilitychange', seen);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', seen); };
  }, [live, min]);
  useEffect(() => {
    if (step < 0 || !run) return;
    if (step >= parts.length) { chime(396); finish(run); return; }
    if (step > 0) chime();
    if (voice && kk) { hush(); const u = new SpeechSynthesisUtterance(parts[step][1]); u.voice = kk; u.lang = kk.lang; u.rate = 0.85; speechSynthesis.speak(u); }
  }, [step]);
  const start = () => { try { const C = window.AudioContext ?? (window as any).webkitAudioContext; if (C && !audio.current) audio.current = new C(); } catch { /* дыбыссыз */ } awake(); setNow(Date.now()); setRun({ i: 0, from: Date.now(), spent: 0 }); };
  const toggle = () => { const t = Date.now(); if (pause) { setRun((r) => r && { ...r, from: r.from + t - pause }); setNow(t); setPause(0); } else { setPause(t); hush(); } };
  const next = () => setRun((r) => { const t = Date.now(); return r && { i: r.i + 1, from: t, spent: r.spent + Math.min(t - r.from, sec[r.i] * 1000) }; });
  const rec = store.useRec<'nsess'>(end?.id ?? '');
  if (end) return <Card title="Медитация аяқталды"><div className="flex flex-col gap-3" data-med-end><p><b>{end.min} минут</b> сақталды.{end.habit && ` «${end.habit}» әдеті белгіленді.`}</p>
    {m.after.map(([k, q]) => <Field key={k} id={'after-' + k} label={q} value={rec?.fields[k] ?? ''} onChange={(v) => store.patch('nsess', end.id, { fields: { ...store.get<'nsess'>(end.id)!.fields, [k]: v } })} />)}
    <p className="text-xs text-mute">Жазғаныңыз өзі сақталады.</p><button className="btn primary self-start" onClick={back}>Дайын</button></div></Card>;
  if (!run) return <>
    <Card title={m.title}>
      <p>{m.aim}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Ұзақтығы">{[...new Set([5, 10, 15, 20, m.min])].sort((a, b) => a - b).map((x) => <button key={x} className={`btn ${min === x ? 'primary' : ''}`} aria-pressed={min === x} onClick={() => setMin(x)}>{x} мин</button>)}</div>
      <div className="flex flex-wrap gap-2"><button className="btn" aria-pressed={sound} onClick={() => setSound(!sound)}>{sound ? <Volume2 size={16} /> : <VolumeX size={16} />}{sound ? 'Дыбыс белгісі қосулы' : 'Дыбыссыз'}</button>{kk && <button className={`btn ${voice ? 'primary' : ''}`} aria-pressed={voice} onClick={() => setVoice(!voice)}>Дауыстап оқу</button>}</div>
      <div className="flex flex-wrap gap-2"><button className="btn primary" onClick={start}><Play size={16} />Бастау</button><button className="btn" onClick={back}>Артқа</button></div>
      <p className="text-sm text-mute">Әр бөлікті оқып, көзіңізді жұмыңыз. Келесі бөлікке уақыт келгенде жұмсақ дыбыс шығады. Айфон дыбыссыз режимде тұрса, естілмеуі мүмкін.</p>
      <p className="text-xs text-mute">Ауыр сезім қатты көтерілсе, тоқтап, көзіңізді ашып, бөлмеге қараңыз.</p>
    </Card>
    <details className="card"><summary className="cursor-pointer font-semibold">Толық мәтінін оқу</summary><div className="mt-2 flex flex-col gap-3 text-sm leading-relaxed" data-script>{parts.map(([, t], i) => <p key={i} className="whitespace-pre-wrap [overflow-wrap:anywhere]">{t}</p>)}</div></details>
  </>;
  const i = Math.min(run.i, parts.length - 1), left = Math.max(0, Math.ceil(sec[i] - ((pause || now) - run.from) / 1000)), rest = left + sec.slice(i + 1).reduce((a, b) => a + b, 0);
  return <section className="card !gap-5" data-run={i}>
    <div className="flex items-center justify-between gap-3 text-sm text-mute"><span>{i + 1} / {parts.length}</span><span className="tabular-nums" data-rest>қалды {clock(rest)}</span></div>
    <div className="relative mx-auto flex h-36 w-36 items-center justify-center"><span aria-hidden className={`absolute inset-0 rounded-full bg-accent-soft ${pause ? '' : 'animate-pulse [animation-duration:5s] motion-reduce:animate-none'}`} /><b className="relative text-3xl tabular-nums" data-left>{clock(left)}</b></div>
    <p className="whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]" data-part>{parts[i][1]}</p>
    <div className="h-1 overflow-hidden rounded-full bg-line"><span className="block h-full bg-accent transition-[width] duration-500" style={{ width: `${((i + 1) / parts.length) * 100}%` }} /></div>
    <div className="flex flex-wrap gap-2"><button className="btn primary" onClick={toggle}>{pause ? <Play size={16} /> : <Pause size={16} />}{pause ? 'Жалғастыру' : 'Кідірту'}</button><button className="btn" disabled={!!pause} onClick={next}>Келесі</button><button className="btn" onClick={() => finish(pause ? { ...run, from: Date.now() - (pause - run.from) } : run)}>Аяқтау</button><button className="btn" onClick={back}>Сақтамай шығу</button></div>
  </section>;
}
