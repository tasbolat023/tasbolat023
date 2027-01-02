// Архив, себет, өзгерістер журналы
import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Card, Empty, Head, Tabs, usePage } from '../components/ui';
import { useVersion } from '../lib/store';
import { when } from '../lib/log';
import { journal, restore, setProject, setTask, trash } from './data';
import { Row, useCtx } from './parts';

const KIND: Record<string, string> = { wtask: 'Тапсырма', wproj: 'Жоба', wgoal: 'Мақсат' };
function Journal() {
  const { open, go } = useCtx(); useVersion(); const all = journal(), [list, more] = usePage(all, 50);
  return <Card>{!list.length && <Empty>Әр өзгеріс осында жазылады.</Empty>}<div className="flex flex-col" data-journal>{list.map((r) => <button key={r.key} type="button" disabled={!r.alive} className="flex min-w-0 flex-col rounded-lg px-2 py-1.5 text-left hover:bg-soft disabled:opacity-70" onClick={() => (r.kind === 'wproj' ? go('projects/' + encodeURIComponent(r.id)) : open(r.id))}><span className="break-words text-sm"><b>{r.title}</b> · {r.text}</span><span className="text-xs tabular-nums text-mute">{when(r.at)}</span></button>)}</div>{more}</Card>;
}
function Trash() {
  const { say } = useCtx(); useVersion(); const all = trash(), [list, more] = usePage(all, 30);
  return <Card><p className="muted">Өшірілгені осында жатады және кез келген уақытта тарихымен, файлдарымен қайтады.</p>{!list.length && <Empty>Себет бос.</Empty>}{list.map((r) => <div key={r.id} className="row justify-between bg-soft" data-trash={(r.data as { title: string }).title}><span className="min-w-0 break-words text-sm">{KIND[r.kind]}: {(r.data as { title: string }).title}<span className="block text-xs text-mute">{when(r.updatedAt)}</span></span><button className="btn shrink-0" onClick={() => { restore(r.id); say('Қайтарылды'); }}><RotateCcw size={14} />Қайтару</button></div>)}{more}</Card>;
}
function Archived() {
  const { tasks, projs, go } = useCtx(), old = tasks.filter((t) => t.archived).sort((a, b) => b.doneAt - a.doneAt || b.created - a.created), [list, more] = usePage(old, 50), ps = projs.filter((p) => p.archived);
  return <><Card title="Тапсырмалар"><p className="muted">Архивтегісі тақтада көрінбейді, бірақ статистикада қалады.</p>{!list.length && <Empty>Архив бос.</Empty>}<div className="flex flex-col">{list.map((t) => <Row key={t.id} t={t} end={<button className="icon-btn mt-0.5" aria-label={`${t.title}: архивтен қайтару`} onClick={() => setTask(t.id, { archived: false })}><RotateCcw size={15} /></button>} />)}</div>{more}</Card>
    {ps.length > 0 && <Card title="Жобалар">{ps.map((p) => <div key={p.id} className="row justify-between"><button className="min-w-0 flex-1 break-words text-left" onClick={() => go('projects/' + encodeURIComponent(p.id))}>{p.title}</button><button className="btn" onClick={() => setProject(p.id, { archived: false })}>Қайтару</button></div>)}</Card>}</>;
}
export default function Store({ arg }: { arg?: string }) {
  const { go } = useCtx(), tab = arg === 'trash' || arg === 'log' ? arg : 'archive';
  return <><Head title="Архив"><Tabs value={tab} onChange={(v) => go('archive/' + v)} items={[['archive', 'Архив'], ['trash', 'Себет'], ['log', 'Журнал']]} /></Head>{tab === 'archive' ? <Archived /> : tab === 'trash' ? <Trash /> : <Journal />}</>;
}
