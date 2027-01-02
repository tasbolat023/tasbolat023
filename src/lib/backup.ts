import * as store from './store';
import { normalize, type Kind, type Rec } from './types';
import { todayKZ } from './dates';

// дене фотолары авто-көшірмелердің әрқайсысында қайталанбайды: олардың бір бөлек көшірмесі бар
export const PHOTOS = 'дене фотолары', BULK: Kind[] = ['bodyphoto', 'mealphoto', 'lifephoto', 'personphoto', 'bookphoto', 'wfile'];
// тамақ пен болашақ фотолары ай-айымен бөлек: жаңа фото қосылғанда тек сол айдыкі қайта жазылады
export const photoName = (r: Rec) => (r.kind === 'bodyphoto' ? PHOTOS : 'фото ' + new Date(r.updatedAt + 5 * 3600000).toISOString().slice(0, 7));
export const isPhotos = (name: string) => name === PHOTOS || name.startsWith('фото ');
export const snapJSON = () => exportJSON(undefined, BULK);
// шифрсыз файлға дене фотосы ешқашан кірмейді
export const openJSON = () => exportJSON(undefined, ['bodyphoto']);
export const pack = (recs: Rec[]) => JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, exportedAt: new Date().toISOString(), records: recs.map(({ id, kind, data, deleted, updatedAt }) => ({ id, kind, data, updatedAt, ...(deleted && { deleted }) })) });
export const withoutOf = (text: string): Kind[] => { try { const w = JSON.parse(text).without; return Array.isArray(w) ? w : []; } catch { return []; } };
export function exportJSON(kinds?: Kind[], without: Kind[] = []) {
  // себеттегі жазбалар да толық көшірмеге кіреді
  const records = store.allRecords().filter((r) => (!r.deleted || r.data) && (!kinds || kinds.includes(r.kind)) && !without.includes(r.kind)).map(({ id, kind, data, deleted, updatedAt }) => ({ id, kind, data, updatedAt, ...(deleted && { deleted }) }));
  return JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, exportedAt: new Date().toISOString(), ...(without.length && { without }), records }, null, 2);
}
export function parseBackup(text: string): Rec[] {
  const j = JSON.parse(text);
  if (!['TASBOLAT SuperApp', 'TASBOLAT OS 2027'].includes(j?.app) || !Array.isArray(j.records)) throw new Error('format');
  const recs = j.records.map(normalize).filter(Boolean) as Rec[];
  if (recs.length !== j.records.length) throw new Error('damaged');
  return recs;
}
// merge: жаңарағы қалады. replace: көшірмеде жоқ жазбалар өшіріледі.
// keep: көшірмеге кірмеген түрлер, олар «артық» деп саналмайды
export function importRecords(recs: Rec[], mode: 'merge' | 'replace', keep: Kind[] = []) {
  const now = Date.now();
  if (mode === 'replace') {
    const ids = new Set(recs.map((r) => r.id));
    store.allRecords().filter((r) => !r.deleted && !ids.has(r.id) && !keep.includes(r.kind)).forEach((r) => store.remove(r.id));
  }
  const next = recs.flatMap((r) => {
    const cur = store.rawRecord(r.id);
    if (mode === 'merge' && cur && cur.updatedAt >= r.updatedAt) return [];
    return [{ ...r, dirty: true, updatedAt: mode === 'replace' ? Math.max(now, (cur?.updatedAt ?? 0) + 1) : r.updatedAt }];
  });
  store.writeRaw(next);
  return next.length;
}

const live = () => store.allRecords().filter((r) => !r.deleted).length;
export async function dailySnapshot() {
  if (live()) await store.saveSnapshot({ name: todayKZ(), json: snapJSON(), count: live() });
}
// Қайтармас бұрын қазіргі күй де сақталады
export async function restoreSnapshot(snap: store.Snapshot) {
  const recs = parseBackup(snap.json);
  await store.saveSnapshot({ name: `${todayKZ()} қайтару алдында`, json: snapJSON(), count: live() }, true);
  // фото көшірмесі тек жоқ фотоны қайтарады, басқаға тимейді
  importRecords(recs, isPhotos(snap.name) ? 'merge' : 'replace', withoutOf(snap.json));
}
