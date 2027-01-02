// 28 күннің бірі: түсіндірме, сұрақтар, жаттығу кестелері, практика, медитация, нақты әрекет
import { isSecret, useHide } from '../lib/secret';
import React, { useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Play, Plus } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS } from '../lib/types';
import { Card, DeleteButton, Empty, Field, useToday } from '../components/ui';
import { KEY, LITE_MIN, PATTERN, PLAN, PROFILE, WEEKS, type Block } from './content';
import { addLines, dayText, has, isDone, isLite, lines, mainOf, numbers, rowCount, scenes, started, suggest, tasksOf, weekOf, weekSpan, medOf, type Data, type Pat } from './model';
import { saveDay, saveProg, setLite, setMain } from './data';
import { LogRow, ShiftButton, toKaizen } from './Watch';

type Go = (p: string) => void;
const Chip = ({ on, children, onClick }: { on?: boolean; children: React.ReactNode; onClick: () => void }) => <button type="button" aria-pressed={on} className={`btn !h-auto whitespace-normal py-2 text-left text-sm ${on ? 'primary' : ''}`} onClick={onClick}>{children}</button>;

export const Mode = ({ d, n }: { d: Data; n: number }) => { const on = isLite(n, d); return <div className="grid grid-cols-2 gap-1 rounded-xl bg-soft p-1" role="group" aria-label="Күннің көлемі" data-mode={on ? 'lite' : 'full'}>{([[true, 'Жеңіл күн', '1 сұрақ, 5 мин'], [false, 'Толық күн', '20–30 мин']] as const).map(([v, t, s]) => <button key={t} type="button" aria-pressed={on === v} className={`min-h-[48px] rounded-lg px-2 py-1 text-sm ${on === v ? 'bg-card font-semibold text-accent shadow-sm' : 'text-mute'}`} onClick={() => setLite(d.run.id, n, v)}>{t}<span className="block text-xs font-normal text-mute">{s}</span></button>)}</div>; };

// ── аптаның басты үлгісі: бір аптада бір ғана үлгі ──
export function MainPattern({ d }: { d: Data }) {
  const [pick, setPick] = useState(false), m = mainOf(d), list = d.patterns.filter((p) => has(p.title)); if (!list.length) return null;
  const choose = (id: string) => { setMain(d.run.id, id, d.today); setPick(false); };
  return <Card title="Аптаның басты үлгісі" action={m && !pick && list.length > 1 && <button className="text-sm font-semibold text-accent" onClick={() => setPick(true)}>Ауыстыру</button>}><div className="flex flex-col gap-3" data-main={m?.p.title ?? ''}>
    {!m || pick ? <><p className="text-sm text-mute">Бір аптада біреуін ғана өзгертіңіз. Қалғаны тізімде күте тұрады.</p><div className="flex flex-wrap gap-1.5">{list.map((p) => <Chip key={p.id} on={p.id === m?.p.id} onClick={() => choose(p.id)}>{p.title}</Chip>)}</div>{pick && <button className="self-start text-sm font-semibold text-accent" onClick={() => setPick(false)}>Бас тарту</button>}</>
      : <><b className="text-lg [overflow-wrap:anywhere]">{m.p.title}</b><Field key={m.p.id} id="main-replace" label="Орнына не істеймін?" rows={1} value={m.p.fields.replace ?? ''} onChange={(v) => setPat(m.p.id, 'replace', v)} />
        <p className="text-sm text-mute" data-main-count>{Math.min(m.day, 7)}/7 күн · {m.count ? `${m.count} рет шықты, соның ${m.fresh} рет жаңаша` : 'әлі тіркелген жоқ'}</p>
        {m.day > 7 && <div className="flex flex-col gap-2 rounded-xl bg-soft p-3"><p className="text-sm font-semibold">Бір апта өтті.</p><div className="flex flex-wrap gap-2"><button className="btn" onClick={() => choose(m.p.id)}>Тағы бір апта</button>{list.length > 1 && <button className="btn" onClick={() => setPick(true)}>Келесі үлгіге өту</button>}</div></div>}</>}
  </div></Card>;
}

export function DayPage({ n, d, go }: { n: number; d: Data; go: Go }) {
  const today = useToday(), p = PLAN[n - 1], w = WEEKS[weekOf(n) - 1], rec = d.days.get(n), f = rec?.fields ?? {}, tasks = tasksOf(n, d), done = isDone(rec), med = medOf(p.med)!, lite = isLite(n, d), key = p.qs.find(([k]) => k === KEY[n]), blocks = p.blocks ?? [];
  // жеңіл күнде сұрағы жоқ күннің бір ғана кестесі қалады
  const table = lite && !key ? blocks.find((b) => b.kind === 'patterns' || (b.kind === 'swap' && d.patterns.length > 0) || b.kind === 'rows') : undefined;
  const set = (k: string, v: string) => saveDay(d.run.id, n, today, { [k]: v }), sess = d.sess.filter((s) => s.n === n);
  const check = (k: string, label: string) => <label className="row items-center"><input type="checkbox" className="h-5 w-5 shrink-0" checked={f[k] === '1'} onChange={(e) => set(k, e.target.checked ? '1' : '')} /><span>{label}</span></label>;
  return <div className="flex flex-col gap-3" data-nday={n}>
    <section className={`card !border-l-4 ${w.soft}`}><div className="flex items-center justify-between gap-3"><button className={`text-sm font-semibold ${w.ink}`} onClick={() => go('kaizen/self/w' + w.n)}>{w.n}-апта · {w.name}</button><span className="text-sm text-mute">{n}-күн / 28</span></div>
      <h2 className="text-xl font-bold [overflow-wrap:anywhere]">{p.title}</h2><p className="font-semibold">{p.aim}</p>{!lite && <><p className="leading-relaxed">{p.text}</p><p className="text-sm text-mute">Нәтижесі: {p.result}</p></>}
      <div className="flex flex-wrap gap-1.5" data-tasks>{tasks.map((t) => <span key={t.key} data-task={t.key} data-on={t.done} className={`chip ${t.done ? '!bg-ok-soft !text-ok' : ''}`}>{t.done ? '✓ ' : ''}{t.label}{t.part && !t.done ? ` ${t.part}` : ''}</span>)}</div><Mode d={d} n={n} /></section>
    {lite ? key ? <Card title="Бір сұрақ"><Field key={key[0]} id={`q-${n}-${key[0]}`} label={key[1]} value={f[key[0]] ?? ''} onChange={(v) => set(key[0], v)} /><p className="text-xs text-mute">Жазғаныңыз өзі сақталады.</p></Card> : table && <BlockView b={table.kind === 'rows' ? { ...table, min: 1 } : table} n={n} d={d} f={f} set={set} go={go} /> : <>
    {(p.blocks ?? []).filter((b) => b.kind === 'recall' || b.kind === 'report').map((b, i) => <BlockView key={'r' + i} b={b} n={n} d={d} f={f} set={set} go={go} />)}
    {p.qs.length > 0 && <Card title="Сұрақтар">{p.qs.map(([k, q], i) => <Field key={k} id={`q-${n}-${k}`} label={`${i + 1}. ${q}`} value={f[k] ?? ''} onChange={(v) => set(k, v)} />)}<p className="text-xs text-mute">Жазғаныңыз өзі сақталады.</p></Card>}
    {(p.blocks ?? []).filter((b) => b.kind !== 'recall' && b.kind !== 'report').map((b, i) => <BlockView key={i} b={b} n={n} d={d} f={f} set={set} go={go} />)}
    <Card title="Практика"><p className="leading-relaxed">{p.practice}</p>{check('done_practice', 'Орындадым')}<Field id={`note-${n}`} label="Не байқадым? (міндетті емес)" value={f.note_practice ?? ''} onChange={(v) => set('note_practice', v)} /></Card></>}
    <Card title="Медитация"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><b>{med.title}</b><p className="text-sm text-mute">{med.aim}</p>{sess.length > 0 && <p className="text-sm font-semibold text-ok">Жасалды: {sess.reduce((a, s) => a + s.minutes, 0)} мин</p>}</div><button className="btn primary shrink-0" onClick={() => go(`kaizen/self/m~${med.id}~${n}`)}><Play size={16} />{lite ? LITE_MIN : med.min} мин</button></div></Card>
    <Card title="Бүгінгі бір нақты әрекет"><p className="text-sm text-mute">Ойлау жеткіліксіз, бір іс керек. Дайын нұсқасын алыңыз не өзіңіз жазыңыз.</p>{!has(f.act) && <Chip onClick={() => saveDay(d.run.id, n, today, { act: p.act }, { date: today })}>{p.act}</Chip>}<Field id={`act-${n}`} label="Менің әрекетім" value={f.act ?? ''} onChange={(v) => saveDay(d.run.id, n, today, { act: v }, { date: today })} />{has(f.act) && check('done_act', 'Жасадым')}</Card>
    <div className="flex flex-col gap-2">{done ? <div className="row justify-between"><span className="font-semibold text-ok" data-finished>✓ {n}-күн аяқталды</span><button className="text-sm font-semibold text-accent" onClick={() => saveDay(d.run.id, n, today, {}, { doneAt: '' })}>Қайта ашу</button></div>
      : <><button className="btn primary justify-center" disabled={!started(n, d)} onClick={() => { saveDay(d.run.id, n, today, { lite: lite ? '1' : '0' }, { doneAt: new Date().toISOString() }); scrollTo(0, 0); go(n === 28 ? 'kaizen/self/insight' : n % 7 === 0 ? 'kaizen/self/w' + (w.n + 1) : 'kaizen/self/more'); }}><Check size={16} />{n}-күнді аяқтау</button>{!started(n, d) && <p className="text-center text-sm text-mute">Кемінде бір нәрсе толтырсаңыз, аяқтауға болады.</p>}</>}</div>
    <div className="flex justify-between"><button className="btn" disabled={n === 1} onClick={() => go('kaizen/self/d' + (n - 1))}><ChevronLeft size={16} />Алдыңғы күн</button><button className="btn" disabled={n === 28} onClick={() => go('kaizen/self/d' + (n + 1))}>Келесі күн<ChevronRight size={16} /></button></div>
  </div>;
}

function BlockView({ b, n, d, f, set, go }: { b: Block; n: number; d: Data; f: Record<string, string>; set: (k: string, v: string) => void; go: Go }) {
  if (b.kind === 'rows') return <Rows b={b} f={f} set={set} />;
  if (b.kind === 'chips') { const on = lines(f[b.id]), own = on.filter((x) => !b.items.includes(x)).join(', '); return <Card title={b.title}><div className="flex flex-wrap gap-1.5">{b.items.map((x) => <Chip key={x} on={on.includes(x)} onClick={() => set(b.id, (on.includes(x) ? on.filter((y) => y !== x) : [...on, x]).join('\n'))}>{x}</Chip>)}</div><input className="input" aria-label={`${b.title}: басқа`} placeholder="Басқасын жазу" value={own} onChange={(e) => set(b.id, [...on.filter((x) => b.items.includes(x)), ...(e.target.value ? [e.target.value] : [])].join('\n'))} /></Card>; }
  if (b.kind === 'recall') return <Recall title={b.title} days={b.days} d={d} go={go} />;
  if (b.kind === 'patterns') return <Patterns d={d} />;
  if (b.kind === 'swap') return <Card title="Үлгілеріңіздің баламасы">{!d.patterns.length && <><Empty>6-күнде ескі үлгілеріңізді жазсаңыз, осында шығады.</Empty><button className="btn self-start" onClick={() => go('kaizen/self/d6')}>6-күнді ашу</button></>}{d.patterns.map((p) => <Field key={p.id} id={'rep-' + p.id} label={`«${p.title || p.fields.action || 'Атаусыз үлгі'}» орнына`} rows={1} value={p.fields.replace ?? ''} onChange={(v) => setPat(p.id, 'replace', v)} />)}</Card>;
  if (b.kind === 'profile') return <ProfileEdit d={d} go={go} />;
  if (b.kind === 'report') return <Report w={weekOf(n)} d={d} go={go} />;
  if (b.kind === 'watch') return <Card title="Бүгінгі бақылау"><ol className="list-decimal pl-5 text-sm"><li>Байқа.</li><li>Үзіліс жаса.</li><li>Эмоцияны ата.</li><li>Жаңа жауап таңда.</li><li>Нәтижесін жаз.</li></ol><ShiftButton d={d} />{d.logs.filter((l) => l.date === d.today).sort((a, b) => a.time.localeCompare(b.time)).map((l) => <LogRow key={l.id} l={l} />)}</Card>;
  return <StrategyLink d={d} go={go} />;
}

function Rows({ b, f, set }: { b: Extract<Block, { kind: 'rows' }>; f: Record<string, string>; set: (k: string, v: string) => void }) {
  const have = rowCount(b, f), [more, setMore] = useState(0), count = Math.min(b.max, Math.max(have, more)), key = (i: number, c: string) => `${b.id}.${i}.${c}`;
  const idea = (t: string) => { const [o, nw] = t.split(' → '); let i = 0; while (i < b.max && b.cols.some(([c]) => has(f[key(i, c)]))) i++; if (i < b.max) { set(key(i, 'old'), o); set(key(i, 'new'), nw); } };
  return <Card title={b.title}>
    {b.ideas && <div className="flex flex-wrap gap-1.5">{b.ideas.filter((t) => !Object.values(f).includes(t.split(' → ')[0])).map((t) => <Chip key={t} onClick={() => idea(t)}>+ {t}</Chip>)}</div>}
    {Array.from({ length: count }, (_, i) => <div key={i} className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-row={i}><b className="text-sm">{b.names?.[i] ?? `${i + 1}.`}</b>{b.cols.map(([c, l]) => <Field key={c} id={`r-${b.id}-${i}-${c}`} label={l} rows={1} value={f[key(i, c)] ?? ''} onChange={(v) => set(key(i, c), v)} />)}</div>)}
    {count < b.max && <button className="btn self-start" onClick={() => setMore(count + 1)}><Plus size={16} />Тағы қосу</button>}
  </Card>;
}

export function Recall({ title, days, d, go }: { title: string; days: number[]; d: Data; go: Go }) {
  const names: Record<number, string> = { 2: 'Ойлар', 3: 'Эмоциялар', 4: 'Әрекеттер', 5: 'Сенімдер' };
  return <Card title={title}>{days.map((x) => { const r = d.days.get(x), t = r ? dayText(x, r) : ''; return <div key={x} className="flex flex-col gap-1 text-sm" data-recall={x}><button className="self-start font-semibold text-accent" onClick={() => go('kaizen/self/d' + x)}>{days.length > 1 ? `${names[x] ?? PLAN[x - 1].title} (${x}-күн)` : `${x}-күнді ашу`}</button>{t ? <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{t}</p> : <p className="text-mute">Бұл күн әлі толтырылмаған.</p>}</div>; })}</Card>;
}

// ── ескі үлгілер ──
const setPat = (id: string, k: string, v: string) => store.patch('npattern', id, { fields: { ...store.get<'npattern'>(id)!.fields, [k]: v } });
export function Patterns({ d }: { d: Data }) {
  const [open, setOpen] = useState(''), sc = scenes(d.logs).filter((s) => !d.patterns.some((p) => p.title.toLowerCase() === s.text.toLowerCase())).slice(0, 3);
  const add = (title = '', fields = {}) => { const id = store.newId('npattern'); store.put('npattern', id, { ...DEFAULTS.npattern, run: d.run.id, title, order: Math.max(0, ...d.patterns.map((p) => p.order)) + 1, fields }); setOpen(id); };
  return <Card title={`Маңызды 5 үлгім (${d.patterns.length}/5)`}>
    {!d.patterns.length && <Empty>Ең көп кедергі жасайтын үлгіден бастаңыз.</Empty>}
    {d.patterns.map((p) => <PatternRow key={p.id} p={p} open={open === p.id} toggle={() => setOpen(open === p.id ? '' : p.id)} today={d.today} />)}
    {d.patterns.length < 5 && <>{sc.length > 0 && <div className="flex flex-wrap gap-1.5"><span className="w-full text-sm text-mute">Бақылауыңыздан табылғаны:</span>{sc.map((s) => <Chip key={s.text} onClick={() => add(s.text, { action: s.text, emotion: s.emotion ?? '' })}>+ {s.text} ({s.count} рет)</Chip>)}</div>}<button className="btn self-start" onClick={() => add()}><Plus size={16} />Үлгі қосу</button></>}
  </Card>;
}
function PatternRow({ p, open, toggle, today }: { p: Pat; open: boolean; toggle: () => void; today: string }) {
  const live = store.useRec<'problem'>(p.problemId), cols = [...PATTERN, ['replace', 'Жаңа балама әрекет'] as [string, string]], n = cols.filter(([k]) => has(p.fields[k])).length;
  return <div className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-pattern={p.title}><button className="flex items-center justify-between gap-3 text-left" aria-expanded={open} onClick={toggle}><b className="min-w-0 [overflow-wrap:anywhere]">{p.title || 'Атаусыз үлгі'}</b><span className="shrink-0 text-sm text-mute">{n}/{cols.length} {open ? '▾' : '▸'}</span></button>
    {open && <><Field id="pt-title" label="Үлгінің атауы" rows={1} value={p.title} onChange={(v) => store.patch('npattern', p.id, { title: v })} />{cols.map(([k, l]) => <Field key={k} id={'pt-' + k} label={l} rows={1} value={p.fields[k] ?? ''} onChange={(v) => setPat(p.id, k, v)} />)}
      <div className="flex flex-wrap items-center gap-2">{live ? <span className="text-sm font-semibold text-ok" role="status">Кайдзен проблемаларында бар</span> : <button className="btn" disabled={!has(p.title)} onClick={() => store.patch('npattern', p.id, { problemId: toKaizen(p.title, today, { what: p.fields.trigger ?? '', why: p.fields.thought ?? '', effect: p.fields.long ?? '', solution: p.fields.replace ?? '' }) })}>Кайдзенге жіберу</button>}<DeleteButton onDelete={() => store.remove(p.id)} /></div></>}
  </div>;
}

// ── жаңа тұлға құжаты ──
export function ProfileEdit({ d, go }: { d: Data; go: Go }) {
  const q = lines(d.run.me.qualities), hide = useHide(), tracks = store.useList('track').filter((t) => !t.archived && !(hide && isSecret(t))).sort((a, b) => a.order - b.order), sid = `sitem:self:${d.run.id.replace(/^nprog:/, '')}`, sent = store.useRec<'sitem'>(sid);
  const text = PROFILE.filter(([k]) => has(d.run.me[k])).map(([k, l]) => `${l}:\n${d.run.me[k].trim()}`).join('\n\n');
  const send = () => store.put('sitem', sid, { ...DEFAULTS.sitem, ...store.get<'sitem'>(sid), title: 'Менің жаңа тұлғам', desc: text, places: sent?.places.length ? sent.places : ['b'], ask: 'be' });
  return <><Card title="Менің жаңа тұлғам"><div className="flex flex-col gap-3" data-profile>
    {PROFILE.map(([k, l, h]) => { const more = suggest(k, d).filter((x) => !lines(d.run.me[k]).some((y) => y.toLowerCase() === x.toLowerCase())); return <div key={k} className="flex flex-col gap-1.5"><Field id={'me-' + k} label={`${l}${k === 'qualities' && q.length ? ` (${q.length}/10)` : ''}`} rows={2} value={d.run.me[k] ?? ''} onChange={(v) => saveProg(d.run.id, 'me', k, v)} />{!has(d.run.me[k]) && <span className="text-xs text-mute">{h}</span>}{more.length > 0 && <button className="self-start text-sm font-semibold text-accent" onClick={() => saveProg(d.run.id, 'me', k, addLines(d.run.me[k], more))}>Өткен жауаптарымнан қосу ({more.length})</button>}</div>; })}
    <div className="flex flex-wrap items-center gap-2"><button className="btn" disabled={!text} onClick={send}>{sent ? 'Стратегиядағысын жаңарту' : 'Стратегияға қосу'}</button>{sent && <button className="text-sm font-semibold text-accent" onClick={() => go('strategy')}>{sent.desc === text ? 'Стратегияда тұр, ашу' : 'Стратегиядағысы ескірген'}</button>}</div></div></Card>
    {q.length > 0 && <Card title="Қасиет → әдет"><p className="text-sm text-mute">Әр қасиетті күнделікті бір әдетке байлаңыз. Орындалуы аналитикада көрінеді.</p>{q.slice(0, 10).map((x) => { const h = d.habits.find((t) => t.id === d.run.links[x]); return <label key={x} className="lbl" data-link={x}>{x}{h && <span className="text-xs text-mute"> · соңғы 7 күнде {h.done.filter((z) => z <= d.today && z > new Date(Date.parse(d.today) - 7 * 864e5).toISOString().slice(0, 10)).length} рет</span>}<select className="input" value={d.run.links[x] ?? ''} onChange={(e) => saveProg(d.run.id, 'links', x, e.target.value)}><option value="">Байланбаған</option>{tracks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label>; })}</Card>}
  </>;
}

// стратегияда «Кем я хочу стать» деп жазылғандар: қайта жазбай, бір басумен алынады
function StrategyLink({ d, go }: { d: Data; go: Go }) {
  const all = store.useList('sitem').filter((x) => x.ask === 'be' && x.title.trim() && !x.id.startsWith('sitem:self:') && (x.parentId === 'sitem:tr:ideal' || x.places.some((p) => p === 'b' || p === 'y5'))).sort((a, b) => a.order - b.order), have = lines(d.run.me.qualities), [full, setFull] = useState(false), list = full ? all : all.slice(0, 12);
  return <Card title="Стратегияңыздан" action={<button className="text-sm font-semibold text-accent" aria-label="Стратегияны ашу" onClick={() => go('strategy')}><ArrowRight size={18} /></button>}>
    {!all.length ? <Empty>Стратегияда «Кем я хочу стать?» сұрағына әлі жауап жоқ.</Empty> : <><p className="text-sm text-mute">5 жылдық стратегияда өзіңіз жазған. Бассаңыз, жаңа тұлғаңыздың қасиеттеріне қосылады.</p><div className="flex flex-wrap gap-1.5" data-from-strategy>{list.map((x) => { const on = have.some((y) => y.toLowerCase() === x.title.trim().toLowerCase()); return <Chip key={x.id} on={on} onClick={() => saveProg(d.run.id, 'me', 'qualities', on ? have.filter((y) => y.toLowerCase() !== x.title.trim().toLowerCase()).join('\n') : addLines(d.run.me.qualities, [x.title.trim()]))}>{x.title}</Chip>; })}</div>{all.length > 12 && <button className="self-start text-sm font-semibold text-accent" onClick={() => setFull(!full)}>{full ? 'Жинау' : `Тағы ${all.length - 12}`}</button>}</>}
  </Card>;
}

// ── апталық есеп: тек санап шығарылған дерек ──
export function Report({ w, d, go }: { w: number; d: Data; go: Go }) {
  const [from, to] = weekSpan(d, w), n = numbers(d, from, to), sc = scenes(d.logs.filter((l) => l.date >= from && l.date <= to)), ds = PLAN.filter((p) => weekOf(p.n) === w && p.n % 7), fin = ds.filter((p) => isDone(d.days.get(p.n))).length;
  const acts = ds.map((p) => d.days.get(p.n)).filter((x) => has(x?.fields.act)), acted = acts.filter((x) => x!.fields.done_act === '1').length, empty = !fin && !n.logs && !n.meds;
  return <Card title={`${w}-апта: жазбаларыңыздан шыққан есеп`}><div className="flex flex-col gap-2 text-sm" data-report={w}>
    {empty ? <p className="text-mute">Бұл аптада әлі дерек жоқ. Есеп ойдан шығарылмайды.</p> : <>
      <p>Аяқталған күн: <b>{fin}/6</b>. Медитация: <b>{n.meds}</b> рет, {n.minutes} мин. Бақылау: <b>{n.logs}</b> жазба.</p>
      {n.old + n.fresh > 0 && <p>Ескіше жауап: <b>{n.old}</b>, жаңаша: <b>{n.fresh}</b>.</p>}
      {acts.length > 0 && <p>Нақты әрекет: {acts.length} жоспардың <b>{acted}</b> орындалды.</p>}
      {n.emo.length > 0 && <p>Эмоциялар: {n.emo.slice(0, 4).map((e) => `${e.name.toLowerCase()} (${e.count})`).join(', ')}.</p>}
      {sc.slice(0, 3).map((s) => <p key={s.text} className="[overflow-wrap:anywhere]">Қайталанды: «{s.text}», {s.count} рет.</p>)}
      {w === 1 && d.patterns.length > 0 && <p className="[overflow-wrap:anywhere]">Анықталған үлгілер: {d.patterns.map((p) => p.title || 'атаусыз').join('; ')}.</p>}
      {ds.some((p) => !isDone(d.days.get(p.n))) && <p className="text-mute">Ашық қалған күндер: {ds.filter((p) => !isDone(d.days.get(p.n))).map((p) => p.n).join(', ')}. Бұл сәтсіздік емес, кез келген уақытта ашуға болады.</p>}</>}
    {w === 4 && <button className="btn self-start" onClick={() => go('kaizen/self/insight')}>Толық қорытынды есеп</button>}</div></Card>;
}
