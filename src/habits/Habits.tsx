// Kaizen Hour → Әдеттер: Түсіну → Зерттеу → Эксперимент → Өзгерту → Бекіту
import React, { useEffect, useRef, useState } from 'react';
import { Check, Plus, Zap } from 'lucide-react';
import * as store from '../lib/store';
import { secretStudy, useHide } from '../lib/secret';
import { DEFAULTS, ALG_FIELDS, type HStudy } from '../lib/types';
import { todayKZ, addDays, shortDate } from '../lib/dates';
import { Card, Stat, Bar, Tabs, Empty, DeleteButton, Field } from '../components/ui';
import { STAGES, MOODS, HUNGER, SIGNALS, FILTERS, passes, top, signalValues, done, progress, needs, planText, results, stageOf, mergeAlg } from './model';

type Go = (p: string) => void;
type S = HStudy & { id: string };
const nowLocal = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 16);
const when = (at: string) => `${shortDate(at.slice(0, 10))} ${at.slice(11, 16)}`;

function useData() {
  return { obs: store.useList('hobs'), exps: store.useList('hexp'), marks: store.useList('hmark') };
}
// жіберілмеген форма жоғалмасын: кезең ауысса да, қосымша жабылса да осы құрылғыда тұрады
function useKept<T>(key: string): [T | null, (v: T | null) => void] {
  const [v, set] = useState<T | null>(() => { try { return JSON.parse(localStorage.getItem('habit-draft:' + key) || 'null'); } catch { return null; } });
  return [v, (x) => { set(x); try { if (x) localStorage.setItem('habit-draft:' + key, JSON.stringify(x)); else localStorage.removeItem('habit-draft:' + key); } catch { /* жеке режим */ } }];
}
// «Өзгерту» басылғанда форма көрініп тұрсын
function useShow(open: unknown) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (open) ref.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, [open]);
  return ref;
}
const Recent = ({ values, onPick }: { values: string[]; onPick: (v: string) => void }) => {
  const l = top(values, 4);
  return l.length ? <div className="flex flex-wrap gap-1.5">{l.map(([v]) => <button type="button" key={v} className="chip max-w-full truncate" data-recent onClick={() => onPick(v)}>{v}</button>)}</div> : null;
};
const of = <T extends { studyId: string }>(l: T[], id: string) => l.filter((x) => x.studyId === id);

const Text = ({ id, label, value, onChange, rows = 1 }: { id: string; label: string; value: string; onChange: (v: string) => void; rows?: number }) => <Field id={id} label={label} rows={rows} value={value} onChange={onChange} />;
const Chips = ({ items, value, onPick }: { items: readonly string[]; value: string; onPick: (v: string) => void }) => (
  <div className="flex flex-wrap gap-1.5">{items.map((m) => <button type="button" key={m} aria-pressed={value === m} className={'btn !min-h-0 !py-1' + (value === m ? ' primary' : '')} onClick={() => onPick(value === m ? '' : m)}>{m}</button>)}</div>
);

// «Жасыру» басулы тұрса, жеке зерттеулер тізімге кірмейді
function useStudies() {
  const all = store.useList('hstudy'), quits = store.useList('quit'), hide = useHide();
  return hide ? all.filter((s) => !secretStudy(s, quits)) : all;
}
// ---------- тізім ----------
export function HabitList({ go }: { go: Go }) {
  const studies = useStudies(), d = useData();
  const [filter, setFilter] = useState('all'), [form, setForm] = useState(false);
  const [pick, setPick] = useState<string[] | null>(null); // null: белгілеу режимі өшірулі
  const last = (s: S) => [s.date, ...of(d.obs, s.id).map((o) => o.at.slice(0, 10)), ...of(d.exps, s.id).map((o) => o.date), ...of(d.marks, s.id).map((o) => o.date)].sort().at(-1)!;
  const eff = (s: S) => ({ ...s, stage: stageOf(s, done(s, of(d.obs, s.id), of(d.exps, s.id), of(d.marks, s.id))) });
  const many = studies.length > 3;
  const list = studies.map(eff).filter((s) => passes(s, many ? filter : 'all')).sort((a, b) => last(b).localeCompare(last(a)));
  // бақылаулары, эксперименттері, белгілері бірге себетке түседі; қайтарғанда бірге қайтады
  const drop = (id: string) => { [...of(d.obs, id), ...of(d.exps, id), ...of(d.marks, id)].forEach((x) => store.remove(x.id)); store.remove(id); };
  const chosen = list.filter((s) => pick?.includes(s.id)), all = list.length > 0 && chosen.length === list.length;
  return (
    <>
      <div>
        <h2 className="text-lg font-bold">Әдеттерді зерттеу</h2>
        <p className="text-sm font-semibold text-accent">Түсіну → Зерттеу → Эксперимент → Өзгерту → Бекіту</p>
        <p className="muted">Әдеттерді жай ғана бақылама. Олардың қалай жұмыс істейтінін түсін және өзгерту механизмін қалыптастыр.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn primary" onClick={() => setForm(!form)}><Plus size={16} />Жаңа әдетті зерттеу</button>
        {studies.length > 0 && <button className="btn" aria-pressed={!!pick} onClick={() => setPick(pick ? null : [])}>{pick ? 'Бас тарту' : 'Таңдау'}</button>}
      </div>
      {pick && list.length > 0 && <div className="row flex-wrap justify-between gap-2 bg-soft" data-pickbar>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-5 w-5 shrink-0" checked={all} onChange={() => setPick(all ? [] : list.map((s) => s.id))} />Барлығын белгілеу</label>
        {chosen.length > 0 && <DeleteButton key={chosen.map((s) => s.id).join()} label={`Өшіру (${chosen.length})`} confirm={`Растау: ${chosen.length} зерттеуді өшіру`} onDelete={() => { chosen.forEach((s) => drop(s.id)); setPick(null); }} />}
      </div>}
      {form && <NewStudy go={go} onCancel={() => setForm(false)} />}
      {many && <>
        <Tabs value={filter} onChange={setFilter} items={FILTERS} />
      </>}
      {!list.length && <Empty>{studies.length ? 'Бұл сүзгіде зерттеу жоқ.' : 'Әзірге зерттеу жоқ.'}</Empty>}
      {list.map((s) => { const pct = progress(s, done(s, of(d.obs, s.id), of(d.exps, s.id), of(d.marks, s.id))); return (
        <div key={s.id} className="card !gap-2" data-study={s.title}>
          <div className="flex items-start justify-between gap-2"><label className="flex min-w-0 items-start gap-2">{pick && <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" aria-label={'Таңдау: ' + s.title} checked={pick.includes(s.id)} onChange={() => setPick(pick.includes(s.id) ? pick.filter((x) => x !== s.id) : [...pick, s.id])} />}<b className="min-w-0 break-words">{s.title}</b></label><span className={'chip shrink-0' + (s.status === 'done' ? ' !bg-ok-soft !text-ok' : '')}>{s.status === 'done' ? 'Аяқталған' : STAGES[s.stage - 1]}</span></div>
          <p className="text-xs text-mute">Басталуы: {shortDate(s.date)} · Соңғы жазба: {shortDate(last(s))}</p>
          <div className="flex items-center gap-2 text-sm tabular-nums"><div className="min-w-0 flex-1"><Bar pct={pct} label={s.title} /></div>{pct}%</div>
          {!pick && <div className="flex flex-wrap justify-between gap-2"><button className="btn" onClick={() => go('habits/research/' + s.id)}>Зерттеуді жалғастыру</button><DeleteButton label="Өшіру" onDelete={() => drop(s.id)} /></div>}
        </div>
      ); })}
    </>
  );
}

const START: [string, string][] = [['behavior', 'Қандай ескі әрекетті өзгерткім келеді?'], ['why', 'Неге өзгерткім келеді?']];
const OLD_START: [string, string][] = [['now', 'Қазір ол қалай көрінеді?'], ['goal', 'Қандай нәтижеге жеткім келеді?']];
function NewStudy({ go, onCancel }: { go: Go; onCancel: () => void }) {
  const [title, setTitle] = useState(''), [f, setF] = useState<Record<string, string>>({});
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); if (!title.trim()) return; const id = store.newId('hstudy'); store.put('hstudy', id, { ...DEFAULTS.hstudy, date: todayKZ(), title: title.trim(), fields: f }); go('habits/research/' + id); }}>
      <label className="lbl">Әдеттің атауы<input id="hs-title" className="input" required autoFocus value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      {START.map(([k, l]) => <Text key={k} id={'hs-' + k} label={l} value={f[k] ?? ''} onChange={(v) => setF({ ...f, [k]: v })} />)}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={f.food === '1'} onChange={(e) => setF({ ...f, food: e.target.checked ? '1' : '' })} />Тамақтануға байланысты әдет</label>
      <div className="flex gap-2"><button className="btn primary">Бастау</button><button type="button" className="btn" onClick={onCancel}>Бас тарту</button></div>
    </form>
  );
}

// ---------- бір зерттеу ----------
export function Study({ id, go }: { id: string; go: Go }) {
  const s = store.useRec<'hstudy'>(id), d = useData();
  const [picked, setView] = useState<number | null>(null);
  if (!s) return <><Empty>Зерттеу табылмады.</Empty><button className="btn self-start" onClick={() => go('habits/research')}>Тізімге оралу</button></>;
  const study = { ...s, id }, obs = of(d.obs, id).sort((a, b) => b.at.localeCompare(a.at)), exps = of(d.exps, id).sort((a, b) => b.date.localeCompare(a.date)), marks = of(d.marks, id).sort((a, b) => b.date.localeCompare(a.date));
  const flags = done(s, obs, exps, marks);
  const view = picked ?? stageOf(s, flags);
  const patch = (p: Partial<HStudy>) => store.patch('hstudy', id, p);
  const setF = (k: string, v: string) => patch({ fields: { ...store.get<'hstudy'>(id)!.fields, [k]: v } });
  const next = (n: number) => { patch({ stage: Math.max(s.stage, n) }); setView(n); window.scrollTo(0, 0); };
  return (
    <>
      <button className="btn self-start" onClick={() => go('habits/research')}>← Барлық әдеттер</button>
      <div><h2 className="break-words text-lg font-bold">{s.title}</h2>{s.fields.behavior && <p className="muted whitespace-pre-wrap break-words">{s.fields.behavior}</p>}</div>
      <Quick s={study} />
      <div className="grid grid-cols-5 gap-1" role="tablist" aria-label="Кезеңдер">
        {STAGES.map((t, i) => (
          <button key={t} role="tab" aria-selected={view === i + 1} aria-label={t} onClick={() => setView(i + 1)} className={'btn !min-h-[48px] flex-col justify-center !gap-0 !px-0.5' + (view === i + 1 ? ' primary' : '')}>
            <span className="flex items-center gap-0.5">{flags[i] && <Check size={12} />}{i + 1}</span><span className="max-w-full truncate text-[10px] font-medium">{['Бақылау', 'Сыйақы', 'Сигнал', 'Жоспар', 'Нәтиже'][i]}</span>
          </button>
        ))}
      </div>
      <h3 className="font-semibold">{view}-кезең: {STAGES[view - 1]}</h3>
      {view === 1 && <Observe s={study} obs={obs} />}
      {view === 2 && <Experiments s={study} exps={exps} />}
      {view === 3 && <><Signals s={study} obs={obs} setF={setF} /><Stats obs={obs} /></>}
      {view === 4 && <Plan s={study} exps={exps} patch={patch} setF={setF} />}
      {view === 5 && <Track s={study} marks={marks} toPlan={() => setView(4)} />}
      {view < 5 && <button className="btn self-start" onClick={() => next(view + 1)}>Келесі кезең: {STAGES[view]} →</button>}
      <details className="rounded-xl border border-line p-3">
        <summary className="cursor-pointer text-sm font-semibold">Зерттеу туралы</summary>
        <div className="mt-2 flex flex-col gap-2">
          <label className="lbl">Атауы<input id="hs-name" className="input" value={s.title} onChange={(e) => patch({ title: e.target.value })} /></label>
          {[...START, ...OLD_START.filter(([k]) => s.fields[k])].map(([k, l]) => <Text key={k} id={'hs-' + k} label={l} value={s.fields[k] ?? ''} onChange={(v) => setF(k, v)} />)}
          <label className="flex items-center gap-2 text-sm"><input id="hs-food" type="checkbox" className="h-5 w-5" checked={s.fields.food === '1'} onChange={(e) => setF('food', e.target.checked ? '1' : '')} />Тамақтануға байланысты әдет</label>
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={() => patch({ status: s.status === 'done' ? 'active' : 'done' })}>{s.status === 'done' ? 'Қайта ашу' : 'Зерттеуді аяқтау'}</button>
            <DeleteButton label="Зерттеуді өшіру" onDelete={() => { [...obs, ...exps, ...marks].forEach((x) => store.remove(x.id)); store.remove(id); go('habits/research'); }} />
          </div>
        </div>
      </details>
    </>
  );
}

// ---------- жылдам жазба: екі басу ----------
function Quick({ s }: { s: S }) {
  const [open, setOpen] = useState(false), [last, setLast] = useState('');
  const save = (mood: string) => { const id = store.newId('hobs'); store.put('hobs', id, { studyId: s.id, at: nowLocal(), fields: mood ? { mood } : { urge: '5' } }); setLast(id); setOpen(false); };
  return (
    <div className="flex flex-col gap-2">
      <button className="btn primary self-start" aria-expanded={open} onClick={() => { setOpen(!open); setLast(''); }}><Zap size={16} />Ықылас келді</button>
      {open && <div className="card !gap-2" data-quick><p className="text-sm">Көңіл күйіңізді басыңыз — уақытымен бірден сақталады.</p>
        <div className="flex flex-wrap gap-1.5">{[...MOODS, 'Белгісіз'].map((m) => <button key={m} type="button" className="btn" onClick={() => save(m === 'Белгісіз' ? '' : m)}>{m}</button>)}</div></div>}
      {last && <p role="status" className="text-sm font-semibold">Сақталды. Толықтыру үшін 1-кезеңдегі жазбада «Өзгерту» басыңыз.</p>}
    </div>
  );
}

// ---------- 1. бақылау ----------
const blankObs = () => ({ at: nowLocal(), fields: {} as Record<string, string> });
function Observe({ s, obs }: { s: S; obs: (import('../lib/types').HObs & { id: string })[] }) {
  const [form, setForm] = useKept<{ id?: string; at: string; fields: Record<string, string> }>(s.id + ':obs');
  const [warn, setWarn] = useState(false);
  const ref = useShow(form?.id);
  const past = (k: string) => obs.map((o) => o.fields[k] ?? '');
  const f = form?.fields ?? {};
  const set = (k: string, v: string) => { setWarn(false); setForm({ ...form!, fields: { ...f, [k]: v } }); };
  const days = new Set(obs.map((o) => o.at.slice(0, 10))).size;
  return (
    <>
      <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm">Қазір міндетіміз әдетті түзету емес, оның қалай жұмыс істейтінін түсіну. Алдымен дерек жинаймыз, содан кейін қорытынды жасаймыз.</p>
      <p className="muted">Жазба: {obs.length} · күн: {days} / {s.obsDays || 7}</p>
      {obs.length > 0 && days < s.obsDays && <p className="text-sm text-mute">Дерек әлі аз: қорытынды дәл болмауы мүмкін.</p>}
      {!form && <button className="btn primary self-start" onClick={() => setForm(blankObs())}><Plus size={16} />Толық жазба</button>}
      {form && (
        <form ref={ref} className="card scroll-mt-4" onSubmit={(e) => { e.preventDefault(); if (!Object.values(f).some((v) => v?.trim())) { setWarn(true); return; } store.put('hobs', form.id ?? store.newId('hobs'), { studyId: s.id, at: form.at || nowLocal(), fields: f }); setForm(null); }}>
          <label className="lbl">Күні мен уақыты<input id="ho-at" type="datetime-local" className="input" value={form.at} onChange={(e) => setForm({ ...form, at: e.target.value })} /></label>
          <Text id="ho-place" label="Қайда болдым?" value={f.place ?? ''} onChange={(v) => set('place', v)} />
          <Recent values={past('place')} onPick={(v) => set('place', v)} />
          <span className="text-sm text-mute">Көңіл күй</span>
          <Chips items={MOODS} value={f.mood ?? ''} onPick={(v) => set('mood', v)} />
          <input className="input" aria-label="Басқа көңіл күй" placeholder="Басқа (өзіңіз жазыңыз)" value={MOODS.includes(f.mood) ? '' : f.mood ?? ''} onChange={(e) => set('mood', e.target.value)} />
          <Text id="ho-people" label="Қасымда кім болды?" value={f.people ?? ''} onChange={(v) => set('people', v)} />
          <Recent values={past('people')} onPick={(v) => set('people', v)} />
          <Text id="ho-before" label="Ықылас пайда болар алдында не істедім?" value={f.before ?? ''} onChange={(v) => set('before', v)} />
          <Recent values={past('before')} onPick={(v) => set('before', v)} />
          <span className="text-sm text-mute">Ықылас күші (1–10)</span>
          <div className="grid grid-cols-10 gap-0.5">{Array.from({ length: 10 }, (_, i) => String(i + 1)).map((n) => <button type="button" key={n} aria-pressed={f.urge === n} className={'btn !min-h-[40px] justify-center !px-0' + (f.urge === n ? ' primary' : '')} onClick={() => set('urge', f.urge === n ? '' : n)}>{n}</button>)}</div>
          <Text id="ho-did" label="Соңында не істедім?" value={f.did ?? ''} onChange={(v) => set('did', v)} />
          <details><summary className="cursor-pointer text-sm font-semibold text-accent">Толығырақ</summary>
            <div className="mt-2 flex flex-col gap-2">
              <span className="text-sm text-mute">{s.fields.food === '1' ? 'Аштық деңгейі' : 'Қажеттілік / дене күйі'}</span>
              {s.fields.food === '1' ? <Chips items={HUNGER} value={f.body ?? ''} onPick={(v) => set('body', v)} /> : <input className="input" aria-label="Қажеттілік / дене күйі" value={f.body ?? ''} onChange={(e) => set('body', e.target.value)} />}
              <Text id="ho-after" label="Әрекеттен кейін не сезіндім?" value={f.after ?? ''} onChange={(v) => set('after', v)} />
              <Text id="ho-note" label="Қосымша жазба" value={f.note ?? ''} onChange={(v) => set('note', v)} />
            </div>
          </details>
          {warn && <p role="alert" className="text-sm font-semibold text-bad">Кемінде бір нәрсені белгілеңіз.</p>}
          <div className="flex gap-2"><button className="btn primary">Сақтау</button><button type="button" className="btn" onClick={() => setForm(null)}>Бас тарту</button></div>
        </form>
      )}
      {!obs.length && <Empty>Әзірге жазба жоқ. Ықылас келгенде жоғарыдағы «Ықылас келді» батырмасын басыңыз.</Empty>}
      {obs.map((o) => (
        <div key={o.id} className="card !gap-1" data-obs>
          <b className="text-sm">{when(o.at)}{o.fields.urge ? ` · күші ${o.fields.urge}/10` : ''}</b>
          <p className="break-words text-sm">{[o.fields.place, o.fields.mood, o.fields.people, o.fields.before].filter(Boolean).join(' · ')}</p>
          {([['did', 'Істегенім'], ['body', s.fields.food === '1' ? 'Аштық' : 'Дене күйі'], ['after', 'Кейін сезгенім'], ['note', 'Ескертпе']] as const).map(([k, l]) => o.fields[k] && <p key={k} className="break-words text-sm"><span className="text-mute">{l}: </span>{o.fields[k]}</p>)}
          <div className="flex gap-2"><button className="btn" onClick={() => { setForm({ id: o.id, at: o.at, fields: o.fields }); }}>Өзгерту</button><DeleteButton onDelete={() => store.remove(o.id)} /></div>
        </div>
      ))}
    </>
  );
}

// ---------- 2. эксперимент ----------
const EXP: [string, string][] = [['title', 'Ескі әрекеттің орнына не сынаймын?'], ['need', 'Ол қандай қажеттілікті өтеуі мүмкін?'], ['words', 'Кейін ойға келген 3 сөз']];
const EXP_MORE: [string, string][] = [['result', 'Нақты нәтиже'], ['notes', 'Қорытынды байқау']];
function Experiments({ s, exps }: { s: S; exps: (import('../lib/types').HExp & { id: string })[] }) {
  const [form, setForm] = useKept<{ id?: string; date: string; fields: Record<string, string> }>(s.id + ':exp');
  const [now, setNow] = useState(Date.now());
  const ref = useShow(form?.id);
  const left = Math.max(0, Math.ceil((Number(form?.fields.timer) - now) / 1000)) || 0;
  useEffect(() => { if (!form?.fields.timer) return; setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [form?.fields.timer]);
  const f = form?.fields ?? {};
  const set = (k: string, v: string) => setForm({ ...form!, fields: { ...f, [k]: v } });
  return (
    <>
      <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm">Әдет әрдайым әрекеттің өзі үшін керек емес. Артында басқа қажеттілік болуы мүмкін: демалу, араласу, ләззат, көңіл бөлу, күйзелісті азайту, қуат алу.</p>
      {!form && <button className="btn primary self-start" onClick={() => setForm({ date: todayKZ(), fields: {} })}><Plus size={16} />Жаңа эксперимент</button>}
      {form && (
        <form ref={ref} className="card scroll-mt-4" onSubmit={(e) => { e.preventDefault(); if (!f.title?.trim()) return; store.put('hexp', form.id ?? store.newId('hexp'), { studyId: s.id, date: form.date, fields: f }); setForm(null); }}>
          <label className="lbl">Күні<input id="he-date" type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
          {EXP.map(([k, l]) => <Text key={k} id={'he-' + k} label={l} value={f[k] ?? ''} onChange={(v) => set(k, v)} />)}
          <button type="button" className="btn self-start tabular-nums" data-timer15 onClick={() => set('timer', String(Date.now() + 15 * 60e3))}>{!f.timer ? '15 минуттық таймер' : left ? `Қалды: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '15 минут өтті'}</button>
          {f.timer && left > 0 && <p className="text-xs text-mute">Қосымша дыбыс бермейді. Телефонға да 15 минутқа таймер қойыңыз.</p>}
          <span className="text-sm text-mute">15 минуттан кейін бастапқы ықылас қалды ма?</span>
          <Chips items={['Қалды', 'Қалмады']} value={f.still === 'yes' ? 'Қалды' : f.still === 'no' ? 'Қалмады' : ''} onPick={(v) => set('still', v === 'Қалды' ? 'yes' : v ? 'no' : '')} />
          <details><summary className="cursor-pointer text-sm font-semibold text-accent">Толығырақ</summary><div className="mt-2 flex flex-col gap-2">{EXP_MORE.map(([k, l]) => <Text key={k} id={'he-' + k} label={l} value={f[k] ?? ''} onChange={(v) => set(k, v)} />)}</div></details>
          <div className="flex gap-2"><button className="btn primary">Сақтау</button><button type="button" className="btn" onClick={() => setForm(null)}>Бас тарту</button></div>
        </form>
      )}
      <NeedTable exps={exps} />
      {!exps.length && <Empty>Әзірге эксперимент жоқ. Ескі әрекеттің орнына басқасын сынап көріңіз.</Empty>}
      {exps.map((x) => (
        <div key={x.id} className="card !gap-1" data-exp>
          <b className="break-words text-sm">{x.fields.title} <span className="font-normal text-mute">· {shortDate(x.date)}</span></b>
          <p className="break-words text-sm">{[x.fields.words, x.fields.result].filter(Boolean).join(' · ') || 'Нәтиже әлі белгіленбеген.'}</p>
          {x.fields.still && <p className="text-xs text-mute">15 минуттан кейін ықылас {x.fields.still === 'yes' ? 'қалды' : 'қалмады'}</p>}
          <div className="flex gap-2"><button className="btn" onClick={() => { setForm({ id: x.id, date: x.date, fields: x.fields }); }}>Нәтижесін жазу / өзгерту</button><DeleteButton onDelete={() => store.remove(x.id)} /></div>
        </div>
      ))}
    </>
  );
}
function NeedTable({ exps }: { exps: import('../lib/types').HExp[] }) {
  const l = needs(exps);
  if (!l.length) return null;
  return (
    <Card title="Болжамдар (сыйақы)">
      {l.map((n) => <p key={n.need} className="flex justify-between gap-2 text-sm"><span className="min-w-0 break-words">{n.need}</span><span className="shrink-0 text-mute">{n.gone}/{n.total} · {n.verdict}</span></p>)}
      <p className="text-xs text-mute">Бұл болжам ғана, дәлелденген себеп емес.</p>
    </Card>
  );
}

// ---------- 3. сигнал ----------
function Signals({ s, obs, setF }: { s: S; obs: (import('../lib/types').HObs)[]; setF: (k: string, v: string) => void }) {
  const days = new Set(obs.map((o) => o.at.slice(0, 10))).size;
  return (
    <>
      <p className="text-sm text-mute">Төменде жазбаларда қайталанған жағдайлар. Бұл себептің дәлелі емес: әр болжамды өзіңіз растаңыз не жоққа шығарыңыз.</p>
      {!obs.length && <Empty>Талдау үшін алдымен бақылау жазбалары керек.</Empty>}
      {obs.length > 0 && <p className="text-sm">Жиілігі: {days} күнде {obs.length} рет.</p>}
      {obs.length > 0 && SIGNALS.map(([k, l]) => (
        <Card key={k} title={l}>
          {top(signalValues(obs, k)).map(([v, n]) => { const key = `h:${k}:${v.toLowerCase()}`, st = s.fields[key]; return (
            <div key={v} className="flex flex-col gap-1">
              <p className="flex justify-between gap-2 text-sm"><span className="min-w-0 break-words">{v}</span><span className="shrink-0 tabular-nums text-mute">{n}/{obs.length}</span></p>
              {n > 1 && <div className="flex flex-wrap items-center gap-2"><span className="chip">{st === 'yes' ? 'Расталды' : st === 'no' ? 'Жоққа шығарылды' : 'Болжамды заңдылық'}</span>
                <button className={'btn !min-h-0 !py-1' + (st === 'yes' ? ' primary' : '')} onClick={() => setF(key, st === 'yes' ? '' : 'yes')}>Растаймын</button>
                <button className={'btn !min-h-0 !py-1' + (st === 'no' ? ' primary' : '')} onClick={() => setF(key, st === 'no' ? '' : 'no')}>Жоқ</button></div>}
            </div>
          ); })}
          {!top(signalValues(obs, k)).length && <Empty>Дерек жоқ.</Empty>}
        </Card>
      ))}
      <Text id="hs-signal" label="Менің қорытындым: негізгі сигнал қандай?" value={s.fields.signal ?? ''} onChange={(v) => setF('signal', v)} rows={2} />
    </>
  );
}

// ---------- 4. жоспар ----------
const PLAN: [string, string][] = [['signal', '1. Қандай сигнал әдетті іске қосады?'], ['old', '2. Қандай ескі әрекетті ауыстырғым келеді?'], ['reward', '3. Қандай сыйақы алғым келеді?'], ['action', '4. Қандай жаңа әрекет жасаймын?'], ['whenwhere', '5. Қашан және қайда?'], ['obstacle', '6. Не кедергі болуы мүмкін?'], ['ifblocked', '7. Кедергі болса, не істеймін?']];
function Plan({ s, exps, patch, setF }: { s: S; exps: import('../lib/types').HExp[]; patch: (p: Partial<HStudy>) => void; setF: (k: string, v: string) => void }) {
  const algorithms = store.useList('algorithm');
  const [msg, setMsg] = useState(''), [kept, setKept] = useState(false);
  // тек осы зерттеуге тіркелген алгоритм; атауы бірдей басқасына тиіспейміз
  const linked = algorithms.find((a) => a.id === s.algorithmId);
  const f = s.fields, version = Number(f.version) || 1;
  // алдыңғы кезеңдерде расталғандар: бір басумен қойылады
  const hints: Record<string, string[]> = {
    signal: Object.entries(f).filter(([k, v]) => k.startsWith('h:') && v === 'yes').map(([k]) => k.split(':').slice(2).join(':')),
    old: [f.behavior ?? ''], reward: needs(exps).filter((n) => n.verdict === 'болжам күшейіп тұр').map((n) => n.need),
  };
  const values = (): Record<(typeof ALG_FIELDS)[number][0], string> => ({ problem: f.behavior || s.title, do: f.action ?? '', dont: f.old ?? '', steps: f.action ?? '', when: [f.signal, f.whenwhere].filter(Boolean).join('. '), result: f.reward ?? '', note: [planText(f), f.obstacle && 'Кедергі: ' + f.obstacle, f.ifblocked && 'Кедергі болса: ' + f.ifblocked].filter(Boolean).join('\n') });
  const save = (force = false) => {
    const id = linked?.id ?? store.newId('algorithm'), next = values();
    let snap: Record<string, string> = {};
    try { snap = JSON.parse(f.algSnap || '{}'); } catch { /* ескі жазба */ }
    const merged = force ? { fields: { ...linked?.fields, ...next }, kept: [] as string[] } : mergeAlg(linked?.fields ?? {}, snap, next);
    let title = linked?.title;
    if (!title) { const base = 'Қалай өзгерту: ' + s.title; title = base; for (let n = 2; algorithms.some((a) => a.title === title); n++) title = `${base} (${n})`; }
    store.put('algorithm', id, { title, category: linked?.category ?? 'Әдеттер', date: todayKZ(), sessionDate: linked?.sessionDate ?? null, fields: merged.fields });
    patch({ algorithmId: id, fields: { ...f, algSnap: JSON.stringify(next) } });
    setKept(merged.kept.length > 0);
    setMsg(!linked ? 'Алгоритмдерге сақталды.' : merged.kept.length ? `Жаңартылды. Қолмен өзгерткен ${merged.kept.length} өріс сол күйі қалды.` : 'Алгоритм жаңартылды.');
  };
  return (
    <>
      {PLAN.map(([k, l]) => (
        <div key={k} className="flex flex-col gap-1">
          <Text id={'hp-' + k} label={l} value={f[k] ?? ''} onChange={(v) => { setF(k, v); setMsg(''); }} rows={2} />
          {!f[k]?.trim() && <Recent values={hints[k] ?? []} onPick={(v) => setF(k, v)} />}
        </div>
      ))}
      <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm" data-plan><b>Жоспар ({version}-нұсқа): </b>{planText(f)}</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn primary" disabled={!f.signal?.trim() || !f.action?.trim()} onClick={() => save()}>{linked ? 'Алгоритмді жаңарту' : 'Алгоритмдерге сақтау'}</button>
        <button className="btn" disabled={!f.action?.trim()} onClick={() => patch({ fields: { ...f, ['v' + version]: `${shortDate(todayKZ())}: ${planText(f)}`, version: String(version + 1) } })}>Жаңа нұсқа жасау</button>
      </div>
      {(!f.signal?.trim() || !f.action?.trim()) && <p className="text-xs text-mute">Сақтау үшін 1 және 4-сұрақты толтырыңыз.</p>}
      {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
      {kept && <DeleteButton label="Жоспармен толық ауыстыру" confirm="Растау: ауыстыру" onDelete={() => save(true)} />}
      {version > 1 && <details className="rounded-xl bg-soft p-3"><summary className="cursor-pointer text-sm font-semibold">Бұрынғы нұсқалар ({version - 1})</summary>{Array.from({ length: version - 1 }, (_, i) => <p key={i} className="mt-1 break-words text-sm">{i + 1}. {f['v' + (i + 1)]}</p>)}</details>}
    </>
  );
}

// ---------- 5. нәтиже ----------
const OUT: Record<string, string> = { new: 'Жаңа әрекет жасадым', old: 'Ескі әдетке оралдым', none: 'Сигнал болмады' };
const WHY: [string, string][] = [['what', 'Не болды?'], ['signal', 'Қандай сигнал пайда болды?'], ['why', 'Жаңа алгоритм неге жұмыс істемеді?'], ['change', 'Нені өзгерту керек?']];
function Track({ s, marks, toPlan }: { s: S; marks: (import('../lib/types').HMark & { id: string })[]; toPlan: () => void }) {
  const [kept, setForm] = useKept<{ id?: string; date: string; fields: Record<string, string> }>(s.id + ':mark');
  const form = kept ?? { date: todayKZ(), fields: {} as Record<string, string> };
  const ref = useShow(form.id);
  const f = form.fields, r = results(marks), version = Number(s.fields.version) || 1;
  const set = (k: string, v: string) => setForm({ ...form, fields: { ...f, [k]: v } });
  return (
    <>
      <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm">{planText(s.fields)}</p>
      <div className="grid grid-cols-3 gap-2"><Stat good label="Жаңа әрекет" value={r.used} /><Stat label="Ескіге оралу" value={r.back} /><Stat label="Жаңаның үлесі" value={r.pct === null ? '—' : r.pct + '%'} /></div>
      {r.pct !== null && <Bar pct={r.pct} label="Жаңа жоспардың тиімділігі" />}
      {version > 1 && Array.from({ length: version }, (_, i) => i + 1).map((v) => { const x = results(marks.filter((m) => (Number(m.fields.v) || 1) === v)); return x.pct !== null && <p key={v} className="text-sm" data-version>{v}-нұсқа: {x.pct}% ({x.used}/{x.used + x.back})</p>; })}
      <p className="text-xs text-mute">Ескі әдетке оралу жиналған нәтижені нөлге түсірмейді: ол жоспарды жақсартуға дерек береді.</p>
      <form ref={ref} className="card scroll-mt-4" onSubmit={(e) => { e.preventDefault(); if (!f.outcome) return; store.put('hmark', form.id ?? store.newId('hmark'), { studyId: s.id, date: form.date, fields: { v: String(version), ...f } }); setForm(null); }}>
        <label className="lbl">Күні<input id="hm-date" type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
        <Chips items={Object.values(OUT)} value={OUT[f.outcome] ?? ''} onPick={(v) => set('outcome', Object.keys(OUT).find((k) => OUT[k] === v) ?? '')} />
        {f.outcome === 'old' && WHY.map(([k, l]) => <Text key={k} id={'hm-' + k} label={l} value={f[k] ?? ''} onChange={(v) => set(k, v)} />)}
        <Text id="hm-note" label="Пікір" value={f.note ?? ''} onChange={(v) => set('note', v)} />
        <div className="flex gap-2"><button className="btn primary" disabled={!f.outcome}>Белгілеу</button>{kept && <button type="button" className="btn" onClick={() => setForm(null)}>Тазалау</button>}</div>
      </form>
      {marks.some((m) => m.fields.outcome === 'old') && <button className="btn self-start" onClick={toPlan}>Жоспарды өзгерту</button>}
      {marks.map((m) => (
        <div key={m.id} className="card !gap-1" data-mark>
          <b className="text-sm">{shortDate(m.date)} · {OUT[m.fields.outcome]}</b>
          {[...WHY, ['note', 'Пікір']].map(([k, l]) => m.fields[k] && <p key={k} className="break-words text-sm"><span className="text-mute">{l} </span>{m.fields[k]}</p>)}
          <div className="flex gap-2"><button className="btn" onClick={() => setForm({ id: m.id, date: m.date, fields: m.fields })}>Өзгерту</button><DeleteButton onDelete={() => store.remove(m.id)} /></div>
        </div>
      ))}
    </>
  );
}

// ---------- динамика: жазбасыз күндер де көрінеді ----------
function Columns({ title, data }: { title: string; data: [string, number][] }) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  return (
    <div className="flex flex-col gap-1">
      <b className="text-sm">{title}</b>
      <div className="flex h-32 items-end gap-px overflow-x-auto" role="img" aria-label={`${title}: ${data.filter((d) => d[1]).map(([d, v]) => `${shortDate(d)} ${v}`).join(', ')}`}>
        {data.map(([d, v]) => <div key={d} className="flex h-full min-w-[1.25rem] flex-1 flex-col items-center justify-end gap-0.5 text-[9px] tabular-nums text-mute"><span>{v || ''}</span><div className="w-full max-w-[2rem] rounded-t bg-accent" style={{ height: `${(v / max) * 70}%` }} /><span>{d.slice(8, 10)}</span></div>)}
      </div>
    </div>
  );
}
function Stats({ obs }: { obs: import('../lib/types').HObs[] }) {
  const [days, setDays] = useState(7);
  if (!obs.length) return null;
  const range = Array.from({ length: days }, (_, i) => addDays(todayKZ(), i + 1 - days));
  const on = (d: string) => obs.filter((x) => x.at.startsWith(d));
  const urge = (d: string) => { const l = on(d).filter((x) => x.fields.urge).map((x) => Number(x.fields.urge)); return l.length ? Math.round((l.reduce((a, b) => a + b, 0) / l.length) * 10) / 10 : 0; };
  return (
    <details className="rounded-xl border border-line p-3">
      <summary className="cursor-pointer text-sm font-semibold">Динамика</summary>
      <div className="mt-2 flex flex-col gap-3">
        <Tabs value={days} onChange={setDays} items={[[7, '7 күн'], [30, '30 күн'], [90, '90 күн']]} />
        <Columns title="Әдет жиілігі" data={range.map((d) => [d, on(d).length])} />
        <Columns title="Ықылас күші (орташа)" data={range.map((d) => [d, urge(d)])} />
      </div>
    </details>
  );
}

// жалпы аналитикадағы бөлек блок: өнімділік көрсеткіштерімен араластырылмайды
export function HabitSummary() {
  const studies = useStudies(), d = useData();
  if (!studies.length) return null;
  const r = results(d.marks);
  return (
    <Card title="Әдеттерді зерттеу">
      <p className="text-sm">Зерттеу: {studies.length} · бақылау жазбасы: {d.obs.length} · жаңа әрекет үлесі: {r.pct === null ? '—' : r.pct + '%'}</p>
    </Card>
  );
}
