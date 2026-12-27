// «Жеке Конституция»: түрлер, іздеу және «Не істеуім керек?».
// Жүйе ештеңе ойдан шығармайды: тек сақталған материалдарды табады.
import type { Algorithm, Material } from './types';

export const TYPES: [string, string, string, string, string][] = [
  // id, қаз (біреуі), рус, қаз (көпше), рус
  ['law', 'Өмірлік заң', 'Жизненный закон', 'Өмірлік заңдар', 'Жизненные законы'],
  ['rule', 'Ереже', 'Правило', 'Ережелер', 'Правила'],
  ['algorithm', 'Алгоритм', 'Алгоритм', 'Алгоритмдер', 'Алгоритмы'],
  ['insight', 'Инсайт пен сабақ', 'Инсайт и урок', 'Инсайттар мен сабақтар', 'Инсайты и уроки'],
  ['ifthen', 'Егер… онда…', 'Если… то…', 'Егер… онда…', 'Если… то…'],
];
// id, қаз, рус, іздеуге көмектесетін сөз түбірлері
export const SPHERES: [string, string, string, string][] = [
  ['health', 'Денсаулық', 'Здоровье', ''], ['money', 'Қаржы', 'Финансы', 'деньги ақша'], ['work', 'Жұмыс пен мансап', 'Работа и карьера', ''],
  ['growth', 'Өзін-өзі дамыту', 'Саморазвитие', ''], ['discipline', 'Тәртіп', 'Дисциплина', ''], ['people', 'Қарым-қатынас пен адамдар', 'Отношения и люди', ''],
  ['family', 'Отбасы', 'Семья', ''], ['emotions', 'Эмоция мен психология', 'Эмоции и психология', ''], ['time', 'Уақытты басқару', 'Управление временем', ''],
  ['habits', 'Әдеттер', 'Привычки', ''], ['rest', 'Демалыс', 'Отдых', ''], ['other', 'Басқа', 'Другое', ''],
];
export const STATUSES: [string, string, string][] = [
  ['active', 'Белсенді', 'Активный'], ['review', 'Қайта қарау керек', 'Требует пересмотра'], ['changed', 'Өзгертілген', 'Изменён'],
  ['archived', 'Архивте', 'Архивный'], ['cancelled', 'Күші жойылған', 'Отменён'],
];
// «Доска контроля» бөлімдері
export const ZONES: [string, string, string][] = [
  ['system', 'I. Жүйе', 'I. Система'], ['people', 'II. Орта. Адамдар', 'II. Окружение. Люди'], ['health', 'III. Денсаулық', 'III. Здоровье'],
  ['license', 'IV. Права туралы', 'IV. Про права'], ['money', 'V. Қаржы', 'V. Финансы'],
];
export const isLive = (m: { status: string }) => m.status !== 'archived' && m.status !== 'cancelled';
export type Doc = Material & { id: string; external?: boolean };

export const fromAlgorithm = (a: Algorithm & { id: string }, blank: Material): Doc => ({
  ...blank, id: a.id, external: true, type: 'algorithm', title: a.title, problem: a.fields.problem ?? '', when: a.fields.when ?? '',
  actions: a.fields.do ?? '', steps: (a.fields.steps ?? '').split('\n').filter((s) => s.trim()), forbidden: a.fields.dont ?? '',
  result: a.fields.result ?? '', tags: a.category ? [a.category] : [], createdAt: a.date,
});

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
const words = (s: string) => norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const STOP = new Set(words('и в во на не но а я мне меня мой моя мои что как когда после до из за по к с у о об от для то это так же бы был была было очень много мало хочется хочу стал стала при если уже еще все всё чтобы надо нужно делать есть быть пришел пришла потратил потратила слишком домой мен маған менің және де да та те бір бұл сол осы үшін кейін деп еді болды болып отыр келеді келді тым өте көп аз керек қалай не егер онда'));
// Бір жағдайды әртүрлі сөзбен атауға болады: бірі табылса, топтың бәрі ізделеді
const GROUPS = [
  'деньг денег денеж ақша финанс трат расход потрат шығын жұмсад покупк',
  'устал уставш усталост шарша утомл энерг восстанов',
  'злост злой злюсь гнев раздраж ашу ашулан',
  'переед переел объед голод еда еду еды кушать тамақ қарын питани жеу жедім',
  'телефон смартфон соцсет инстаграм тикток ютуб',
  'сон сплю поспать недосып ұйқы ұйықта',
  'лень ленюсь прокрастин откладыв жалқау кейінге',
  'тревог тревож стресс волнуюсь уайым мазасыз',
].map((g) => g.split(' '));
const PHRASES: [RegExp, string][] = [[/(много|хочется|хочу|сильно) (есть|кушать|поесть)|поесть|наел/, 'голод'], [/жегім келе|тойып/, 'тамақ']];

// орыс пернетақтасымен жазса да табылсын
const FOLD: Record<string, string> = { ә: 'а', ғ: 'г', қ: 'к', ң: 'н', ө: 'о', ұ: 'у', ү: 'у', һ: 'х', і: 'и' };
const fold = (s: string) => s.replace(/[әғқңөұүһі]/g, (c) => FOLD[c]);
// Қазақ пен орыс сөздерінің жалғауы әртүрлі: ортақ түбір бойынша салыстырамыз
function same(q: string, w: string) {
  if (w.startsWith(q)) return true;
  let n = 0; while (n < q.length && q[n] === w[n]) n++;
  return n >= Math.max(4, Math.min(q.length, w.length) - 3);
}
function variants(q: string) {
  const out = new Set([q]);
  for (const g of GROUPS) if (g.some((x) => (x.length < 4 ? q === x : q.startsWith(x) || (q.length >= 4 && x.startsWith(q))))) g.forEach((x) => out.add(x));
  return [...out];
}
const hit = (vs: string[], ws: string[]) => vs.map(fold).some((v) => ws.map(fold).some((w) => (v.length < 4 ? w === v : same(v, w))));

function parts(m: Doc) {
  const names = (list: string[], table: string[][]) => list.map((id) => table.find((x) => x[0] === id)?.slice(1).join(' ') ?? '').join(' ');
  return {
    // салмағы үлкен өрістер
    key: words([m.title, m.tags.join(' '), m.when, m.problem, names([m.category, ...m.spheres].filter(Boolean), SPHERES)].join(' ')),
    body: words([m.description, m.text, m.actions, m.forbidden, m.goal, m.result, m.conclusion, m.steps.join(' '), names([m.type], TYPES), names([m.status], STATUSES)].join(' ')),
  };
}
// Теріп жатқанда да табылуы үшін: сөздің кез келген бөлігі (бір әріп болса, басы) сәйкес келсе жеткілікті
const typed = (q: string, ws: string[]) => ws.map(fold).some((w) => (q.length > 1 ? w.includes(fold(q)) : w.startsWith(fold(q)))) || (q.length >= 4 && hit([q], ws));
// Іздеу: сұраудағы барлық сөз табылуы керек
export function search(query: string, docs: Doc[]) {
  const q = words(query);
  if (!q.length) return docs.map((doc) => ({ doc, score: 0 }));
  return docs.flatMap((doc) => {
    const p = parts(doc);
    let score = 0;
    for (const w of q) {
      const vs = variants(w);
      if (typed(w, p.key)) score += 6; else if (typed(w, p.body)) score += 3; else if (hit(vs, p.key)) score += 2; else if (hit(vs, p.body)) score += 1; else return [];
    }
    if (fold(norm(doc.title)).includes(fold(norm(query.trim())))) score += 20;
    return [{ doc, score }];
  }).sort((a, b) => b.score - a.score);
}
// «Не істеуім керек?»: кез келген мағыналы сөз сәйкес келсе ұсынылады. AI-іздеу кейін осы функцияны алмастырады.
export function suggest(situation: string, docs: Doc[]) {
  const phrase = norm(situation);
  const q = [...new Set([...words(situation).filter((w) => w.length > 2 && !STOP.has(w)), ...PHRASES.filter(([re]) => re.test(phrase)).map(([, w]) => w)])];
  return docs.filter(isLive).flatMap((doc) => {
    const p = parts(doc), matched: string[] = [];
    let score = 0;
    for (const w of q) {
      const vs = variants(w);
      const s = hit(vs, p.key) ? 3 : hit(vs, p.body) ? 1 : 0;
      if (s) { score += s; matched.push(w); }
    }
    if (!score) return [];
    return [{ doc, matched, score: score + (doc.type === 'algorithm' || doc.type === 'ifthen' ? 0.5 : doc.type === 'rule' ? 0.25 : 0) }];
  }).sort((a, b) => b.score - a.score);
}
