// «Жеке аналитика»: барлық модульдің негізгі көрсеткіштері бір бетте, бір кезеңге
import React, { useMemo, useState } from 'react';
import { useList } from '../lib/store';
import { shortDate, weekday, WD } from '../lib/dates';
import { STATUS_NAME } from '../lib/track';
import { catName } from '../lib/money';
import { fmt } from '../lib/money';
import { useFixes } from '../reflect/fix';
import { prepare } from '../reflect/stats';
import { UNITS, collect, daysIn, delta, lifeLabel, lifeSpan, pair, prepareLife, shiftSpan, verdict, type DayAll, type HabitRow, type LifeUnit, type Topic } from '../lib/life';
import type { P } from '../kaizen/model';
import { withHabits } from '../lib/pullup';
import { kg, sum as bodySum, type B } from '../body/model';
import { Missed } from './Session';
import type { M, A } from '../lib/money';
import { Card, Head, Stepper, useToday } from '../components/ui';

type Num = number | null;
const time = (n: number) => { const h = Math.floor(n / 60), m = Math.round(n % 60); return h ? `${h} сағ${m ? ` ${m} мин` : ''}` : `${m} мин`; };
const plain = (n: number) => String(n).replace('.', ',');
const cash = (n: number) => (n < 0 ? '−' : '') + fmt(Math.abs(n));
const NONE = 'Дерек жоқ';

// up: өскені жақсы ма (1), азайғаны жақсы ма (−1); pts: пайыздың айырмасы
function Diff({ now, before, show = plain, up = 1, pts }: { now: Num; before: Num; show?: (n: number) => string; up?: 1 | -1 | 0; pts?: boolean }) {
  if (now === null) return null;
  const d = delta(now, before);
  if (!d) return <span className="text-xs text-mute">бұрын: дерек жоқ</span>;
  if (!d.diff) return <span className="text-xs text-mute">өзгеріссіз</span>;
  const good = up === 0 ? 'text-mute' : d.diff * up > 0 ? 'text-ok' : 'text-bad', s = d.diff > 0 ? '+' : '−';
  return <span className={`text-xs font-semibold tabular-nums ${good}`}>{d.diff > 0 ? '▲' : '▼'} {s}{show(Math.abs(d.diff))}{pts ? '' : d.pct !== null ? ` (${s}${Math.abs(d.pct)}%)` : ''}</span>;
}
type RowProps = { label: string; now: Num; before: Num; show?: (n: number) => string; up?: 1 | -1 | 0; pts?: boolean; note?: string };
const Row = ({ label, now, before, show = plain, up, pts, note }: RowProps) => (
  <div className="flex items-start justify-between gap-3 border-t border-line pt-2 first:border-0 first:pt-0" data-row={label}>
    <span className="min-w-0 text-sm">{label}{note && <span className="block text-xs text-mute [overflow-wrap:anywhere]">{note}</span>}</span>
    <span className="flex shrink-0 flex-col items-end">
      {now === null ? <span className="text-sm text-mute">{NONE}</span> : <b className="tabular-nums">{show(now)}</b>}
      <Diff {...{ now, before, show, up, pts }} />
    </span>
  </div>
);
const Tile = ({ label, now, before, show = plain, up, pts }: RowProps) => (
  <div className="flex min-w-0 flex-col rounded-xl border border-line bg-card p-3" data-tile={label}>
    <span className="text-xs text-mute">{label}</span>
    {now === null ? <span className="py-1 text-sm text-mute">{NONE}</span> : <b className="text-lg leading-tight tabular-nums sm:text-xl">{show(now)}</b>}
    <Diff {...{ now, before, show, up, pts }} />
  </div>
);
// негізгі сандар әрқашан көрінеді, тізімдер басқанда ашылады
function More({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!count) return <div className="flex justify-between gap-3 border-t border-line pt-2 text-sm" data-more={title}><span>{title}</span><span className="text-mute">{NONE}</span></div>;
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-2" data-more={title}>
      <button className="flex items-center justify-between gap-3 text-left text-sm" aria-expanded={open} onClick={() => setOpen(!open)}><span className="font-semibold text-accent">{open ? '▾' : '▸'} {title}</span><span className="tabular-nums text-mute">{count}</span></button>
      {open && children}
    </div>
  );
}
// Мәтіндер толық, әр күн өз тақырыбының астында; ұзақ кезеңде күндер бөліп-бөліп ашылады
const STEP = 10;
function Texts({ rows }: { rows: Topic[] }) {
  const [count, setCount] = useState(STEP), days = [...new Set(rows.map((r) => r.date))].sort((a, b) => b.localeCompare(a));
  return (
    <div className="flex flex-col gap-3">
      {days.slice(0, count).map((date) => (
        <div key={date} className="flex flex-col gap-2 rounded-xl bg-soft p-3 text-sm [overflow-wrap:anywhere]" data-group={date}>
          <b className="text-accent">{shortDate(date)}, {WD[weekday(date)]}</b>
          {rows.filter((r) => r.date === date).map((r, i) => (
            <div key={i} className="flex flex-col gap-1.5 border-t border-line pt-2 first-of-type:border-0 first-of-type:pt-0">
              <p className={`whitespace-pre-wrap ${r.parts ? 'font-semibold' : ''}`}>{r.text}</p>
              {r.parts?.map((x) => <p key={x.label} className="whitespace-pre-wrap"><span className="block text-xs text-mute">{x.label}</span>{x.text}</p>)}
            </div>
          ))}
        </div>
      ))}
      {days.length > count && <button className="btn self-start" onClick={() => setCount(count + STEP)}>Тағы {Math.min(STEP, days.length - count)} күн (қалғаны {days.length - count})</button>}
    </div>
  );
}
const Part = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="flex flex-col gap-1"><b className="text-xs text-mute">{title}</b>{children}</div>;
const Body = ({ d }: { d: DayAll }) => (
  <div className="flex flex-col gap-3 text-sm [overflow-wrap:anywhere]" data-day-body={d.date}>
    {d.ops.length > 0 && <Part title="Ақша">{d.ops.map((t) => <p key={t.id} className="flex justify-between gap-3"><span className="min-w-0">{catName(t.category)}{t.note && <span className="text-mute"> · {t.note}</span>}</span><b className={`shrink-0 tabular-nums ${t.type === 'income' ? 'text-ok' : ''}`}>{t.type === 'income' ? '+' : '−'}{fmt(t.amount)}</b></p>)}</Part>}
    {d.fix && <Part title="Фиксация"><p className="whitespace-pre-wrap">{d.fix}</p></Part>}
    {d.answers.length > 0 && <Part title="Рефлексия">{d.answers.map((a) => <p key={a.title} className="whitespace-pre-wrap"><span className="block text-mute">{a.title}</span>{a.text}</p>)}</Part>}
    {(d.kaizen.length > 0 || d.problems.length > 0) && <Part title="Кайдзен">{d.kaizen.map((k, i) => <p key={i} className="whitespace-pre-wrap"><b>{k.title}</b>{k.minutes > 0 && <span className="text-mute"> · {time(k.minutes)}</span>}{k.text && <span className="block">{k.text}</span>}</p>)}{d.problems.map((x, i) => <p key={'p' + i}>Проблема: {x}</p>)}</Part>}
    {d.habits.length > 0 && <Part title="Әдеттер">{(['done', 'fail', 'skip'] as const).map((s) => { const l = d.habits.filter((h) => h.status === s); return l.length > 0 && <p key={s}><span className={s === 'done' ? 'text-ok' : s === 'fail' ? 'text-bad' : 'text-mute'}>{STATUS_NAME[s]} ({l.length}): </span>{l.map((h) => (h.amount ? `${h.title}: ${h.amount}` : h.title)).join('; ')}</p>; })}</Part>}
    {d.meals.length > 0 && <Part title="Тамақтану">{d.meals.map((m, i) => <p key={i}>{m}</p>)}</Part>}
    {d.self.length > 0 && <Part title="Жаңа мен">{d.self.map((t, i) => <p key={i}>{t}</p>)}</Part>}
    {d.workouts.length > 0 && <Part title="Турник"><p>{d.workouts.join('; ')}</p></Part>}
    {d.tasks.length > 0 && <Part title="Орындалған істер">{d.tasks.map((t, i) => <p key={i}>✓ {t}</p>)}</Part>}
  </div>
);
// Әр күннің барлық жазбасы бір жерде; ұзақ кезеңде бөліп-бөліп көрсетіледі
function Days({ days, single }: { days: DayAll[]; single: boolean }) {
  const [open, setOpen] = useState(''), [count, setCount] = useState(7);
  if (!days.length) return <p className="muted">{NONE}</p>;
  if (single) return <Body d={days[0]} />;
  return (
    <div className="flex flex-col">
      {days.slice(0, count).map((d) => {
        const ok = d.habits.filter((h) => h.status === 'done').length, tags = [d.fix && 'фиксация', d.answers.length && 'рефлексия', d.kaizen.length && 'кайдзен', d.meals.length && `тамақ ${d.meals.length}`, d.habits.length && `әдет ${ok}/${d.habits.length}`].filter(Boolean).join(' · ');
        return (
          <div key={d.date} className="flex flex-col gap-2 border-t border-line py-2 first:border-0" data-day={d.date}>
            <button className="flex items-start justify-between gap-3 text-left" aria-expanded={open === d.date} onClick={() => setOpen(open === d.date ? '' : d.date)}>
              <span className="min-w-0"><b className="text-sm"><span className="text-accent">{open === d.date ? '▾' : '▸'}</span> {shortDate(d.date)}, {WD[weekday(d.date)]}</b><span className="block text-xs text-mute">{tags}</span></span>
              <span className="flex shrink-0 flex-col items-end text-sm font-semibold tabular-nums">{d.income > 0 && <span className="text-ok">+{fmt(d.income)}</span>}{d.expense > 0 && <span>−{fmt(d.expense)}</span>}</span>
            </button>
            {open === d.date && <Body d={d} />}
          </div>
        );
      })}
      {days.length > count && <button className="btn mt-2 self-start" onClick={() => setCount(count + 30)}>Тағы көрсету ({days.length - count})</button>}
    </div>
  );
}
const Section = ({ title, to, go, children }: { title: string; to: string; go: (p: string) => void; children: React.ReactNode }) => (
  <div data-section={title} className="min-w-0"><Card title={title} action={<button className="text-sm font-semibold text-accent" onClick={() => go(to)} aria-label={`${title}: бөлімді ашу`}>Ашу</button>}><div className="flex flex-col gap-2">{children}</div></Card></div>
);

export default function LifePage({ go }: { go: (p: string) => void }) {
  const today = useToday();
  const [unit, setUnit] = useState<LifeUnit>('d'), [anchor, setAnchor] = useState('');
  const money = useList('money') as M[], accounts = useList('account') as A[], tracks = useList('track'), marks = useList('mark');
  const sessions = useList('session'), opt = useList('improve'), ideas = useList('idea'), problems = useList('problem') as P[], resources = useList('resource'), algorithms = useList('algorithm');
  const entries = useList('entry'), manual = useList('workout'), workouts = useMemo(() => withHabits(manual, tracks, marks), [manual, tracks, marks]), goals = useList('goal'), tasks = useList('task'), reflects = useList('reflect'), meals = useList('meal'), nd = useList('nday'), nl = useList('nlog'), ns = useList('nsess'), nc = useList('ncheck'), self = useMemo(() => ({ days: nd, logs: nl, sess: ns, checks: nc }), [nd, nl, ns, nc]), summaries = useList('summary'), fixes = useFixes();
  const ready = useMemo(() => prepareLife({ money, accounts, tracks, marks, sessions, opt, ideas, problems, resources, algorithms, entries, workouts, goals, tasks, reflects, summaries, fixes, meals, self, days: prepare(reflects) }),
    [money, accounts, tracks, marks, sessions, opt, ideas, problems, resources, algorithms, entries, workouts, goals, tasks, reflects, summaries, fixes, meals, self]);

  const span = lifeSpan(unit, anchor || today), p = pair(span, today);
  const a = useMemo(() => collect(ready, ...p.now), [ready, span.from, span.to, today]);
  const b = useMemo(() => collect(ready, ...p.before), [ready, span.from, span.to, today]);
  const v = verdict(a, b), before = new Map(b.money.cats), old = new Map(b.habits.list.map((h) => [h.id, h.pct]));
  const move = (n: number) => { const s = shiftSpan(span, n); if (s.from <= today) setAnchor(s.from <= today && today <= s.to ? '' : s.from); };
  const names = (l: string[]) => l.join(', '), totals = new Map(b.habits.list.map((h) => [h.id, h.total]));
  const more = (h: HabitRow) => (h.total !== null ? ` · ${plain(h.total)} ${h.unit}` : ''), idle = a.health.sportNames.filter((t) => !a.health.sportList.some((h) => h.title === t));
  const body = useList('body') as B[], bw = bodySum(body, ...p.now), bb = bodySum(body, ...p.before);
  // «Дене динамикасында» жазба жоқ болса, мақсаттағы қазіргі мән көрсетіледі
  const weight = body.some((x) => x.weight > 0) ? undefined : goals.filter((g) => /салмақ|(^|[^а-яё])вес([^а-яё]|$)|похуд/i.test(g.title) && g.current > 0).sort((x, y) => Number(y.level === 'year') - Number(x.level === 'year'))[0];
  const current = span.from <= today && today <= span.to;
  const range = (r: [string, string]) => (r[0] === r[1] ? shortDate(r[0]) : `${shortDate(r[0])} – ${shortDate(r[1])}`);
  const list = (title: string, rows: string[], color = '') => rows.length > 0 && <div className="flex flex-col gap-1"><b className={`text-sm ${color}`}>{title}</b>{rows.map((r) => <p key={r} className="text-sm [overflow-wrap:anywhere]">• {r}</p>)}</div>;

  return (
    <>
      <Head title="Жеке аналитика" />
      <div className="sticky z-[5] -mx-1 flex flex-col gap-2 bg-[var(--bg)] px-1 py-2" style={{ top: 'env(safe-area-inset-top,0px)' }} data-life-period>
        <div className="grid grid-cols-5 gap-1 rounded-xl bg-line p-1">
          {UNITS.map(([u, l]) => <button key={u} aria-pressed={unit === u} onClick={() => { setUnit(u); setAnchor(''); }} className={`min-h-[36px] min-w-0 rounded-lg px-0 text-[11px] font-semibold sm:text-sm ${unit === u ? 'bg-card text-accent' : 'text-mute'}`}>{l}</button>)}
        </div>
        <div className="flex justify-center"><Stepper name="кезең" label={lifeLabel(span)} onPrev={() => move(-1)} onNext={() => move(1)} /></div>
      </div>
      <p className="-mt-2 text-center text-xs text-mute" data-compare-with>Салыстыру: {unit === 'd' && current ? 'кеше' : p.name}, {range(p.before)}{p.partial && '. Кезең аяқталмаған, сондықтан сонша күнмен салыстырылды'}</p>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-tiles>
        <Tile label="Таптым" now={a.money.income} before={b.money.income} show={cash} />
        <Tile label="Жұмсадым" now={a.money.expense} before={b.money.expense} show={cash} up={-1} />
        <Tile label="Қалды" now={a.money.net} before={b.money.net} show={cash} />
        <Tile label="Депозит" now={a.money.deposit} before={b.money.deposit} show={cash} />
        <Tile label="Әдеттер" now={a.habits.pct} before={b.habits.pct} show={(n) => n + '%'} pts />
        <Tile label="Кайдзен уақыты" now={a.kaizen.minutes} before={b.kaizen.minutes} show={time} />
        <Tile label="Спорт" now={a.health.sportDays} before={b.health.sportDays} show={(n) => n + ' күн'} />
        <Tile label="Ағылшын" now={a.growth.enDays} before={b.growth.enDays} show={(n) => n + ' күн'} />
        <Tile label="Кітап оқу" now={a.growth.readDays} before={b.growth.readDays} show={(n) => n + ' күн'} />
        <Tile label="Рефлексия" now={a.reflect.days} before={b.reflect.days} show={(n) => n + ' күн'} />
        <Tile label="Фиксация" now={a.kaizen.fixes} before={b.kaizen.fixes} show={(n) => n + ' күн'} />
        <Tile label="Орындалған іс" now={a.tasks} before={b.tasks} />
      </div>

      {unit === 'd' && <Missed date={span.from} />}
      <div data-days><Card title={unit === 'd' ? 'Осы күні' : 'Күндер бойынша'}><Days key={span.from + unit} days={daysIn(ready, ...p.now)} single={unit === 'd'} /></Card></div>

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        <Section title="Қаржы" to="money" go={go}>
          {([['Кіріс қайдан', a.money.sources, a.money.income, new Map(b.money.sources), 1], ['Шығыс қайда', a.money.cats, a.money.expense, before, -1]] as const).map(([title, rows, all, was, up]) => {
            const row = ([c, n]: [string, number]) => <Row key={c} label={c} note={`${Math.round((n / all!) * 100)}%`} now={n} before={was.get(c) ?? null} show={cash} up={up} />;
            return <React.Fragment key={title}><div className="flex justify-between gap-3 border-t border-line pt-2 text-sm first:border-0 first:pt-0"><b>{title}</b>{!rows.length && <span className="text-mute">{NONE}</span>}</div>{rows.slice(0, 5).map(row)}{rows.length > 5 && <More title="Қалғандары" count={rows.length - 5}>{rows.slice(5).map(row)}</More>}</React.Fragment>;
          })}
          {a.money.depositDiff !== null && <Row label="Депозит өзгерісі" note="осы кезең ішінде" now={a.money.depositDiff} before={b.money.depositDiff} show={cash} />}
        </Section>

        <Section title="Әдеттер" to="habits" go={go}>
          <Row label="Орындалған" now={a.habits.done} before={b.habits.done} />
          <Row label="Орындалмаған" now={a.habits.fail} before={b.habits.fail} up={-1} />
          <Row label="Өткізілген" now={a.habits.skip} before={b.habits.skip} up={-1} />
          <Row label="Орындалу пайызы" note="белгіленген күндерден" now={a.habits.pct} before={b.habits.pct} show={(n) => n + '%'} pts />
          <More title="Әр әдет бойынша" count={a.habits.list.length}>{a.habits.list.map((h) => <Row key={h.id} label={h.title} note={`${h.done} / ${h.done + h.skip + h.fail} күн${more(h)}`} now={h.pct} before={old.get(h.id) ?? null} show={(n) => n + '%'} pts />)}</More>
        </Section>

        <Section title="Кайдзен" to="kaizen" go={go}>
          <Row label="Жалпы бөлінген уақыт" note={a.kaizen.sessions === null ? undefined : `${a.kaizen.sessions} сессия`} now={a.kaizen.minutes} before={b.kaizen.minutes} show={time} />
          <Row label="Қаралған тақырып" note={a.kaizen.topics.length ? [a.kaizen.problems && `проблема: ${a.kaizen.problems}`, a.kaizen.better && `оптимизация: ${a.kaizen.better}`, a.kaizen.talk && `талдау: ${a.kaizen.talk}`, a.kaizen.solved && `шешілген проблема: ${a.kaizen.solved}`].filter(Boolean).join(', ') : undefined} now={a.kaizen.topicCount} before={b.kaizen.topicCount} up={0} />
          {a.kaizen.topics.length > 0 && <More title="Қандай тақырыптар" count={a.kaizen.topicCount ?? 0}><Texts rows={a.kaizen.topics} /></More>}
          <More title="Қабылданған шешімдер" count={a.kaizen.decisions.length}><Texts rows={a.kaizen.decisions} /></More>
          <More title="Негізгі инсайттар" count={a.kaizen.insights.length}><Texts rows={a.kaizen.insights} /></More>
          <More title="Шешілмеген проблемалар" count={a.kaizen.open.length}><Texts rows={a.kaizen.open} /></More>
        </Section>

        <Section title="Денсаулық және спорт" to="habits" go={go}>
          {body.some((x) => x.weight > 0) && <Row label="Салмақ" note={bw.n > 1 ? `${kg(bw.first)} → ${kg(bw.last)} кг` : undefined} now={bw.last} before={bb.last} show={(n) => `${kg(n)} кг`} up={0} />}
          {weight && <div className="flex items-start justify-between gap-3 pb-0.5" data-row="Салмақ"><span className="text-sm">Салмақ{weight && <span className="block text-xs text-mute">мақсаттағы қазіргі мән{weight.target > 0 ? `, мақсат ${plain(weight.target)} ${weight.unit}` : ''}</span>}</span>{<b>{plain(weight.current)} {weight.unit || 'кг'}</b>}</div>}
          <Row label="Спорт болған күн" note={idle.length ? `белгіленбеген: ${names(idle)}` : undefined} now={a.health.sportDays} before={b.health.sportDays} />
          {a.health.sportList.map((h) => h.total !== null ? <Row key={h.id} label={h.title} note={[h.detail, span.unit !== 'd' && `${h.done} күн`, h.base > 0 && `ең азы ${plain(h.base)} ${h.unit}`, h.blank > 0 && `${h.blank} күнде саны жазылмаған`].filter(Boolean).join(' · ') || undefined} now={h.total} before={totals.get(h.id) ?? null} show={(n) => `${plain(n)} ${h.unit}`} />
            : <div key={h.id} className="flex items-start justify-between gap-3 border-t border-line pt-2 text-sm" data-row={h.title}><span className="min-w-0 [overflow-wrap:anywhere]">{h.title}{h.unit && h.done > 0 && <span className="block text-xs text-mute">саны жазылмаған</span>}</span><b className={`shrink-0 tabular-nums ${h.done ? 'text-ok' : 'text-mute'}`}>{span.unit === 'd' ? (h.done ? '✓' : 'жасалмады') : `${h.done} күн`}</b></div>)}
          {workouts.length > 0 && <><Row label="Турник жаттығуы" now={a.health.workouts} before={b.health.workouts} />
          <Row label="Таза тартылу, ең көбі" now={a.health.pull} before={b.health.pull} />
          <Row label="Резинкамен, ең көбі" now={a.health.pullBand} before={b.health.pullBand} /></>}
          {a.health.foodNames.length > 0 && <Row label="Тамақтану, күн" note={names(a.health.foodNames)} now={a.health.food} before={b.health.food} />}
        </Section>

        {(self.days.length > 0 || self.logs.length > 0 || self.sess.length > 0) && <Section title="Жаңа мен" to="kaizen/self" go={go}>
          <Row label="Аяқталған күн" now={a.self.days} before={b.self.days} />
          <Row label="Медитация" now={a.self.meds} before={b.self.meds} />
          <Row label="Медитация уақыты" now={a.self.minutes} before={b.self.minutes} show={time} />
          <Row label="Өзін бақылау жазбасы" now={a.self.logs} before={b.self.logs} up={0} />
          <Row label="Жаңаша жауап" now={a.self.fresh} before={b.self.fresh} />
          <Row label="Ескіше жауап" now={a.self.old} before={b.self.old} up={-1} />
        </Section>}

        {meals.length > 0 && <Section title="Тамақтану" to="food" go={go}>
          <Row label="Тамақтану саны" now={a.meals.count} before={b.meals.count} up={0} />
          <Row label="Қалыпты және жайлы тоқтық" now={a.meals.good} before={b.meals.good} />
          <Row label="Артық тоқтық" note={a.meals.extraPct === null ? undefined : `белгіленген жазбаның ${a.meals.extraPct}%-ы`} now={a.meals.extra} before={b.meals.extra} up={-1} />
          <Row label="Көңіл күйге байланысты" now={a.meals.emotional} before={b.meals.emotional} up={-1} />
        </Section>}

        <Section title="Білім және даму" to="goals" go={go}>
          <Row label="Ағылшын, күн" note={names(a.growth.enNames)} now={a.growth.enDays} before={b.growth.enDays} />
          <Row label="Ағылшын уақыты" now={a.growth.enMinutes} before={b.growth.enMinutes} show={time} />
          {a.growth.enSkills.length > 0 && <div className="flex flex-col gap-1 rounded-xl bg-soft p-3 text-sm" data-en-skills>{a.growth.enSkills.map(([t, n]) => <p key={t} className="flex justify-between gap-3"><span>{t}</span><b className="tabular-nums">{time(n)}</b></p>)}</div>}
          <Row label="Кітап оқу, күн" note={names(a.growth.readNames)} now={a.growth.readDays} before={b.growth.readDays} />
          <Row label="Оқу уақыты" now={a.growth.readMinutes} before={b.growth.readMinutes} show={time} />
          {a.growth.otherNames.length > 0 && <Row label="Басқа даму, күн" note={names(a.growth.otherNames)} now={a.growth.other} before={b.growth.other} />}
          <More title="Даму істері" count={a.growth.learnList.length}><Texts rows={a.growth.learnList} /></More>
          {(a.growth.enMinutes !== null || a.growth.readMinutes !== null) && <p className="text-xs text-mute">Жазған минутыңыз есептеледі. Минут жазылмаған күнге әдеттің атауындағы минут алынады.</p>}
        </Section>

        <Section title="Рефлексия" to="reflect" go={go}>
          <Row label="Жазылған күн" note={a.reflect.pct === null ? undefined : `толтыру ${a.reflect.pct}%`} now={a.reflect.days} before={b.reflect.days} />
          <More title="Күнделікті қорытындылар" count={a.reflect.daily.length}><Texts rows={a.reflect.daily} /></More>
          <More title="Апталық қорытындылар" count={a.reflect.weekList.length}><Texts rows={a.reflect.weekList} /></More>
          <More title="Қайталанатын проблемалар" count={a.reflect.topics.length}>{a.reflect.topics.map(([t, n]) => <p key={t} className="flex justify-between gap-3 text-sm"><span>{t}</span><b className="tabular-nums">{n} күн</b></p>)}</More>
          <More title="Маңызды инсайттар" count={a.reflect.lessons.length}><Texts rows={a.reflect.lessons} /></More>
        </Section>
      </div>

      <div data-verdict><Card title="Жалпы қорытынды">
        {list('Жақсарды', v.good, 'text-ok')}{list('Төмендеді', v.bad, 'text-bad')}{list('Назар аударыңыз', v.watch)}
        {!v.good.length && !v.bad.length && !v.watch.length && <p className="muted">Қорытынды шығаруға дерек жеткіліксіз.</p>}
        {v.empty.length > 0 && <p className="text-sm text-mute">Бұл кезеңде дерек жоқ: {v.empty.join(', ')}.</p>}
      </Card></div>
      <button className="btn self-start" onClick={() => go('analytics/archive')}>Архив және экспорт</button>
    </>
  );
}
