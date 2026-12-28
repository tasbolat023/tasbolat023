// English 2027: қолданыстағы мақсаттар жүйесіне дайын жоспар (жыл → тоқсан → ай → апта → әрекет)
import * as store from './store';
import { addDays, daysInMonth, iso, todayKZ } from './dates';
import { weeksIn, sunday } from './goals';
import { DEFAULTS, type Goal, type Task } from './types';
type G = Goal & { id: string }; type T = Task & { id: string };

export const PLAN = 'english2027';
// пайдаланушының өз жылдық мақсаты: жоспарды өшіргенде ол қалады
const OWN = PLAN + ':own';
const YEAR = 2027, HOURS = 180;
const QUARTERS = [
  ['Фундамент', '2–3 минут сөйлеу', 'Өзіңді таныстыру\nКүнделікті өмір туралы сөйлеу\nPresent Simple, Past Simple, Future негіздері\n500–700 пайдалы сөз бен тіркес'],
  ['Сөйлеуді дамыту', '5 минут сөйлеу', 'Күнделікті тақырыптарда диалог жүргізу\nСұрақ қою және жауап беру\nӨткен оқиғаларды баяндау'],
  ['Практика', '7–10 минут сөйлеу', 'Саяхат, жұмыс, қаржы, денсаулық тақырыптары\nӨз пікіріңді түсіндіру\nПодкаст мазмұнын айтып беру'],
  ['Бекіту', '10–15 минут сөйлеу', 'Дайын мәтінсіз сөйлеу\nКүтпеген сұрақтарға жауап беру\nСпонтанды диалогтар\nЖылдық қорытынды Speaking тесті'],
];
const MONTHLY = ['Өзіңді таныстыру және күнделікті өмір', 'Present Simple және сұрақ қою', 'Past және Future', 'Отбасы, жұмыс, достар', 'Күнделікті жағдайлар және диалогтар', '5 минут сөйлеу',
  'Саяхат және күнделікті коммуникация', 'Пікір білдіру', 'Оқиғаларды баяндау', 'Күрделірек тақырыптарды талқылау', 'Спонтанды сөйлесу', '10–15 минуттық қорытынды Speaking тесті'];
export const SKILLS = { listening: 'Listening', speaking: 'Speaking', vocabulary: 'Vocabulary', grammar: 'Grammar', review: 'Қайталау' } as const;
type Skill = keyof typeof SKILLS;
// Дс–Сб, аптасына 210 минут: L 60, S 90, V 30, G 15, қайталау 15
const WEEK: [Skill, number, string?][][] = [
  [['listening', 12], ['vocabulary', 15], ['speaking', 15]],
  [['listening', 12], ['speaking', 15]],
  [['listening', 12], ['grammar', 15], ['speaking', 15]],
  [['listening', 12], ['speaking', 15, 'Dialogue']],
  [['listening', 12], ['vocabulary', 15], ['speaking', 15]],
  [['review', 15], ['speaking', 15, 'Апталық Speaking тесті']],
];

const goal = (id: string, p: Partial<Goal>) => store.put('goal', id, { ...DEFAULTS.goal, year: YEAR, category: 'Білім', plan: PLAN, ...p });

// yearId берілсе, бар жылдық мақсаттың астына қосылады: атауы мен мәтіні өзгермейді
export function createPlan(yearId?: string) {
  if (store.list('goal').some((g) => g.plan?.startsWith(PLAN))) return;
  const about = {
    result: 'A2 деңгейіне жету және B1 деңгейіне бағыт алу\n10–15 минут қарапайым әңгіме жүргізу\nӨз ойымды, пікірімді және жоспарларымды жеткізу\nКүнделікті өмір, жұмыс, отбасы, саяхат тақырыптарында сөйлесу\nСұрақтарға дайындықсыз жауап беру\nТыңдаған ақпаратты өз сөзіммен жеткізу',
    description: `Жалпы оқу уақытының мақсаты: ${HOURS} сағат.`,
  };
  const year = yearId ?? store.newId('goal'), old = yearId ? store.list('goal').find((g) => g.id === yearId) : undefined;
  if (old) store.patch('goal', year, { plan: OWN, result: old.result || about.result, description: old.description || about.description, category: old.category || 'Білім' });
  else goal(year, { level: 'year', title: 'English 2027: күнделікті тақырыптарда өз бетімше сөйлеу', deadline: `${YEAR}-12-31`, ...about });
  QUARTERS.forEach(([name, result, description], i) => {
    const q = i + 1, qid = store.newId('goal'), first = i * 3 + 1;
    goal(qid, { level: 'quarter', quarter: q, parentId: year, title: `English ${q}-тоқсан: ${name}`, result, description, start: iso(YEAR, first, 1), deadline: iso(YEAR, first + 2, daysInMonth(YEAR, first + 2)) });
    [0, 1, 2].forEach((k) => {
      const m = first + k;
      goal(store.newId('goal'), { level: 'month', quarter: q, month: m, parentId: qid, title: `English: ${MONTHLY[m - 1]}`, deadline: iso(YEAR, m, daysInMonth(YEAR, m)) });
    });
  });
}

// әлі қосылмаған ең жақын апта (өткен апталар қосылмайды)
export function nextWeek(goals: G[], today = todayKZ()): { end: string; month: G } | null {
  const months = goals.filter((g) => g.plan === PLAN && g.level === 'month');
  for (let m = 1; m <= 12; m++) {
    const parent = months.find((g) => g.month === m && g.year === YEAR);
    if (!parent) continue;
    const end = weeksIn(YEAR, m).find((d) => d >= today && !goals.some((g) => g.level === 'week' && g.plan === PLAN && g.deadline && sunday(g.deadline) === d));
    if (end) return { end, month: parent };
  }
  return null;
}

export function addWeek() {
  const next = nextWeek(store.list('goal'));
  if (!next) return;
  const { end, month } = next, id = store.newId('goal'), start = addDays(end, -6);
  goal(id, { level: 'week', parentId: month.id, month: month.month, quarter: month.quarter, deadline: end, title: `English апта ${start.slice(8)}.${start.slice(5, 7)}–${end.slice(8)}.${end.slice(5, 7)}`, description: 'Listening 60 мин, Speaking 90 мин, Vocabulary 30 мин, Grammar 15 мин, қайталау 15 мин. Жексенбі: демалыс.' });
  WEEK.forEach((day, i) => day.forEach(([skill, minutes, name]) =>
    store.put('task', store.newId('task'), { ...DEFAULTS.task, title: `${name ?? SKILLS[skill]} · ${minutes} мин`, due: addDays(start, i), goalId: id, skill, minutes })));
}

// нақты уақыт: қолмен жазылса — сол, жазылмаса орындалған әрекеттің жоспарлы уақыты
export const spentOf = (t: Task) => (t.spent ? t.spent : t.done ? t.minutes || 0 : 0);
export function tasksUnder(id: string, goals: G[], tasks: T[], depth = 0): T[] {
  return [...tasks.filter((t) => t.goalId === id), ...(depth < 5 ? goals.filter((g) => g.parentId === id).flatMap((g) => tasksUnder(g.id, goals, tasks, depth + 1)) : [])];
}
export function timeOf(list: T[]) {
  const sum = (f: (t: T) => number, skill?: string) => list.filter((t) => !skill || t.skill === skill).reduce((a, t) => a + f(t), 0);
  const plan = (t: T) => t.minutes || 0;
  return { plan: sum(plan), spent: sum(spentOf), skills: (['listening', 'speaking'] as const).map((s) => ({ name: SKILLS[s], plan: sum(plan, s), spent: sum(spentOf, s) })) };
}
export const hours = HOURS;

// жоспарды түгел алып тастау (бәрі Себетке түседі)
export function removePlan() {
  const goals = store.list('goal'), gone = new Set(goals.filter((g) => g.plan === PLAN).map((g) => g.id));
  store.list('task').filter((t) => t.goalId && gone.has(t.goalId)).forEach((t) => store.remove(t.id));
  goals.filter((g) => !gone.has(g.id) && g.parentId && gone.has(g.parentId)).forEach((g) => store.patch('goal', g.id, { parentId: null }));
  goals.filter((g) => g.plan === OWN).forEach((g) => store.patch('goal', g.id, { plan: '' }));
  gone.forEach((id) => store.remove(id));
}
