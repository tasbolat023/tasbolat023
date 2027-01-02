import { DaySelf } from '../self/Self';
import { EveningButton, EveningPage } from '../reflect/Evening';
import { SundayPage, SundayButton } from '../reflect/Sunday';
import { DayFood } from '../food/Food';
import React, { useMemo, useState } from 'react';
import { BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import * as store from '../lib/store';
import { DEFAULTS, type Reflect } from '../lib/types';
import { addDays, addMonths, isDate, longDate, shortDate, weekday, parse, WEEKDAYS, MONTHS } from '../lib/dates';
import { Card, Head, Stat, Stepper, Tabs, GroupTabs, Empty, usePage, useToday } from '../components/ui';
import { Copy } from 'lucide-react';
import { periodOf, periodLabel, shiftPeriod, type Period as CalPeriod } from '../lib/period';
import ReflectCalendar from './ReflectCalendar';
import ReflectFix from './ReflectFix';
import { useFixes } from '../reflect/fix';
import { GoalStep, goalOf } from '../reflect/GoalStep';
import { CATEGORIES } from '../reflect/themes';
import { QUESTIONS, PROBLEMS, written, topicsOf, prepare, between, rank, streak, longest, periodStats, overall, range, spanLabel, goalStep, answers, compare, summarize, claudePrompt, type Day, type Span } from '../reflect/stats';

const GROUPS: [string, [string, string][]][] = [['Бүгін', [['today', 'Бүгін']]], ['Жазбалар', [['calendar', 'Күнтізбе'], ['archive', 'Барлығы'], ['fix', 'Фиксация']]], ['Қорытынды', [['week', 'Апта'], ['month', 'Ай'], ['quarter', 'Тоқсан'], ['topics', 'Тақырыптар'], ['stats', 'График']]]];
const TABS = GROUPS.flatMap((g) => g[1]);
type Go = (p: string) => void;

export default function ReflectPage({ arg, sub, go }: { arg?: string; sub?: string; go: Go }) {
  const today = useToday();
  const all = store.useList('reflect');
  const days = useMemo(() => prepare(all), [all]);
  const date = arg === 'd' && isDate(sub) && sub <= today ? sub : today;
  const tab = arg && TABS.some((t) => t[0] === arg) ? arg : 'today';
  if (arg === 'sunday') return <SundayPage key={sub} week={isDate(sub) ? sub : range('week', today)[0]} go={go} />;
  if (arg === 'evening') { const d = isDate(sub) && sub <= today ? sub : today; return <EveningPage key={d} date={d} go={go} />; }
  return (
    <>
      <Head title="Рефлексия" sub="Сіз тек жазасыз, қалғанын қосымша реттейді" />
      <GroupTabs value={tab} onChange={(t) => go(t === 'today' ? 'reflect' : 'reflect/' + t)} groups={GROUPS} />
      {tab === 'today' && <Form key={date} date={date} today={today} days={days} go={go} />}
      {tab === 'fix' && <ReflectFix today={today} go={go} />}
      {tab === 'calendar' && <ReflectCalendar days={days} today={today} go={go} />}
      {tab === 'archive' && <ArchiveList days={days} today={today} go={go} />}
      {(tab === 'week' || tab === 'month' || tab === 'quarter') && <Period key={tab} span={tab} days={days} today={today} go={go} />}
      {tab === 'topics' && <Topics days={days} today={today} go={go} />}
      {tab === 'stats' && <Analytics days={days} today={today} />}
    </>
  );
}

function Panel({ days, today }: { days: Day[]; today: string }) {
  const [w] = range('week', today), [m] = range('month', today);
  const wk = between(days, w, today).length, mo = between(days, m, today).length;
  const has = days.some((d) => d.date === today);
  return (
    <div className="grid grid-cols-3 gap-2" data-panel>
      <Stat good={has} label="Бүгін" value={has ? '🟢 Жазылды' : '🔴 Жоқ'} />
      <Stat label="Осы апта" value={`${wk}/7`} />
      <Stat label="Осы ай" value={`${mo}/${parse(range('month', today)[1]).d}`} />
      <Stat label="Жалпы" value={days.length} />
      <Stat label="Қатарынан" value={`${streak(days, today)} күн`} />
      <Stat label="Толтыру" value={`${overall(days, today)}%`} />
    </div>
  );
}

function Form({ date, today, days, go }: { date: string; today: string; days: Day[]; go: Go }) {
  const id = `reflect:${date}`;
  const rec = store.useRec<'reflect'>(id) ?? { ...DEFAULTS.reflect, date };
  const [saved, setSaved] = useState('');
  const fix = useFixes().get(date) ?? '';
  const save = (part: Partial<Reflect>) => store.put('reflect', id, { ...DEFAULTS.reflect, ...store.get<'reflect'>(id), date, ...part });
  const answer = (q: string, v: string) => { setSaved(''); save({ fields: { ...(store.get<'reflect'>(id)?.fields ?? {}), [q]: v }, ...(q === 'q8' && goalOf(date) && { goal: goalOf(date) }) }); };
  const now = new Date(Date.now() + 5 * 3600000), late = now.getUTCHours() * 60 + now.getUTCMinutes() > 22 * 60 + 30;
  const has = written(rec);
  const status = rec.done ? 'Аяқталды' : has ? 'Жазылып жатыр' : 'Басталмаған';
  const topics = has ? topicsOf(rec) : [];
  const yesterday = addDays(today, -1);
  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><b className="block text-lg">{longDate(date)}</b><span className="muted">{WEEKDAYS[weekday(date)]}{date !== today && ' · өткен күн'}</span></div>
          <span className={`chip ${rec.done ? '!bg-ok-soft !text-ok' : ''}`} data-status>{status}</span>
        </div>
        {date === today && !rec.done && <p className={`text-sm font-semibold ${late ? 'text-bad' : 'text-accent'}`}>{late ? '22:30 өтіп кетті. Әлі де жазуға болады.' : 'Рефлексияны 22:30-ға дейін толтырыңыз (10–15 минут).'}</p>}
      </Card>
      {date === today && now.getUTCHours() >= 5 && !rec.done && <EveningButton go={go} always />}
      {date === today && now.getUTCHours() < 5 && (
        <Card>
          <p className="text-sm">Түн ортасы өтті, жаңа күн басталды. Кешегі күн туралы жазғыңыз келсе, соны ашыңыз.</p>
          <button className="btn primary self-start" onClick={() => go('reflect/d/' + yesterday)}>Кешегі күнге жазу ({longDate(yesterday)})</button>
        </Card>
      )}
      <Card>
        <label htmlFor="fix" className="font-semibold">Фиксация дня</label>
        <p className="muted">Бүгін жалпы не істедім?</p>
        <textarea id="fix" className="input grow-area" rows={3} value={fix} onChange={(e) => { setSaved(''); save({ fields: { ...(store.get<'reflect'>(id)?.fields ?? {}), fix: e.target.value } }); }} />
      </Card>
      <DaySelf date={date} />
      <DayFood date={date} go={go} />
      {QUESTIONS.map(([q, title, hint], i) => (
        <Card key={q}>
          <label htmlFor={q} className="font-semibold">{i + 1}. {title}</label>
          <p className="muted">{hint}</p>
          {q === 'q8' && <GoalStep date={date} text={rec.fields.q8 || ''} onText={(v) => answer('q8', v)} go={go} />}
          <textarea id={q} className="input grow-area" rows={3} value={rec.fields[q] || ''} onChange={(e) => answer(q, e.target.value)} />
        </Card>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn" disabled={!has} onClick={() => { save({}); setSaved('Сақталды.'); }}>Сақтау</button>
        <button className="btn primary" disabled={!has || rec.done} onClick={() => { save({ done: true, doneAt: new Date().toISOString() }); setSaved('Рефлексия аяқталды.'); }}>Рефлексияны аяқтау</button>
        <span role="status" className="text-sm font-semibold text-ok">{saved}</span>
      </div>
      <p className="muted">Жазғаныңыз әр әріптен кейін өзі сақталады.</p>
      {date === today && <Panel days={days} today={today} />}
      {has && <TopicEditor rec={rec} topics={topics} save={save} />}
      {has && <MoveDate rec={rec} today={today} go={go} />}
    </>
  );
}

// қате күнге жазылса, пайдаланушы өзі ауыстырады; толы күннің үстіне жазылмайды
function MoveDate({ rec, today, go }: { rec: Reflect; today: string; go: Go }) {
  const [to, setTo] = useState('');
  const [error, setError] = useState('');
  const move = () => {
    if (!isDate(to) || to > today || to === rec.date) return setError('Басқа, өткен күнді таңдаңыз.');
    const busy = store.get<'reflect'>('reflect:' + to);
    if (busy && Object.values(busy.fields).some((v) => v.trim())) return setError(`${longDate(to)} күнінде жазба бар. Оның үстіне жазылмайды.`);
    store.put('reflect', 'reflect:' + to, { ...rec, date: to });
    store.remove('reflect:' + rec.date);
    go('reflect/d/' + to);
  };
  return (
    <details className="card">
      <summary className="cursor-pointer text-sm font-semibold">Бұл жазба басқа күндікі ме?</summary>
      <p className="muted">Қазір {longDate(rec.date)} күніне тіркелген. Дұрыс күнді таңдап, көшіріңіз.</p>
      <label className="lbl">Дұрыс күн<input type="date" className="input" max={today} value={to} onChange={(e) => { setTo(e.target.value); setError(''); }} /></label>
      <button className="btn self-start" disabled={!to} onClick={move}>Осы күнге көшіру</button>
      {error && <p role="alert" className="text-sm font-semibold text-bad">{error}</p>}
    </details>
  );
}

function TopicEditor({ rec, topics, save }: { rec: Reflect; topics: ReturnType<typeof topicsOf>; save: (p: Partial<Reflect>) => void }) {
  const [name, setName] = useState('');
  const add = (t: string) => { const v = t.trim(); if (v) save({ add: [...new Set([...rec.add, v])], drop: rec.drop.filter((x) => x !== v) }); setName(''); };
  return (
    <Card title="Тақырыптар">
      <p className="muted">Қосымша жазғаныңыздағы сөздерге қарап бөледі. «?» белгісі: ұсынылған тақырып, дұрыс болса басып растаңыз.</p>
      {!topics.length && <Empty>Тақырып табылмады. Төменнен өзіңіз қосыңыз.</Empty>}
      <div className="flex flex-wrap gap-2">
        {topics.map((t) => (
          <span key={t.topic} className="chip flex items-center gap-1 !py-0 !pr-0" data-topic={t.topic}>
            {t.sure ? t.topic : <button className="min-h-[36px] text-left" aria-label={`${t.topic}: растау`} onClick={() => add(t.topic)}>{t.topic} ?</button>}
            <button className="min-h-[36px] px-3 text-mute" aria-label={`${t.topic}: алып тастау`} onClick={() => save({ drop: [...new Set([...rec.drop, t.topic])], add: rec.add.filter((x) => x !== t.topic) })}>×</button>
          </span>
        ))}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(name); }}>
        <input className="input" list="topic-list" placeholder="Тақырып қосу" aria-label="Тақырып қосу" value={name} onChange={(e) => setName(e.target.value)} />
        <datalist id="topic-list">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
        <button className="btn shrink-0">Қосу</button>
      </form>
    </Card>
  );
}

function Entry({ d, go }: { d: Day; go: Go }) {
  return (
    <button className="card !gap-1 text-left" data-entry={d.date} onClick={() => go('reflect/d/' + d.date)}>
      <b>{longDate(d.date)} · {WEEKDAYS[weekday(d.date)]}{d.done && <span className="text-ok"> ✓</span>}</b>
      {QUESTIONS.filter(([q]) => d.fields[q]?.trim()).map(([q, t]) => <span key={q} className="line-clamp-2 break-words text-sm"><span className="text-mute">{t} </span>{d.fields[q]}</span>)}
      {d.topics.length > 0 && <span className="text-xs text-accent">{d.topics.map((t) => t.topic + (t.sure ? '' : ' ?')).join(' · ')}</span>}
    </button>
  );
}

function ArchiveList({ days, today, go }: { days: Day[]; today: string; go: Go }) {
  const [q, setQ] = useState(''), [p, setP] = useState<CalPeriod | null>(null), [msg, setMsg] = useState('');
  const fixes = useFixes();
  const needle = q.trim().toLowerCase();
  const list = [...days].reverse().filter((d) => (!p || (d.date >= p.from && d.date <= p.to)) && (!needle || Object.values(d.fields).join('\n').toLowerCase().includes(needle)));
  const [shown, rest] = usePage(list, 20, needle + (p ? p.from + p.to : ''));
  const asText = (d: Day) => [`${longDate(d.date)} · ${WEEKDAYS[weekday(d.date)]}`,
    fixes.get(d.date)?.trim() ? `Фиксация дня: ${fixes.get(d.date)!.trim()}` : '',
    ...QUESTIONS.filter(([k]) => d.fields[k]?.trim()).map(([k, t]) => `${t}\n${d.fields[k].trim()}`)].filter(Boolean).join('\n');
  const copy = async (items: Day[]) => {
    // көшіргенде ескі күннен жаңасына қарай
    try { await navigator.clipboard.writeText([...items].reverse().map(asText).join('\n\n')); setMsg(`${items.length} жазба көшірілді.`); }
    catch { setMsg('Көшіру мүмкін болмады.'); }
    setTimeout(() => setMsg(''), 3000);
  };
  return (
    <>
      <Tabs value={p?.unit ?? 'all'} onChange={(u) => setP(u === 'all' ? null : periodOf(u as 'w' | 'm' | 'q' | 'y', today))} items={[['all', 'Барлығы'], ['w', 'Апталық'], ['m', 'Айлық'], ['q', 'Тоқсандық'], ['y', 'Жылдық']]} />
      {p && <div className="flex justify-center"><Stepper name="архив кезеңі" label={p.unit === 'w' ? `${shortDate(p.from).slice(0, 5)} – ${shortDate(p.to).slice(0, 5)}` : periodLabel(p)} onPrev={() => setP(shiftPeriod(p, -1))} onNext={() => setP(shiftPeriod(p, 1))} /></div>}
      <input type="search" className="input" placeholder="Жазбалардан іздеу" aria-label="Жазбалардан іздеу" value={q} onChange={(e) => setQ(e.target.value)} />
      <label className="lbl">Өткен күнді толтыру<input type="date" className="input" max={today} onChange={(e) => e.target.value && go('reflect/d/' + e.target.value)} /></label>
      {list.length > 0 && <button className="btn primary" onClick={() => void copy(list)}><Copy size={16} />Бәрін көшіру ({list.length})</button>}
      {msg && <p role="status" className="text-center text-sm font-semibold">{msg}</p>}
      {!list.length && <Empty>Жазба жоқ.</Empty>}
      {shown.map((d) => (
        <div key={d.date} className="flex flex-col gap-1">
          <Entry d={d} go={go} />
          <button className="btn self-end" aria-label={`${longDate(d.date)}: көшіру`} onClick={() => void copy([d])}><Copy size={16} />Көшіру</button>
        </div>
      ))}
      {rest}
    </>
  );
}

const Ranking = ({ title, rows, empty = 'Әзірге дерек жоқ.' }: { title: string; rows: [string, number][]; empty?: string }) => (
  <Card title={title}>
    {!rows.length && <Empty>{empty}</Empty>}
    {rows.slice(0, 10).map(([t, n]) => (
      <div key={t} className="flex flex-col gap-1">
        <span className="flex justify-between gap-2 text-sm"><span className="min-w-0 break-words">{t}</span><b className="tabular-nums">{n} күн</b></span>
        <div className="h-2 rounded-full bg-line"><div className="h-full rounded-full bg-ok" style={{ width: `${(n / rows[0][1]) * 100}%` }} /></div>
      </div>
    ))}
  </Card>
);
const Lines = ({ title, rows }: { title: string; rows: { date: string; text: string }[] }) => (
  <Card title={title}>
    {!rows.length && <Empty>Жазылмаған.</Empty>}
    {rows.map((r) => <p key={r.date} className="whitespace-pre-wrap break-words text-sm"><span className="text-mute">{shortDate(r.date).slice(0, 5)} </span>{r.text}</p>)}
  </Card>
);

function Period({ span, days, today, go }: { span: Span; days: Day[]; today: string; go: Go }) {
  const [anchor, setAnchor] = useState(today);
  const [from, to] = range(span, anchor);
  const shift = (n: number) => setAnchor(span === 'week' ? addDays(from, 7 * n) : addMonths(from, n * (span === 'month' ? 1 : 3)));
  const mine = between(days, from, to);
  const before = between(days, ...range(span, addDays(from, -1)));
  const f = periodStats(days, from, to, today), pf = periodStats(days, ...range(span, addDays(from, -1)), today);
  const c = compare(mine, before);
  const sid = `summary:ref:${span}:${from}`;
  const stored = store.useRec<'summary'>(sid)?.text;
  const [msg, setMsg] = useState('');
  const auto = summarize(span, from, mine, before);
  const copy = async () => {
    const text = claudePrompt(span, from, mine);
    try { await navigator.clipboard.writeText(text); setMsg('Көшірілді. Claude чатына қойып жіберіңіз, жауабын осы жерге қоя аласыз.'); }
    catch { setMsg('Көшіру мүмкін болмады.'); }
  };
  // кезең ішіндегі сақталған апта/ай қорытындылары
  const inner = store.useList('summary').filter((s) => {
    const [, p, kind, start] = s.id.split(':');
    return p === 'ref' && s.text.trim() && ((span !== 'week' && kind === 'week') || (span === 'quarter' && kind === 'month')) && start >= from && start <= to;
  }).sort((a, b) => a.id.localeCompare(b.id));
  const goals = store.useList('goal');
  const byGoal = goals.map((g): [string, number] => [g.title, mine.filter((d) => d.goal === g.id && goalStep(d)).length]).filter((r) => r[1]).sort((a, b) => b[1] - a[1]);
  const probs = (t: string, rows: { topic: string; now: number; before: number }[]) => (
    <Card title={t}>
      {!rows.length && <Empty>Жоқ.</Empty>}
      {rows.map((r) => <p key={r.topic} className="flex justify-between gap-2 text-sm"><span>{r.topic}</span><b className="tabular-nums">{r.before} → {r.now}</b></p>)}
    </Card>
  );
  return (
    <>
      {span === 'week' && from <= today && <SundayButton week={from} go={go} />}
      <div className="flex justify-center"><Stepper name="кезең" label={spanLabel(span, from)} onPrev={() => shift(-1)} onNext={() => shift(1)} /></div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Жазылған күн" value={mine.length} />
        <Stat good label="Толтыру" value={`${f.pct}%`} />
        <Stat label="Ең ұзақ қатар" value={longest(mine)} />
      </div>
      {before.length > 0 && <p className="muted">Алдыңғы кезең: {before.length} күн, толтыру {pf.pct}%.</p>}
      {!mine.length ? <Empty>Бұл кезеңде жазба жоқ.</Empty> : (
        <>
          <Card title="Қорытынды">
            <textarea className="input grow-area" rows={8} aria-label="Қорытынды мәтіні" value={stored ?? auto} onChange={(e) => store.put('summary', sid, { period: from, text: e.target.value })} />
            <div className="flex flex-wrap gap-2">
              <button className="btn primary" onClick={() => store.put('summary', sid, { period: from, text: stored ?? auto })}>Қорытындыны сақтау</button>
              {stored !== undefined && <button className="btn" onClick={() => store.remove(sid)}>Қайта құрастыру</button>}
              <button className="btn" onClick={copy}>Claude-ға көшіру</button>
            </div>
            <p className="muted">{stored !== undefined ? 'Сақталған мәтін.' : 'Жазбаларыңыздан автоматты құралды, жаңа жазбамен бірге жаңарады.'} «Claude-ға көшіру» осы кезеңнің жазбаларын көшіреді: оларды өзіңіз жібергенде ғана ешқайда кетеді.</p>
            {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
          </Card>
          <Ranking title="Ең жиі тақырыптар" rows={rank(mine)} />
          <Ranking title="Энергия берген факторлар" rows={rank(mine, ['q2'])} />
          <Ranking title="Энергияны алған факторлар" rows={rank(mine, ['q1'])} />
          <Ranking title="Қайталанған тиімсіз әрекеттер" rows={rank(mine, ['q3']).filter((r) => r[1] > 1)} empty="Қайталанғаны жоқ." />
          {probs('Қайталанған мәселелер', c.repeat)}
          {before.length > 0 && probs('Азайған немесе жойылған мәселелер', c.less)}
          {before.length > 0 && probs('Көбейген мәселелер', c.more)}
          <Lines title="Маңызды сабақтар" rows={answers(mine, 'q6')} />
          <Lines title={`Мақсатқа қадамдар (${mine.filter(goalStep).length} күн)`} rows={answers(mine, 'q8')} />
          {byGoal.length > 0 && <Ranking title="Мақсат бойынша қадам жасалған күн" rows={byGoal} />}
          {inner.length > 0 && <Card title="Сақталған қорытындылар">{inner.map((s) => <details key={s.id}><summary className="cursor-pointer text-sm font-semibold">{spanLabel(s.id.split(':')[2] as Span, s.id.split(':')[3])}</summary><p className="whitespace-pre-wrap break-words text-sm">{s.text}</p></details>)}</Card>}
          <h2 className="font-semibold">Күнделікті жазбалар</h2>
          {[...mine].reverse().map((d) => <Entry key={d.date} d={d} go={go} />)}
        </>
      )}
    </>
  );
}

function Topics({ days, today, go }: { days: Day[]; today: string; go: Go }) {
  const [open, setOpen] = useState('');
  const rows = rank(days);
  const [m] = range('month', today);
  const count = (t: string, from: string) => between(days, from, today).filter((d) => d.topics.some((x) => x.topic === t)).length;
  return (
    <>
      <p className="muted">Тақырыптар сөздер бойынша автоматты анықталады. Қате болса, сол күнді ашып түзетіңіз.</p>
      {!rows.length && <Empty>Жазба қоссаңыз, тақырыптар осында шығады.</Empty>}
      {rows.map(([t, n]) => {
        const hits = days.filter((d) => d.topics.some((x) => x.topic === t)).reverse();
        const unsure = !hits.some((d) => d.topics.some((x) => x.topic === t && x.sure));
        return (
          <section key={t} className="card !gap-2" data-theme-row={t}>
            <button className="flex min-h-[44px] items-center justify-between gap-2 text-left" aria-expanded={open === t} onClick={() => setOpen(open === t ? '' : t)}>
              <span className="min-w-0"><b className="break-words">{t}</b>{unsure && <span className="muted"> (ұсынылған)</span>}<span className="block text-xs text-mute">Соңғы рет: {shortDate(hits[0].date)}</span></span>
              <b className="shrink-0 tabular-nums">{n}</b>
            </button>
            {open === t && (
              <>
                <div className="grid grid-cols-3 gap-2"><Stat label="Осы айда" value={count(t, m)} /><Stat label="30 күнде" value={count(t, addDays(today, -29))} /><Stat label="90 күнде" value={count(t, addDays(today, -89))} /></div>
                {hits.map((d) => (
                  <button key={d.date} className="row flex-col !items-start" onClick={() => go('reflect/d/' + d.date)}>
                    <b className="text-sm">{longDate(d.date)}</b>
                    {(d.topics.find((x) => x.topic === t)!.hits.map((h) => h.quote).join(' · ') || 'Қолмен қосылған')}
                  </button>
                ))}
              </>
            )}
          </section>
        );
      })}
    </>
  );
}

const Chart = ({ title, data, unit }: { title: string; data: { name: string; v: number }[]; unit: string }) => (
  <Card title={title}>
    <div className="h-48 text-xs">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ left: -24, right: 4 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" stroke="var(--mute)" tickLine={false} /><YAxis allowDecimals={false} stroke="var(--mute)" tickLine={false} />
          <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10 }} cursor={{ fill: 'var(--soft)' }} />
          <RBar dataKey="v" name={unit} fill="var(--accent)" isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </Card>
);

function Analytics({ days, today }: { days: Day[]; today: string }) {
  if (!days.length) return <Empty>Алғашқы рефлексиядан кейін графиктер осында шығады.</Empty>;
  const months = Array.from({ length: 6 }, (_, i) => addMonths(range('month', today)[0], i - 5));
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(range('week', today)[0], 7 * (i - 7)));
  const name = (d: string) => MONTHS[parse(d).m - 1].slice(0, 3);
  const per = (f: (d: Day[], from: string, to: string) => number) => months.map((m) => { const [a, b] = range('month', m); return { name: name(m), v: f(between(days, a, b), a, b) }; });
  const problems = rank(days, PROBLEMS).slice(0, 8);
  return (
    <>
      <Chart title="Рефлексия жазу (ай бойынша)" unit="күн" data={per((d) => d.length)} />
      <Chart title="Апталық толтыру, %" unit="%" data={weeks.map((w) => ({ name: shortDate(w).slice(0, 5), v: periodStats(days, w, addDays(w, 6), today).pct }))} />
      <Chart title="Айлық толтыру, %" unit="%" data={per((_, a, b) => periodStats(days, a, b, today).pct)} />
      <Ranking title="Ең жиі тақырыптар" rows={rank(days)} />
      <Ranking title="Энергияны алатын факторлар" rows={rank(days, ['q1'])} />
      <Ranking title="Энергия беретін факторлар" rows={rank(days, ['q2'])} />
      <Card title="Қайталанатын мәселелер айлар бойынша">
        {!problems.length ? <Empty>Әзірге дерек жоқ.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead><tr><th className="text-left">Мәселе</th>{months.map((m) => <th key={m} className="px-1">{name(m)}</th>)}</tr></thead>
              <tbody>{problems.map(([t]) => <tr key={t} className="border-t border-line"><td className="py-1 pr-2">{t}</td>{months.map((m) => <td key={m} className="px-1 text-center">{new Map(rank(between(days, ...range('month', m)), PROBLEMS)).get(t) ?? 0}</td>)}</tr>)}</tbody>
            </table>
          </div>
        )}
      </Card>
      <Chart title="Мақсатқа қадам жасалған күндер" unit="күн" data={per((d) => d.filter(goalStep).length)} />
    </>
  );
}
