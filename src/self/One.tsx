// «Жаңа мен»: 28 күн, бір ғана өзгеріс. Екі рет басып басталады, сосын күніне бір басу
import { useState } from 'react';
import { ArrowRight, Pencil } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type NCheck } from '../lib/types';
import { addDays, diffDays, longDate } from '../lib/dates';
import { Card, DeleteButton, Field, useToday } from '../components/ui';
import { saveCheck } from './data';
import { oneOf, oneStats, type Prog } from './model';

type Go = (p: string) => void;
// дайын таңдау: нені өзгерту, ол қашан болады, орнына істейтін өте кішкентай үш әрекет
const SAMPLES: [string, string, string, string[]][] = [
  ['⏳', 'Істі кейінге қалдыру', 'іс басталар сәтте', ['5 минут қана бастаймын', 'Ең оңай бөлігін істеймін', 'Телефонды алыс қойып отырамын']],
  ['📱', 'Телефонға үңіле беру', 'қолым телефонға созылғанда', ['Телефонды басқа бөлмеге қоямын', 'Орнымнан тұрып, су ішемін', '10 рет отырып-тұрамын']],
  ['🌙', 'Кеш ұйықтау', 'ұйықтар алдында', ['23:00-де телефонды қоямын', '23:00-де жарықты сөндіремін', 'Төсекке кітап алып жатамын']],
  ['🍽️', 'Артық жеу', 'тамақ үстінде', ['Тамақтан бұрын бір стақан су ішемін', 'Кіші тәрелкеге саламын', 'Қосымша салмаймын']],
  ['🔥', 'Тез ашулану', 'ашуым келе бастағанда', ['Үш рет терең дем аламын', 'Жауапты 10 секунд кейін беремін', 'Басқа бөлмеге шығып келемін']],
  ['👀', 'Адамдармен сөйлескенде қысылу', 'біреумен сөйлескенде', ['Көзіне қарап амандасамын', 'Бір сұрақ қоямын', 'Бірінші болып сөз бастаймын']],
];
const ANSWERS = [['yes', 'Істедім', '!bg-ok !text-card'], ['no', 'Істемедім', '!bg-warn !text-card'], ['none', 'Бүгін керек болмады', '!bg-mute !text-card']] as const;
const tone = (was?: string) => (was === 'yes' ? 'bg-ok text-card' : was === 'no' || was === 'part' ? 'bg-warn text-card' : was === 'none' ? 'bg-line text-mute' : 'border border-line text-mute');

export function Setup({ run, onDone }: { run?: Prog; onDone?: () => void }) {
  const f = run?.fields ?? {};
  return f.one ? <Edit run={run!} onDone={onDone} /> : <Choose run={run} onDone={onDone} />;
}
function useSave(run?: Prog, onDone?: () => void) {
  const today = useToday(), f = run?.fields ?? {};
  return (one: string, when: string, instead: string) => {
    const x = { one: one.trim(), one_when: when.trim(), one_new: instead.trim(), one_from: f.one_from || today };
    if (run) store.patch('nprog', run.id, { fields: { ...f, ...x } }); else store.put('nprog', store.newId('nprog'), { ...DEFAULTS.nprog, start: today, fields: x });
    onDone?.(); scrollTo(0, 0);
  };
}
const Pick = ({ icon, text, onClick }: { icon?: string; text: string; onClick: () => void }) => <button type="button" data-pick className="flex min-h-[56px] w-full items-center gap-3 rounded-xl bg-soft px-4 py-3 text-left text-base font-semibold" onClick={onClick}>{icon && <span className="text-2xl" aria-hidden>{icon}</span>}<span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{text}</span><ArrowRight size={18} className="shrink-0 text-accent" /></button>;
// тізімде жоғын өзі жазады: бір ғана қысқа өріс
function Own({ id, label, button, onSave }: { id: string; label: string; button: string; onSave: (v: string) => void }) {
  const [open, setOpen] = useState(false), [v, setV] = useState('');
  if (!open) return <button type="button" data-own className="min-h-[44px] self-start text-sm font-semibold text-accent" onClick={() => setOpen(true)}>Басқа, өзім жазамын</button>;
  return <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSave(v); }}><input id={id} autoFocus className="input" aria-label={label} placeholder={label} value={v} onChange={(e) => setV(e.target.value)} /><button className="btn primary min-h-[46px] self-start" disabled={!v.trim()}>{button}</button></form>;
}
// екі рет басу: нені өзгертемін → орнына не істеймін. Жазу міндетті емес
function Choose({ run, onDone }: { run?: Prog; onDone?: () => void }) {
  const save = useSave(run, onDone), [what, setWhat] = useState(''), x = SAMPLES.find((s) => s[1] === what);
  const to = (v: string) => { setWhat(v); scrollTo(0, 0); };
  return <div className="flex flex-col gap-3" data-one-setup>{!what ? <Card key="1" title="Нені өзгертесіз?"><p className="text-sm text-mute">Ең мазалайтын біреуін басыңыз.</p>
      {SAMPLES.map((s) => <Pick key={s[1]} icon={s[0]} text={s[1]} onClick={() => to(s[1])} />)}<Own id="one-what" label="Нені өзгерткім келеді?" button="Әрі қарай" onSave={(v) => to(v.trim())} /></Card>
    : <Card key="2" title="Орнына не істейсіз?"><p className="text-sm text-mute [overflow-wrap:anywhere]">{x?.[0]} {what}. Ең оңай көрінгенін басыңыз, бірден басталады.</p>
      {x?.[3].map((a) => <Pick key={a} text={a} onClick={() => save(what, x[2], a)} />)}<Own id="one-new" label="Мысалы: 2 минут қана істеймін" button="Бастау" onSave={(v) => save(what, x?.[2] ?? '', v)} /><button type="button" className="min-h-[44px] self-start text-sm text-mute" onClick={() => to('')}>← Артқа</button></Card>}
  </div>;
}
function Edit({ run, onDone }: { run: Prog; onDone?: () => void }) {
  const save = useSave(run, onDone), f = run.fields, [one, setOne] = useState(f.one ?? ''), [when, setWhen] = useState(f.one_when ?? ''), [instead, setInstead] = useState(f.one_new ?? ''), x = SAMPLES.find((s) => s[1] === one.trim());
  return <div className="flex flex-col gap-3" data-one-setup><Card title="Өзгерту">
    <Field id="one-new" rows={1} strong label="Орнына не істеймін? Өте оңай болсын" value={instead} onChange={setInstead} />
    {x && <div className="flex flex-wrap gap-2">{x[3].filter((a) => a !== instead).map((a) => <button key={a} type="button" className="btn !h-auto whitespace-normal py-2 text-left" onClick={() => setInstead(a)}>{a}</button>)}</div>}
    <Field id="one-what" rows={1} label="Нені өзгертемін" value={one} onChange={setOne} />
    <Field id="one-when" rows={1} label="Қашан (міндетті емес)" value={when} onChange={setWhen} />
    <div className="flex flex-wrap gap-2"><button className="btn primary min-h-[46px]" disabled={!one.trim() || !instead.trim()} onClick={() => save(one, when, instead)}>Сақтау</button><button className="btn min-h-[46px]" onClick={onDone}>Болдырмау</button></div>
  </Card></div>;
}
const More = ({ go }: { go: Go }) => <button className="row justify-between text-left" data-extra onClick={() => go('kaizen/self/more')}><span><b className="block">Қосымша</b><span className="text-sm text-mute">Медитация, күндік сұрақтар, бақылау, аналитика</span></span><ArrowRight size={18} className="shrink-0 text-accent" /></button>;

// бір күннің сұрағы: Басты бетте, осында және Рефлексияда бір жазба
export function AskDay({ run, date }: { run: Prog; date: string }) {
  const today = useToday(), o = oneOf(run)!, r = store.useRec<'ncheck'>('ncheck:' + date) as NCheck | undefined, c = r?.run === run.id ? r : undefined;
  return <div className="flex flex-col gap-3" data-one-ask={date}>
    <div className="rounded-xl bg-soft p-3"><p className="text-sm text-mute [overflow-wrap:anywhere]">{o.when ? o.when[0].toUpperCase() + o.when.slice(1) : o.what}:</p><p className="text-lg font-bold [overflow-wrap:anywhere]">{o.instead}</p></div>
    <b>{date === today ? 'Бүгін' : longDate(date)}: істедіңіз бе?</b>
    <div className="grid grid-cols-2 gap-2">{ANSWERS.map(([k, l, on]) => <button key={k} type="button" aria-pressed={c?.was === k} className={`btn justify-center ${k === 'none' ? 'col-span-2 !min-h-[44px]' : '!min-h-[54px] !text-base'} ${c?.was === k ? on : ''}`} onClick={() => saveCheck(run.id, date, { was: c?.was === k ? '' : k })}>{l}</button>)}</div>
    {(c?.was === 'no' || !!c?.evening.trim()) && <Field id="self-evening" rows={1} label="Не кедергі болды? (міндетті емес)" value={c?.evening ?? ''} onChange={(v) => saveCheck(run.id, date, { evening: v })} />}
  </div>;
}

export function OneHome({ run, go }: { run: Prog; go: Go }) {
  const today = useToday(), checks = (store.useList('ncheck') as NCheck[]).filter((c) => c.run === run.id), [pick, setPick] = useState(''), [edit, setEdit] = useState(false), o = oneOf(run)!;
  if (edit) return <Setup run={run} onDone={() => setEdit(false)} />;
  const by = new Map(checks.map((c) => [c.date, c])), day = diffDays(o.from, today) + 1, end = day > 28, date = pick || (end ? addDays(o.from, 27) : today), all = oneStats(checks, o.from, addDays(o.from, 27)), week = oneStats(checks, addDays(today, -6) < o.from ? o.from : addDays(today, -6), today), stuck = week.no >= 3 && week.no > week.yes;
  const again = () => { const { one_from, ...f } = run.fields; store.put('nprog', store.newId('nprog'), { ...DEFAULTS.nprog, start: today, fields: { one: f.one, one_when: f.one_when, one_new: f.one_new, one_from: today } }); store.patch('nprog', run.id, { end: today }); };
  return <div className="flex flex-col gap-3" data-one>
    {end && <Card title="28 күн аяқталды"><p>{all.yes} күн істедіңіз, {all.no} күн істемедіңіз{all.none > 0 && `, ${all.none} күн керек болмады`}.</p><div className="flex flex-wrap gap-2"><button className="btn primary" onClick={again}>Осыны тағы 28 күн</button><button className="btn" onClick={() => store.patch('nprog', run.id, { end: today })}>Жаңа нәрсе таңдау</button></div></Card>}
    {(!end || pick) && <Card title={end ? longDate(date) : `${o.what} · ${day}-күн / 28`} action={<button className="flex min-h-[40px] items-center gap-1 text-sm font-semibold text-accent" onClick={() => setEdit(true)}><Pencil size={15} />Өзгерту</button>}><AskDay run={run} date={date} />{pick && pick !== today && !end && <button className="self-start text-sm font-semibold text-accent" onClick={() => setPick('')}>← Бүгінге қайту</button>}</Card>}
    <Card title="28 күн"><div className="grid grid-cols-7 gap-1.5" data-one-dots>{Array.from({ length: 28 }, (_, i) => { const at = addDays(o.from, i), c = by.get(at), later = at > today, l = ANSWERS.find((a) => a[0] === c?.was)?.[1]; return <button key={at} type="button" disabled={later} aria-label={`${i + 1}-күн, ${longDate(at)}${l ? ': ' + l : ''}`} data-was={c?.was ?? ''} className={`grid aspect-square max-h-12 w-full place-items-center rounded-xl text-sm font-semibold tabular-nums ${tone(c?.was)} ${later ? 'opacity-40' : ''} ${at === date && !later ? 'ring-2 ring-accent' : ''}`} onClick={() => { setPick(at === today ? '' : at); scrollTo(0, 0); }}>{i + 1}</button>; })}</div>
      <p className="text-xs text-mute">Жасыл: істедім. Сары: істемедім. Өткен күнді басып, толтыруға болады.</p></Card>
    {!end && week.yes + week.no > 0 && <Card title="Соңғы 7 күн"><p data-one-week><b className="text-lg"><span className="text-ok">Істедім: {week.yes} күн</span> · Істемедім: {week.no} күн</b></p>{stuck && <p className="rounded-xl bg-soft p-3 text-sm">Көбіне істелмей жатыр. Таңдаған әрекет қиын болуы мүмкін, оңайырағына ауыстырыңыз. <button className="font-semibold text-accent" onClick={() => setEdit(true)}>Ауыстыру</button></p>}</Card>}
    <More go={go} />
    {!end && <DeleteButton label="Аяқтап, басқасын таңдау" confirm="Растау: аяқтау" onDelete={() => store.patch('nprog', run.id, { end: today })} />}
  </div>;
}

export function DashOne({ run, go }: { run: Prog; go: Go }) {
  const today = useToday(), o = oneOf(run), day = o ? diffDays(o.from, today) + 1 : 0;
  return <Card title={o && day <= 28 ? `Жаңа мен · ${day}-күн` : 'Жаңа мен'} action={<button className="text-sm font-semibold text-accent" aria-label="Жаңа мен бетін ашу" onClick={() => go('kaizen/self')}><ArrowRight size={18} /></button>}><div data-dash-self>{!o ? <button className="btn" onClick={() => go('kaizen/self')}>Бір нәрсені өзгертуді бастау</button> : day > 28 ? <button className="btn" onClick={() => go('kaizen/self')}>28 күн аяқталды, нәтижесін көру</button> : <AskDay run={run} date={today} />}</div></Card>;
}
