// «Жаңа мен 2.0»: басты бет, диагностика, апталар, аналитика; сондай-ақ Басты бет пен Рефлексияға арналған карточкалар
import React, { useEffect, useState } from 'react';
import { ArrowRight, BarChart3, Eye, FileText, Play, Sparkles } from 'lucide-react';
import { Bar as RBar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import * as store from '../lib/store';
import { DEFAULTS } from '../lib/types';
import { addDays, diffDays, longDate, shortDate } from '../lib/dates';
import { Card, DeleteButton, Empty, Field, Stat, useToday } from '../components/ui';
import { CopyButton } from '../kaizen/parts';
import { DIAG, LITE_MIN, PLAN, WEEKS } from './content';
import { analyse, claudeText, dayText, doneIn, doneToday, has, isDone, isLite, nextDay, numbers, profileText, medOf, runOn, tasksOf, weekOf, SLOTS, WAS, type Data, type Prog } from './model';
import { dataOf, saveCheck, saveDay, saveProg, useData, useProg, wipe } from './data';
import { MedCentre, MedPage } from './Meditate';
import { ShiftButton, Watch } from './Watch';
import { DayPage, MainPattern, Mode, Patterns, ProfileEdit, Report } from './Day';

type Go = (p: string) => void;
const Ring = ({ pct, children }: { pct: number; children: React.ReactNode }) => <div className="relative h-20 w-20 shrink-0"><svg viewBox="0 0 36 36" className="h-full w-full -rotate-90" aria-hidden><circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--line)" strokeWidth="3" /><circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" pathLength={100} strokeDasharray={`${pct} 100`} className="transition-[stroke-dasharray] duration-700 motion-reduce:transition-none" style={{ opacity: pct ? 1 : 0 }} /></svg><span className="absolute inset-0 flex flex-col items-center justify-center text-sm font-bold tabular-nums">{children}</span></div>;

export function SelfPage({ sub = '', go }: { sub?: string; go: Go }) {
  const run = useProg(); useEffect(() => { scrollTo(0, 0); }, [sub]);
  return run ? <Inside key={run.id} run={run} sub={sub} go={go} /> : <Intro go={go} sub={sub} />;
}

function Intro({ go, sub }: { go: Go; sub: string }) {
  const today = useToday(), past = (store.useList('nprog') as Prog[]).filter((p) => p.end).sort((a, b) => b.start.localeCompare(a.start)), old = past.find((p) => 'past~' + p.id === sub);
  if (old) return <PastRun run={old} go={go} />;
  return <div className="flex flex-col gap-3" data-self-intro>
    <section className="card !gap-3 !border-accent"><p className="text-sm font-semibold text-accent">Жаңа мен 2.0</p><h2 className="text-2xl font-bold">Тұлғаны қайта қалыптастыру</h2><p className="leading-relaxed">28 күнде қазіргі өзіңізді зерттеп, керек емес үлгілерді тауып, жаңа тұлғаңызды нақты әрекетпен жаттықтырасыз. Күніне 20–30 минут, уақыт аз болса, жеңіл күн: бір сұрақ және 5 минут.</p>
      <button className="btn primary self-start" onClick={() => { store.put('nprog', store.newId('nprog'), { ...DEFAULTS.nprog, start: today }); go('kaizen/self/diag'); }}>Бастау</button></section>
    {WEEKS.map((w) => <div key={w.n} className={`card !border-l-4 !gap-1 ${w.soft}`}><span className={`text-sm font-semibold ${w.ink}`}>{w.n}-апта</span><b>{w.name}</b><p className="text-sm text-mute">{w.goal}</p></div>)}
    <p className="text-sm text-mute">Бұл медициналық ем емес. Медитация, ойша жаттығу және өзін бақылау назарды басқаруға, мінез-құлықты жаттықтыруға көмектесетін құралдар ретінде қолданылады.</p>
    {past.length > 0 && <Card title="Өткен айналымдар">{past.map((p) => <button key={p.id} className="row justify-between text-left" onClick={() => go('kaizen/self/past~' + p.id)}><span>{shortDate(p.start)} – {shortDate(p.end)}</span><ArrowRight size={16} /></button>)}</Card>}
  </div>;
}
function PastRun({ run, go }: { run: Prog; go: Go }) {
  const today = useToday(), d = useData(run, today);
  return <div className="flex flex-col gap-3"><button className="btn self-start" onClick={() => go('kaizen/self')}>← Артқа</button><Insight d={d} go={go} /><Card title="Барлық жауап">{PLAN.map((p) => { const x = d.days.get(p.n), t = x && dayText(p.n, x); return t ? <div key={p.n} className="text-sm"><b>{p.n}-күн. {p.title}</b><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{t}</p></div> : null; })}</Card><button className="btn self-start" onClick={() => { store.patch('nprog', run.id, { end: '' }); go('kaizen/self'); }}>Осы айналымды жалғастыру</button></div>;
}

function Inside({ run, sub, go }: { run: Prog; sub: string; go: Go }) {
  const today = useToday(), d = useData(run, today), n = Number(sub.slice(1)), [kind, id, at] = sub.split('~');
  const page = sub === 'diag' ? <Diag d={d} go={go} /> : sub === 'med' ? <MedCentre d={d} go={go} /> : kind === 'm' && id ? <MedPage key={sub} id={id} n={Number(at) || 0} d={d} go={go} /> : sub === 'watch' ? <Watch d={d} /> : sub === 'me' ? <><ProfileEdit d={d} go={go} /><MainPattern d={d} /><Patterns d={d} /></> : sub === 'insight' ? <Insight d={d} go={go} />
    : /^w[1-4]$/.test(sub) ? <WeekPage w={n} d={d} go={go} /> : /^d\d+$/.test(sub) && n >= 1 && n <= 28 ? <DayPage key={n} n={n} d={d} go={go} /> : null;
  if (!page) return <HomePage d={d} go={go} />;
  return <div className="flex flex-col gap-3">{kind !== 'm' && <button className="self-start text-sm font-semibold text-accent" onClick={() => go('kaizen/self')}>← Жаңа мен 2.0</button>}{page}</div>;
}

const Dots = ({ w, d }: { w: number; d: Data }) => <span className="flex gap-1" aria-hidden>{PLAN.filter((p) => weekOf(p.n) === w).map((p) => <i key={p.n} className={`h-1.5 flex-1 rounded-full ${isDone(d.days.get(p.n)) ? WEEKS[w - 1].bar : 'bg-line'}`} />)}</span>;
function HomePage({ d, go }: { d: Data; go: Go }) {
  const next = nextDay(d.days), fin = next === 29, rest = doneToday(d.days, d.today), n = Math.min(28, next), p = PLAN[n - 1], w = WEEKS[weekOf(n) - 1], tasks = tasksOf(n, d), num = numbers(d), blank = DIAG.filter(([k]) => !has(d.run.fields[k])).length, [more, setMore] = useState(false);
  const last = [...d.checks].filter((c) => c.was || has(c.evening)).sort((a, b) => b.date.localeCompare(a.date))[0], med = medOf(p.med)!;
  const tile = (to: string, icon: React.ReactNode, t: string, s: string) => <button className="card !gap-1 text-left" onClick={() => go('kaizen/self/' + to)} data-tile={to}><span className="text-accent">{icon}</span><b>{t}</b><span className="text-sm text-mute">{s}</span></button>;
  return <div className="flex flex-col gap-3" data-self>
    <section className="card !border-accent"><div className="flex items-center gap-4"><Ring pct={(num.days / 28) * 100}>{num.days}<span className="text-xs font-normal text-mute">/ 28 күн</span></Ring><div className="min-w-0"><h2 className="text-xl font-bold">Жаңа мен 2.0</h2><p className={`text-sm font-semibold ${w.ink}`}>{fin ? 'Бағдарлама аяқталды' : `${w.n}-апта: ${w.name}`}</p><p className="text-sm text-mute">Басталғалы {diffDays(d.run.start, d.today) + 1}-күн</p></div></div></section>
    {blank > 0 && <button className="row justify-between gap-3 text-left" onClick={() => go('kaizen/self/diag')} data-diag-left><span><b className="block">Бастапқы диагностика</b><span className="text-sm text-mute">{blank === 10 ? 'Бағдарламаны осыдан бастаңыз' : `${10 - blank}/10 жауап берілді`}</span></span><ArrowRight size={18} className="shrink-0 text-accent" /></button>}
    <div className="grid grid-cols-2 gap-2" data-weeks>{WEEKS.map((x) => <button key={x.n} data-week={x.n} className={`card !gap-1.5 !border-t-4 text-left ${x.soft}`} onClick={() => go('kaizen/self/w' + x.n)}><span className={`text-xs font-semibold ${x.ink}`}>{x.n}-апта{!fin && x.n === w.n ? ' · қазір' : ''}</span><b className="text-sm leading-snug">{x.name}</b><Dots w={x.n} d={d} /><span className="text-xs text-mute">{doneIn(d.days, x.n)}/7 күн, қалды {7 - doneIn(d.days, x.n)}</span></button>)}</div>
    {fin ? <Card title="28 күн аяқталды"><p>Қорытынды есебіңіз дайын. Келесі кезеңге не қалдыратыныңызды шешіңіз.</p><button className="btn primary self-start" onClick={() => go('kaizen/self/insight')}>Қорытынды есеп</button></Card>
      : <Card title={rest ? `Бүгінгі күн аяқталды. Ертең: ${n}-күн` : `Бүгін: ${n}-күн`}><b className="text-lg">{p.title}</b><p className="text-sm text-mute">{p.aim}</p><Mode d={d} n={n} /><div className="flex flex-col gap-1" data-today-tasks>{tasks.map((t) => <span key={t.key} className={`text-sm ${t.done ? 'text-ok' : ''}`}>{t.done ? '✓' : '○'} {t.key === 'practice' ? `Практика: ${p.practice}` : t.key === 'med' ? `Медитация: ${med.title}, ${isLite(n, d) ? LITE_MIN : med.min} мин` : t.key === 'act' ? `Әрекет: ${d.days.get(n)?.fields.act || p.act}` : t.label}{t.part && !t.done ? ` (${t.part})` : ''}</span>)}</div><button className={`btn self-start ${rest ? '' : 'primary'}`} onClick={() => go('kaizen/self/d' + n)}>{rest ? 'Қазір ашу' : 'Күнді ашу'}<ArrowRight size={16} /></button></Card>}
    <MainPattern d={d} />
    <Card title="Өзіңді бақыла" action={<button className="text-sm font-semibold text-accent" onClick={() => go('kaizen/self/watch')}>Барлығы</button>}><ShiftButton d={d} /></Card>
    <div className="grid grid-cols-2 gap-2">{tile('med', <Sparkles size={20} />, 'Медитация', `${num.meds} рет, ${num.minutes} мин`)}{tile('watch', <Eye size={20} />, 'Бақылау', `${num.logs} жазба`)}{tile('me', <FileText size={20} />, 'Жаңа тұлғам', has(d.run.me.qualities) ? 'құжат толтырылуда' : 'әлі бос')}{tile('insight', <BarChart3 size={20} />, 'Аналитика', `${num.tasks} тапсырма орындалды`)}</div>
    <Evening run={d.run} date={d.today} />
    {last && last.date !== d.today && <Card title="Соңғы рефлексия"><p className="text-sm text-mute">{longDate(last.date)}{last.was && `: ${WAS[last.was]}`}</p>{has(last.evening) && <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{last.evening}</p>}</Card>}
    <button className="btn self-start" aria-expanded={more} onClick={() => setMore(!more)}>Басқару</button>
    {more && <Card title="Басқару"><div className="flex flex-col items-start gap-2" data-manage><p className="text-sm text-mute">Айналымды аяқтасаңыз, барлық жауап «Өткен айналымдарда» сақталады және жаңасын бастауға болады.</p><DeleteButton label="Айналымды аяқтау" confirm="Растау: аяқтау" onDelete={() => store.patch('nprog', d.run.id, { end: d.today })} /><button className="btn" onClick={() => go('kaizen/self/diag')}>Диагностиканы ашу</button><DeleteButton label="Модульдің барлық дерегін өшіру" confirm="Растау: бәрін өшіру" onDelete={wipe} /><p className="text-xs text-mute">Өшірілгені себетке түседі, Баптаулардан қайтаруға болады. Экспорт: Баптаулар → Экспорт → «Жаңа мен».</p></div></Card>}
  </div>;
}

function Diag({ d, go }: { d: Data; go: Go }) {
  return <Card title="Бастапқы диагностика"><p className="text-sm text-mute">Шынайы жазыңыз, дұрыс не бұрыс жауап жоқ. Бұл жауаптар 28 күннен кейін салыстыруға керек болады.</p>{DIAG.map(([k, q], i) => <Field key={k} id={'diag-' + k} label={`${i + 1}. ${q}`} value={d.run.fields[k] ?? ''} onChange={(v) => saveProg(d.run.id, 'fields', k, v)} />)}<p className="text-xs text-mute">Жазғаныңыз өзі сақталады, кейін толықтыруға болады.</p><button className="btn primary self-start" onClick={() => go('kaizen/self/d' + Math.min(28, nextDay(d.days)))}>{nextDay(d.days) === 1 ? '1-күнге өту' : 'Бүгінгі күнге өту'}<ArrowRight size={16} /></button></Card>;
}

function WeekPage({ w, d, go }: { w: number; d: Data; go: Go }) {
  const x = WEEKS[w - 1], n = doneIn(d.days, w), next = nextDay(d.days);
  return <><section className={`card !border-l-4 ${x.soft}`} data-weekpage={w}><span className={`text-sm font-semibold ${x.ink}`}>{w}-апта</span><h2 className="text-xl font-bold">{x.name}</h2><p>{x.goal}</p><p className="rounded-xl bg-soft p-3 text-sm italic">{x.rule}</p><Dots w={w} d={d} /><span className="text-sm text-mute">{n}/7 күн аяқталды, қалды {7 - n}</span></section>
    {PLAN.filter((p) => weekOf(p.n) === w).map((p) => { const t = tasksOf(p.n, d), k = t.filter((z) => z.done).length, done = isDone(d.days.get(p.n)); return <button key={p.n} className={`row items-center gap-3 text-left ${p.n === next ? '!border-accent' : ''}`} data-open-day={p.n} onClick={() => go('kaizen/self/d' + p.n)}><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${done ? `${x.bar} text-white` : 'bg-soft'}`}>{done ? '✓' : p.n}</span><span className="min-w-0 flex-1"><b className="block [overflow-wrap:anywhere]">{p.title}</b><span className="text-sm text-mute">{p.n}-күн · {k}/{t.length} тапсырма{p.n === next ? ' · келесі' : ''}</span></span><ArrowRight size={16} className="shrink-0 text-mute" /></button>; })}
    <Report w={w} d={d} go={go} />
    <div className="flex flex-wrap justify-between gap-2">{w > 1 ? <button className="btn" onClick={() => go('kaizen/self/w' + (w - 1))}>{w - 1}-апта</button> : <span />}{w < 4 && <button className="btn" onClick={() => go('kaizen/self/w' + (w + 1))}>{w + 1}-аптаға өту<ArrowRight size={16} /></button>}</div></>;
}

function Insight({ d, go }: { d: Data; go: Go }) {
  const n = numbers(d), a = analyse(d), end = d.run.end || d.today, weeks = Math.max(1, Math.ceil((diffDays(d.run.start, end) + 1) / 7));
  const data = Array.from({ length: weeks }, (_, i) => { const from = addDays(d.run.start, i * 7), x = numbers(d, from, addDays(from, 6)); return { name: `${i + 1}-апта`, old: x.old, fresh: x.fresh }; }).slice(-12), most = Math.max(1, ...n.slots);
  const list = (t: string, l: string[], k: string) => l.length > 0 && <div className="flex flex-col gap-1.5" data-found={k}><b className="text-sm">{t}</b>{l.map((x) => <p key={x} className="rounded-xl bg-soft p-3 text-sm [overflow-wrap:anywhere]">{x}</p>)}</div>, me = profileText(d.run), before = d.days.get(1), after = d.days.get(28);
  return <>
    <Card title="Сандар"><div className="grid grid-cols-2 gap-2" data-numbers><Stat label="Өткен күн" value={`${n.days}/28`} good /><Stat label="Орындалған тапсырма" value={`${n.tasks}/${n.tasksAll}`} /><Stat label="Медитация" value={`${n.meds} рет`} /><Stat label="Медитация уақыты" value={`${n.minutes} мин`} /><Stat label="Өзін бақылау" value={`${n.logs} жазба`} /><Stat label="Ескі үлгі анықталды" value={n.patterns} /><Stat label="Жаңаша жауап" value={n.old + n.fresh ? `${n.fresh}/${n.old + n.fresh}` : '—'} /><Stat label="Кешке «жаңа мен болдым»" value={n.checks ? `${n.yes}/${n.checks} күн` : '—'} /></div>
      <div className="flex flex-col gap-2">{WEEKS.map((w) => { const k = doneIn(d.days, w.n); return <div key={w.n} className="flex items-center gap-2 text-sm"><span className="w-28 shrink-0 text-mute">{w.n}. {w.short}</span><span className="h-2 flex-1 overflow-hidden rounded-full bg-line"><span className={`block h-full ${w.bar}`} style={{ width: `${(k / 7) * 100}%` }} /></span><b className="w-8 text-right tabular-nums">{k}/7</b></div>; })}</div><p className="text-xs text-mute">Өтпей қалған күн сәтсіздік болып саналмайды.</p></Card>
    <Card title="Ескі және жаңа жауап">{n.old + n.fresh === 0 ? <Empty>Бақылау жазбасында «Ескіше» не «Жаңаша» белгілесеңіз, осында салыстырылады.</Empty> : <><div className="h-48 text-xs" data-chart><ResponsiveContainer><BarChart data={data} margin={{ left: -24, right: 4, top: 8 }}><CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" stroke="var(--mute)" tickLine={false} /><YAxis allowDecimals={false} stroke="var(--mute)" tickLine={false} /><Tooltip cursor={{ fill: 'var(--soft)' }} contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 8 }} /><RBar dataKey="old" name="Ескіше" fill="var(--mute)" radius={[3, 3, 0, 0]} isAnimationActive={false} /><RBar dataKey="fresh" name="Жаңаша" fill="var(--ok)" radius={[3, 3, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></div><div className="flex gap-4 text-sm"><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-[var(--mute)]" />Ескіше {n.old}</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-ok" />Жаңаша {n.fresh}</span></div></>}</Card>
    {n.logs > 0 && <Card title="Эмоциялар мен уақыт">{n.emo.slice(0, 6).map((e) => <div key={e.name} className="flex justify-between gap-3 text-sm"><span className="min-w-0 [overflow-wrap:anywhere]">{e.name}</span><span className="shrink-0 text-mute tabular-nums">{e.count} рет{e.power > 0 && ` · орташа ${String(e.power).replace('.', ',')}/10`}</span></div>)}<div className="flex flex-col gap-1.5 border-t border-line pt-2">{SLOTS.map((l, i) => <div key={l} className="flex items-center gap-2 text-sm"><span className="w-24 shrink-0 text-mute first-letter:uppercase">{l}</span><span className="h-2 flex-1 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-accent" style={{ width: `${(n.slots[i] / most) * 100}%` }} /></span><b className="w-6 text-right tabular-nums">{n.slots[i]}</b></div>)}</div></Card>}
    <Card title="Талдаушы"><div className="flex flex-col gap-3" data-analyst><p className="text-sm text-mute">Бұл тек сақталған жазбаларыңыздан санап шығарады, интернетсіз жұмыс істейді. Ойдан ештеңе қоспайды.</p>{!a.enough && <p className="text-sm font-semibold">Қорытынды шығаруға дерек аз. Алдымен төмендегі сұрақтарға жауап беріңіз.</p>}{list('Табылғаны', a.found, 'found')}{list('Қарама-қайшылық', a.conflicts, 'conflicts')}{list('Сізге сұрақ', a.ask, 'ask')}{list('Не істеуге болады', a.advice, 'advice')}</div></Card>
    <Card title="Claude-пен терең талдау"><p className="text-sm">Барлық жауабыңыз бен жазбаңыз дайын сұрақпен бірге көшіріледі. Claude чатына қойсаңыз, ойларды, триггерлерді, қарама-қайшылықты толық талдап береді.</p><p className="text-xs text-mute">Ішінде жеке жазбаларыңыз бар. Тек өзіңіз сенетін жерге қойыңыз.</p><CopyButton text={() => claudeText(d)} label="Claude-қа талдатуға көшіру" /></Card>
    {(before || after) && <Card title="1-күн және 28-күн"><div className="grid gap-3 text-sm sm:grid-cols-2">{([[1, before], [28, after]] as const).map(([k, x]) => <div key={k}><b>{k}-күн</b><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{x && dayText(k, x) ? dayText(k, x) : 'Әлі толтырылмаған.'}</p></div>)}</div></Card>}
    {me && <Card title="Менің жаңа тұлғам"><p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{me}</p>{!d.run.end && <button className="btn self-start" onClick={() => go('kaizen/self/me')}>Өзгерту</button>}</Card>}
  </>;
}

// ── басқа бөлімдерге ──
function Evening({ run, date }: { run: Prog; date: string }) {
  const r = store.useRec<'ncheck'>('ncheck:' + date), p = r?.run === run.id ? r : undefined;
  return <Card title="Кешкі рефлексия"><div className="flex flex-col gap-3" data-evening><p className="text-sm">Бүгін жаңа мен болып әрекет еттім бе?</p><div className="flex flex-wrap gap-2" role="group" aria-label="Жаңа мен болып әрекет еттім бе">{([['yes', 'Иә'], ['part', 'Жартылай'], ['no', 'Жоқ']] as const).map(([k, l]) => <button key={k} className={`btn ${p?.was === k ? 'primary' : ''}`} aria-pressed={p?.was === k} onClick={() => saveCheck(run.id, date, { was: p?.was === k ? '' : k })}>{l}</button>)}</div><Field id="self-evening" label="Ескі мен қай сәтте шықты? (міндетті емес)" value={p?.evening ?? ''} onChange={(v) => saveCheck(run.id, date, { evening: v })} /></div></Card>;
}
function Act({ d, date }: { d: Data; date: string }) {
  const x = [...d.days.values()].filter((z) => z.date === date && has(z.fields.act)).sort((a, b) => b.n - a.n)[0]; if (!x) return null;
  return <label className="row items-start" data-act><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={x.fields.done_act === '1'} onChange={(e) => saveDay(d.run.id, x.n, date, { done_act: e.target.checked ? '1' : '' })} /><span className="min-w-0 [overflow-wrap:anywhere]"><span className="block text-xs text-mute">Бүгінгі нақты әрекет</span>{x.fields.act}</span></label>;
}
// рефлексия: сол бір жауап екі жерде де көрінеді, қайта жазылмайды
export function DaySelf({ date }: { date: string }) {
  const today = useToday(); store.useVersion(); const run = runOn(store.list('nprog') as Prog[], date); if (!run) return null;
  const d = dataOf(run, today), logs = d.logs.filter((l) => l.date === date), sess = d.sess.filter((s) => s.date === date);
  return <><Evening run={run} date={date} />{(logs.length > 0 || sess.length > 0 || [...d.days.values()].some((x) => x.date === date && has(x.fields.act))) && <Card title="Жаңа мен: осы күні"><Act d={d} date={date} />{sess.length > 0 && <p className="text-sm">Медитация: {sess.reduce((a, s) => a + s.minutes, 0)} мин</p>}{logs.length > 0 && <p className="text-sm">Бақылау: {logs.length} жазба{logs.some((l) => l.emotion) && ` (${[...new Set(logs.map((l) => l.emotion.toLowerCase()).filter(Boolean))].join(', ')})`}</p>}</Card>}</>;
}
export function DayCheck({ date }: { date: string }) { store.useVersion(); const run = runOn(store.list('nprog') as Prog[], date); return run ? <Evening run={run} date={date} /> : null; }
export function DashSelf({ go }: { go: Go }) {
  const run = useProg(); return run ? <Dash run={run} go={go} /> : null;
}
function Dash({ run, go }: { run: Prog; go: Go }) {
  const today = useToday(), d = useData(run, today), next = nextDay(d.days), rest = doneToday(d.days, today), p = PLAN[Math.min(28, next) - 1];
  return <Card title="Жаңа мен 2.0" action={<button className="text-sm font-semibold text-accent" aria-label="Жаңа мен бетін ашу" onClick={() => go('kaizen/self')}><ArrowRight size={18} /></button>}><div className="flex flex-col gap-3" data-dash-self>
    {next > 28 ? <p className="text-sm text-mute">28 күн аяқталды</p> : rest ? <p className="text-sm font-semibold text-ok">Бүгінгі күн аяқталды</p> : <button className="btn !h-auto self-start whitespace-normal py-2 text-left" onClick={() => go('kaizen/self/d' + next)}><Play size={16} className="shrink-0" />{next}-күн: {p.title}</button>}
    <Act d={d} date={today} /><ShiftButton d={d} /></div></Card>;
}
