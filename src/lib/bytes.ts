export const b64 = (b: ArrayBuffer | Uint8Array) => { const a = new Uint8Array(b as ArrayBuffer), out: string[] = []; for (let i = 0; i < a.length; i += 0x8000) out.push(String.fromCharCode(...a.subarray(i, i + 0x8000))); return btoa(out.join('')); };
export const raw = (s: string): Uint8Array => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) as Uint8Array;
