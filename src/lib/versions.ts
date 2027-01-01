// Қайта жазылып кетуі мүмкін нұсқалар осында сақталады
import type { Rec } from './types';
const KEY = 'tos:conflicts';
export interface Version { at: number; rec: Rec }
export const versions = (): Version[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
export const keepVersions = (recs: Rec[]) => { if (recs.length) try { localStorage.setItem(KEY, JSON.stringify([...recs.map((rec) => ({ at: Date.now(), rec })), ...versions()].slice(0, 50))); } catch {} };
export const clearVersions = () => localStorage.removeItem(KEY);
// екі құрылғы бір өрісті әртүрлі жазған сәт: басты бетте бір рет ескертіледі
const CLASH = 'tos:clash';
export const clashes = () => Number(localStorage.getItem(CLASH) || 0);
export const addClash = (n: number) => { if (n) try { localStorage.setItem(CLASH, String(clashes() + n)); } catch {} };
export const seenClash = () => localStorage.removeItem(CLASH);
