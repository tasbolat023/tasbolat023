import { useState } from 'react';

export type T = (kk: string, ru: string) => string;
export function useLang() {
  const [lang, set] = useState(() => { try { return localStorage.getItem('tos:lang') || 'kk'; } catch { return 'kk'; } });
  const setLang = (v: string) => { set(v); try { localStorage.setItem('tos:lang', v); } catch {} };
  const t: T = (kk, ru) => (lang === 'ru' ? ru : kk);
  return { lang, setLang, t };
}
