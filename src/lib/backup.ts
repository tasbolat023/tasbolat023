import * as store from './store';
import { normalize, type Kind, type Rec } from './types';
import { todayKZ } from './dates';

export function exportJSON(kinds?: Kind[]) {
  // себеттегі жазбалар да толық көшірмеге кіреді
  const records = store.allRecords().filter((r) => (!r.deleted || r.data) && (!kinds || kinds.includes(r.kind))).map(({ id, kind, data, deleted, updatedAt }) => ({ id, kind, data, updatedAt, ...(deleted && { deleted }) }));
  return JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, exportedAt: new Date().toISOString(), records }, null, 2);
}
export function parseBackup(text: string): Rec[] {
  const j = JSON.parse(text);
  if (!['TASBOLAT SuperApp', 'TASBOLAT OS 2027'].includes(j?.app) || !Array.isArray(j.records)) throw new Error('format');
  const recs = j.records.map(normalize).filter(Boolean) as Rec[];
  if (recs.length !== j.records.length) throw new Error('damaged');
  return recs;
}
// merge: жаңарағы қалады. replace: көшірмеде жоқ жазбалар өшіріледі.
export function importRecords(recs: Rec[], mode: 'merge' | 'replace') {
  const now = Date.now();
  if (mode === 'replace') {
    const ids = new Set(recs.map((r) => r.id));
    store.allRecords().filter((r) => !r.deleted && !ids.has(r.id)).forEach((r) => store.remove(r.id));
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
  if (live()) await store.saveSnapshot({ name: todayKZ(), json: exportJSON(), count: live() });
}
// Қайтармас бұрын қазіргі күй де сақталады
export async function restoreSnapshot(snap: store.Snapshot) {
  const recs = parseBackup(snap.json);
  await store.saveSnapshot({ name: `${todayKZ()} қайтару алдында`, json: exportJSON(), count: live() }, true);
  importRecords(recs, 'replace');
}
