// Импортталған бастапқы файлдар бөлек дерекқорда сақталады (негізгі базаға тиіспейді)
export interface Source { key: string; title: string; at: string; json: string }
const open = () => new Promise<IDBDatabase>((ok, fail) => {
  const r = indexedDB.open('tasbolat-trello-src', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'key' });
  r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
});
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  return new Promise<T>((ok, fail) => {
    const tx = db.transaction('files', mode), r = f(tx.objectStore('files'));
    tx.oncomplete = () => { db.close(); ok(r.result); };
    tx.onabort = tx.onerror = () => { db.close(); fail(tx.error); };
  });
}
export const saveSource = (s: Source) => run('readwrite', (st) => st.put(s));
export const sources = async () => ((await run('readonly', (s) => s.getAll())) as Source[]).sort((a, b) => b.at.localeCompare(a.at));
