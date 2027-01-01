import { useMemo, useState } from 'react';
import * as store from '../lib/store';
import { DEFAULTS, type BodySet } from '../lib/types';
import { SAFE, shrink } from '../lib/photo';
import { aim, bodyId, weights, type B, type P } from './model';

export const SET = 'body:set';
export const THUMB = /^data:image\/jpeg;base64,/;
export const useBody = () => store.useList('body') as B[];
export const usePhotos = () => { const l = store.useList('bodyphoto') as P[]; return useMemo(() => l.filter((p) => SAFE.test(p.data.slice(0, 60)) || THUMB.test(p.data)), [l]); };
export const useSet = (): BodySet => store.useRec<'bodyset'>(SET) ?? DEFAULTS.bodyset;
export const saveSet = (p: Partial<BodySet>) => store.put('bodyset', SET, { ...DEFAULTS.bodyset, ...store.get<'bodyset'>(SET), ...p });
export const saveFit = (photo: string, v: string) => saveSet({ fields: { ...(store.get<'bodyset'>(SET)?.fields ?? {}), ['fit:' + photo]: v } });
// байланған мақсат болса, мәні соның өзінен оқылады: екі жерде екі түрлі сан болмайды
export function useAim(all: B[]) {
  const s = useSet(), goal = store.useRec<'goal'>(s.goalId), l = weights(all), first = l[0]?.weight ?? 0, now = l[l.length - 1]?.weight ?? 0, target = goal?.target || s.target, start = s.start || first;
  return { set: s, goal, target, start, first, now, aim: aim(start, now, target) };
}
// соңғы салмақ байланған мақсаттың «қазіргі мәніне» өтеді
export function syncGoal() { const id = store.get<'bodyset'>(SET)?.goalId, g = id ? store.get<'goal'>(id) : undefined, l = weights(store.list('body') as B[]), now = l[l.length - 1]?.weight; if (g && now && g.current !== now) store.patch('goal', id!, { current: now }); }

export interface Pic { id?: string; side: string; data: string; thumb: string }
export const readPic = async (f: File, side: string): Promise<Pic> => { const data = await shrink(f, 1080, 0.76); return { side, data, thumb: await shrink(f, 260, 0.7) }; };
export function saveEntry(was: string, date: string, weight: number, note: string, pics: Pic[]) {
  const old = was ? (store.list('bodyphoto') as P[]).filter((p) => p.date === was) : [];
  if (was && was !== date) store.remove(bodyId(was));
  store.put('body', bodyId(date), { date, weight, note: note.trim() });
  for (const p of old) if (!pics.some((x) => x.id === p.id)) store.remove(p.id);
  pics.forEach((p, i) => { const o = old.find((x) => x.id === p.id); if (!o) store.put('bodyphoto', store.newId('bodyphoto'), { date, side: p.side, data: p.data, thumb: p.thumb, created: Date.now() + i }); else if (o.date !== date || o.side !== p.side) { const { id, ...d } = o; store.put('bodyphoto', id, { ...d, date, side: p.side }); } });
  syncGoal();
}
export function dropEntry(date: string) { (store.list('bodyphoto') as P[]).filter((p) => p.date === date).forEach((p) => store.remove(p.id)); store.remove(bodyId(date)); syncGoal(); }

const KEY = 'tos:body-hide';
export function useHide(): [boolean, () => void] { const [h, set] = useState(() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } }); return [h, () => { try { localStorage.setItem(KEY, h ? '' : '1'); } catch { /* жеке режим */ } set(!h); }]; }
