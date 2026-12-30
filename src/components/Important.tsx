import * as store from '../lib/store';
import { useList } from '../lib/store';
import { shortDate } from '../lib/dates';
import { PRIORITY, PrioritySelect, rank } from './Priority';
import { Card, Empty } from './ui';

const KIND = { year: 'Жылдық мақсат', quarter: 'Тоқсандық мақсат', month: 'Айлық мақсат', week: 'Апталық мақсат', day: 'Күндік мақсат' } as const;

// орындалмаған мақсаттар, істер мен проблемалар маңыздылық санатына бөлініп тұрады
export default function Important({ year, go }: { year: number; go: (p: string) => void }) {
  const goals = useList('goal'), tasks = useList('task'), problems = useList('problem');
  const items = [
    ...goals.filter((g) => g.year === year && g.status !== 'done').map((g) => ({ id: g.id, title: g.title, priority: g.priority, due: g.deadline, sub: KIND[g.level], type: 'goal' as const, to: 'goals/' + g.id })),
    ...tasks.filter((t) => !t.done).map((t) => ({ id: t.id, title: t.title, priority: t.priority, due: t.due, sub: 'Іс', type: 'task' as const, to: '' })),
    ...problems.filter((p) => p.status !== 'solved').map((p) => ({ id: p.id, title: p.title, priority: p.priority, due: '', sub: 'Проблема', type: 'problem' as const, to: 'kaizen/problems' })),
  ].sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const rows = (list: typeof items) => list.map((x) => (
    <div key={x.id} data-important={x.title} className="row">
      {x.type === 'task' && <input type="checkbox" className="h-5 w-5 shrink-0" aria-label={x.title} checked={false} onChange={() => store.patch('task', x.id, { done: true })} />}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        {x.to ? <button className="text-left font-semibold [overflow-wrap:anywhere]" onClick={() => go(x.to)}>{x.title}</button> : <span className="[overflow-wrap:anywhere]">{x.title}</span>}
        <span className="text-xs text-mute">{x.sub}{x.due ? ' · ' + shortDate(x.due) : ''}</span>
        <PrioritySelect value={x.priority} label={x.title} onChange={(v) => store.patch(x.type, x.id, { priority: v })} />
      </span>
    </div>
  ));
  const none = items.filter((x) => rank(x.priority) === PRIORITY.length);
  return (
    <>
      {PRIORITY.map(([v, l, act], i) => {
        const list = items.filter((x) => rank(x.priority) === i);
        return (
          <div key={v} data-group={v}>
            <Card title={`${v === 'do' ? '❗ ' : ''}${l} · ${list.length}`} className={v === 'do' ? '!border-2 !border-bad' : ''}>
              <p className="muted text-sm">{act}</p>{rows(list)}{!list.length && <Empty>Әзірге жоқ.</Empty>}
            </Card>
          </div>
        );
      })}
      {none.length > 0 && <details className="card" data-group="none"><summary className="font-semibold">Белгіленбеген · {none.length}</summary>{rows(none)}</details>}
    </>
  );
}
