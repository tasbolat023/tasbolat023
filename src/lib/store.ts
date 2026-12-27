// Бірыңғай дерекқор: жадта Map, дискіде IndexedDB. Барлық бөлім осыдан оқиды.
import { useMemo, useSyncExternalStore } from 'react';
import { DEFAULTS, normalize, type DataMap, type Kind, type Rec } from './types';
import { keepVersions } from './versions';

const DB = 'tasbolat-os', TABLE = 'records', SNAP = 'snapshots';
let db: IDBDatabase | null = null;
const map = new Map<string, Rec>();
let version = 0;
let lastError = '';
const listeners = new Set<() => void>();
const writeListeners = new Set<() => void>();
// Бет жабылып бара жатқанда IndexedDB үлгермеуі мүмкін. Сондықтан әр өзгеріс алдымен
// localStorage журналына (синхронды) жазылып, дискіге түскен соң өшіріледі.
const J = 'tos:j:';
const journal = (r: Rec) => { try { localStorage.setItem(J + r.id, JSON.stringify(r)); } catch {} };
const unjournal = (r: Rec) => { try { if (JSON.parse(localStorage.getItem(J + r.id) || '{}').updatedAt <= r.updatedAt) localStorage.removeItem(J + r.id); } catch {} };
const journalKeys = () => Object.keys(localStorage).filter((k) => k.startsWith(J));
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(DB) : null;

const emit = () => { version++; listeners.forEach((l) => l()); };
export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const onLocalWrite = (l: () => void) => { writeListeners.add(l); return () => { writeListeners.delete(l); }; };
export const storageError = () => lastError;

export async function initStore() {
  db = await new Promise<IDBDatabase>((ok, fail) => {
    const req = indexedDB.open(DB, 2);
    // Жаңарту тек жоқ қоймаларды қосады: бар дерек ешқашан өшірілмейді
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(TABLE)) d.createObjectStore(TABLE, { keyPath: 'id' });
      if (!d.objectStoreNames.contains(SNAP)) d.createObjectStore(SNAP, { keyPath: 'name' });
    };
    req.onsuccess = () => { req.result.onversionchange = () => { req.result.close(); location.reload(); }; ok(req.result); };
    req.onerror = () => fail(req.error);
  });
  await reload();
  const left: Rec[] = [];
  for (const k of journalKeys()) {
    try { const r = normalize(JSON.parse(localStorage.getItem(k)!)); if (r && (map.get(r.id)?.updatedAt ?? -1) <= r.updatedAt) { left.push(r); continue; } } catch {}
    localStorage.removeItem(k);
  }
  if (left.length) write(left);
  navigator.storage?.persist?.().catch(() => {});
  channel?.addEventListener('message', () => { void reload(); });
}
async function reload() {
  if (!db) return;
  const rows = await new Promise<any[]>((ok, fail) => {
    const r = db!.transaction(TABLE).objectStore(TABLE).getAll();
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
  });
  map.clear();
  for (const row of rows) { const rec = normalize(row); if (rec) map.set(rec.id, rec); }
  emit();
}
function persist(recs: Rec[], clear = false) {
  if (!db) { lastError = 'Дерекқор ашылмады: өзгерістер сақталмайды.'; return; }
  try {
    const tx = db.transaction(TABLE, 'readwrite');
    const s = tx.objectStore(TABLE);
    if (clear) s.clear();
    recs.forEach((r) => { journal(r); s.put(r); });
    tx.oncomplete = () => { recs.forEach(unjournal); lastError = ''; channel?.postMessage(1); };
    tx.onabort = tx.onerror = () => { lastError = 'Сақтау қатесі: жад толған болуы мүмкін. JSON көшірме жасаңыз.'; emit(); };
  } catch { lastError = 'Сақтау қатесі. Бетті жаңартып көріңіз.'; }
}
function write(recs: Rec[]) {
  recs.forEach((r) => map.set(r.id, r));
  persist(recs); emit();
}
const stamp = (id: string) => Math.max(Date.now(), (map.get(id)?.updatedAt ?? 0) + 1);

export const newId = (kind: Kind) => `${kind}:${crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)}`;
export function get<K extends Kind>(id: string): DataMap[K] | undefined {
  const r = map.get(id); return r && !r.deleted ? (r.data as DataMap[K]) : undefined;
}
export function put<K extends Kind>(kind: K, id: string, data: DataMap[K]) {
  const old = map.get(id);
  if (old?.deleted && old.data) keepVersions([old]); // себеттегі нұсқа жоғалмасын
  write([{ id, kind, data, deleted: false, updatedAt: stamp(id), dirty: true }]);
  writeListeners.forEach((l) => l());
}
export function patch<K extends Kind>(kind: K, id: string, part: Partial<DataMap[K]>) {
  put(kind, id, { ...(get<K>(id) ?? DEFAULTS[kind]), ...part } as DataMap[K]);
}
export function remove(id: string) {
  const r = map.get(id);
  if (!r || r.deleted) return;
  write([{ ...r, deleted: true, updatedAt: stamp(id), dirty: true }]);
  writeListeners.forEach((l) => l());
}
export function restore(id: string) {
  const r = map.get(id);
  if (!r?.deleted || !r.data) return;
  write([{ ...r, deleted: false, updatedAt: stamp(id), dirty: true }]);
  writeListeners.forEach((l) => l());
}
export const allRecords = () => [...map.values()];

// Күндік авто-көшірмелер (осы құрылғыда)
export interface Snapshot { name: string; json: string; count: number }
const request = <T,>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) => new Promise<T>((ok, fail) => {
  const tx = db!.transaction(SNAP, mode), r = run(tx.objectStore(SNAP));
  tx.oncomplete = () => ok(r.result); tx.onabort = tx.onerror = () => fail(tx.error);
});
export const snapshots = async () => (db ? ((await request('readonly', (s) => s.getAll())) as Snapshot[]).sort((a, b) => b.name.localeCompare(a.name)) : []);
export async function saveSnapshot(snap: Snapshot, overwrite = false) {
  if (!db) return;
  const all = await snapshots();
  if (!overwrite && all.some((s) => s.name === snap.name)) return;
  await request('readwrite', (s) => s.put(snap));
  for (const old of all.filter((s) => s.name !== snap.name).slice(13)) await request('readwrite', (s) => s.delete(old.name));
}
export const rawRecord = (id: string) => map.get(id);
// бірнеше жазбаны бір транзакциямен қосу және себетке жіберу
export function replaceMany(removeIds: string[], puts: { kind: Kind; id: string; data: unknown }[]) {
  const incoming = new Set(puts.map((p) => p.id));
  const gone = removeIds.filter((id) => !incoming.has(id)).flatMap((id) => { const r = map.get(id); return r && !r.deleted ? [{ ...r, deleted: true, updatedAt: stamp(id), dirty: true }] : []; });
  keepVersions(puts.flatMap((p) => { const r = map.get(p.id); return r?.data ? [r] : []; })); // ауыстырылатын нұсқалар сақталады
  write([...gone, ...puts.map((p) => ({ ...p, data: p.data as Rec['data'], deleted: false, updatedAt: stamp(p.id), dirty: true }))]);
  writeListeners.forEach((l) => l());
}
// синхрондау мен импорт үшін: уақыт белгісін өзгертпей жазу
export function writeRaw(recs: Rec[]) { if (recs.length) write(recs); }
export function wipeLocal() { journalKeys().forEach((k) => localStorage.removeItem(k)); map.clear(); persist([], true); emit(); }

export const useVersion = () => useSyncExternalStore(subscribe, () => version);
export function useList<K extends Kind>(kind: K) {
  const v = useVersion();
  return useMemo(() => {
    const out: (DataMap[K] & { id: string })[] = [];
    for (const r of map.values()) if (r.kind === kind && !r.deleted) out.push({ ...(r.data as DataMap[K]), id: r.id });
    return out;
  }, [v, kind]);
}
export function useRec<K extends Kind>(id: string) { useVersion(); return get<K>(id); }
