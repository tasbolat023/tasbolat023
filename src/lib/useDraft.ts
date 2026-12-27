import { useCallback, useEffect, useRef, useState } from 'react';
import * as store from './store';
import { DEFAULTS, type DataMap, type Kind } from './types';

// Теріп жатқанда 400 мс сайын және бет жабылғанда/жасырылғанда автоматты сақтайды.
// Бос жазба жасалмайды; бәрі тазартылса, жазба өшеді.
export function useDraft<K extends Kind>(kind: K, id: string, init: Partial<DataMap[K]>, isEmpty: (d: DataMap[K]) => boolean) {
  store.useVersion();
  const stored = store.get<K>(id);
  const [local, setLocal] = useState<DataMap[K] | null>(null);
  const [saved, setSaved] = useState(false);
  const pending = useRef<DataMap[K] | null>(null);
  const timer = useRef(0);
  const value = local ?? stored ?? ({ ...DEFAULTS[kind], ...init } as DataMap[K]);
  const latest = useRef(value); latest.current = value;

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const d = pending.current;
    if (!d) return;
    pending.current = null;
    if (isEmpty(d)) store.remove(id); else store.put(kind, id, d);
    setLocal(null); setSaved(true);
  }, [id, kind]);
  const update = useCallback((part: Partial<DataMap[K]> | ((d: DataMap[K]) => Partial<DataMap[K]>)) => {
    const next = { ...latest.current, ...(typeof part === 'function' ? part(latest.current) : part) } as DataMap[K];
    latest.current = next; pending.current = next; setLocal(next); setSaved(false);
    clearTimeout(timer.current); timer.current = window.setTimeout(flush, 400);
  }, [flush]);
  const discard = useCallback(() => { clearTimeout(timer.current); pending.current = null; setLocal(null); store.remove(id); }, [id]);

  useEffect(() => {
    const hide = () => flush();
    window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', hide);
    return () => { window.removeEventListener('pagehide', hide); document.removeEventListener('visibilitychange', hide); flush(); };
  }, [flush]);
  return { value, update, flush, discard, exists: !!stored, saved };
}
