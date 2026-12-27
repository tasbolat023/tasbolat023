import type { Rec } from './types';
// Соңғы өзгеріс жеңеді. Жергілікті жіберілмеген нұсқа жеңілсе, ол жоғалмайды: conflict ретінде қайтарылады.
// fresh: серверде соңғы синхрондаудан кейін пайда болған жол
export function mergeRemote(local: Rec | undefined, remote: Rec, fresh = false): { take: Rec | null; conflict: Rec | null } {
  if (!local) return { take: remote, conflict: null };
  if (remote.updatedAt < local.updatedAt) {
    // басқа құрылғының өзгерісі біздің жіберілмеген нұсқадан ескі: ол да сақталады
    const lost = fresh && local.dirty && !remote.deleted && stable(local.data) !== stable(remote.data);
    return { take: null, conflict: lost ? remote : null };
  }
  const same = local.deleted === remote.deleted && stable(local.data) === stable(remote.data);
  if (same) return { take: local.dirty || local.updatedAt !== remote.updatedAt ? remote : null, conflict: null };
  return { take: remote, conflict: local.dirty && !local.deleted ? local : null };
}
export const stable = (v: unknown): string =>
  v && typeof v === 'object'
    ? Array.isArray(v) ? `[${v.map(stable)}]` : `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stable((v as any)[k]))}}`
    : JSON.stringify(v);
