// Әдетке жазылған сан мақсаттарға өзі өтеді. Қолмен белгіленген іс ешқашан өзгермейді: тек осы файл белгілегені (task.auto) жаңарады.
import * as store from './store';
import { PLAN as ENGLISH } from './english';
import { isTurnik, refresh } from './pullup';
import { byPart, partKind, readParts } from './parts';
import type { Goal, Task } from './types';

export function syncMark(id: string) {
  const m = store.get<'mark'>(id), auto = id, old = store.list('task').filter((t) => t.auto === auto), h = m && store.get<'track'>(m.habit), kind = h ? partKind(h) : '';
  const parts = m?.status === 'done' ? readParts(m.parts) : [], sums = byPart(parts), goal = (t: Task) => (t.goalId ? store.get<'goal'>(t.goalId) as Goal | undefined : undefined), out: [string, Task][] = [], keep = new Set<string>();
  const put = (t: Task & { id: string }, x: Partial<Task>) => { keep.add(t.id); const { id: key, ...was } = t, next = { ...was, ...x, auto }; if (JSON.stringify(next) !== JSON.stringify(was)) out.push([key, next]); };
  const free = m ? store.list('task').filter((t) => t.due === m.date && (t.auto === auto || (!t.auto && !t.done && !t.spent))).sort((a, b) => Number(b.auto === auto) - Number(a.auto === auto) || a.id.localeCompare(b.id)) : [];
  if (kind === 'en') for (const [k, x] of sums) { const t = free.find((y) => y.skill === k && goal(y)?.plan?.startsWith(ENGLISH)); if (t) { const done = x.n >= (t.minutes || 0); put(t, { spent: x.n, done, doneAt: done ? m!.date : '' }); } }
  if (kind === 'bar' && parts.length) { const t = free.find((y) => { const g = goal(y); return !!g && isTurnik(g) && g.level === 'week'; }); if (t) put(t, { done: true, doneAt: m!.date }); }
  // саны өшірілсе не азайса, өзі қойған белгісін өзі қайтарады
  for (const { id: key, ...t } of old) if (!keep.has(key)) out.push([key, { ...t, auto: '', spent: t.skill ? 0 : t.spent, done: false, doneAt: '' }]);
  store.putMany('task', out); if (kind === 'bar') refresh();
}
// жаңа апта қосылғанда бұрын жазылған күндер де ескеріледі
export const syncAll = () => store.list('mark').filter((m) => m.parts).forEach((m) => syncMark(m.id));
export const linked = (id: string) => store.list('task').filter((t) => t.auto === id);
