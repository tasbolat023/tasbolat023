// Кайдзен нәтижелері: әр сессияның қорытындысы тек сол сессияда жазылғаннан құралады (ойдан ештеңе қосылмайды).
// Қолмен өзгертілгені сессияның өзінде (digest) сақталады, сондықтан бөлек жазба, қайталау жоқ.
import { daySummary, dayFor, isAuto, isSolved, workedOn, type P } from './model';
import type { Session, Improve, Idea, Task, Algorithm, Resource } from '../lib/types';
import { shortDate } from '../lib/dates';

export const DKEYS = [['title', 'Тақырыбы'], ['summary', 'Қорытынды'], ['initial', 'Бастапқы жағдай'], ['decision', 'Қабылданған шешім'], ['action', 'Негізгі әрекет'], ['result', 'Нақты нәтиже'], ['expected', 'Күтілетін нәтиже']] as const;
export type Digest = Record<(typeof DKEYS)[number][0], string>;
export interface Entry { id: string; date: string; dir: 'problem' | 'opt'; finished: boolean; minutes: number; auto: Digest; d: Digest; edited: boolean; solved: string[]; changed: string[]; open: boolean; path: string }

const uniq = (l: (string | undefined)[]) => [...new Set(l.map((x) => (x ?? '').trim()).filter(Boolean))];
const join = (l: (string | undefined)[], sep = '; ') => uniq(l).join(sep);
const short = (s: string, n = 70) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const sentence = (s: string) => (s && !/[.!?…]$/.test(s) ? s + '.' : s);
type Id<T> = T & { id: string };
type Data = { sessions: Id<Session>[]; opt: Id<Improve>[]; problems: P[]; ideas: Id<Idea>[]; tasks: Id<Task>[]; algorithms: Id<Algorithm>[]; resources: Id<Resource>[] };

const wrap = (rec: { id: string; date: string; status: string; minutes: number; digest?: Record<string, string> }, dir: Entry['dir'], auto: Digest, rest: Pick<Entry, 'solved' | 'changed' | 'open' | 'path'>): Entry => {
  const own = rec.digest ?? {};
  return { id: rec.id, date: rec.date, dir, finished: rec.status === 'done', minutes: rec.minutes, auto, d: { ...auto, ...own } as Digest, edited: Object.keys(own).length > 0, ...rest };
};

export function entries({ sessions, opt, problems, ideas, tasks, algorithms, resources }: Data): Entry[] {
  const dates = new Set(sessions.map((s) => s.date)), has = (d: string) => dates.has(d);
  const problem = sessions.map((s) => {
    const mine = problems.filter((p) => workedOn(p, s.date)), solved = mine.filter((p) => isSolved(p) && dayFor(p, 's', has) === s.date).map((p) => p.title);
    const decided = mine.filter((p) => dayFor(p, 'd', has) === s.date);
    const own = tasks.filter((t) => mine.some((p) => p.id === t.goalId));
    const f = s.fields, titles = join(mine.map((p) => p.title));
    const initial = titles ? join([titles, ...mine.map((p) => p.what)]) : join([f.k4, f.k2, f.k3, f.k5, f.k6]);
    const decision = join(decided.map((p) => p.solution));
    const action = join(own.map((t) => t.title)) || join([f.next, ...mine.map((p) => p.prevent || p.ifAgain)]);
    const result = join([solved.length ? `Шешілді: ${solved.join('; ')}` : '', own.some((t) => t.done) ? `Орындалды: ${own.filter((t) => t.done).map((t) => t.title).join('; ')}` : ''], '. ');
    const written = f.summary && !isAuto(f.summary) && f.summary !== daySummary(s.date, s, problems, algorithms, resources) ? f.summary : '';
    const summary = written || [titles ? `Қаралған проблема: ${titles}` : initial ? `Қаралды: ${initial}` : '', decision ? `Шешім: ${decision}` : mine.length ? 'Шешім әлі жазылмаған' : ''].filter(Boolean).map(sentence).join(' ');
    const d: Digest = { title: short(uniq(mine.map((p) => p.title)).join('; ') || initial || 'Проблеманы шешу сессиясы'), summary, initial, decision, action, result, expected: '' };
    return wrap(s, 'problem', d, { solved, changed: [], open: !!decision && (decided.some((p) => p.solution.trim() && !isSolved(p)) || own.some((t) => !t.done)), path: 'kaizen/' + s.date });
  });
  const better = opt.map((s) => {
    const mine = ideas.filter((i) => i.date === s.date), own = tasks.filter((t) => t.goalId === s.id), a = s.answers;
    const initial = join([s.current, s.weak]) || join([a['0'], a['5']]);
    const decision = s.chosen.trim() || join(mine.map((i) => i.change || i.title));
    const action = join(own.map((t) => t.title)) || join(mine.map((i) => i.firstStep)) || join([a['1']]);
    const done = mine.filter((i) => i.done).map((i) => i.title);
    const changed = done.length ? done : s.stage === 'done' ? uniq([s.chosen || s.title || decision || 'Өзгеріс енгізілді']) : [];
    const result = join([s.evaluation, done.length ? `Жасалды: ${done.join('; ')}` : '', own.some((t) => t.done) ? `Орындалды: ${own.filter((t) => t.done).map((t) => t.title).join('; ')}` : '', !s.evaluation && s.stage === 'done' ? 'Өзгеріс енгізілді' : ''], '. ');
    const expected = s.expected.trim() || join(mine.map((i) => i.result));
    const topic = s.title.trim() || join(mine.map((i) => i.title)) || initial;
    const summary = [topic ? `Қаралды: ${short(initial || topic, 160)}` : '', decision ? `Шешім: ${decision}` : 'Шешім әлі жазылмаған'].filter(Boolean).map(sentence).join(' ');
    const d: Digest = { title: short(topic || 'Оптимизация сессиясы'), summary: topic || decision ? summary : '', initial, decision, action, result, expected };
    return wrap(s, 'opt', d, { solved: [], changed, open: !!decision && s.stage !== 'stopped' && s.stage !== 'done', path: 'kaizen/improve/' + s.date });
  });
  return [...problem, ...better].sort((x, y) => y.date.localeCompare(x.date) || x.dir.localeCompare(y.dir));
}

// екі бағыттың ортақ саны: сессия мен уақыт тек аяқталғандардан
export function totals(list: Entry[]) {
  const done = list.filter((e) => e.finished);
  return { sessions: new Set(done.map((e) => e.date)).size, problem: done.filter((e) => e.dir === 'problem').length, opt: done.filter((e) => e.dir === 'opt').length,
    hours: +(done.reduce((a, e) => a + e.minutes, 0) / 60).toFixed(1), solved: list.reduce((a, e) => a + e.solved.length, 0), changed: list.reduce((a, e) => a + e.changed.length, 0),
    decisions: list.filter((e) => e.d.decision).length, open: list.filter((e) => e.open).length };
}

// таңдалған кезеңнің жиынтығы
export function digestSections(list: Entry[]): [string, string[]][] {
  const line = (e: Entry, text: string) => `${text}${e.finished ? '' : ' (сессия аяқталмаған)'} — ${shortDate(e.date)}`;
  const pick = (f: (e: Entry) => string[]) => list.flatMap((e) => f(e).filter(Boolean).map((t) => line(e, t)));
  return [
    ['Шешілген проблемалар', pick((e) => e.solved)],
    ['Оңтайландырылған процестер', pick((e) => (e.dir === 'opt' && e.changed.length ? [e.d.title] : []))],
    ['Қабылданған шешімдер', pick((e) => [e.d.decision])],
    ['Енгізілген өзгерістер', pick((e) => e.changed)],
    ['Әлі орындалмаған шешімдер', pick((e) => (e.open ? [e.d.decision] : []))],
    ['Қол жеткізілген нәтижелер', pick((e) => [e.d.result])],
  ];
}
// бір күндегі сессиялар бірге
export function byDay(list: Entry[]): [string, Entry[]][] {
  const g = new Map<string, Entry[]>();
  for (const e of list) g.set(e.date, [...(g.get(e.date) ?? []), e]);
  return [...g];
}
const part = (e: Entry) => `${e.dir === 'opt' ? 'Оптимизация' : 'Проблеманы шешу'}${e.finished ? '' : ' (аяқталмаған)'}: ${e.d.title}`
  + DKEYS.slice(1).filter(([k]) => e.d[k]).map(([k, l]) => `\n  ${l}: ${e.d[k]}`).join('');
export const dayText = (date: string, list: Entry[]) => `Кайдзен · ${shortDate(date)}\n\n${list.map(part).join('\n\n')}`;
export function asText(title: string, list: Entry[]) {
  const t = totals(list);
  return `Кайдзен нәтижелері · ${title}\n\nСессия: ${t.sessions} · Сағат: ${t.hours} · Проблеманы шешу: ${t.problem} · Оптимизация: ${t.opt}\nШешілген проблема: ${t.solved} · Енгізілген өзгеріс: ${t.changed} · Қабылданған шешім: ${t.decisions} · Орындалмаған: ${t.open}\n\n`
    + digestSections(list).filter(([, l]) => l.length).map(([h, l]) => `${h}:\n${l.map((x) => '- ' + x).join('\n')}\n\n`).join('')
    + byDay(list).map(([d, l]) => dayText(d, l)).join('\n\n');
}
