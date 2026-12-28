// Экран құлпы: тек осы құрылғыда сақталады, синхрондалмайды. Деректерді шифрламайды.
const KEY = 'tos:pin';
export interface Pin { salt: string; hash: string; email: string }
export const getPin = (): Pin | null => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
export const removePin = () => localStorage.removeItem(KEY);
export const validPin = (p: string) => /^\d{4,6}$/.test(p);
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function derive(pin: string, salt: string) {
  const enc = new TextEncoder(), k = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, k, 256));
}
export async function savePin(pin: string, email: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  localStorage.setItem(KEY, JSON.stringify({ salt, hash: await derive(pin, salt), email }));
}
export async function checkPin(pin: string) { const p = getPin(); return !p || (await derive(pin, p.salt)) === p.hash; }
