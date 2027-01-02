// «Ішіп қойдым» тіркеуі. Таймерді тоқтатпайды: тек есеп жүргізеді.
import React, { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type QuitSlip } from '../lib/types';
import { isDrink, localDate, localTime, toMs } from '../lib/quit';
import { drinkChoices, isSweet } from '../lib/sweet';
import { shortDate } from '../lib/dates';
import type { T } from '../lib/lang';
import { Card, Stat, Tabs, DeleteButton, Empty } from './ui';

type Full = QuitSlip & { id: string };
const num = (v: string) => Number(v.replace(',', '.') || 0);
const fmt = (n: number) => (+n.toFixed(2)).toLocaleString('ru-RU');

export function Slips({ quitId, title, icon, sweet, t }: { quitId: string; title: string; icon: string; sweet: boolean; t: T }) {
  const all = store.useList('qslip').filter((s) => s.quitId === quitId).sort((a, b) => b.at.localeCompare(a.at));
  const [asked, setAsked] = useState(false), drink = sweet || isDrink(title, icon) || asked || all.some((s) => s.litres > 0), food = drink || ['🍔', '🍭', '🚬'].includes(icon);
  const [form, setForm] = useState<string | null>(null); // '' = жаңа
  const [period, setPeriod] = useState<'month' | 'year' | 'all'>('month');
  const [more, setMore] = useState(false);
  const [f, setF] = useState({ date: '', time: '', litres: '', money: '', place: '', note: '', drink: '' });
  const [err, setErr] = useState(''), [ok, setOk] = useState('');
  const start = (s?: Full) => {
    const ms = s ? Date.parse(s.at) : Date.now();
    setF({ date: localDate(ms), time: localTime(ms), litres: s?.litres ? String(s.litres) : '', money: s?.money ? String(s.money) : '', place: s?.place ?? '', note: s?.note ?? '', drink: s?.drink ?? '' });
    setErr(''); setOk(''); setForm(s?.id ?? '');
  };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const ms = toMs(f.date, f.time), litres = num(f.litres), money = num(f.money);
    if (Number.isNaN(ms) || ms > Date.now() + 60000) return setErr(t('Күн мен уақыт болашақта болмауы керек.', 'Дата и время не могут быть в будущем.'));
    if (!(litres >= 0 && money >= 0 && Number.isFinite(litres + money))) return setErr(t('Литр мен ақша 0 немесе одан үлкен сан болуы керек.', 'Литры и сумма должны быть числом не меньше 0.'));
    store.put('qslip', form || store.newId('qslip'), { ...DEFAULTS.qslip, quitId, at: new Date(ms).toISOString(), litres, money, place: f.place.trim(), note: f.note.trim(), drink: f.drink.trim() });
    setForm(null); setOk(t('Тіркелді. Таймер жалғасып жатыр.', 'Записано. Таймер продолжается.'));
  };
  const now = localDate(Date.now());
  const list = all.filter((s) => period === 'all' || localDate(Date.parse(s.at)).startsWith(now.slice(0, period === 'month' ? 7 : 4)));
  const places = new Map<string, number>();
  list.forEach((s) => s.place && places.set(s.place, (places.get(s.place) ?? 0) + 1));
  const kinds = new Map<string, { n: number; l: number }>();
  list.forEach((s) => { const k = kinds.get(s.drink) ?? { n: 0, l: 0 }; kinds.set(s.drink, { n: k.n + 1, l: k.l + s.litres }); });
  const choices = drinkChoices(all.map((s) => s.drink), isSweet({ title, sweet }));
  const known = [...new Set(all.map((s) => s.place).filter(Boolean))];
  const input = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="lbl min-w-0">{label}<input id={'s-' + k} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} /></label>
  );
  return (
    <>
      {form === null ? (
        <button className="btn primary w-full justify-center !py-4 text-base" onClick={() => start()}>
          {icon} {drink ? t(`${title} іштің бе? Бас`, `${title}: выпил? Нажми`) : food ? t(`${title}: болды ма? Бас`, `${title}: было? Нажми`) : t('Болып қалды ма? Бас', 'Был срыв? Нажми')}
        </button>
      ) : (
        <Card title={form ? t('Жазбаны өзгерту', 'Изменить запись') : t('Тіркеу', 'Новая запись')}>
          <form onSubmit={save} className="flex flex-col gap-3">
            {drink && <>
              <div className="flex flex-col gap-2" data-drinks>
                <span className="text-sm text-mute">{t('Не іштің?', 'Что выпил?')}</span>
                {choices.length > 0 && <div className="flex flex-wrap gap-2" role="group" aria-label={t('Сусын түрі', 'Напиток')}>{choices.map((v) => <button type="button" key={v} aria-pressed={f.drink === v} className={'btn' + (f.drink === v ? ' primary' : '')} onClick={() => setF({ ...f, drink: f.drink === v ? '' : v })}>{v}</button>)}</div>}
                <input id="s-drink" className="input" aria-label={t('Басқа сусын', 'Другой напиток')} placeholder={t('Басқасын жазу', 'Другой напиток')} value={choices.includes(f.drink) ? '' : f.drink} onChange={(e) => setF({ ...f, drink: e.target.value })} />
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label={t('Литр', 'Литры')}>{['0.25', '0.33', '0.5', '1', '1.5', '2'].map((v) => <button type="button" key={v} aria-pressed={f.litres === v} className={'btn' + (f.litres === v ? ' primary' : '')} onClick={() => setF({ ...f, litres: v })}>{v} л</button>)}</div>
              {input('litres', t('Қанша литр', 'Сколько литров'), { inputMode: 'decimal' })}
            </>}
            {!drink && <button type="button" className="btn self-start" onClick={() => setAsked(true)}><Plus size={15} />{t('Сусын болса, литр қосу', 'Если напиток, добавить литры')}</button>}
            {input('money', t('Қанша ақша кетті, ₸', 'Сколько потрачено, ₸'), { inputMode: 'numeric' })}
            {input('place', t('Қай жерде', 'Где'), { list: 's-places' })}
            <datalist id="s-places">{known.map((p) => <option key={p} value={p} />)}</datalist>
            {known.length > 0 && <div className="flex flex-wrap gap-1">{known.slice(0, 5).map((p) => <button type="button" key={p} className="chip" onClick={() => setF({ ...f, place: p })}>{p}</button>)}</div>}
            {input('note', t('Неге? (міндетті емес)', 'Почему? (необязательно)'))}
            <div className="grid grid-cols-2 gap-2">{input('date', t('Күні', 'Дата'), { type: 'date', max: now })}{input('time', t('Уақыты', 'Время'), { type: 'time' })}</div>
            {err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}
            <div className="flex gap-2"><button className="btn primary">{t('Сақтау', 'Сохранить')}</button><button type="button" className="btn" onClick={() => setForm(null)}>{t('Бас тарту', 'Отмена')}</button></div>
          </form>
        </Card>
      )}
      {ok && <p role="status" className="text-sm font-semibold">{ok}</p>}
      <Card title={t('Тіркеу есебі', 'Учёт')}>
        <Tabs value={period} onChange={setPeriod} items={[['month', t('Осы ай', 'Этот месяц')], ['year', t('Осы жыл', 'Этот год')], ['all', t('Барлығы', 'Всё')]]} />
        <div className="grid grid-cols-3 gap-2" data-slip-stats>
          <Stat label={t('Рет', 'Раз')} value={list.length} />
          {drink && <Stat label={t('Литр', 'Литры')} value={fmt(list.reduce((a, s) => a + s.litres, 0))} />}
          <Stat label={t('Кеткен ақша', 'Потрачено')} value={`${fmt(list.reduce((a, s) => a + s.money, 0))} ₸`} />
        </div>
        {all.length > 0 && <p className="muted">{t('Соңғы рет', 'Последний раз')}: {shortDate(localDate(Date.parse(all[0].at)))}</p>}
        {[...kinds.keys()].some(Boolean) && <div className="flex flex-col gap-1" data-kinds>{[...kinds].sort((a, b) => b[1].n - a[1].n).map(([k, v]) => <p key={k} className="flex justify-between gap-3 text-sm"><span className="min-w-0 break-words">{k || t('Түрі жазылмаған', 'Не указано')}</span><b className="shrink-0 tabular-nums">{v.n} {t('рет', 'раз')}{v.l > 0 && ` · ${fmt(v.l)} л`}</b></p>)}</div>}
        {places.size > 0 && <p className="muted break-words">{t('Жиі жерлер', 'Частые места')}: {[...places].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p, n]) => `${p} (${n})`).join(', ')}</p>}
        {!list.length && <Empty>{t('Бұл кезеңде жазба жоқ.', 'За этот период записей нет.')}</Empty>}
        {list.slice(0, more ? undefined : 5).map((s) => (
          <div key={s.id} className="row justify-between gap-2 bg-soft" data-slip>
            <span className="min-w-0 break-words text-sm">
              <b>{shortDate(localDate(Date.parse(s.at)))} {localTime(Date.parse(s.at))}</b>
              <span className="block">{[s.drink, s.litres && `${fmt(s.litres)} л`, s.money && `${fmt(s.money)} ₸`, s.place].filter(Boolean).join(' · ')}</span>
              {s.note && <span className="block text-mute">{s.note}</span>}
            </span>
            <span className="flex shrink-0 gap-1">
              <button className="icon-btn" aria-label={t('Өзгерту', 'Изменить')} onClick={() => start(s)}><Pencil size={15} /></button>
              <DeleteButton label="" onDelete={() => store.remove(s.id)} />
            </span>
          </div>
        ))}
        {list.length > 5 && <button className="btn self-start" onClick={() => setMore(!more)}><Plus size={15} />{more ? t('Жинау', 'Свернуть') : t(`Тағы ${list.length - 5}`, `Ещё ${list.length - 5}`)}</button>}
      </Card>
    </>
  );
}
