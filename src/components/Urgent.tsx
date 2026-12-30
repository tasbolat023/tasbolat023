import { useList } from '../lib/store';
import { rank } from './Priority';
import { Card } from './ui';

const KIND = { year: 'Жылдық мақсат', quarter: 'Тоқсандық мақсат', month: 'Айлық мақсат', week: 'Апталық мақсат', day: 'Күндік мақсат' } as const;

// басты бетте: шұғыл және маңызды деп белгіленген ең алғашқы 5 нәрсе
export default function Urgent({ go }: { go: (p: string) => void }) {
  const goals = useList('goal'), tasks = useList('task'), problems = useList('problem');
  const items = [
    ...goals.filter((g) => rank(g.priority) === 0 && g.status !== 'done').map((g) => ({ id: g.id, title: g.title, sub: KIND[g.level], due: g.deadline, to: 'goals/' + g.id })),
    ...tasks.filter((t) => rank(t.priority) === 0 && !t.done).map((t) => ({ id: t.id, title: t.title, sub: 'Іс', due: t.due, to: 'goals/top' })),
    ...problems.filter((p) => rank(p.priority) === 0 && p.status !== 'solved').map((p) => ({ id: p.id, title: p.title, sub: 'Проблема', due: '', to: 'kaizen/problems' })),
  ].sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  if (!items.length) return null;
  return (
    <div className="md:col-span-2" data-urgent>
      <Card title={`❗ Шұғыл және маңызды · ${items.length}`} className="!border-2 !border-bad">
        {items.slice(0, 5).map((x) => (
          <button key={x.id} className="row justify-between gap-3 text-left" onClick={() => go(x.to)}><span className="min-w-0 [overflow-wrap:anywhere]">{x.title}</span><span className="w-20 shrink-0 text-right text-xs text-mute">{x.sub}</span></button>
        ))}
        {items.length > 5 && <button className="self-start text-sm font-semibold text-accent" onClick={() => go('goals/top')}>Барлығын көру →</button>}
      </Card>
    </div>
  );
}
