import React, { useState } from 'react';
import { addDays, addMonths, daysInMonth, iso, longDate, parse, shortDate, weekday, WD, WEEKDAYS, MONTHS } from '../lib/dates';
import { Card, Stat, Stepper, Tabs } from '../components/ui';
import { QUESTIONS, between, range, spanLabel, periodStats, type Day } from '../reflect/stats';

type Scale = 'year' | 'quarter' | 'month' | 'week' | 'day';
const SCALES: [Scale, string][] = [['year', 'Жылдық'], ['quarter', 'Тоқсандық'], ['month', 'Айлық'], ['week', 'Апталық'], ['day', 'Күндік']];
const ROMAN = ['I', 'II', 'III', 'IV'];
const KEY = 'tos:rcal';
type Go = (p: string) => void;

// күн ұяшығының түсі: аяқталған / жартылай / жазылмаған / болашақ
const tone = (d: Day | undefined, date: string, today: string) =>
  date > today ? 'border border-dashed border-line text-mute opacity-60'
    : (d ? (d.done ? 'bg-ok text-white' : 'bg-ok-soft text-ok border border-ok') : 'bg-line text-mute') + (date === today ? ' ring-2 ring-accent' : '');
const statusText = (d: Day | undefined, date: string, today: string) => (date > today ? 'болашақ күн' : d ? (d.done ? 'толық аяқталған' : 'жартылай жазылған') : 'жазылмаған');

export default function ReflectCalendar({ days, today, go }: { days: Day[]; today: string; go: Go }) {
  // таңдалған масштаб пен күн: жазбадан қайтқанда сақталып тұрады
  const [at, set] = useState<{ scale: Scale; date: string }>(() => { try { const v = JSON.parse(sessionStorage.getItem(KEY) || ''); if (v.scale && v.date) return v; } catch {} return { scale: 'month', date: today }; });
  const move = (part: Partial<typeof at>) => { const next = { ...at, ...part }; set(next); try { sessionStorage.setItem(KEY, JSON.stringify(next)); } catch {} };
  const [quarter, setQuarter] = useState(0);
  const { scale, date } = at;
  const { y, m } = parse(date);
  const map = new Map(days.map((d) => [d.date, d]));
  const stats = (from: string, to: string) => periodStats(days, from, to, today);
  const open = (d: string) => go('reflect/d/' + d);
  const shift = (n: number) => move({ date: scale === 'day' ? addDays(date, n) : addMonths(date, n * (scale === 'year' || scale === 'quarter' ? 12 : 1)) });
  const label = scale === 'year' || scale === 'quarter' ? `${y} жыл` : scale === 'day' ? shortDate(date) : `${MONTHS[m - 1]} ${y}`;

  const Summary = ({ from, to }: { from: string; to: string }) => {
    const s = stats(from, to);
    return (
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-summary>
        <Stat label="Толтырылған" value={`${s.has}/${s.total} күн`} />
        <Stat good label="Толтыру" value={s.elapsed ? `${s.pct}%` : '—'} />
        <Stat label="Толық аяқталған" value={s.done} />
        <Stat label="Жартылай" value={s.has - s.done} />
      </div>
    );
  };
  const line = (from: string, to: string) => { const s = stats(from, to); return `${s.has}/${s.total} | ${s.elapsed ? s.pct + '%' : '—'}`; };
  const monthRow = (month: number) => {
    const from = iso(y, month, 1), to = iso(y, month, daysInMonth(y, month)), s = stats(from, to);
    return (
      <button key={month} className="row flex-col !items-stretch !gap-1" data-month={month} onClick={() => move({ scale: 'month', date: from })}>
        <span className="flex justify-between gap-2 text-sm"><b>{MONTHS[month - 1]}</b><span className="tabular-nums">{line(from, to)}</span></span>
        <span className="h-2 overflow-hidden rounded-full bg-line"><span className="block h-full bg-ok" style={{ width: `${s.pct}%` }} /></span>
      </button>
    );
  };

  const [mf, mt] = range('month', date);
  const weeks: string[] = [];
  for (let w = range('week', mf)[0]; w <= mt; w = addDays(w, 7)) weeks.push(w);

  return (
    <>
      <Tabs value={scale} onChange={(v) => move({ scale: v })} items={SCALES} />
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Stepper name="уақыт" label={label} onPrev={() => shift(-1)} onNext={() => shift(1)} />
        <button className="btn" onClick={() => move({ date: today })}>Бүгін</button>
      </div>

      {scale === 'year' && (
        <>
          <Summary from={iso(y, 1, 1)} to={iso(y, 12, 31)} />
          <div className="grid gap-2 sm:grid-cols-2">{MONTHS.map((_, i) => monthRow(i + 1))}</div>
        </>
      )}

      {scale === 'quarter' && ROMAN.map((r, i) => {
        const [from, to] = range('quarter', iso(y, i * 3 + 1, 1));
        const s = stats(from, to), shown = quarter === i + 1;
        return (
          <section key={r} className="card !gap-2" data-quarter={i + 1}>
            <button className="flex min-h-[44px] items-center justify-between gap-2 text-left" aria-expanded={shown} onClick={() => setQuarter(shown ? 0 : i + 1)}>
              <span><b>{r} тоқсан</b><span className="block text-xs text-mute">{shortDate(from)} – {shortDate(to)}</span></span>
              <span className="text-right tabular-nums"><b>{line(from, to)}</b><span className="block text-xs text-mute">толық {s.done} · жартылай {s.has - s.done}</span></span>
            </button>
            {shown && [1, 2, 3].map((n) => monthRow(i * 3 + n))}
          </section>
        );
      })}

      {scale === 'month' && (
        <>
          <Summary from={mf} to={mt} />
          <div className="card !gap-1 !p-2">
            <div className="grid grid-cols-7 gap-1 text-center text-xs text-mute">{WD.map((w) => <span key={w}>{w}</span>)}</div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: weekday(mf) }, (_, i) => <span key={'e' + i} />)}
              {Array.from({ length: daysInMonth(y, m) }, (_, i) => {
                const d = iso(y, m, i + 1);
                return <button key={d} data-day={d} disabled={d > today} aria-label={`${longDate(d)}: ${statusText(map.get(d), d, today)}`} className={`min-h-[44px] rounded-lg text-sm font-semibold tabular-nums ${tone(map.get(d), d, today)}`} onClick={() => open(d)}>{i + 1}</button>;
              })}
            </div>
          </div>
          <Legend />
        </>
      )}

      {scale === 'week' && (
        <>
          {weeks.map((from) => <Week key={from} from={from} days={days} today={today} open={open} />)}
          <Legend />
        </>
      )}

      {scale === 'day' && (() => {
        const d = map.get(date), filled = QUESTIONS.filter(([q]) => d?.fields[q]?.trim()).length;
        return (
          <Card title={`${longDate(date)} · ${WEEKDAYS[weekday(date)]}`}>
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Статусы" value={<span data-day-status>{statusText(d, date, today)}</span>} />
              <Stat good label="Сұрақтар" value={`${filled}/8 · ${Math.round((filled / 8) * 100)}%`} />
            </div>
            {QUESTIONS.map(([q, title], i) => (
              <div key={q} className="text-sm">
                <p className="font-semibold">{d?.fields[q]?.trim() ? '✅' : '⬜'} {i + 1}. {title}</p>
                {d?.fields[q]?.trim() && <p className="whitespace-pre-wrap break-words text-mute">{d.fields[q]}</p>}
              </div>
            ))}
            <label className="lbl">Күнді таңдау<input type="date" className="input" value={date} onChange={(e) => e.target.value && move({ date: e.target.value })} /></label>
            {date <= today && <button className="btn primary self-start" onClick={() => open(date)}>{d ? 'Ашу және өңдеу' : 'Осы күнге жазу'}</button>}
          </Card>
        );
      })()}
    </>
  );
}

const Legend = () => (
  <div className="flex flex-wrap gap-3 text-xs text-mute">
    {[['bg-ok', 'толық'], ['bg-ok-soft border border-ok', 'жартылай'], ['bg-line', 'жазылмаған'], ['border border-dashed border-line', 'болашақ']].map(([c, l]) => <span key={l} className="flex items-center gap-1"><i className={`h-3 w-3 rounded ${c}`} />{l}</span>)}
  </div>
);

function Week({ from, days, today, open }: { from: string; days: Day[]; today: string; open: (d: string) => void }) {
  const [shown, setShown] = useState(false);
  const to = addDays(from, 6), s = periodStats(days, from, to, today);
  const mine = between(days, from, to), map = new Map(mine.map((d) => [d.date, d]));
  return (
    <section className="card !gap-2" data-week={from}>
      <button className="flex min-h-[44px] items-center justify-between gap-2 text-left" aria-expanded={shown} onClick={() => setShown(!shown)}>
        <b className="min-w-0 text-sm">{spanLabel('week', from)}</b>
        <span className="shrink-0 tabular-nums"><b>{s.has}/7</b> | {s.elapsed ? s.pct + '%' : '—'}</span>
      </button>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, i) => {
          const d = addDays(from, i);
          return <button key={d} disabled={d > today} aria-label={`${longDate(d)}: ${statusText(map.get(d), d, today)}`} className={`min-h-[44px] rounded-lg text-xs font-semibold ${tone(map.get(d), d, today)}`} onClick={() => open(d)}>{WD[i]}<br />{parse(d).d}</button>;
        })}
      </div>
      {shown && (!mine.length ? <p className="muted">Бұл аптада жазба жоқ.</p> : mine.map((d) => (
        <button key={d.date} className="row flex-col !items-start" data-week-entry={d.date} onClick={() => open(d.date)}>
          <b className="text-sm">{longDate(d.date)}</b>
          {QUESTIONS.filter(([q]) => d.fields[q]?.trim()).map(([q, t]) => <span key={q} className="whitespace-pre-wrap break-words text-sm"><span className="text-mute">{t} </span>{d.fields[q]}</span>)}
        </button>
      )))}
    </section>
  );
}
