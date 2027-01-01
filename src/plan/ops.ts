import { useState } from 'react';
import * as store from '../lib/store';
import { DEFAULTS, type SItem } from '../lib/types';
import { inPlace, shown, yearsOf, YEARS, type Patch, type S } from './model';

export const all = () => store.list('sitem') as S[];
export function apply(patches: Patch[]) {
  store.putMany('sitem', patches.flatMap(([id, p]) => { const x = store.get<'sitem'>(id); return x ? [[id, { ...x, ...p }] as [string, SItem]] : []; }));
}
export function add(p: Partial<SItem>) {
  const id = store.newId('sitem');
  store.put('sitem', id, { ...DEFAULTS.sitem, ...p, order: Math.max(0, ...all().map((x) => x.order)) + 1 });
  return id;
}
export const removeAll = (ids: string[]) => ids.forEach((id) => store.remove(id));
const strat = () => store.get<'strat'>('strat:main') ?? DEFAULTS.strat;
export const rename = (key: string, v: string) => store.patch('strat', 'strat:main', { names: { ...strat().names, [key]: v } });
export const unhide = (p: string) => store.patch('strat', 'strat:main', { hide: (strat().hide ?? []).filter((x) => x !== p) });
// жылдың мерзімі: көрші жылдардың арасына сыймаса, сақталмайды
export function setEnd(start: string, i: number, v: string) {
  const ends = strat().ends, next = YEARS.map((_, k) => (k === i ? v : ends[k] ?? '')), ok = yearsOf(start, next)[i].to === v;
  if (ok) store.patch('strat', 'strat:main', { ends: next });
  return ok;
}
// тармақты жою. Басқа жерде де тұрған карточка ешқашан өшпейді, тек осы жерден алынады
export function removePlace(p: string, withCards: boolean): () => void {
  const cards = shown(all()).filter((x) => inPlace(x, p)), gone = withCards ? cards.filter((x) => x.places.length < 2).map((x) => x.id) : [];
  const moved = cards.filter((x) => !gone.includes(x.id)), before = moved.map((x): Patch => [x.id, { places: x.places, dx: x.dx, dy: x.dy }]);
  apply(moved.map((x) => [x.id, { places: x.places.filter((y) => y !== p), dx: 0, dy: 0 }])); removeAll(gone);
  if (p !== 'none') store.patch('strat', 'strat:main', { hide: [...new Set([...(strat().hide ?? []), p])] });
  return () => { restoreAll(gone); apply(before); unhide(p); };
}
export const restoreAll = (ids: string[]) => ids.forEach((id) => store.restore(id));

// Доска мен картаның тоқтаған жері: бет ауысса да, қайта ашылса да сақталады (тек осы терезеде)
export interface Ui { open: string[]; view: { x: number; y: number; k: number } | null; focus: string; scroll: number; cols: string[]; group: string; shut: boolean }
const KEY = 'tos:plan', START: Ui = { open: [], view: null, focus: '', scroll: 0, cols: ['y1'], group: 'place', shut: false };
let ui: Ui = START;
try { ui = { ...START, ...JSON.parse(sessionStorage.getItem(KEY) || '{}') }; } catch { /* жеке режим */ }
export const getUi = () => ui;
export function setUi(p: Partial<Ui>) { ui = { ...ui, ...p }; try { sessionStorage.setItem(KEY, JSON.stringify(ui)); } catch { /* жеке режим */ } }
export function useUi<K extends keyof Ui>(k: K): [Ui[K], (v: Ui[K]) => void] { const [v, set] = useState(ui[k]); return [v, (n) => { setUi({ [k]: n } as Partial<Ui>); set(n); }]; }
