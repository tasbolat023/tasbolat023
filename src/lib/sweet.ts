// «Кола Зеро» әдеті → «Сладкая вода». Бұрынғы жазбаларда сусын түрі Cola Zero болып қалады. Бір-ақ рет: sweet белгісі қойылған соң қайталанбайды.
import * as store from './store';

export const SWEET = 'Сладкая вода';
const ZERO = /(кол+а|cola|coke).*(зеро|zero)|(зеро|zero).*(кол+а|cola|coke)/i;
export const isZero = (title: string) => ZERO.test(title);
export function renameZero() {
  for (const q of store.list('quit')) {
    if (q.sweet || !isZero(q.title)) continue;
    for (const s of store.list('qslip')) if (s.quitId === q.id && !s.drink) store.patch('qslip', s.id, { drink: 'Cola Zero' });
    for (const s of store.list('hstudy')) if (s.fields.source === 'quit:' + q.id && s.title === q.title) store.patch('hstudy', s.id, { title: SWEET });
    store.patch('quit', q.id, { title: SWEET, sweet: true });
  }
}
// Ішкен сусын түрлері: алдымен жиі белгіленгені
export const DRINKS = ['Cola Zero', 'Coca-Cola', 'Pepsi', 'Fanta', 'Sprite', 'Шырын (сок)', 'Лимонад', 'Мұздай шай', 'Энергетик'];
const SODA = /сладк.* вод|тәтті су|газир|газдалған|лимонад|кол+а|cola|пепси|pepsi|фанта|fanta|спрайт|sprite|шырын|(^| )сок/i;
export const isSweet = (q: { title: string; sweet?: boolean }) => !!q.sweet || SODA.test(q.title);
export function drinkChoices(used: string[], sweet: boolean) {
  const n = new Map<string, number>();
  for (const d of used) if (d) n.set(d, (n.get(d) ?? 0) + 1);
  const mine = [...n].sort((a, b) => b[1] - a[1]).map(([d]) => d), have = new Set(mine.map((d) => d.toLowerCase()));
  return [...mine, ...(sweet ? DRINKS.filter((d) => !have.has(d.toLowerCase())) : [])];
}
