// «Жаңа мен»: 28 күн, бір ғана өзгеріс. Үш сұрақпен басталады, күніне бір басу
import { useState } from 'react';
import { ArrowRight, Pencil } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type NCheck } from '../lib/types';
import { addDays, diffDays, longDate } from '../lib/dates';
import { Card, DeleteButton, Field, useToday } from '../components/ui';
import { saveCheck } from './data';
import { oneOf, oneStats, type Prog } from './model';

type Go = (p: string) => void;
const SAMPLES: [string, string, string][] = [['Істі кейінге қалдыру', 'жұмысқа отырғанда', '5 минут қана бастаймын'], ['Телефонға үңіле беру', 'іш пысқанда', 'телефонды басқа бөлмеге қоямын'], ['Кеш ұйықтау', 'төсекке жатқанда', 'сағат 23:00-де телефонды қоямын'], ['Тез ашулану', 'біреу сөзімді бөлгенде', 'алдымен үш рет терең дем аламын']];
const ANSWERS = [['yes', 'Жаңаша', '!bg-ok !text-card'], ['no', 'Ескіше', '!bg-warn !text-card'], ['none', 'Ондай сәт болған жоқ', '!bg-mute !text-card']] as const;
const tone = (was?: string) => (was === 'yes' ? 'bg-ok text-card' : was === 'no' || was === 'part' ? 'bg-warn text-card' : was === 'none' ? 'bg-line text-mute' : 'border border-line text-mute');

export function Setup({ run, go, onDone }: { run?: Prog; go: Go; onDone?: () => void }) {
  const today = useToday(), f = run?.fields ?? {}, [one, setOne] = useState(f.one ?? ''), [when, setWhen] = useState(f.one_when ?? ''), [instead, setInstead] = useState(f.one_new ?? ''), ready = one.trim() && instead.trim(), edit = !!f.one;
  const save = () => {
    const x = { one: one.trim(), one_when: when.trim(), one_new: instead.trim(), one_from: f.one_from || today };
    if (run) store.patch('nprog', run.id, { fields: { ...f, ...x } }); else store.put('nprog', store.newId('nprog'), { ...DEFAULTS.nprog, start: today, fields: x });
    onDone?.(); scrollTo(0, 0);
  };
  return <div className="flex flex-col gap-3" data-one-setup>
    <Card title={edit ? 'Өзгерту' : '28 күнде бір нәрсені өзгертіңіз'}>{!edit && <p>Үш сұраққа жауап бересіз. Сосын күн сайын бір рет басасыз, болды.</p>}
      <Field id="one-what" rows={1} strong label="1. Нені өзгерткім келеді?" value={one} onChange={setOne} />
      {!edit && !one.trim() && <div className="flex flex-col gap-1.5"><span className="text-xs text-mute">Мысалдар (басып, өзіңізге қарай түзетіңіз)</span><div className="flex flex-wrap gap-2">{SAMPLES.map(([a, b, c]) => <button key={a} type="button" className="btn !h-auto whitespace-normal py-2 text-left" data-sample onClick={() => { setOne(a); setWhen(b); setInstead(c); }}>{a}</button>)}</div></div>}
      <Field id="one-when" rows={1} strong label="2. Ол көбіне қашан болады?" value={when} onChange={setWhen} />
      <Field id="one-new" rows={1} strong label="3. Орнына не істеймін? Өте оңай болсын" value={instead} onChange={setInstead} />
      <div className="flex flex-wrap gap-2"><button className="btn primary min-h-[46px]" disabled={!ready} onClick={save}>{edit ? 'Сақтау' : 'Бастау'}</button>{edit && <button className="btn min-h-[46px]" onClick={onDone}>Болдырмау</button>}</div>
    </Card>
    {run && !edit && <More go={go} />}
  </div>;
}
const More = ({ go }: { go: Go }) => <button className="row justify-between text-left" data-extra onClick={() => go('kaizen/self/more')}><span><b className="block">Қосымша</b><span className="text-sm text-mute">Медитация, күндік сұрақтар, бақылау, аналитика</span></span><ArrowRight size={18} className="shrink-0 text-accent" /></button>;

// бір күннің сұрағы: Басты бетте, осында және Рефлексияда бір жазба
export function AskDay({ run, date }: { run: Prog; date: string }) {
  const today = useToday(), o = oneOf(run)!, r = store.useRec<'ncheck'>('ncheck:' + date) as NCheck | undefined, c = r?.run === run.id ? r : undefined;
  return <div className="flex flex-col gap-3" data-one-ask={date}>
    <div className="rounded-xl bg-soft p-3"><p className="text-sm text-mute [overflow-wrap:anywhere]">{o.what}{o.when && `, ${o.when}`}</p><p className="text-lg font-bold [overflow-wrap:anywhere]"><span className="text-ok">Орнына:</span> {o.instead}</p></div>
    <b>{date === today ? 'Бүгін' : longDate(date)} қалай болды?</b>
    <div className="grid grid-cols-2 gap-2">{ANSWERS.map(([k, l, on]) => <button key={k} type="button" aria-pressed={c?.was === k} className={`btn justify-center ${k === 'none' ? 'col-span-2 !min-h-[44px]' : '!min-h-[54px] !text-base'} ${c?.was === k ? on : ''}`} onClick={() => saveCheck(run.id, date, { was: c?.was === k ? '' : k })}>{l}</button>)}</div>
    {(c?.was === 'no' || !!c?.evening.trim()) && <Field id="self-evening" rows={1} label="Не кедергі болды? (міндетті емес)" value={c?.evening ?? ''} onChange={(v) => saveCheck(run.id, date, { evening: v })} />}
  </div>;
}

export function OneHome({ run, go }: { run: Prog; go: Go }) {
  const today = useToday(), checks = (store.useList('ncheck') as NCheck[]).filter((c) => c.run === run.id), [pick, setPick] = useState(''), [edit, setEdit] = useState(false), o = oneOf(run)!;
  if (edit) return <Setup run={run} go={go} onDone={() => setEdit(false)} />;
  const by = new Map(checks.map((c) => [c.date, c])), day = diffDays(o.from, today) + 1, end = day > 28, date = pick || (end ? addDays(o.from, 27) : today), all = oneStats(checks, o.from, addDays(o.from, 27)), week = oneStats(checks, addDays(today, -6) < o.from ? o.from : addDays(today, -6), today), stuck = week.no >= 3 && week.no > week.yes;
  const again = () => { const { one_from, ...f } = run.fields; store.put('nprog', store.newId('nprog'), { ...DEFAULTS.nprog, start: today, fields: { one: f.one, one_when: f.one_when, one_new: f.one_new, one_from: today } }); store.patch('nprog', run.id, { end: today }); };
  return <div className="flex flex-col gap-3" data-one>
    {end && <Card title="28 күн аяқталды"><p>{all.yes} күн жаңаша, {all.no} күн ескіше болды{all.none > 0 && `, ${all.none} күні ондай сәт болған жоқ`}.</p><div className="flex flex-wrap gap-2"><button className="btn primary" onClick={again}>Осыны тағы 28 күн</button><button className="btn" onClick={() => store.patch('nprog', run.id, { end: today })}>Жаңа нәрсе таңдау</button></div></Card>}
    {(!end || pick) && <Card title={end ? longDate(date) : `${day}-күн / 28`} action={<button className="flex min-h-[40px] items-center gap-1 text-sm font-semibold text-accent" onClick={() => setEdit(true)}><Pencil size={15} />Өзгерту</button>}><AskDay run={run} date={date} />{pick && pick !== today && !end && <button className="self-start text-sm font-semibold text-accent" onClick={() => setPick('')}>← Бүгінге қайту</button>}</Card>}
    <Card title="28 күн"><div className="grid grid-cols-7 gap-1.5" data-one-dots>{Array.from({ length: 28 }, (_, i) => { const at = addDays(o.from, i), c = by.get(at), later = at > today, l = ANSWERS.find((a) => a[0] === c?.was)?.[1]; return <button key={at} type="button" disabled={later} aria-label={`${i + 1}-күн, ${longDate(at)}${l ? ': ' + l : ''}`} data-was={c?.was ?? ''} className={`grid aspect-square max-h-12 w-full place-items-center rounded-xl text-sm font-semibold tabular-nums ${tone(c?.was)} ${later ? 'opacity-40' : ''} ${at === date && !later ? 'ring-2 ring-accent' : ''}`} onClick={() => { setPick(at === today ? '' : at); scrollTo(0, 0); }}>{i + 1}</button>; })}</div>
      <p className="text-xs text-mute">Жасыл: жаңаша. Сары: ескіше. Өткен күнді басып, толтыруға болады.</p></Card>
    {!end && week.yes + week.no > 0 && <Card title="Соңғы 7 күн"><p data-one-week><b className="text-lg"><span className="text-ok">Жаңаша: {week.yes} күн</span> · Ескіше: {week.no} күн</b></p>{stuck && <p className="rounded-xl bg-soft p-3 text-sm">Көбіне ескіше болып жатыр. Бұл сіздің емес, орнына таңдаған әрекеттің қиындығы болуы мүмкін. Оны жеңілдетіп көріңіз. <button className="font-semibold text-accent" onClick={() => setEdit(true)}>Ауыстыру</button></p>}</Card>}
    <More go={go} />
    {!end && <DeleteButton label="Аяқтап, басқасын таңдау" confirm="Растау: аяқтау" onDelete={() => store.patch('nprog', run.id, { end: today })} />}
  </div>;
}

export function DashOne({ run, go }: { run: Prog; go: Go }) {
  const today = useToday(), o = oneOf(run), day = o ? diffDays(o.from, today) + 1 : 0;
  return <Card title={o && day <= 28 ? `Жаңа мен · ${day}-күн` : 'Жаңа мен'} action={<button className="text-sm font-semibold text-accent" aria-label="Жаңа мен бетін ашу" onClick={() => go('kaizen/self')}><ArrowRight size={18} /></button>}><div data-dash-self>{!o ? <button className="btn" onClick={() => go('kaizen/self')}>Нені өзгертесіз? 3 сұрақ</button> : day > 28 ? <button className="btn" onClick={() => go('kaizen/self')}>28 күн аяқталды, нәтижесін көру</button> : <AskDay run={run} date={today} />}</div></Card>;
}
