// Турник 2027: қолданыстағы мақсаттар жүйесіндегі дайын жоспар және жаттығу тарихы
import * as store from './store';
import { addDays, daysInMonth, iso, todayKZ } from './dates';
import { weeksIn, sunday } from './goals';
import { DEFAULTS, type Goal, type Mark, type Track, type Workout } from './types';
import { partKind, readParts } from './parts';
type G = Goal & { id: string }; type W = Workout & { id: string };

export const PLAN = 'turnik2027';
const OWN = PLAN + ':own';
const YEAR = 2027, TARGET = 15;
export const isTurnik = (g: { plan?: string }) => !!g.plan?.startsWith(PLAN);
const QUARTERS: [string, number, string][] = [
  ['Бастапқы күш пен техника', 3, 'Резинкасыз бастапқы мүмкіндікті анықтау\nАрқа, бицепс және ұстау күшін дамыту\nРезинканы біртіндеп азайту'],
  ['Күшті арттыру', 7, 'Резинкасыз тартылуды тұрақтандыру\nҚайталау санын біртіндеп көбейту\nТехника мен қозғалыс сапасын сақтау'],
  ['Көлемді дамыту', 12, 'Тартылу көлемін арттыру\nБірнеше сетпен жұмыс\nҚалпына келуді бақылау'],
  ['Нәтижені бекіту', 15, 'Таза техника\nМаксималды қайталау санын арттыру\nНәтижені ай сайын тексеру'],
];
// атауы және сол айда жетуге ұмтылатын таза тартылу саны (бағдар, кепілдік емес)
const MONTHLY: [string, number][] = [['Бастапқы тест, техника, жаттығу жүйесі', 1], ['Резинкасыз алғашқы тартылулар', 1], ['3 таза тартылуға ұмтылу', 3], ['Таза техниканы тұрақтандыру', 4], ['5 таза тартылуға ұмтылу', 5], ['5–7 таза тартылуға ұмтылу', 7],
  ['Қайталау көлемін арттыру', 8], ['8–10 таза тартылуға ұмтылу', 10], ['9–12 таза тартылуға ұмтылу', 12], ['Күш пен төзімділікті дамыту', 12], ['12–14 таза тартылуға ұмтылу', 14], ['15 таза тартылу: қорытынды тест', 15]];

const goal = (id: string, p: Partial<Goal>) => store.put('goal', id, { ...DEFAULTS.goal, year: YEAR, category: 'Денсаулық', plan: PLAN, ...p });

export function createPlan(yearId?: string) {
  if (store.list('goal').some(isTurnik)) return;
  const about = {
    result: '15 таза тартылу',
    description: 'Қазіргі жағдай (29.12.2026): 369 күн резинкамен жаттығып келемін, тұрақты көрсеткіш: резинкамен 5 рет.\n\nТаза тартылу: резинкасыз; төменде қол толық жазылады; иек турниктен жоғары шығады; тербеліс пен аяқ көмегі жоқ; әр қайталау дұрыс техникамен.\n\nАйлық тест: айдың соңғы аптасында, алдында 2 күн демал. Қорытынды тест: 31.12.2027.\nТоқсандық сандар бағдар ғана, нақты нәтижеге қарай өзгертуге болады.',
  };
  const year = yearId ?? store.newId('goal'), old = yearId ? store.list('goal').find((g) => g.id === yearId) : undefined;
  if (old) store.patch('goal', year, { plan: OWN, target: old.target || TARGET, unit: old.unit || 'таза рет', result: old.result || about.result, description: old.description || about.description });
  else goal(year, { level: 'year', title: 'Турник 2027: 15 таза тартылу', deadline: `${YEAR}-12-31`, target: TARGET, unit: 'таза рет', ...about });
  QUARTERS.forEach(([name, target, description], i) => {
    const q = i + 1, qid = store.newId('goal'), first = i * 3 + 1;
    goal(qid, { level: 'quarter', quarter: q, parentId: year, title: `Турник ${q}-тоқсан: ${name}`, result: `${target} таза тартылуға ұмтылу`, description, target, unit: 'таза рет', start: iso(YEAR, first, 1), deadline: iso(YEAR, first + 2, daysInMonth(YEAR, first + 2)) });
    [0, 1, 2].forEach((k) => {
      const m = first + k, [title, n] = MONTHLY[m - 1], id = store.newId('goal');
      goal(id, { level: 'month', quarter: q, month: m, parentId: qid, title: `Турник: ${title}`, target: n, unit: 'таза рет', description: 'Айдың соңында: 2 күн демалып, таза тартылудың максимумын тексер.', deadline: iso(YEAR, m, daysInMonth(YEAR, m)) });
    });
  });
  refresh();
}

export const reps = (w: { sets: string }) => (w.sets.match(/\d+/g) ?? []).map(Number);
export const total = (w: { sets: string }) => reps(w).reduce((a, b) => a + b, 0);
// ең көп қайталау (бір сетте). Резинкамен мен таза бөлек саналады
export const best = (list: W[], band: boolean) => Math.max(0, ...list.filter((w) => w.band === band).flatMap(reps));

// әдетке жазылған подходтар да жаттығу: бөлек жазба жасалмайды, әдеттің өзінен оқылады.
// Сол күні сол түрі қолмен тіркелген болса, екі рет саналмайды: қолмен жазылғаны қалады
export const FROM_HABIT = 'habit:';
export function withHabits(manual: W[], tracks: (Track & { id: string })[], marks: (Mark & { id?: string })[]): W[] {
  const bars = new Set(tracks.filter((t) => partKind(t) === 'bar').map((t) => t.id)), have = new Set(manual.map((w) => w.date + w.band)), out: W[] = [];
  for (const m of marks) if (m.status === 'done' && m.parts && bars.has(m.habit)) for (const band of [false, true]) {
    const p = readParts(m.parts).filter((x) => (x.k === 'r') === band && Number.isInteger(x.n));
    if (p.length && !have.has(m.date + band)) out.push({ id: `${FROM_HABIT}${m.habit}:${m.date}:${band ? 'r' : ''}`, date: m.date, band, help: '', sets: p.map((x) => x.n).join(', '), note: '', test: false });
  }
  return [...manual, ...out];
}
export const allWorkouts = () => withHabits(store.list('workout'), store.list('track'), store.list('mark'));

// мақсаттардың «қазіргі мәні» өз кезеңіндегі таза тартылудан алынады
export function refresh() {
  const list = allWorkouts();
  store.list('goal').filter((g) => isTurnik(g) && g.target > 0).forEach((g) => {
    const from = g.level === 'month' ? iso(g.year, g.month, 1) : g.level === 'quarter' ? iso(g.year, g.quarter * 3 - 2, 1) : '';
    const current = best(list.filter((w) => !from || (w.date >= from && w.date <= g.deadline)), false);
    // өзіңіз қолмен жазған сан азаймайды: қосымша тек өзі қойғанын түзетеді
    if (current !== g.current && (current > g.current || g.current === (g.auto || 0))) store.patch('goal', g.id, { current, auto: current });
  });
}

export function saveWorkout(w: Workout) {
  store.put('workout', store.newId('workout'), w);
  refresh();
  // сол аптаның жоспарлы жаттығуы орындалды деп белгіленеді
  const week = store.list('goal').find((g) => isTurnik(g) && g.level === 'week' && g.deadline === sunday(w.date));
  const task = week && store.list('task').filter((t) => t.goalId === week.id && !t.done).sort((a, b) => a.due.localeCompare(b.due))[0];
  if (task) store.patch('task', task.id, { done: true });
}
export function removeWorkout(id: string) { store.remove(id); refresh(); }

// келесі жаттығуға ұсыныс: соңғы нәтижеден аз ғана артық
export function advice(list: W[]): string {
  if (!list.length) return 'Алдымен бастапқы тест: резинкасыз неше рет таза тартыла алатыныңды жаз (0 болса да).';
  const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const clean = sorted.filter((w) => !w.band), max = best(sorted.slice(-6), false);
  if (max === 0) {
    const band = [...sorted].reverse().find((w) => w.band);
    const n = band ? Math.max(...reps(band), 1) : 0;
    return `${n ? `Резинкамен 3 сет × ${n} рет` : 'Резинкамен 3 сет'} және 3 рет баяу түсу (негатив, 3–5 секунд).`;
  }
  const each = Math.max(1, Math.floor(max * 0.6)), prev = clean.length ? total(clean[clean.length - 1]) : 0;
  // өткен жолдан бір қайталауға ғана артық, бірақ бір сетте each+1-ден аспайды
  const sum = Math.min(Math.max(each * 4, prev + 1), (each + 1) * 4);
  return `Резинкасыз 4 сет, әр сетте ${sum === each * 4 ? each : `${each}–${each + 1}`} рет (барлығы ${sum}), кейін қажет болса резинкамен 2 сет. Ауырсынса тоқта.`;
}

// әлі қосылмаған ең жақын апта
export function nextWeek(goals: G[], today = todayKZ()): { end: string; month: G } | null {
  const months = goals.filter((g) => isTurnik(g) && g.level === 'month');
  for (let m = 1; m <= 12; m++) {
    const parent = months.find((g) => g.month === m && g.year === YEAR);
    if (!parent) continue;
    const end = weeksIn(YEAR, m).find((d) => d >= today && !goals.some((g) => isTurnik(g) && g.level === 'week' && g.deadline === d));
    if (end) return { end, month: parent };
  }
  return null;
}
export function addWeek() {
  const next = nextWeek(store.list('goal'));
  if (!next) return;
  const { end, month } = next, id = store.newId('goal'), start = addDays(end, -6);
  goal(id, { level: 'week', parentId: month.id, month: month.month, quarter: month.quarter, deadline: end, title: `Турник апта ${start.slice(8)}.${start.slice(5, 7)}–${end.slice(8)}.${end.slice(5, 7)}`, description: 'Әр жаттығу: қыздыру; тартылу; қажет болса резинкамен қосымша; арқа мен ұстау күші; нәтижені тіркеу. Ауырсынса тоқта.' });
  // сейсенбі және жұма
  [1, 4].forEach((i) => store.put('task', store.newId('task'), { ...DEFAULTS.task, title: 'Турник жаттығуы', due: addDays(start, i), goalId: id }));
  if (end === `${YEAR}-12-26`) store.put('task', store.newId('task'), { ...DEFAULTS.task, title: 'Қорытынды тест: 15 таза тартылу', due: `${YEAR}-12-31`, goalId: month.id });
}

export function removePlan() {
  const goals = store.list('goal'), gone = new Set(goals.filter((g) => g.plan === PLAN).map((g) => g.id));
  store.list('task').filter((t) => t.goalId && gone.has(t.goalId)).forEach((t) => store.remove(t.id));
  goals.filter((g) => !gone.has(g.id) && g.parentId && gone.has(g.parentId)).forEach((g) => store.patch('goal', g.id, { parentId: null }));
  goals.filter((g) => g.plan === OWN).forEach((g) => store.patch('goal', g.id, { plan: '' }));
  gone.forEach((id) => store.remove(id));
}
