// Trello тақтасын қосымшаның өз бөлімдеріне көшіру. Trello бөліміндегі түпнұсқа орнында қалады.
// Қайта басқанда тек жетіспейтіні қосылады: қосымшада өзгертілген жазбаларға тиіспейді.
import { byPos, type TList, type TCard } from './model';
import { DEFAULTS, type DataMap, type Material, type Strategy } from '../lib/types';

type L = TList & { id: string };
type C = TCard & { id: string };
export type Write = { [K in 'strategy' | 'material' | 'zone']: { kind: K; id: string; data: DataMap[K] } }['strategy' | 'material' | 'zone'];
export type Get = (id: string) => { data: unknown; deleted: boolean } | undefined;
const key = (id: string) => `trello-${id.slice(id.indexOf(':') + 1)}`;

export const cardText = (c: TCard) => [
  c.desc,
  ...c.checklists.map((l) => [l.title, ...l.items.map((i) => `${i.done ? '☑' : '☐'} ${i.text}`)].join('\n')),
  c.comments.map((m) => `Пікір: ${m.text}`).join('\n'),
  c.attachments.map((a) => (a.url && a.url !== a.name ? `${a.name}: ${a.url}` : a.name)).join('\n'),
].filter(Boolean).join('\n\n');

// Әр тізім — Стратегияның бір бөлімі, әр карточка — бір тармақ (архивтегілер көшірілмейді)
export function toStrategy(lists: L[], cards: C[], get: Get): Write[] {
  return lists.filter((l) => !l.closed).sort(byPos).flatMap((l, n): Write[] => {
    const id = `strategy:${key(l.id)}`, old = get(id);
    if (old?.deleted) return [];
    const data = (old?.data as Strategy) ?? { title: l.title, items: [], order: n + 1 };
    const have = new Set(data.items.map((i) => i.id));
    const add = cards.filter((c) => c.listId === l.id && !c.closed && !have.has(key(c.id))).sort(byPos).map((c) => ({ id: key(c.id), label: c.title, text: cardText(c) }));
    return old && !add.length ? [] : [{ kind: 'strategy', id, data: { ...data, items: [...data.items, ...add] } }];
  });
}

const KNOWN: [RegExp, string][] = [[/систем|жүйе/i, 'system'], [/окружени|орта|люди|адамдар/i, 'people'], [/денсаул|здоров/i, 'health'], [/прав[ао]/i, 'license'], [/финанс|қаржы/i, 'money']];
const typeOf = (list: string, title: string) =>
  /^\W*(закон|заң)/i.test(title) ? 'law' : /алгоритм/i.test(title) ? 'algorithm' : /правил|ереже/i.test(`${list} ${title}`) ? 'rule' : 'insight';

export const REPLACED = 'all-';
// Әр тізім — «Доска контроля» бөлімі, әр карточка — материал
// all: тақта түгел, сол күйінде көшеді (архивсіз, әр тізім жеке бөлім)
export function toControlBoard(boardTitle: string, lists: L[], cards: C[], get: Get, all = false): Write[] {
  const out: Write[] = [], taken = new Set<string>();
  lists.slice().sort(byPos).forEach((l, n) => {
    // Доскаға тек ережелер мен алгоритмдер өтеді
    const mine = cards.filter((c) => c.listId === l.id && (all ? !c.closed && !l.closed : ['rule', 'algorithm'].includes(typeOf(l.title, c.title)))).sort(byPos);
    if (!mine.length) return;
    // бес негізгі бөлімнің әрқайсысына тек бір тізім сәйкес келеді
    let zone = all ? undefined : KNOWN.find(([re, z]) => !taken.has(z) && re.test(l.title))?.[1];
    if (zone) taken.add(zone);
    else {
      zone = `zone:${all ? REPLACED : ''}${key(l.id)}`;
      if (!get(zone) && !l.closed) out.push({ kind: 'zone', id: zone, data: { title: l.title, order: n + 1 } });
    }
    mine.forEach((c, i) => {
      const id = `material:${key(c.id)}`;
      if (get(id)) return;
      const data: Material = {
        ...DEFAULTS.material, title: c.title, type: typeOf(l.title, c.title), text: cardText(c), zone: zone!,
        description: `Trello: ${boardTitle} / ${l.title}`, tags: c.labels.map((x) => x.name).filter(Boolean),
        createdAt: c.createdAt.slice(0, 10), status: c.closed || l.closed ? 'archived' : 'active', order: n * 10000 + i,
      };
      out.push({ kind: 'material', id, data });
    });
  });
  return out;
}
