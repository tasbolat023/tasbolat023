// Қарапайым көрініс: бір бет, үш бөлік. Бүгін не істедім → апта қалай өтті → бір кеңес. Қалғаны «Толығырақ» ішінде
import React, { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { addDays } from '../lib/dates';
import { Card, Head, useToday } from '../components/ui';
import { ENOUGH, groupsOf, hm, isImportant, points, spanOf, type A } from './model';
import { finish, patchEff, saveDraft, setMain, setMins, useActs, useReport } from './data';

const TIMES: [number, string][] = [[15, '15 мин'], [30, '30 мин'], [60, '1 сағат'], [120, '2 сағат'], [180, '3 сағат']];
const RESULT: [number, string][] = [[5, 'Жақсы'], [3, 'Орташа'], [1, 'Нәтиже жоқ']];
const resultName = (v: number) => (v >= 4 ? 'Жақсы' : v >= 2.5 ? 'Орташа' : 'Нәтиже жоқ');
const Big = ({ on, children, onClick }: { on?: boolean; children: React.ReactNode; onClick: () => void }) => <button type="button" aria-pressed={!!on} onClick={onClick} className={`min-h-[46px] rounded-xl px-4 text-left font-semibold [overflow-wrap:anywhere] ${on ? 'bg-accent text-white' : 'bg-soft'}`}>{children}</button>;
const Ask = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="flex flex-col gap-2" role="group" aria-label={title}><b>{title}</b><div className="flex flex-wrap gap-2">{children}</div></div>;
const ready = (a: A) => a.mins !== null && a.value !== null && a.w !== null;

// Бір уақытта бір ғана сұрақ көрінеді
export function TodayAsk({ date }: { date: string }) {
  const list = useActs().filter((a) => a.src !== 'auto' && a.date === date), [open, setOpen] = useState(''), [adding, setAdding] = useState(false), [redo, setRedo] = useState(''), [title, setTitle] = useState(''), [other, setOther] = useState('');
  const done = list.filter((a) => a.done && ready(a)), now = list.find((a) => a.id === open), main = list.some((a) => a.main), choose = adding || (!done.length && !now);
  const begin = (id: string) => { finish(id, date); if (!main) setMain(date, id); setOpen(id); setAdding(false); setTitle(''); };
  const step = now ? (redo === now.id || now.mins === null ? 'time' : now.value === null ? 'result' : now.w === null ? 'weight' : '') : '';
  const time = (n: number) => { if (!now || !(n > 0)) return; setMins(now.id, n); setOther(''); if (redo) { setRedo(''); patchEff(now.id, { q: undefined, n: undefined }); } };
  return <div className="flex flex-col gap-4" data-ask={step || (choose ? 'what' : 'done')}>
    {now && step && <p className="flex items-center gap-2 font-semibold text-accent"><Check size={18} /><span className="min-w-0 [overflow-wrap:anywhere]">{now.title}</span></p>}
    {step === 'time' && <Ask title="Қанша уақыт кетті?">{TIMES.map(([n, l]) => <Big key={n} onClick={() => time(n)}>{l}</Big>)}
      <form className="flex w-full gap-2" onSubmit={(e) => { e.preventDefault(); time(Number(other)); }}><input id="ask-mins" type="number" inputMode="numeric" min={1} max={1440} className="input min-w-0 flex-1" placeholder="Басқа: минутпен" aria-label="Минутпен" value={other} onChange={(e) => setOther(e.target.value)} /><button className="btn" disabled={!(Number(other) > 0)}>Дайын</button></form></Ask>}
    {step === 'result' && <Ask title="Нәтижесі қандай болды?">{RESULT.map(([n, l]) => <Big key={n} onClick={() => patchEff(now!.id, { q: n })}>{l}</Big>)}</Ask>}
    {step === 'weight' && <Ask title="Бұл қандай іс?"><Big onClick={() => patchEff(now!.id, { w: 5 })}>Маңызды</Big><Big onClick={() => patchEff(now!.id, { w: 2 })}>Ұсақ іс</Big></Ask>}
    {!step && choose && <Ask title={done.length ? 'Тағы не істедіңіз?' : 'Ең басты ісіңіз не болды?'}>
      {list.filter((a) => !done.includes(a)).slice(0, 5).map((a) => <Big key={a.id} onClick={() => begin(a.id)}>{a.title}</Big>)}
      <form className="flex w-full gap-2" onSubmit={(e) => { e.preventDefault(); if (title.trim()) begin(saveDraft('', { title, date, planned: false, done: true, plan: 0, mins: 0, goalId: null, eff: { quick: true } })); }}><input id="ask-title" className="input min-w-0 flex-1" placeholder="Осында жазыңыз" aria-label="Не істедім" value={title} onChange={(e) => setTitle(e.target.value)} /><button className="btn primary" disabled={!title.trim()}>Келесі</button></form></Ask>}
    {!step && done.map((a) => <div key={a.id} className="flex items-center gap-3 rounded-xl bg-soft p-3" data-done={a.title}><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ok text-white"><Check size={15} /></span><span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><b className="block">{a.title}</b><span className="text-sm text-mute">{hm(a.mins!)} · {resultName(a.value!)}</span></span><button className="text-sm font-semibold text-accent" aria-label={'Өзгерту: ' + a.title} onClick={() => { setOpen(a.id); setRedo(a.id); }}>Өзгерту</button></div>)}
    {!step && !choose && <button className="btn self-start" onClick={() => setAdding(true)}>Тағы іс қосу</button>}
  </div>;
}

export function Simple({ go }: { go: (p: string) => void }) {
  const today = useToday(), [back, setBack] = useState(() => new Date(Date.now() + 5 * 3600000).getUTCHours() < 5), date = back ? addDays(today, -1) : today;
  const r = useReport(spanOf('w', today), today), s = r.now, tip = r.list.find((f) => f.kind !== 'keep') ?? r.list[0], need = Math.max(1, ENOUGH - s.rated), d = s.rated >= ENOUGH && r.prev.rated >= ENOUGH ? points(s.usefulPct, r.prev.usefulPct) : null;
  const top = [...groupsOf(s.list).map((g) => ({ title: g.title, mins: g.mins ?? 0, ok: g.value === null ? null : g.value >= 2.5 && g.list.some((a) => isImportant(a.w)) })), ...[...s.list.filter((a) => a.src === 'auto').reduce((m, a) => m.set(a.title, (m.get(a.title) ?? 0) + a.mins!), new Map<string, number>())].map(([title, mins]) => ({ title, mins, ok: null }))].filter((x) => x.mins > 0).sort((a, b) => b.mins - a.mins).slice(0, 3);
  return <>
    <button className="self-start text-sm font-semibold text-accent" onClick={() => go('effect')}>← Тақырыптарым</button>
    <Head title="Уақыт есебі" sub="Уақытым пайдалы іске кетті ме?" />
    <Card title={back ? '1. Кеше' : '1. Бүгін'} action={<button className="text-sm font-semibold text-accent" onClick={() => setBack(!back)}>{back ? 'Бүгінді жазу' : 'Кешегіні жазу'}</button>}><TodayAsk key={date} date={date} /></Card>
    <Card title="2. Осы апта">{s.rated ? <>
      <p className="text-lg" data-week>Жазылған <b>{hm(s.ratedMins)}</b> ішінен <b className="text-ok">{hm(s.usefulMins)}</b> пайдалы болды.</p>
      <div className="h-3 overflow-hidden rounded-full bg-line" role="img" aria-label="Пайдалы уақыт үлесі"><div className="h-full bg-ok" style={{ width: `${s.usefulPct}%` }} /></div>
      {d !== null && <p className="text-sm text-mute">{d > 0 ? 'Өткен аптадан жақсы.' : d < 0 ? 'Өткен аптадан төмен.' : 'Өткен аптамен бірдей.'}</p>}
    </> : <p className="text-mute">Бір іс жазсаңыз, нәтижесі осында шығады.</p>}
      {top.length > 0 && <div className="flex flex-col gap-1.5"><span className="text-sm text-mute">Уақыт неге кетті:</span>{top.map((x) => <div key={x.title} className="flex justify-between gap-3" data-top={x.title}><span className="min-w-0 [overflow-wrap:anywhere]">{x.title}</span><span className={`shrink-0 font-semibold ${x.ok === null ? '' : x.ok ? 'text-ok' : 'text-bad'}`}>{hm(x.mins)}</span></div>)}</div>}
    </Card>
    <Card title="3. Кеңес">{tip ? <div data-tip={tip.key}><b className="block [overflow-wrap:anywhere]">{tip.title}</b><p className="[overflow-wrap:anywhere]">{tip.tip}.</p></div> : <p className="text-mute">{s.rated < ENOUGH ? `Тағы ${need} іс жазсаңыз, кеңес шыға бастайды.` : 'Бәрі дұрыс. Осылай жалғастырыңыз.'}</p>}</Card>
    <button className="btn justify-center" onClick={() => go('effect/home')}>Толығырақ<ArrowRight size={16} /></button>
  </>;
}
