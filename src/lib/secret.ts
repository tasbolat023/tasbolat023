// Жасырын әдеттер: экранды біреуге көрсеткенде аттары ешбір тізімде көрінбейді. Дерек өшпейді, күйі осы құрылғыда ғана сақталады.
import { useSyncExternalStore } from 'react';
import type { Quit, Rec } from './types';

const WORDS = /порн|porn|мастурб|masturb|онани|дроч|рукоблуд|эрот|(^|[^а-яёa-z])(секс|sex|nofap|18\+)/i;
export const isSecret = (x: { title: string; icon?: string; secret?: string }) => x.secret === 'yes' || (x.secret !== 'no' && (x.icon === '🔞' || WORDS.test(x.title)));
// зерттеу өз атымен не байланған әдетімен танылады
export const secretStudy = (s: { title: string; fields: Record<string, string> }, quits: (Pick<Quit, 'title' | 'icon' | 'secret'> & { id: string })[]) => {
  const q = quits.find((x) => 'quit:' + x.id === s.fields.source);
  return q ? isSecret(q) : isSecret({ title: s.title });
};
// себет пен ескі нұсқалар: кез келген жазбаның мәтінінен
export const secretRec = (r: Rec) => { const d = (r.data ?? {}) as Record<string, any>; return isSecret({ title: [d.title, d.text, d.old, d.fresh].filter((x) => typeof x === 'string').join(' '), icon: d.icon, secret: typeof d.secret === 'string' ? d.secret : '' }); };

const KEY = 'tos:hide';
let on = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
const subs = new Set<() => void>();
export const setHide = (v: boolean) => { on = v; try { v ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch {} subs.forEach((f) => f()); };
export const useHide = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => on);
