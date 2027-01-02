import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Plus, ChevronUp, ChevronDown, Pencil, Archive, RotateCcw } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import * as store from '../lib/store';
import { DEFAULTS, type Quit, type QuitCost, type QuitRelapse, type QuitNote } from '../lib/types';
import { MONTHS, shortDate, isDate } from '../lib/dates';
import { DAY, localDate, localTime, toMs, periods, length, fullDays, split, costOn, savings, sum, span, inSpan, type Span } from '../lib/quit';
import { isSecret, useHide } from '../lib/secret';
import { renameZero } from '../lib/sweet';
import { Slips } from '../components/Slips';
import { ResearchButton } from '../habits/ResearchButton';
import { useLang, type T } from '../lib/lang';
import { Card, Head, Stat, Tabs, Stepper, Empty, DeleteButton } from '../components/ui';

type Full = Quit & { id: string };
const ICONS = ['🚫', '🥤', '🚬', '🍺', '🍔', '🍭', '☕', '📱', '🎮', '🎰', '🔞', '💤', '💸', '🤬', '🛒', '⚡'];
const COLORS = ['#2563eb', '#0d9488', '#16a34a', '#ca8a04', '#ea580c', '#dc2626', '#c026d3', '#475569'];
const CURRENCIES = ['KZT', 'RUB', 'USD', 'EUR', 'KGS', 'UZS'];
const TAGS: [string, string, string][] = [['state', 'Жағдайым', 'Состояние'], ['thought', 'Ой', 'Мысль'], ['hard', 'Қиындық', 'Трудность'], ['reason', 'Бас тарту себебі', 'Причина отказа'], ['win', 'Жетістік', 'Достижение']];
const RU_MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const money = (n: number, cur: string) => `${Math.round(n).toLocaleString('ru-RU')} ${cur === 'KZT' ? '₸' : cur}`;
const dur = (ms: number, t: T) => { const x = split(ms); return `${x.d} ${t('күн', 'дн.')} ${x.h} ${t('сағ', 'ч')} ${x.m} ${t('мин', 'мин')}`; };
const dt = (ms: number) => `${shortDate(localDate(ms))} ${localTime(ms)}`;

// Экран ғана жаңарады: дерекқорға ештеңе жазылмайды
function useNow() {
  const [now, set] = useState(Date.now);
  useEffect(() => { const tick = () => set(Date.now()); const i = setInterval(tick, 1000); document.addEventListener('visibilitychange', tick); return () => { clearInterval(i); document.removeEventListener('visibilitychange', tick); }; }, []);
  return now;
}

function useData(now: number) {
  const quits = store.useList('quit'), relapses = store.useList('qrelapse'), costs = store.useList('qcost'), notes = store.useList('qnote');
  return useMemo(() => quits.sort((a, b) => a.order - b.order || a.start.localeCompare(b.start)).map((q) => {
    const ps = periods(q, relapses.filter((r) => r.quitId === q.id), now);
    const cs = costs.filter((c) => c.quitId === q.id);
    const earned = savings(ps, cs);
    return { q, ps, costs: cs, earned, saved: sum(earned), current: ps[ps.length - 1], best: Math.max(...ps.map(length)), notes: notes.filter((n) => n.quitId === q.id) };
  }), [quits, relapses, costs, notes, now]);
}
type Row = ReturnType<typeof useData>[number];
const byCurrency = (rows: Row[], pick: (r: Row) => number) => {
  const m = new Map<string, number>();
  rows.forEach((r) => { if (r.costs.length) m.set(r.q.currency, (m.get(r.q.currency) ?? 0) + pick(r)); });
  return [...m].map(([c, n]) => money(n, c)).join(' · ') || '—';
};

function QuitForm({ quit, row, t, onDone }: { quit?: Full; row?: Row; t: T; onDone: (id?: string) => void }) {
  const base = quit ?? DEFAULTS.quit;
  const startMs = quit ? Date.parse(quit.start) : Date.now();
  const [f, setF] = useState({ title: base.title, icon: base.icon, color: base.color, description: base.description, note: base.note, currency: base.currency });
  const [secret, setSecret] = useState(base.secret), hidden = isSecret({ ...f, secret });
  const [date, setDate] = useState(localDate(startMs)), [time, setTime] = useState(localTime(startMs));
  const today = localDate(Date.now());
  const oldCost = row ? costOn(row.costs, today) : 0;
  const [cost, setCost] = useState(oldCost ? String(oldCost) : ''), [from, setFrom] = useState(today);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const unchanged = quit && date === localDate(startMs) && time === localTime(startMs);
    const ms = unchanged ? startMs : toMs(date, time);
    const amount = Number(cost.replace(',', '.') || 0);
    if (!isDate(date) || Number.isNaN(ms)) return setErr(t('Тоқтатқан күнді толтырыңыз.', 'Укажите дату отказа.'));
    if (ms > Date.now()) return setErr(t('Тоқтатқан уақыт болашақта бола алмайды.', 'Время отказа не может быть в будущем.'));
    const firstRelapse = row?.ps.find((p) => !p.open);
    if (firstRelapse && ms >= firstRelapse.to) return setErr(t('Басталу уақыты алғашқы қайта бастаудан ерте болуы керек.', 'Начало должно быть раньше первого перезапуска.'));
    if (!(amount >= 0) || !Number.isFinite(amount)) return setErr(t('Шығын 0 немесе одан үлкен сан болуы керек.', 'Расход должен быть числом не меньше 0.'));
    const id = quit?.id ?? store.newId('quit');
    const all = store.allRecords().filter((r) => r.kind === 'quit');
    store.put('quit', id, { ...base, ...f, secret, title: f.title.trim() || t('Атаусыз әдет', 'Без названия'), icon: f.icon.trim() || '🚫', start: new Date(ms).toISOString(), order: quit ? quit.order : all.length });
    // Жаңа әдетте шығын басынан бастап, кейінгі өзгеріс таңдалған күннен бастап қана саналады
    if (!quit) { if (amount > 0) store.put('qcost', `qcost:${id}:1970-01-01`, { quitId: id, from: '1970-01-01', amount }); }
    else if (amount !== oldCost) store.put('qcost', `qcost:${id}:${isDate(from) ? from : today}`, { quitId: id, from: isDate(from) ? from : today, amount });
    onDone(id);
  };
  return (
    <Card title={quit ? t('Өңдеу', 'Редактирование') : t('Жаңа әдет', 'Новая привычка')}>
      <form onSubmit={save} className="flex flex-col gap-3">
        <label className="lbl">{t('Әдеттің атауы', 'Название привычки')}<input id="q-title" className="input" value={f.title} onChange={set('title')} /></label>
        <div className="flex flex-col gap-1">
          <span className="text-sm text-mute">{t('Иконка', 'Иконка')}</span>
          <div className="flex flex-wrap gap-1">
            {ICONS.map((i) => <button type="button" key={i} aria-pressed={f.icon === i} data-icon={i} className={`h-10 w-10 rounded-lg text-xl ${f.icon === i ? 'bg-accent-soft ring-2 ring-accent' : 'bg-soft'}`} onClick={() => setF({ ...f, icon: i })}>{i}</button>)}
            <input id="q-icon" className="input !w-24 text-center" maxLength={8} value={f.icon} onChange={set('icon')} aria-label={t('Өз эмодзиіңіз', 'Свой эмодзи')} />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-sm text-mute">{t('Түсі', 'Цвет')}</span>
          <div className="flex flex-wrap gap-2">{COLORS.map((c) => <button type="button" key={c} aria-label={c} aria-pressed={f.color === c} data-color={c} className={`h-8 w-8 rounded-full ${f.color === c ? 'ring-2 ring-offset-2 ring-accent' : ''}`} style={{ background: c }} onClick={() => setF({ ...f, color: c })} />)}</div>
        </div>
        <label className="lbl">{t('Қысқаша сипаттама', 'Краткое описание')}<input id="q-desc" className="input" value={f.description} onChange={set('description')} /></label>
        <div className="flex flex-wrap gap-2">
          <label className="lbl">{t('Тоқтатқан күні', 'Дата отказа')}<input id="q-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="lbl">{t('Уақыты', 'Время')}<input id="q-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="lbl">{t('Күндік шығын (міндетті емес)', 'Расход в день (необязательно)')}<input id="q-cost" inputMode="decimal" className="input" value={cost} onChange={(e) => setCost(e.target.value)} /></label>
          <label className="lbl">{t('Валюта', 'Валюта')}<select id="q-cur" className="input" value={f.currency} onChange={set('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          {quit && Number(cost.replace(',', '.') || 0) !== oldCost && <label className="lbl">{t('Жаңа мөлшер қай күннен', 'Новая сумма с даты')}<input id="q-from" type="date" max={today} className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></label>}
        </div>
        <label className="lbl">{t('Жеке заметка', 'Личная заметка')}<textarea id="q-note" className="input grow-area" rows={2} value={f.note} onChange={set('note')} /></label>
        <label className="flex items-center gap-2 text-sm"><input id="q-secret" type="checkbox" className="h-5 w-5 shrink-0" checked={hidden} onChange={(e) => setSecret(e.target.checked ? 'yes' : 'no')} />{t('«Жасыру» басылғанда көрінбесін', 'Не показывать при нажатии «Скрыть»')}</label>
        {err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}
        <div className="flex flex-wrap gap-2"><button className="btn primary">{t('Сақтау', 'Сохранить')}</button><button type="button" className="btn" onClick={() => onDone()}>{t('Бас тарту', 'Отмена')}</button></div>
      </form>
    </Card>
  );
}

function Periods({ rows, t }: { rows: Row[]; t: T }) {
  const [kind, setKind] = useState<Span>('month');
  const [off, setOff] = useState(0);
  const s = span(kind, off, Date.now());
  const x = rows.map((r) => inSpan(r.ps, r.earned, s.from, s.to));
  const label = kind === 'year' ? String(s.year) : kind === 'quarter' ? `${Math.floor(s.month / 3) + 1}-${t('тоқсан', 'квартал')} ${s.year}` : `${t(MONTHS[s.month], RU_MONTHS[s.month])} ${s.year}`;
  const noteCount = rows.reduce((a, r) => a + r.notes.filter((n) => n.date >= localDate(s.from) && n.date < localDate(s.to)).length, 0);
  return (
    <Card title={t('Кезең бойынша статистика', 'Статистика за период')}>
      <Tabs value={kind} onChange={(v) => { setKind(v); setOff(0); }} items={[['month', t('Ай', 'Месяц')], ['quarter', t('Тоқсан', 'Квартал')], ['year', t('Жыл', 'Год')]]} />
      <div className="self-start"><Stepper name={t('кезең', 'период')} label={label} onPrev={() => setOff(off - 1)} onNext={() => setOff(off + 1)} /></div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-period>
        <Stat label={t('Ұстамдылық уақыты', 'Время воздержания')} value={`${fullDays(x.reduce((a, v) => a + v.time, 0))} ${t('күн', 'дн.')}`} />
        <Stat label={t('Үнем', 'Экономия')} value={byCurrency(rows, (r) => inSpan(r.ps, r.earned, s.from, s.to).saved)} />
        <Stat label={t('Қайта бастау', 'Перезапуски')} value={x.reduce((a, v) => a + v.relapses, 0)} />
        <Stat label={t('Жазбалар', 'Записи')} value={noteCount} />
      </div>
    </Card>
  );
}

function Money({ row, t }: { row: Row; t: T }) {
  const cur = row.q.currency, daily = costOn(row.costs, localDate(Date.now()));
  let total = 0;
  const all = [...row.earned].sort((a, b) => a.at - b.at).map((x) => ({ day: shortDate(localDate(x.at)).slice(0, 5), total: (total += x.amount) }));
  const step = Math.max(1, Math.ceil(all.length / 90));
  const points = all.filter((_, i) => i % step === 0 || i === all.length - 1);
  return (
    <Card title={t('Үнемделген ақша', 'Сэкономленные деньги')}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat good label={t('Бүгінге дейін (барлық кезең)', 'На сегодня (все периоды)')} value={money(row.saved, cur)} />
        <Stat label={t('Қазіргі кезеңде', 'За текущий период')} value={money(sum(savings([row.current], row.costs)), cur)} />
        <Stat label={t('Қазіргі күндік шығын', 'Расход в день сейчас')} value={money(daily, cur)} />
        <Stat label={t('7 күнде', 'За 7 дней')} value={money(daily * 7, cur)} />
        <Stat label={t('30 күнде', 'За 30 дней')} value={money(daily * 30, cur)} />
        <Stat label={t('1 жылда', 'За 1 год')} value={money(daily * 365, cur)} />
      </div>
      {points.length > 1 && (
        <div className="h-48 w-full" data-chart>
          <ResponsiveContainer>
            <AreaChart data={points} margin={{ left: 0, right: 8, top: 8 }}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--mute)' }} minTickGap={24} />
              <YAxis width={56} tick={{ fontSize: 11, fill: 'var(--mute)' }} />
              <Tooltip formatter={(v: number) => [money(v, cur), t('Үнем', 'Экономия')]} contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)' }} />
              <Area dataKey="total" stroke={row.q.color} fill={row.q.color} fillOpacity={0.18} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
      <p className="muted">{t('Бұл болжамды үнем, банк шотындағы нақты ақша емес. Әр толық тәулік үшін есептеледі.', 'Это расчётная экономия, а не деньги на банковском счёте. Считается за каждые полные сутки.')}</p>
    </Card>
  );
}

function Restart({ row, t }: { row: Row; t: T }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(''), [time, setTime] = useState(''), [reason, setReason] = useState(''), [err, setErr] = useState('');
  const start = () => { setDate(localDate(Date.now())); setTime(localTime(Date.now())); setReason(''); setErr(''); setOpen(true); };
  const confirm = () => {
    // өзгертілмеген «қазір» секундына дейін дәл алынады
    const ms = date === localDate(Date.now()) && time === localTime(Date.now()) ? Date.now() : toMs(date, time);
    if (Number.isNaN(ms) || ms > Date.now() || ms <= row.current.from) return setErr(t('Уақыт қазіргі кезең басталғаннан кейін және болашақта емес болуы керек.', 'Время должно быть после начала текущего периода и не в будущем.'));
    store.put('qrelapse', store.newId('qrelapse'), { quitId: row.q.id, at: new Date(ms).toISOString(), reason: reason.trim() });
    setOpen(false);
  };
  if (!open) return <button className="btn self-start" onClick={start}><RotateCcw size={15} />{t('Қайта бастау', 'Начать заново')}</button>;
  return (
    <Card title={t('Жаңа кезең бастау', 'Начать новый период')}>
      <p className="muted">{t('Бұрынғы нәтиже тарихта сақталады. Таймер таңдалған уақыттан қайта басталады.', 'Прошлый результат останется в истории. Таймер начнётся с выбранного времени.')}</p>
      <div className="flex flex-wrap gap-2">
        <label className="lbl">{t('Күні', 'Дата')}<input id="r-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="lbl">{t('Уақыты', 'Время')}<input id="r-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} /></label>
      </div>
      <label className="lbl">{t('Себебі (міндетті емес)', 'Причина (необязательно)')}<textarea id="r-reason" className="input grow-area" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      {err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}
      <div className="flex flex-wrap gap-2"><button className="btn primary" onClick={confirm}>{t('Растау: қайта бастау', 'Подтвердить перезапуск')}</button><button className="btn" onClick={() => setOpen(false)}>{t('Бас тарту', 'Отмена')}</button></div>
    </Card>
  );
}

function Notes({ row, t }: { row: Row; t: T }) {
  const key = 'tos:qdraft:' + row.q.id;
  const [text, setText] = useState(() => { try { return localStorage.getItem(key) ?? ''; } catch { return ''; } });
  const [tag, setTag] = useState('state'), [date, setDate] = useState(localDate(Date.now()));
  const [edit, setEdit] = useState('');
  const type = (v: string) => { setText(v); try { v ? localStorage.setItem(key, v) : localStorage.removeItem(key); } catch {} };
  const add = () => {
    if (!text.trim() || !isDate(date)) return;
    store.put('qnote', store.newId('qnote'), { quitId: row.q.id, date, tag, text: text.trim() });
    type('');
  };
  const name = (id: string) => { const x = TAGS.find((g) => g[0] === id) ?? TAGS[0]; return t(x[1], x[2]); };
  const Select = ({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) => <select id={id} aria-label={t('Түрі', 'Тип')} className="input !w-auto" value={value} onChange={(e) => onChange(e.target.value)}>{TAGS.map((g) => <option key={g[0]} value={g[0]}>{t(g[1], g[2])}</option>)}</select>;
  return (
    <Card title={t('Жеке күнделік', 'Личный дневник')}>
      <div className="flex flex-wrap gap-2"><input id="n-date" type="date" aria-label={t('Күні', 'Дата')} className="input !w-auto" value={date} onChange={(e) => setDate(e.target.value)} />{Select({ id: 'n-tag', value: tag, onChange: setTag })}</div>
      <textarea id="n-text" className="input grow-area" rows={3} value={text} onChange={(e) => type(e.target.value)} placeholder={t('Жағдайыңыз, ойыңыз, жетістігіңіз…', 'Ваше состояние, мысли, достижения…')} />
      <button className="btn primary self-start" onClick={add} disabled={!text.trim()}><Plus size={15} />{t('Жазба қосу', 'Добавить запись')}</button>
      {!row.notes.length && <Empty>{t('Әзірге жазба жоқ.', 'Записей пока нет.')}</Empty>}
      {[...row.notes].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).map((n) => (
        <div key={n.id} className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-note>
          <div className="flex items-center justify-between gap-2"><span className="text-sm text-mute">{shortDate(n.date)} · {name(n.tag)}</span><button className="icon-btn" aria-label={t('Өңдеу', 'Изменить')} onClick={() => setEdit(edit === n.id ? '' : n.id)}><Pencil size={15} /></button></div>
          {edit === n.id ? (
            <>
              <div className="flex flex-wrap gap-2"><input type="date" aria-label={t('Күні', 'Дата')} className="input !w-auto" value={n.date} onChange={(e) => isDate(e.target.value) && store.patch('qnote', n.id, { date: e.target.value })} />{Select({ id: 'e-tag', value: n.tag, onChange: (v) => store.patch('qnote', n.id, { tag: v }) })}</div>
              <textarea id="e-text" className="input grow-area" rows={3} value={n.text} onChange={(e) => store.patch('qnote', n.id, { text: e.target.value })} />
              <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => setEdit('')}>{t('Дайын', 'Готово')}</button><DeleteButton label={t('Жою', 'Удалить')} confirm={t('Растау: өшіру', 'Подтвердить')} onDelete={() => store.remove(n.id)} /></div>
            </>
          ) : <p className="whitespace-pre-wrap break-words">{n.text}</p>}
        </div>
      ))}
    </Card>
  );
}

function Detail({ row, t, go }: { row: Row; t: T; go: (p: string) => void }) {
  const [editing, setEditing] = useState(false);
  const x = split(length(row.current));
  const q = row.q;
  if (editing) return <QuitForm quit={q} row={row} t={t} onDone={() => setEditing(false)} />;
  return (
    <>
      <section className="card items-center text-center" style={{ borderTop: `4px solid ${q.color}` }}>
        <div className="text-4xl">{q.icon}</div>
        <h2 className="max-w-full break-words text-xl font-bold">{q.title}</h2>
        {q.description && <p className="muted break-words">{q.description}</p>}
        <div className="text-3xl font-bold tabular-nums" data-timer>{x.d} {t('күн', 'дн.')} {String(x.h).padStart(2, '0')}:{String(x.m).padStart(2, '0')}:{String(x.s).padStart(2, '0')}</div>
        <p className="muted">{t('Қазіргі кезең басталды', 'Текущий период с')}: {dt(row.current.from)}</p>
        {q.note && <p className="whitespace-pre-wrap break-words text-sm">{q.note}</p>}
      </section>
      <Slips quitId={q.id} title={q.title} icon={q.icon} sweet={q.sweet} t={t} />
      <ResearchButton source={'quit:' + q.id} title={q.title} behavior={q.description} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={t('Үздік нәтиже', 'Лучший результат')} value={dur(row.best, t)} />
        <Stat label={t('Барлық ұстамдылық', 'Всего воздержания')} value={dur(row.ps.reduce((a, p) => a + length(p), 0), t)} />
        <Stat label={t('Қайта бастау саны', 'Перезапусков')} value={row.ps.length - 1} />
        <Stat label={t('Жазбалар', 'Записи')} value={row.notes.length} />
      </div>
      <Restart row={row} t={t} />
      {row.costs.length > 0 && <Money row={row} t={t} />}
      <Periods rows={[row]} t={t} />
      <Card title={t('Кезеңдер тарихы', 'История периодов')}>
        {row.ps.map((p, i) => (
          <div key={i} className="flex flex-col gap-1 rounded-xl bg-soft p-3" data-run>
            <div className="flex flex-wrap justify-between gap-2"><b>{i + 1}-{t('кезең', 'й период')}{p.open ? ` · ${t('жүріп жатыр', 'идёт')}` : ''}</b><b className="tabular-nums">{fullDays(length(p))} {t('күн', 'дн.')}</b></div>
            <span className="text-sm text-mute">{dt(p.from)} – {p.open ? t('қазір', 'сейчас') : dt(p.to)}</span>
            {p.reason && <span className="whitespace-pre-wrap break-words text-sm">{t('Себебі', 'Причина')}: {p.reason}</span>}
            {p.relapseId && <div><DeleteButton label={t('Қате белгіленген: кезеңді біріктіру', 'Отмечено по ошибке: объединить')} confirm={t('Растау', 'Подтвердить')} onDelete={() => store.remove(p.relapseId!)} /></div>}
          </div>
        ))}
      </Card>
      <Notes row={row} t={t} />
      <div className="flex flex-wrap gap-2">
        <button className="btn" onClick={() => setEditing(true)}><Pencil size={15} />{t('Өңдеу', 'Изменить')}</button>
        <button className="btn" onClick={() => { store.patch('quit', q.id, { archived: !q.archived }); go('habits/quit'); }}><Archive size={15} />{q.archived ? t('Архивтен қайтару', 'Вернуть из архива') : t('Архивке жіберу', 'В архив')}</button>
        <DeleteButton label={t('Себетке жою', 'Удалить в корзину')} confirm={t('Растау: себетке', 'Подтвердить')} onDelete={() => { store.remove(q.id); go('habits/quit'); }} />
      </div>
    </>
  );
}

export default function QuitPage({ id: want, go }: { id?: string; go: (p: string) => void }) {
  const { lang, setLang, t } = useLang();
  const now = useNow();
  const hide = useHide(), all = useData(now), rows = hide ? all.filter((r) => !isSecret(r.q)) : all;
  useEffect(() => { renameZero(); }, [all.length]); // басқа құрылғыдан кейін келген жазба үшін
  const [adding, setAdding] = useState(false);
  const active = rows.filter((r) => !r.q.archived), archived = rows.filter((r) => r.q.archived);
  const id = hide && all.some((r) => r.q.id === want && isSecret(r.q)) ? undefined : want; // жасырылғанда ашық тұрған бет тізімге қайтады
  const row = rows.find((r) => r.q.id === id);
  const trash = store.allRecords().filter((r) => r.kind === 'quit' && r.deleted && r.data && !(hide && isSecret(r.data as Quit)));
  const move = (i: number, by: number) => {
    const next = [...active];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    next.forEach((r, n) => r.q.order !== n && store.patch('quit', r.q.id, { order: n }));
  };
  const card = (r: Row, i: number) => (
    <article key={r.q.id} className="card" style={{ borderLeft: `4px solid ${r.q.color}` }} data-quit={r.q.title}>
      <button className="flex flex-col gap-2 text-left" onClick={() => go('habits/quit/' + r.q.id)}>
        <div className="flex items-center gap-3"><span className="text-3xl">{r.q.icon}</span><div className="min-w-0"><b className="block break-words">{r.q.title}</b><span className="muted">{t('Тоқтатқан күні', 'Дата отказа')}: {shortDate(localDate(Date.parse(r.q.start)))}</span></div></div>
        <div className="text-2xl font-bold tabular-nums" data-timer>{dur(length(r.current), t)}</div>
        <div className="grid grid-cols-2 gap-2">
          <Stat label={t('Қазіргі кезең', 'Текущий период')} value={`${fullDays(length(r.current))} ${t('күн', 'дн.')}`} />
          <Stat label={t('Үздік нәтиже', 'Лучший результат')} value={`${fullDays(r.best)} ${t('күн', 'дн.')}`} />
        </div>
        {r.costs.length > 0 && <div className="text-sm font-semibold text-ok">{t('Үнемделген (болжам)', 'Сэкономлено (расчёт)')}: {money(r.saved, r.q.currency)}</div>}
      </button>
      {!hide && !r.q.archived && active.length > 1 && (
        <div className="flex justify-end gap-1">
          <button className="icon-btn" disabled={i === 0} aria-label={t('Жоғары жылжыту', 'Выше')} onClick={() => move(i, -1)}><ChevronUp size={16} /></button>
          <button className="icon-btn" disabled={i === active.length - 1} aria-label={t('Төмен жылжыту', 'Ниже')} onClick={() => move(i, 1)}><ChevronDown size={16} /></button>
        </div>
      )}
    </article>
  );
  return (
    <>
      <Head title={t('Зиянды әдеттер', 'Вредные привычки')} sub={t('Әр күн есептеледі, бұрынғы еңбек сақталады', 'Каждый день считается, прошлые успехи сохраняются')}>
        <div className="flex gap-2">
          {id && <button className="btn" onClick={() => go('habits/quit')}><ArrowLeft size={15} />{t('Артқа', 'Назад')}</button>}
          <Tabs value={lang} onChange={setLang} items={[['kk', 'Қаз'], ['ru', 'Рус']]} />
        </div>
      </Head>
      {id ? (row ? <Detail row={row} t={t} go={go} /> : <Empty>{t('Бұл әдет табылмады.', 'Привычка не найдена.')}</Empty>) : (
        <>
          {rows.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-totals>
              <Stat label={t('Қосылған әдеттер', 'Добавлено привычек')} value={rows.length} />
              <Stat label={t('Қазір тоқтатылған', 'Сейчас брошено')} value={active.length} />
              <Stat label={t('Жалпы өткен уақыт', 'Общее время')} value={`${fullDays(rows.reduce((a, r) => a + r.ps.reduce((s, p) => s + length(p), 0), 0))} ${t('күн', 'дн.')}`} />
              <Stat label={t('Ең ұзақ кезең', 'Самый длинный период')} value={`${fullDays(Math.max(...rows.map((r) => r.best)))} ${t('күн', 'дн.')}`} />
              <Stat label={t('Үнем (болжам)', 'Экономия (расчёт)')} value={byCurrency(rows, (r) => r.saved)} />
              <Stat label={t('Қайта бастау', 'Перезапусков')} value={rows.reduce((a, r) => a + r.ps.length - 1, 0)} />
            </div>
          )}
          {adding ? <QuitForm t={t} onDone={() => setAdding(false)} /> : <button className="btn primary self-start" onClick={() => setAdding(true)}><Plus size={16} />{t('Әдет қосу', 'Добавить привычку')}</button>}
          {!rows.length && !adding && <Empty>{t('Бас тартқыңыз келетін әдетті қосыңыз. Таймер бірден басталады.', 'Добавьте привычку, от которой хотите отказаться. Таймер начнётся сразу.')}</Empty>}
          <div className="grid gap-3 sm:grid-cols-2">{active.map(card)}</div>
          {rows.length > 0 && <Periods rows={rows} t={t} />}
          {archived.length > 0 && <Card title={`${t('Архив', 'Архив')} (${archived.length})`}><div className="grid gap-3 sm:grid-cols-2">{archived.map(card)}</div></Card>}
          {trash.length > 0 && (
            <Card title={`${t('Себет', 'Корзина')} (${trash.length})`}>
              {trash.map((r) => <div key={r.id} className="row justify-between bg-soft" data-qtrash><span className="min-w-0 truncate">{(r.data as Quit).icon} {(r.data as Quit).title}</span><button className="btn shrink-0" onClick={() => store.restore(r.id)}><RotateCcw size={14} />{t('Қалпына келтіру', 'Восстановить')}</button></div>)}
            </Card>
          )}
        </>
      )}
    </>
  );
}
