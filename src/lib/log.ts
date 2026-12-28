// Қауіпсіздік пен қателер журналы: тек оқиға аты, жеке мәтін мен PIN ешқашан жазылмайды
const KEY = 'tos:log';
export interface LogRow { at: number; msg: string }
export const readLog = (): LogRow[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
export const log = (msg: string) => { try { if (readLog()[0]?.msg === msg && Date.now() - readLog()[0].at < 60000) return; localStorage.setItem(KEY, JSON.stringify([{ at: Date.now(), msg }, ...readLog()].slice(0, 50))); } catch {} };
export const when = (ms: number) => (ms ? new Date(ms).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
