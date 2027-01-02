// «Жеке аналитика» мен «Жексенбілік 10 минут» бір есепті қолданады
import { useMemo } from 'react';
import { useList } from '../lib/store';
import { isSecret, useHide } from '../lib/secret';
import { prepareLife } from '../lib/life';
import { withHabits } from '../lib/pullup';
import { useFixes } from '../reflect/fix';
import { prepare } from '../reflect/stats';
import type { P } from '../kaizen/model';
import type { A, M } from '../lib/money';

export function useLife() {
  const money = useList('money') as M[], accounts = useList('account') as A[], every = useList('track'), hide = useHide(), tracks = useMemo(() => (hide ? every.filter((x) => !isSecret(x)) : every), [every, hide]), marks = useList('mark');
  const sessions = useList('session'), opt = useList('improve'), ideas = useList('idea'), problems = useList('problem') as P[], resources = useList('resource'), algorithms = useList('algorithm');
  const entries = useList('entry'), manual = useList('workout'), workouts = useMemo(() => withHabits(manual, tracks, marks), [manual, tracks, marks]), goals = useList('goal'), tasks = useList('task'), reflects = useList('reflect'), meals = useList('meal'), nd = useList('nday'), nl = useList('nlog'), ns = useList('nsess'), nc = useList('ncheck'), self = useMemo(() => ({ days: nd, logs: nl, sess: ns, checks: nc }), [nd, nl, ns, nc]), summaries = useList('summary'), fixes = useFixes();
  const ready = useMemo(() => prepareLife({ money, accounts, tracks, marks, sessions, opt, ideas, problems, resources, algorithms, entries, workouts, goals, tasks, reflects, summaries, fixes, meals, self, days: prepare(reflects) }),
    [money, accounts, tracks, marks, sessions, opt, ideas, problems, resources, algorithms, entries, workouts, goals, tasks, reflects, summaries, fixes, meals, self]);
  return { ready, tracks, goals, workouts, meals, self };
}
