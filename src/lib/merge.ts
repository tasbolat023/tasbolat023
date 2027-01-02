import type { Rec } from './types';
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const blank = (v: unknown) => v === undefined || v === null || v === '' || v === false || v === 0 || (Array.isArray(v) && !v.length) || (isObj(v) && !Object.keys(v).length);

// Өріс-өріс біріктіру: бір жағы ғана өзгерткен өріс сол жақтан алынады. Екеуі де бір өрісті әртүрлі өзгертсе, кейінгісі қалады (clash).
function fields(base: Obj, mine: Obj, theirs: Obj, mineNewer: boolean): { data: Obj; clash: boolean } {
  const data: Obj = {}; let clash = false;
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const b = base[k], m = mine[k], t = theirs[k]; let v: unknown;
    if (stable(m) === stable(t)) v = m;
    else if (isObj(m) && isObj(t)) { const x = fields(isObj(b) ? b : {}, m, t, mineNewer); v = x.data; clash ||= x.clash; }
    else if (stable(m) === stable(b) || (b === undefined && blank(m))) v = t;
    else if (stable(t) === stable(b) || (b === undefined && blank(t))) v = m;
    else { v = mineNewer ? m : t; clash = true; }
    if (v !== undefined) data[k] = v;
  }
  return { data, clash };
}
// Жеңілген мәтін ешқашан жоғалмайды: conflict ретінде қайтарылады.
// fresh: серверде соңғы синхрондаудан кейін пайда болған жол
export function mergeRemote(local: Rec | undefined, remote: Rec, fresh = false): { take: Rec | null; conflict: Rec | null } {
  if (!local) return { take: remote, conflict: null };
  const newer = remote.updatedAt < local.updatedAt;
  if (newer && !(fresh && local.dirty)) return { take: null, conflict: null };
  const same = local.deleted === remote.deleted && stable(local.data) === stable(remote.data);
  if (same) return { take: !newer && (local.dirty || local.updatedAt !== remote.updatedAt) ? remote : null, conflict: null };
  // екі жағында да бар жазба: кілт пен фото бөлінбейді, қалғаны өріс-өріс біріктіріледі
  if (local.dirty && !local.deleted && !remote.deleted && isObj(local.data) && isObj(remote.data) && !/^(bodykey|bodyphoto|mealphoto|lifephoto|personphoto|bookphoto|wfile)$/.test(local.kind)) {
    // сервердегісі біз бастаған нұсқаның өзі (өз жібергеніміз қайтып келді): біріктіретін ештеңе жоқ
    if (local.base && stable(local.base) === stable(remote.data)) return { take: newer ? null : { ...local, updatedAt: remote.updatedAt + 1 }, conflict: null };
    const x = fields(isObj(local.base) ? local.base : {}, local.data as unknown as Obj, remote.data as unknown as Obj, newer);
    const conflict = x.clash ? (newer ? remote : local) : null;
    if (stable(x.data) === stable(remote.data)) return { take: newer ? { ...remote, updatedAt: local.updatedAt + 1, dirty: true } : remote, conflict };
    return { take: { ...local, data: x.data as unknown as Rec['data'], base: remote.data, dirty: true, updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1 }, conflict };
  }
  if (newer) return { take: null, conflict: !remote.deleted && !local.deleted ? remote : null };
  return { take: remote, conflict: local.dirty && !local.deleted ? local : null };
}
export const stable = (v: unknown): string =>
  v && typeof v === 'object'
    ? Array.isArray(v) ? `[${v.map(stable)}]` : `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stable((v as any)[k]))}}`
    : JSON.stringify(v) ?? 'undefined';
