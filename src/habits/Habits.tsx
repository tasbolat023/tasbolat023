// Kaizen Hour → Әдеттер: Түсіну → Зерттеу → Эксперимент → Өзгерту → Бекіту
import React, { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, ALG_FIELDS, type HStudy } from '../lib/types';
import { todayKZ, addDays, shortDate } from '../lib/dates';
import { Card, Stat, Bar, Tabs, Empty, DeleteButton, Field } from '../components/ui';
import { STAGES, MOODS, HUNGER, SIGNALS, FILTERS, passes, top, signalValues, done, progress, needs, planText, results } from './model';

type Go = (p: string) => void;
type S = HStudy & { id: string };
const nowLocal = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 16);
const when = (at: string) => `${shortDate(at.slice(0, 10))} ${at.slice(11, 16)}`;

function useData() {
  return { obs: store.useList('hobs'), exps: store.useList('hexp'), marks: store.useList('hmark') };
}
const of = <T extends { studyId: string }>(l: T[], id: string) => l.filter((x) => x.studyId === id);

const Text = ({ id, label, value, onChange, rows = 1 }: { id: string; label: string; value: string; onChange: (v: string) => void; rows?: number }) => <Field id={id} label={label} rows={rows} value={value} onChange={onChange} />;
const Chips = ({ items, value, onPick }: { items: readonly string[]; value: string; onPick: (v: string) => void }) => (
  <div className="flex flex-wrap gap-1.5">{items.map((m) => <button type="button" key={m} aria-pressed={value === m} className={'btn !min-h-0 !py-1' + (value === m ? ' primary' : '')} onClick={() => onPick(value === m ? '' : m)}>{m}</button>)}</div>
);

// ---------- тізім ----------
export function HabitList({ go }: { go: Go }) {
  const studies = store.useList('hstudy'), d = useData();
  const [filter, setFilter] = useState('all'), [form, setForm] = useState(false);
  const last = (s: S) => [s.date, ...of(d.obs, s.id).map((o) => o.at.slice(0, 10)), ...of(d.exps, s.id).map((o) => o.date), ...of(d.marks, s.id).map((o) => o.date)].sort().at(-1)!;
  const list = studies.filter((s) => passes(s, filter)).sort((a, b) => last(b).localeCompare(last(a)));
  return (
    <>
      <div>
        <h2 className="text-lg font-bold">Әдеттерді зерттеу</h2>
        <p className="text-sm font-semibold text-accent">Түсіну → Зерттеу → Эксперимент → Өзгерту → Бекіту</p>
        <p className="muted">Әдеттерді жай ғана бақылама. Олардың қалай жұмыс істейтінін түсін және өзгерту механизмін қалыптастыр.</p>
      </div>
      <button className="btn primary self-start" onClick={() => setForm(!form)}><Plus size={16} />Жаңа әдетті зерттеу</button>
      {form && <NewStudy go={go} onCancel={() => setForm(false)} />}
      {studies.length > 0 && <>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" data-habit-stats>
          <Stat label="Барлығы" value={studies.length} />
          <Stat label="Белсенді" value={studies.filter((s) => passes(s, 'active')).length} />
          <Stat label="Бақылауда" value={studies.filter((s) => passes(s, 'observe')).length} />
          <Stat label="Аяқталған" value={studies.filter((s) => passes(s, 'done')).length} />
          <Stat label="Алгоритм" value={studies.filter((s) => s.algorithmId).length} />
        </div>
        <Tabs value={filter} onChange={setFilter} items={FILTERS} />
      </>}
      {!list.length && <Empty>{studies.length ? 'Бұл сүзгіде зерттеу жоқ.' : 'Әзірге зерттеу жоқ.'}</Empty>}
      {list.map((s) => { const pct = progress(s, done(s, of(d.obs, s.id), of(d.exps, s.id), of(d.marks, s.id))); return (
        <div key={s.id} className="card !gap-2" data-study={s.title}>
          <div className="flex items-start justify-between gap-2"><b className="min-w-0 break-words">{s.title}</b><span className={'chip shrink-0' + (s.status === 'done' ? ' !bg-ok-soft !text-ok' : '')}>{s.status === 'done' ? 'Аяқталған' : STAGES[s.stage - 1]}</span></div>
          <p className="text-xs text-mute">Басталуы: {shortDate(s.date)} · Соңғы жазба: {shortDate(last(s))}</p>
          <div className="flex items-center gap-2 text-sm tabular-nums"><div className="min-w-0 flex-1"><Bar pct={pct} label={s.title} /></div>{pct}%</div>
          <button className="btn self-start" onClick={() => go('kaizen/habits/' + s.id)}>Зерттеуді жалғастыру</button>
        </div>
      ); })}
    </>
  );
}

const START: [string, string][] = [['behavior', 'Қандай мінез-құлықты өзгерткім келеді?'], ['why', 'Неге өзгерткім келеді?'], ['now', 'Қазір ол қалай көрінеді?'], ['goal', 'Қандай нәтижеге жеткім келеді?']];
function NewStudy({ go, onCancel }: { go: Go; onCancel: () => void }) {
  const [title, setTitle] = useState(''), [f, setF] = useState<Record<string, string>>({});
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); if (!title.trim()) return; const id = store.newId('hstudy'); store.put('hstudy', id, { ...DEFAULTS.hstudy, date: todayKZ(), title: title.trim(), fields: f }); go('kaizen/habits/' + id); }}>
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
  const [view, setView] = useState<number>(() => store.get<'hstudy'>(id)?.stage ?? 1);
  if (!s) return <><Empty>Зерттеу табылмады.</Empty><button className="btn self-start" onClick={() => go('kaizen/habits')}>Тізімге оралу</button></>;
  const study = { ...s, id }, obs = of(d.obs, id).sort((a, b) => b.at.localeCompare(a.at)), exps = of(d.exps, id).sort((a, b) => b.date.localeCompare(a.date)), marks = of(d.marks, id).sort((a, b) => b.date.localeCompare(a.date));
  const flags = done(s, obs, exps, marks);
  const patch = (p: Partial<HStudy>) => store.patch('hstudy', id, p);
  const setF = (k: string, v: string) => patch({ fields: { ...store.get<'hstudy'>(id)!.fields, [k]: v } });
  const next = (n: number) => { patch({ stage: Math.max(s.stage, n) }); setView(n); window.scrollTo(0, 0); };
  return (
    <>
      <button className="btn self-start" onClick={() => go('kaizen/habits')}>← Барлық әдеттер</button>
      <div><h2 className="break-words text-lg font-bold">{s.title}</h2>{s.fields.behavior && <p className="muted whitespace-pre-wrap break-words">{s.fields.behavior}</p>}</div>
      <div className="grid grid-cols-6 gap-1" role="tablist" aria-label="Кезеңдер">
        {[...STAGES, 'Аналитика'].map((t, i) => (
          <button key={t} role="tab" aria-selected={view === i + 1} aria-label={t} onClick={() => setView(i + 1)} className={'btn !min-h-[44px] justify-center !px-1' + (view === i + 1 ? ' primary' : '')}>{i === 5 ? '📊' : flags[i] ? <><Check size={14} />{i + 1}</> : i + 1}</button>
        ))}
      </div>
      <h3 className="font-semibold">{view === 6 ? 'Аналитика' : `${view}-кезең: ${STAGES[view - 1]}`}</h3>
      {view === 1 && <Observe s={study} obs={obs} />}
      {view === 2 && <Experiments s={study} exps={exps} />}
      {view === 3 && <Signals s={study} obs={obs} setF={setF} />}
      {view === 4 && <Plan s={study} patch={patch} setF={setF} />}
      {view === 5 && <Track s={study} marks={marks} />}
      {view === 6 && <Stats obs={obs} exps={exps} marks={marks} />}
      {view < 5 && <button className="btn self-start" onClick={() => next(view + 1)}>Келесі кезең: {STAGES[view]} →</button>}
      <details className="rounded-xl border border-line p-3">
        <summary className="cursor-pointer text-sm font-semibold">Зерттеу туралы</summary>
        <div className="mt-2 flex flex-col gap-2">
          <label className="lbl">Атауы<input id="hs-name" className="input" value={s.title} onChange={(e) => patch({ title: e.target.value })} /></label>
          {START.map(([k, l]) => <Text key={k} id={'hs-' + k} label={l} value={s.fields[k] ?? ''} onChange={(v) => setF(k, v)} />)}
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={() => patch({ status: s.status === 'done' ? 'active' : 'done' })}>{s.status === 'done' ? 'Қайта ашу' : 'Зерттеуді аяқтау'}</button>
            <DeleteButton label="Зерттеуді өшіру" onDelete={() => { [...obs, ...exps, ...marks].forEach((x) => store.remove(x.id)); store.remove(id); go('kaizen/habits'); }} />
          </div>
        </div>
      </details>
    </>
  );
}

// ---------- 1. бақылау ----------
const blankObs = () => ({ at: nowLocal(), fields: {} as Record<string, string> });
function Observe({ s, obs }: { s: S; obs: (import('../lib/types').HObs & { id: string })[] }) {
  const [form, setForm] = useState<null | { id?: string; at: string; fields: Record<string, string> }>(null);
  const f = form?.fields ?? {};
  const set = (k: string, v: string) => setForm({ ...form!, fields: { ...f, [k]: v } });
  const days = new Set(obs.map((o) => o.at.slice(0, 10))).size;
  return (
    <>
      <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm">Қазір міндетіміз әдетті түзету емес, оның қалай жұмыс істейтінін түсіну. Алдымен дерек жинаймыз, содан кейін қорытынды жасаймыз.</p>
      <div className="flex flex-wrap items-center gap-2 text-sm"><span className="muted">Жазба: {obs.length} · күн: {days} /</span><input aria-label="Бақылау ұзақтығы, күн" type="number" min={1} className="input !w-20" value={s.obsDays || ''} onChange={(e) => store.patch('hstudy', s.id, { obsDays: Number(e.target.value) })} /></div>
      {obs.length > 0 && days < s.obsDays && <p className="text-sm text-mute">Дерек әлі аз: қорытынды дәл болмауы мүмкін. Талдауға өтуге болады.</p>}
      {!form && <button className="btn primary self-start" onClick={() => setForm(blankObs())}><Plus size={16} />Жаңа бақылау</button>}
      {form && (
        <form className="card" onSubmit={(e) => { e.preventDefault(); store.put('hobs', form.id ?? store.newId('hobs'), { studyId: s.id, at: form.at || nowLocal(), fields: f }); setForm(null); }}>
          <label className="lbl">Күні мен уақыты<input id="ho-at" type="datetime-local" className="input" value={form.at} onChange={(e) => setForm({ ...form, at: e.target.value })} /></label>
          <Text id="ho-place" label="Қайда болдым?" value={f.place ?? ''} onChange={(v) => set('place', v)} />
          <span className="text-sm text-mute">Көңіл күй</span>
          <Chips items={MOODS} value={f.mood ?? ''} onPick={(v) => set('mood', v)} />
          <input className="input" aria-label="Басқа көңіл күй" placeholder="Басқа (өзіңіз жазыңыз)" value={MOODS.includes(f.mood) ? '' : f.mood ?? ''} onChange={(e) => set('mood', e.target.value)} />
          <Text id="ho-people" label="Қасымда кім болды?" value={f.people ?? ''} onChange={(v) => set('people', v)} />
          <Text id="ho-before" label="Ықылас пайда болар алдында не істедім?" value={f.before ?? ''} onChange={(v) => set('before', v)} />
          <label className="lbl">Ықылас күші: {f.urge || '—'} / 10<input id="ho-urge" type="range" min={1} max={10} value={f.urge || 5} onChange={(e) => set('urge', e.target.value)} /></label>
          <Text id="ho-did" label="Соңында не істедім?" value={f.did ?? ''} onChange={(v) => set('did', v)} />
          <details><summary className="cursor-pointer text-sm font-semibold text-accent">Толығырақ</summary>
            <div className="mt-2 flex flex-col gap-2">
              <span className="text-sm text-mute">{s.fields.food === '1' ? 'Аштық деңгейі' : 'Қажеттілік / дене күйі'}</span>
              {s.fields.food === '1' ? <Chips items={HUNGER} value={f.body ?? ''} onPick={(v) => set('body', v)} /> : <input className="input" aria-label="Қажеттілік / дене күйі" value={f.body ?? ''} onChange={(e) => set('body', e.target.value)} />}
              <Text id="ho-after" label="Әрекеттен кейін не сезіндім?" value={f.after ?? ''} onChange={(v) => set('after', v)} />
              <Text id="ho-note" label="Қосымша жазба" value={f.note ?? ''} onChange={(v) => set('note', v)} />
            </div>
          </details>
          <div className="flex gap-2"><button className="btn primary">Сақтау</button><button type="button" className="btn" onClick={() => setForm(null)}>Бас тарту</button></div>
        </form>
      )}
      {!obs.length && <Empty>Әзірге жазба жоқ. Ықылас пайда болған сайын бір жазба қосыңыз.</Empty>}
      {obs.map((o) => (
        <div key={o.id} className="card !gap-1" data-obs>
          <b className="text-sm">{when(o.at)}{o.fields.urge ? ` · күші ${o.fields.urge}/10` : ''}</b>
          <p className="break-words text-sm">{[o.fields.place, o.fields.mood, o.fields.people, o.fields.before].filter(Boolean).join(' · ')}</p>
          {o.fields.did && <p className="break-words text-sm"><span className="text-mute">Істегенім: </span>{o.fields.did}</p>}
          <div className="flex gap-2"><button className="btn" onClick={() => { setForm({ id: o.id, at: o.at, fields: o.fields }); window.scrollTo(0, 0); }}>Өзгерту</button><DeleteButton onDelete={() => store.remove(o.id)} /></div>
        </div>
      ))}
    </>
  );
}

// ---------- 2. эксперимент ----------
const EXP: [string, string][] = [['title', 'Эксперименттің атауы'], ['action', 'Қандай әрекетті тексергім келеді?'], ['need', 'Ол қандай қажеттілікті өтеуі мүмкін?'], ['result', 'Нақты нәтиже'], ['mood', 'Кейінгі көңіл күй'], ['notes', 'Қорытынды байқау']];
function Experiments({ s, exps }: { s: S; exps: (import('../lib/types').HExp & { id: string })[] }) {
  const [form, setForm] = useState<null | { id?: string; date: string; fields: Record<string, string> }>(null);
  const f = form?.fields ?? {};
  const set = (k: string, v: string) => setForm({ ...form!, fields: { ...f, [k]: v } });
  return (
    <>
      <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm">Әдет әрдайым әрекеттің өзі үшін керек емес. Артында басқа қажеттілік болуы мүмкін: демалу, араласу, ләззат, көңіл бөлу, күйзелісті азайту, қуат алу.</p>
      {!form && <button className="btn primary self-start" onClick={() => setForm({ date: todayKZ(), fields: {} })}><Plus size={16} />Жаңа эксперимент</button>}
      {form && (
        <form className="card" onSubmit={(e) => { e.preventDefault(); if (!f.title?.trim()) return; store.put('hexp', form.id ?? store.newId('hexp'), { studyId: s.id, date: form.date, fields: f }); setForm(null); }}>
          <label className="lbl">Күні<input id="he-date" type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
          {EXP.map(([k, l]) => <Text key={k} id={'he-' + k} label={l} value={f[k] ?? ''} onChange={(v) => set(k, v)} />)}
          <span className="text-sm text-mute">15 минуттан кейін бастапқы ықылас қалды ма?</span>
          <Chips items={['Қалды', 'Қалмады']} value={f.still === 'yes' ? 'Қалды' : f.still === 'no' ? 'Қалмады' : ''} onPick={(v) => set('still', v === 'Қалды' ? 'yes' : v ? 'no' : '')} />
          <div className="flex gap-2"><button className="btn primary">Сақтау</button><button type="button" className="btn" onClick={() => setForm(null)}>Бас тарту</button></div>
        </form>
      )}
      <NeedTable exps={exps} />
      {!exps.length && <Empty>Әзірге эксперимент жоқ. Ескі әрекеттің орнына басқасын сынап көріңіз.</Empty>}
      {exps.map((x) => (
        <div key={x.id} className="card !gap-1" data-exp>
          <b className="break-words text-sm">{x.fields.title} <span className="font-normal text-mute">· {shortDate(x.date)}</span></b>
          <p className="break-words text-sm">{x.fields.result || 'Нәтиже әлі белгіленбеген.'}</p>
          {x.fields.still && <p className="text-xs text-mute">15 минуттан кейін ықылас {x.fields.still === 'yes' ? 'қалды' : 'қалмады'}</p>}
          <div className="flex gap-2"><button className="btn" onClick={() => { setForm({ id: x.id, date: x.date, fields: x.fields }); window.scrollTo(0, 0); }}>Нәтижесін жазу / өзгерту</button><DeleteButton onDelete={() => store.remove(x.id)} /></div>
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
function Plan({ s, patch, setF }: { s: S; patch: (p: Partial<HStudy>) => void; setF: (k: string, v: string) => void }) {
  const algorithms = store.useList('algorithm');
  const [msg, setMsg] = useState('');
  const title = 'Как өзгерту: ' + s.title;
  const linked = algorithms.find((a) => a.id === s.algorithmId) ?? algorithms.find((a) => a.title === title);
  const f = s.fields, version = Number(f.version) || 1;
  const save = () => {
    const id = linked?.id ?? store.newId('algorithm');
    const values: Record<(typeof ALG_FIELDS)[number][0], string> = { problem: f.behavior || s.title, do: f.action ?? '', dont: f.old ?? '', steps: f.action ?? '', when: [f.signal, f.whenwhere].filter(Boolean).join('. '), result: f.reward ?? '', note: [planText(f), f.obstacle && 'Кедергі: ' + f.obstacle, f.ifblocked && 'Кедергі болса: ' + f.ifblocked].filter(Boolean).join('\n') };
    store.put('algorithm', id, { title: linked?.title ?? title, category: linked?.category ?? 'Әдеттер', date: todayKZ(), sessionDate: linked?.sessionDate ?? null, fields: { ...linked?.fields, ...values } });
    patch({ algorithmId: id });
    setMsg(linked ? 'Алгоритм жаңартылды.' : 'Алгоритмдерге сақталды.');
  };
  return (
    <>
      {PLAN.map(([k, l]) => <Text key={k} id={'hp-' + k} label={l} value={f[k] ?? ''} onChange={(v) => { setF(k, v); setMsg(''); }} rows={2} />)}
      <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm" data-plan><b>Жоспар ({version}-нұсқа): </b>{planText(f)}</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn primary" disabled={!f.signal?.trim() || !f.action?.trim()} onClick={save}>{linked ? 'Алгоритмді жаңарту' : 'Алгоритмдерге сақтау'}</button>
        <button className="btn" disabled={!f.action?.trim()} onClick={() => patch({ fields: { ...f, ['v' + version]: `${shortDate(todayKZ())}: ${planText(f)}`, version: String(version + 1) } })}>Жаңа нұсқа жасау</button>
      </div>
      {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
      {version > 1 && <details className="rounded-xl bg-soft p-3"><summary className="cursor-pointer text-sm font-semibold">Бұрынғы нұсқалар ({version - 1})</summary>{Array.from({ length: version - 1 }, (_, i) => <p key={i} className="mt-1 break-words text-sm">{i + 1}. {f['v' + (i + 1)]}</p>)}</details>}
    </>
  );
}

// ---------- 5. нәтиже ----------
const OUT: Record<string, string> = { new: 'Жаңа әрекет жасадым', old: 'Ескі әдетке оралдым' };
const WHY: [string, string][] = [['what', 'Не болды?'], ['signal', 'Қандай сигнал пайда болды?'], ['why', 'Жаңа алгоритм неге жұмыс істемеді?'], ['change', 'Нені өзгерту керек?']];
function Track({ s, marks }: { s: S; marks: (import('../lib/types').HMark & { id: string })[] }) {
  const blank = { date: todayKZ(), fields: {} as Record<string, string> };
  const [form, setForm] = useState<{ id?: string; date: string; fields: Record<string, string> }>(blank);
  const f = form.fields, r = results(marks);
  const set = (k: string, v: string) => setForm({ ...form, fields: { ...f, [k]: v } });
  return (
    <>
      <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm">{planText(s.fields)}</p>
      <div className="grid grid-cols-3 gap-2"><Stat good label="Жаңа әрекет" value={r.used} /><Stat label="Ескіге оралу" value={r.back} /><Stat label="Жаңаның үлесі" value={r.pct === null ? '—' : r.pct + '%'} /></div>
      <p className="text-xs text-mute">Ескі әдетке оралу жиналған нәтижені нөлге түсірмейді: ол жоспарды жақсартуға дерек береді.</p>
      <form className="card" onSubmit={(e) => { e.preventDefault(); if (!f.outcome) return; store.put('hmark', form.id ?? store.newId('hmark'), { studyId: s.id, date: form.date, fields: f }); setForm(blank); }}>
        <label className="lbl">Күні<input id="hm-date" type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
        <Chips items={Object.values(OUT)} value={OUT[f.outcome] ?? ''} onPick={(v) => set('outcome', Object.keys(OUT).find((k) => OUT[k] === v) ?? '')} />
        {f.outcome === 'old' && WHY.map(([k, l]) => <Text key={k} id={'hm-' + k} label={l} value={f[k] ?? ''} onChange={(v) => set(k, v)} />)}
        <Text id="hm-note" label="Пікір" value={f.note ?? ''} onChange={(v) => set('note', v)} />
        <button className="btn primary self-start" disabled={!f.outcome}>Белгілеу</button>
      </form>
      {marks.map((m) => (
        <div key={m.id} className="card !gap-1" data-mark>
          <b className="text-sm">{shortDate(m.date)} · {OUT[m.fields.outcome]}</b>
          {[...WHY, ['note', 'Пікір']].map(([k, l]) => m.fields[k] && <p key={k} className="break-words text-sm"><span className="text-mute">{l} </span>{m.fields[k]}</p>)}
          <div className="flex gap-2"><button className="btn" onClick={() => { setForm({ id: m.id, date: m.date, fields: m.fields }); window.scrollTo(0, 0); }}>Өзгерту</button><DeleteButton onDelete={() => store.remove(m.id)} /></div>
        </div>
      ))}
    </>
  );
}

// ---------- аналитика ----------
function Columns({ title, data }: { title: string; data: [string, number][] }) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  return (
    <Card title={title}>
      {!data.length ? <Empty>Дерек жоқ.</Empty> : (
        <div className="flex h-36 items-end gap-1 overflow-x-auto" role="img" aria-label={`${title}: ${data.map(([d, v]) => `${shortDate(d)} ${v}`).join(', ')}`}>
          {data.slice(-30).map(([d, v]) => <div key={d} className="flex h-full min-w-[1.5rem] flex-1 flex-col items-center justify-end gap-0.5 text-[10px] tabular-nums text-mute"><span>{v}</span><div className="w-full max-w-[2rem] rounded-t bg-accent" style={{ height: `${(v / max) * 70}%` }} /><span>{d.slice(8, 10)}.{d.slice(5, 7)}</span></div>)}
        </div>
      )}
    </Card>
  );
}
function Stats({ obs, exps, marks }: { obs: import('../lib/types').HObs[]; exps: import('../lib/types').HExp[]; marks: import('../lib/types').HMark[] }) {
  const [days, setDays] = useState(30);
  const from = days ? addDays(todayKZ(), 1 - days) : '';
  const o = obs.filter((x) => x.at.slice(0, 10) >= from), m = marks.filter((x) => x.date >= from), e = exps.filter((x) => x.date >= from);
  const dates = [...new Set(o.map((x) => x.at.slice(0, 10)))].sort();
  const urge = (d: string) => o.filter((x) => x.at.startsWith(d) && x.fields.urge).map((x) => Number(x.fields.urge));
  const r = results(m);
  return (
    <>
      <Tabs value={days} onChange={setDays} items={[[7, '7 күн'], [30, '30 күн'], [90, '90 күн'], [0, 'Бәрі']]} />
      <Columns title="Ықылас / әдет жиілігі" data={dates.map((d) => [d, o.filter((x) => x.at.startsWith(d)).length])} />
      <Columns title="Ықылас күші (орташа)" data={dates.filter((d) => urge(d).length).map((d) => [d, Math.round((urge(d).reduce((a, b) => a + b, 0) / urge(d).length) * 10) / 10])} />
      <Card title="Сигналдар">
        {!o.length && <Empty>Дерек жоқ.</Empty>}
        {o.length > 0 && SIGNALS.map(([k, l]) => <div key={k} className="flex flex-col gap-1"><b className="text-sm">{l}</b>{top(signalValues(o, k)).map(([v, n]) => <div key={v} className="text-sm"><p className="flex justify-between gap-2"><span className="min-w-0 break-words">{v}</span><span className="tabular-nums text-mute">{n}</span></p><Bar pct={(n / o.length) * 100} label={v} /></div>)}</div>)}
      </Card>
      <NeedTable exps={e} />
      <Card title="Жаңа алгоритмнің тиімділігі"><p className="text-sm">{r.pct === null ? 'Дерек жоқ.' : `${r.used + r.back} жағдайдың ${r.used}-інде жаңа әрекет жасалды (${r.pct}%).`}</p>{r.pct !== null && <Bar pct={r.pct} label="Тиімділік" />}</Card>
    </>
  );
}

// жалпы аналитикадағы бөлек блок: өнімділік көрсеткіштерімен араластырылмайды
export function HabitSummary() {
  const studies = store.useList('hstudy'), d = useData();
  if (!studies.length) return null;
  const r = results(d.marks);
  return (
    <Card title="Әдеттерді зерттеу">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><Stat label="Зерттеу" value={studies.length} /><Stat label="Аяқталған" value={studies.filter((s) => s.status === 'done').length} /><Stat label="Бақылау жазбасы" value={d.obs.length} /><Stat label="Жаңа әрекет үлесі" value={r.pct === null ? '—' : r.pct + '%'} /></div>
    </Card>
  );
}
