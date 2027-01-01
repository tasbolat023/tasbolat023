// Автоматты көшірме, бүтіндікті тексеру, шифрланған файл
import * as store from './store';
import { BULK, pack, parseBackup, photoName, snapJSON } from './backup';
import type { Rec } from './types';
import { todayKZ, addDays, weekday } from './dates';
import { log } from './log';
import { b64, raw } from './bytes';

export const EVERY = 5 * 60_000;
const KEY = 'tos:backup';
export interface Status { at: number; size: number; hash: string; error: string; checked: number; ok: number; bad: string[]; downloaded: number; photos: Record<string, string> }
const EMPTY: Status = { at: 0, size: 0, hash: '', error: '', checked: 0, ok: 0, bad: [], downloaded: 0, photos: {} };
export const status = (): Status => { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return EMPTY; } };
export const setStatus = (p: Partial<Status>) => { try { localStorage.setItem(KEY, JSON.stringify({ ...status(), ...p })); } catch {} };
const live = () => store.allRecords().filter((r) => !r.deleted).length;

let running = false, seen = -1, seenDay = '';
export async function backupNow(force = false) {
  const rev = store.writeCount(), today = todayKZ();
  // соңғы көшірмеден бері ештеңе өзгермесе, қайта есептелмейді
  if (!force && rev === seen && today === seenDay) return;
  if (running || !live()) return;
  running = true;
  try {
    const json = snapJSON(), count = live();
    const hash = await store.sha256(JSON.stringify(JSON.parse(json).records));
    const day = todayKZ(), names = new Set((await store.snapshotList()).map((s) => s.name));
    const week = `архив апта ${addDays(day, -weekday(day))}`, month = `архив ай ${day.slice(0, 7)}`;
    const snap = (name: string) => store.saveSnapshot({ name, json, count }, true);
    if (force || hash !== status().hash || !names.has('соңғы көшірме')) await snap('соңғы көшірме');
    for (const name of [day, week, month]) if (!names.has(name)) await snap(name);
    // фото: бөлек көшірмелерде, тек өзгерген топ қана қайта жазылады
    const groups = new Map<string, Rec[]>(), marks: Record<string, string> = { ...status().photos };
    for (const r of store.allRecords()) if (BULK.includes(r.kind) && r.data) { const n = photoName(r), g = groups.get(n); if (g) g.push(r); else groups.set(n, [r]); }
    for (const [name, recs] of groups) {
      const mark = (await store.sha256(recs.map((r) => `${r.id}@${r.updatedAt}`).sort().join('|'))).slice(0, 16);
      if (names.has(name) && marks[name] === mark) continue;
      await store.saveSnapshot({ name, json: pack(recs), count: recs.length }, true); marks[name] = mark;
    }
    seen = rev; seenDay = today;
    setStatus({ at: Date.now(), size: new Blob([json]).size, hash, error: '', photos: marks });
  } catch (e: any) {
    const error = e?.name === 'QuotaExceededError' ? 'Құрылғыда орын жетпейді.' : 'Көшірме сақталмады.';
    setStatus({ error }); log(error);
  } finally { running = false; }
}
export async function verifyAll() {
  const bad: string[] = []; let ok = 0;
  for (const { name } of await store.snapshotList()) {
    const s = await store.getSnapshot(name);
    if (!s) continue;
    try {
      if (s.sha && s.sha !== (await store.sha256(s.json))) throw new Error('hash');
      parseBackup(s.json); ok++;
    } catch { bad.push(s.name); }
  }
  setStatus({ checked: Date.now(), ok, bad });
  if (bad.length) log(`Бүлінген көшірме табылды: ${bad.length}`);
}
export function startBackups() {
  void backupNow().then(() => { if (Date.now() - status().checked > 86400_000) return verifyAll(); });
  setInterval(() => void backupNow(), EVERY);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void backupNow(); });
}

async function keyOf(password: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: 310000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encrypt(text: string, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(password, salt), new TextEncoder().encode(text));
  return JSON.stringify({ app: 'TASBOLAT SuperApp', encrypted: 1, salt: b64(salt), iv: b64(iv), data: b64(data) });
}
export const isEncrypted = (text: string) => { try { return JSON.parse(text).encrypted === 1; } catch { return false; } };
export async function decrypt(text: string, password: string) {
  const j = JSON.parse(text);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw(j.iv) }, await keyOf(password, raw(j.salt)), raw(j.data)));
}
