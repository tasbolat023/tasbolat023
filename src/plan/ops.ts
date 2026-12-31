import { useState } from 'react';
import * as store from '../lib/store';
import { DEFAULTS, type SItem } from '../lib/types';
import type { Patch, S } from './model';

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
export const restoreAll = (ids: string[]) => ids.forEach((id) => store.restore(id));

// Доска мен картаның тоқтаған жері: бет ауысса да, қайта ашылса да сақталады (тек осы терезеде)
export interface Ui { open: string[]; view: { x: number; y: number; k: number } | null; focus: string; scroll: number; cols: string[]; group: string; shut: boolean }
const KEY = 'tos:plan', START: Ui = { open: [], view: null, focus: '', scroll: 0, cols: ['y1'], group: 'place', shut: false };
let ui: Ui = START;
try { ui = { ...START, ...JSON.parse(sessionStorage.getItem(KEY) || '{}') }; } catch { /* жеке режим */ }
export const getUi = () => ui;
export function setUi(p: Partial<Ui>) { ui = { ...ui, ...p }; try { sessionStorage.setItem(KEY, JSON.stringify(ui)); } catch { /* жеке режим */ } }
export function useUi<K extends keyof Ui>(k: K): [Ui[K], (v: Ui[K]) => void] { const [v, set] = useState(ui[k]); return [v, (n) => { setUi({ [k]: n } as Partial<Ui>); set(n); }]; }
