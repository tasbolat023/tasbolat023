// Бірыңғай дерекқор: жадта Map, дискіде IndexedDB. Барлық бөлім осыдан оқиды.
import { useMemo, useSyncExternalStore } from 'react';
import { DEFAULTS, normalize, type DataMap, type Kind, type Rec } from './types';
import { keepVersions } from './versions';
import { todayKZ } from './dates';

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
  writes++; map.clear();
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
let writes = 0;
export const writeCount = () => writes;
function write(recs: Rec[]) {
  if (recs.length) writes++;
  recs.forEach((r) => map.set(r.id, r));
  persist(recs); emit();
}
// өзгеріс сервердегі қай нұсқадан басталғаны: екі құрылғының өзгерісін өріс-өріс біріктіруге керек
const baseOf = (id: string) => { const r = map.get(id); return !r || r.kind === 'bodyphoto' || r.kind === 'mealphoto' || r.kind === 'lifephoto' || r.kind === 'personphoto' || r.kind === 'bookphoto' || r.kind === 'wfile' ? {} : r.dirty ? (r.base ? { base: r.base } : {}) : r.data ? { base: r.data } : {}; };
const stamp = (id: string) => Math.max(Date.now(), (map.get(id)?.updatedAt ?? 0) + 1);

export const newId = (kind: Kind) => `${kind}:${crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)}`;
export function get<K extends Kind>(id: string): DataMap[K] | undefined {
  const r = map.get(id); return r && !r.deleted ? (r.data as DataMap[K]) : undefined;
}
export function put<K extends Kind>(kind: K, id: string, data: DataMap[K]) {
  const old = map.get(id);
  if (old?.deleted && old.data) keepVersions([old]); // себеттегі нұсқа жоғалмасын
  // іс белгіленген күнін сақтаймыз: «Орындалды» бөлімі соған қарайды
  if (kind === 'task' && old?.data) {
    const was = old.data as DataMap['task'], next = data as DataMap['task'];
    data = { ...next, doneAt: next.done ? (was.done ? was.doneAt ?? '' : todayKZ()) : '' } as DataMap[K];
  }
  write([{ id, kind, data, deleted: false, updatedAt: stamp(id), dirty: true, ...baseOf(id) }]);
  writeListeners.forEach((l) => l());
}
// көп жазбаны бір рет жазады (импорт)
export function putMany<K extends Kind>(kind: K, rows: [string, DataMap[K]][]) {
  if (!rows.length) return;
  write(rows.map(([id, data]) => ({ id, kind, data, deleted: false, updatedAt: stamp(id), dirty: true, ...baseOf(id) })));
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
  // зерттеумен бірге (бір мезетте) өшірілген жазбалары да қайтады
  const day = (r.data as { date?: string }).date;
  const kids = !['hstudy', 'body', 'book', 'bookcard'].includes(r.kind) ? [] : [...map.values()].filter((x) => x.deleted && x.data && (r.kind === 'book' ? x.kind.startsWith('book') && (x.data as { book?: string }).book === id : r.kind === 'bookcard' ? x.kind === 'bookthink' && (x.data as { card?: string }).card === id : r.kind === 'body' ? x.kind === 'bodyphoto' && (x.data as { date?: string }).date === day : (x.data as { studyId?: string }).studyId === id) && Math.abs(x.updatedAt - r.updatedAt) < 5000);
  write([r, ...kids].map((x) => ({ ...x, deleted: false, updatedAt: stamp(x.id), dirty: true })));
  writeListeners.forEach((l) => l());
}
export const allRecords = () => [...map.values()];

// Күндік авто-көшірмелер (осы құрылғыда)
export interface Snapshot { name: string; json: string; count: number; sha?: string; at?: number }
export const sha256 = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, '0')).join('');
const request = <T,>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) => new Promise<T>((ok, fail) => {
  const tx = db!.transaction(SNAP, mode), r = run(tx.objectStore(SNAP));
  tx.oncomplete = () => ok(r.result); tx.onabort = tx.onerror = () => fail(tx.error);
});
export type SnapshotInfo = Omit<Snapshot, 'json'>;
// көшірмелер бір-бірлеп оқылады: бәрінің мазмұны жадта қатар тұрмайды
export const snapshotList = () => new Promise<SnapshotInfo[]>((ok, fail) => {
  if (!db) return ok([]);
  const out: SnapshotInfo[] = [], r = db.transaction(SNAP).objectStore(SNAP).openCursor();
  r.onerror = () => fail(r.error);
  r.onsuccess = () => {
    const c = r.result;
    if (!c) return ok(out.sort((a, b) => b.name.localeCompare(a.name)));
    const { json: _json, ...info } = c.value as Snapshot;
    out.push(info); c.continue();
  };
});
export const getSnapshot = async (name: string) => (db ? ((await request('readonly', (s) => s.get(name))) as Snapshot | undefined) : undefined);
// күндік 30, апталық 8, айлық 12 көшірме қалады; «соңғы көшірме» ешқашан өшпейді
// жаңарту не импорт алдындағы көшірмелер күндіктің орнын алмайды: оларға бөлек 10 орын
const KEEP: [RegExp, number][] = [[/^\d{4}-\d\d-\d\d$/, 30], [/^\d{4}-\d\d-\d\d ./, 10], [/^архив апта /, 8], [/^архив ай /, 12]];
export async function saveSnapshot(snap: Snapshot, overwrite = false) {
  if (!db) return;
  const names = (await request('readonly', (s) => s.getAllKeys())) as string[];
  if (!overwrite && names.includes(snap.name)) return;
  const full = { ...snap, sha: await sha256(snap.json), at: Date.now() };
  await request('readwrite', (s) => s.put(full));
  const all = [...new Set([...names, snap.name])].sort().reverse();
  for (const [kind, count] of KEEP) for (const old of all.filter((n) => kind.test(n)).slice(count)) if (old !== snap.name) await request('readwrite', (s) => s.delete(old));
}
export const rawRecord = (id: string) => map.get(id);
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
export function list<K extends Kind>(kind: K): (DataMap[K] & { id: string })[] {
  return [...map.values()].filter((r) => r.kind === kind && !r.deleted).map((r) => ({ ...(r.data as DataMap[K]), id: r.id }));
}
