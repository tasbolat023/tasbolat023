// Жоспар деңгейлері: апта, ай, тоқсан, жыл мақсаттары. Прогресі тапсырмалардан өзі есептеледі
import React, { useState } from 'react';
import { Card, DeleteButton, Empty, Bar } from '../components/ui';
import * as store from '../lib/store';
import { ABOVE, LEVELS, goalProgress, keyLabel, rangeOf, type G, type Level } from './model';
import { addGoal, restore } from './data';
import { AddLine, Row, Sel, Txt, useCtx } from './parts';

export const NAME = Object.fromEntries(LEVELS) as Record<Level, string>;
export function GoalCard({ g }: { g: G }) {
  const { tasks, projs, goals, say } = useCtx(), [on, set] = useState(false), p = goalProgress(g.id, tasks, projs, goals), up = goals.find((x) => x.id === g.parent), kids = goals.filter((x) => x.parent === g.id).sort((a, b) => a.key.localeCompare(b.key));
  const span = rangeOf(g.level, g.key), parents = goals.filter((x) => { const r = rangeOf(x.level, x.key); return ABOVE[g.level as Level]?.includes(x.level as Level) && r && span && r[0] <= span[1] && r[1] >= span[0]; }), put = (d: Partial<G>) => store.patch('wgoal', g.id, d);
  return <div className="flex flex-col gap-2 rounded-xl border border-line p-3" data-goal={g.title} data-pct={p.pct}>
    <div className="flex items-start gap-2">{!p.auto && <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" aria-label={`${g.title}: орындалды`} checked={g.done} onChange={() => put({ done: !g.done })} />}
      <button type="button" aria-expanded={on} className="flex min-w-0 flex-1 flex-col gap-1 text-left" onClick={() => set(!on)}><span className="flex w-full justify-between gap-2"><b className="min-w-0 break-words">{g.title}</b><span className="shrink-0 font-bold tabular-nums">{p.pct}%</span></span>{up && <span className="truncate text-xs text-mute">↑ {up.title}</span>}</button></div>
    <Bar pct={p.pct} label={g.title} />{p.auto && <span className="text-xs text-mute">{p.done} / {p.total} орындалды</span>}
    {on && <div className="flex flex-col gap-3 border-t border-line pt-3">
      <Txt id={'g-' + g.id} label="Атауы" value={g.title} onSave={(v) => v.trim() && put({ title: v.trim() })} />
      {g.level !== 'year' && <Sel id={'gp-' + g.id} label="Қай мақсатқа қызмет етеді" none="Байланыссыз" value={parents.some((x) => x.id === g.parent) ? g.parent : ''} onChange={(parent) => put({ parent })} items={parents.map((x) => [x.id, `${NAME[x.level as Level]}: ${x.title}`])} />}
      {kids.length > 0 && <div className="flex flex-col gap-1"><b className="text-sm">Төменгі мақсаттар</b>{kids.map((k) => <div key={k.id} className="flex justify-between gap-2 text-sm"><span className="min-w-0 break-words">{k.title} <span className="text-mute">· {keyLabel(k.level, k.key)}</span></span><b className="tabular-nums">{goalProgress(k.id, tasks, projs, goals).pct}%</b></div>)}</div>}
      <div className="flex flex-col"><b className="text-sm">Тапсырмалар</b>{p.tasks.map((t) => <Row key={t.id} t={t} />)}</div><AddLine preset={{ goal: g.id }} />
      <Txt id={'gn-' + g.id} label="Ескертпе" rows={2} value={g.note} onSave={(note) => put({ note })} />
      <DeleteButton label="Мақсатты жою" onDelete={() => { store.remove(g.id); say('Мақсат себетте, тапсырмалары орнында', () => restore(g.id)); }} />
    </div>}
  </div>;
}
export function GoalList({ level, k, title }: { level: Level; k: string; title: string }) {
  const { goals } = useCtx(), list = goals.filter((g) => g.level === level && g.key === k).sort((a, b) => a.created - b.created);
  return <Card title={title}>{!list.length && <Empty>Мақсат әлі қойылмаған.</Empty>}{list.map((g) => <GoalCard key={g.id} g={g} />)}<AddLine label="Мақсат қосу" onAdd={(t) => { const r = rangeOf(level, k)!, near = ABOVE[level].map((l) => goals.filter((g) => { const x = rangeOf(g.level, g.key); return g.level === l && x && x[0] <= r[0] && x[1] >= r[0]; })).find((l) => l.length); addGoal({ level, key: k, title: t, parent: near?.length === 1 ? near[0].id : '' }); }} /></Card>;
}
