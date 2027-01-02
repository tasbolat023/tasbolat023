// Жобалар: прогресі ішіндегі тапсырмалардан өзі есептеледі
import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Bar, Card, DeleteButton, Empty, Head, Tabs } from '../components/ui';
import * as store from '../lib/store';
import { PSTAT, isOpen, keyDate, projectProgress, type P } from './model';
import { addProject, restore, setProject } from './data';
import { AddLine, DateIn, Fold, Row, Sel, Tag, Txt, useCtx } from './parts';
import { Files, History, useGoalItems } from './TaskCard';

const day = (d: string) => (d ? d.split('-').reverse().join('.') : '…');
function One({ p }: { p: P }) {
  const { tasks, go, say, today } = useCtx(), goals = useGoalItems(), x = projectProgress(p.id, tasks), set = (d: Partial<P>) => setProject(p.id, d), list = tasks.filter((t) => t.project === p.id).sort((a, b) => Number(!isOpen(a)) - Number(!isOpen(b)) || (keyDate(a) || '9').localeCompare(keyDate(b) || '9'));
  return <>
    <h1 className="sr-only">Жоба: {p.title}</h1>
    <button className="btn self-start" onClick={() => go('projects')}><ArrowLeft size={16} />Жобалар</button>
    <Card><Txt hide strong id="p-title" label="Жоба атауы" rows={1} value={p.title} onSave={(v) => v.trim() && set({ title: v.trim() })} />
      <div className="flex items-baseline justify-between"><b className="text-3xl tabular-nums" data-pct>{x.pct}%</b><span className="muted">{x.done} / {x.total} тапсырма</span></div><Bar pct={x.pct} label="Жоба прогресі" />
      {x.total > 0 && x.done === x.total && p.status !== 'done' && <button className="btn self-start" onClick={() => set({ status: 'done' })}>Бәрі бітті: жобаны аяқтау</button>}</Card>
    <Card title="Тапсырмалар">{list.length ? <div className="flex flex-col">{list.map((t) => <Row key={t.id} t={t} />)}</div> : <Empty>Бірінші тапсырманы қосыңыз.</Empty>}<AddLine preset={{ project: p.id }} /></Card>
    <Card title="Жоба туралы">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><Sel id="p-status" label="Күйі" value={p.status} onChange={(status) => set({ status })} items={PSTAT} /><Sel id="p-goal" label="Қай мақсатқа қызмет етеді" none="Байланыссыз" value={goals.some((g) => g[0] === p.goal) ? p.goal : ''} onChange={(goal) => set({ goal })} items={goals} /><DateIn id="p-start" label="Басталу күні" value={p.start} onSave={(start) => set({ start })} /><DateIn id="p-due" label="Аяқталу мерзімі" value={p.due} onSave={(due) => set({ due })} /></div>
      {p.due && p.due < today && p.status !== 'done' && p.status !== 'cancel' && <p className="text-sm font-semibold text-bad">Жобаның мерзімі өтіп кетті.</p>}
      <Txt id="p-aim" label="Мақсаты: нәтижесінде не шығуы керек" rows={2} value={p.aim} onSave={(aim) => set({ aim })} /><Txt id="p-desc" label="Сипаттамасы" rows={2} value={p.desc} onSave={(desc) => set({ desc })} /><Txt id="p-who" label="Жауапты адам" value={p.who} onSave={(v) => set({ who: v.trim() })} /><Txt id="p-note" label="Ескертпелер" rows={2} value={p.note} onSave={(note) => set({ note })} /></Card>
    <Card title="Құжаттар"><Files owner={p.id} urls={p.urls} onUrls={(urls) => set({ urls })} /></Card>
    <Card><Fold title="Тарихы" count={Object.keys(p.log).length}><History log={p.log} /></Fold><div className="flex flex-wrap gap-2"><button className="btn" onClick={() => set({ archived: !p.archived })}>{p.archived ? 'Архивтен қайтару' : 'Архивтеу'}</button><DeleteButton label="Жобаны жою" onDelete={() => { store.list('wfile').filter((f) => f.owner === p.id).forEach((f) => store.remove(f.id)); store.remove(p.id); go('projects'); say('Жоба себетте, тапсырмалары орнында', () => restore(p.id)); }} /></div></Card>
  </>;
}
export default function Projects({ arg }: { arg?: string }) {
  const { projs, tasks, go, today } = useCtx(), [f, setF] = useState<'open' | 'done'>('open'), one = arg && projs.find((p) => p.id === arg);
  if (one) return <One key={one.id} p={one} />;
  const list = projs.filter((p) => !p.archived && (f === 'done' ? p.status === 'done' || p.status === 'cancel' : p.status !== 'done' && p.status !== 'cancel')).sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || a.created - b.created);
  const make = (title: string) => go('projects/' + encodeURIComponent(addProject({ title, start: today })));
  return <><Head title="Жобалар"><Tabs value={f} onChange={setF} items={[['open', 'Жүріп жатқан'], ['done', 'Біткен']]} /></Head>
    {f === 'open' && <AddLine label="Жаңа жоба атауы" onAdd={make} />}
    {!list.length && <Card><Empty>{f === 'open' ? 'Бірнеше тапсырмадан тұратын үлкен жұмысты жоба етіп қосыңыз.' : 'Біткен жоба әлі жоқ.'}</Empty></Card>}
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{list.map((p) => { const x = projectProgress(p.id, tasks), over = p.due && p.due < today && f === 'open'; return <button key={p.id} type="button" className="card !gap-2 text-left" data-project={p.title} onClick={() => go('projects/' + encodeURIComponent(p.id))}><span className="flex w-full justify-between gap-2"><b className="min-w-0 break-words">{p.title}</b><b className="tabular-nums">{x.pct}%</b></span>{p.aim && <span className="line-clamp-2 text-sm text-mute">{p.aim}</span>}<span className="block w-full"><Bar pct={x.pct} label={p.title} /></span><span className="flex flex-wrap gap-1"><Tag>{PSTAT.find((s) => s[0] === p.status)?.[1]}</Tag><Tag>{x.done}/{x.total} тапсырма</Tag>{(p.start || p.due) && <Tag color={over ? 'var(--bad)' : undefined}>{day(p.start)} – {day(p.due)}</Tag>}{p.who && <Tag>{p.who}</Tag>}</span></button>; })}</div></>;
}
