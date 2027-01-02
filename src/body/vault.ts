// Дене фотоларын құрылғының өзінде шифрлау. Сервер тек шифрды көреді: фотоның күні, жағы, суреті бәрі ішінде.
// Дерек кілті (AES-256) кездейсоқ; ол құпиясөзден шыққан кілтпен оралып, body:key жазбасында синхрондалады. Құпиясөз еш жерде сақталмайды.
import * as store from '../lib/store';
import type { BodyKey, Rec } from '../lib/types';
import { b64, raw } from '../lib/bytes';

export const KEY_ID = 'body:key', MIN_PASS = 10, ROUNDS = 600_000;
interface Mine { kid: string; key: CryptoKey }
let mine: Mine | null = null, loaded: Promise<void> | null = null;
const box = <T,>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => new Promise<T>((ok, no) => {
  const o = indexedDB.open('tasbolat-keys', 1); o.onupgradeneeded = () => o.result.createObjectStore('keys'); o.onerror = () => no(o.error);
  o.onsuccess = () => { const t = o.result.transaction('keys', mode), r = f(t.objectStore('keys')); t.oncomplete = () => { o.result.close(); ok(r.result); }; t.onerror = t.onabort = () => { o.result.close(); no(t.error); }; };
});
// кілт құрылғыдан шығарылмайтын (non-extractable) түрде сақталады
export const loadKey = () => (loaded ??= box<Mine | undefined>('readonly', (s) => s.get('photo')).then((x) => { mine = x?.key && x.kid ? x : null; }, () => {}));
async function keep(x: Mine | null) { mine = x; loaded = Promise.resolve(); await (x ? box('readwrite', (s) => s.put(x, 'photo')) : box('readwrite', (s) => s.delete('photo'))).catch(() => {}); }
export const forget = () => keep(null);

export const lock = (): BodyKey | undefined => { const k = store.get<'bodykey'>(KEY_ID); return k?.kid && k.wrapped ? k : undefined; };
export const ready = () => { const l = lock(); return !!l && !!mine && mine.kid === l.kid; };
const bytes = (s: string) => new TextEncoder().encode(s) as Uint8Array, random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
async function wrapper(pass: string, salt: Uint8Array, rounds: number, use: KeyUsage[]) {
  const base = await crypto.subtle.importKey('raw', bytes(pass.trim().normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, use);
}
const import_ = (k: Uint8Array) => crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt']);

// жаңа кілт: алғаш қосу не құпиясөзді ауыстыру. Барлық фото жаңа кілтпен қайта жіберіледі
export async function create(pass: string) {
  const key = random(32), salt = random(16), iv = random(12), kid = b64(random(9)).replace(/[+/=]/g, 'x');
  const wrapped = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bytes(kid) }, await wrapper(pass, salt, ROUNDS, ['encrypt']), key);
  const own = await import_(key); key.fill(0); await keep({ kid, key: own });
  store.put('bodykey', KEY_ID, { kid, salt: b64(salt), iv: b64(iv), wrapped: b64(wrapped), rounds: ROUNDS }); again();
}
export const again = () => store.writeRaw(store.allRecords().filter((r) => r.kind === 'bodyphoto' && r.data).map((r) => ({ ...r, dirty: true, updatedAt: Math.max(Date.now(), r.updatedAt + 1) })));
export async function unlock(pass: string): Promise<boolean> {
  const l = lock(); if (!l) return false;
  try { const k = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw(l.iv), additionalData: bytes(l.kid) }, await wrapper(pass, raw(l.salt), l.rounds, ['decrypt']), raw(l.wrapped))); await keep({ kid: l.kid, key: await import_(k) }); k.fill(0); return true; } catch { return false; }
}
// серверге кететін түрі. id шифрға байланған: бір фотоның шифрын екіншісінің орнына қою мүмкін емес
export async function seal(r: Rec) {
  if (!r.data) return r.data; if (!ready()) throw new Error('Фото кілті жоқ');
  const iv = random(12); return { enc: 1, kid: mine!.kid, iv: b64(iv), box: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bytes(r.id) }, mine!.key, bytes(JSON.stringify(r.data)))) };
}
export const sealed = (d: any) => !!d && typeof d === 'object' && d.enc === 1;
export const canOpen = (d: any) => !!mine && d.kid === mine.kid;
export async function openBox(id: string, d: any) { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw(d.iv), additionalData: bytes(id) }, mine!.key, raw(d.box)))); }

// Тамақ пен «Болашақтағы мен» фотолары: шифрлау қосулы болса, олар да шифрланып жіберіледі. Кілтсіз құрылғыда шифр күйінде тұрады, кілт келгенде ашылады
export const SECRET = ['bodyphoto', 'mealphoto', 'lifephoto', 'personphoto'], SOFT = SECRET.slice(1);
export const soft = (kind: string) => SOFT.includes(kind);
export const sealedHere = () => store.allRecords().filter((r) => soft(r.kind) && !r.deleted && sealed(r.data));
export async function openLocal() {
  if (!mine) return;
  for (const r of store.allRecords().filter((x) => soft(x.kind) && sealed(x.data) && canOpen(x.data))) {
    try { const data = await openBox(r.id, r.data); if (store.rawRecord(r.id)?.updatedAt === r.updatedAt) store.writeRaw([{ ...r, data }]); } catch { /* бөтен не бүлінген шифр: өзгеріссіз қалады */ }
  }
}

const ABC = 'abcdefghjkmnpqrstuvwxyz23456789';
export const suggest = () => { const out: string[] = []; while (out.length < 16) for (const n of random(32)) if (n < 248 && out.length < 16) out.push(ABC[n % 31]); return [0, 4, 8, 12].map((i) => out.slice(i, i + 4).join('')).join('-'); };
