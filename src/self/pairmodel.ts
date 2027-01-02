// «Жаңа мен» қасиеттерінің есебі
import * as store from '../lib/store';
import { addDays } from '../lib/dates';
import { DEFAULTS } from '../lib/types';

type Marks = Record<string, string>;
export function pairStats(marks: Marks, from: string, to: string) {
  const l = Object.entries(marks).filter(([d, v]) => d >= from && d <= to && v).map(([, v]) => v);
  return { all: l.length, fresh: l.filter((v) => v === 'new').length };
}
// соңғы 21 күнде кемі 14 күн белгіленіп, оның 80 пайызы жаңаша болса
export const strong = (marks: Marks, today: string) => { const s = pairStats(marks, addDays(today, -20), today); return s.all >= 14 && s.fresh >= s.all * 0.8; };
// v22.3-ке дейін басталған «бір өзгеріс» қасиетке айналады, белгілері сақталады. Өшірілгені қайта шықпайды
export function movePairs() {
  for (const r of store.list('nprog')) {
    const f = r.fields, id = 'npair:' + r.id.replace(/^nprog:/, '');
    if (r.end || !f.one || !f.one_new || store.rawRecord(id)) continue;
    const marks: Marks = {};
    for (const c of store.list('ncheck')) if (c.run === r.id && c.date >= (f.one_from || r.start) && ['yes', 'no', 'part'].includes(c.was)) marks[c.date] = c.was === 'yes' ? 'new' : 'old';
    store.put('npair', id, { ...DEFAULTS.npair, title: f.one, fresh: f.one_new, start: f.one_from || r.start, marks });
  }
}
