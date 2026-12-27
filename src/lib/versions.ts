// Қайта жазылып кетуі мүмкін нұсқалар осында сақталады
import type { Rec } from './types';
const KEY = 'tos:conflicts';
export interface Version { at: number; rec: Rec }
export const versions = (): Version[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
export const keepVersions = (recs: Rec[]) => { if (recs.length) try { localStorage.setItem(KEY, JSON.stringify([...recs.map((rec) => ({ at: Date.now(), rec })), ...versions()].slice(0, 50))); } catch {} };
export const clearVersions = () => localStorage.removeItem(KEY);
