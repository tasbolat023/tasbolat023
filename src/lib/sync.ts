import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as store from './store';
import { mergeRemote } from './merge';
import { DEFAULTS, normalize, type Rec } from './types';
import { todayKZ } from './dates';
import { snapJSON } from './backup';
import { versions, keepVersions, clearVersions } from './versions';
import { log } from './log';

const CFG = 'tos:supabase', META = 'tos:sync';
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') as T; } catch { return d; } };
const keep = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export interface Config { url: string; key: string }
export interface SyncState { configured: boolean; email: string | null; busy: boolean; error: string; last: number; blockedOwner: boolean }
let client: SupabaseClient | null = null;
let userId: string | null = null;
let state: SyncState = { configured: false, email: null, busy: false, error: '', last: read(META, { last: 0 } as any).last || 0, blockedOwner: false };
const subs = new Set<() => void>();
const set = (p: Partial<SyncState>) => { state = { ...state, ...p }; subs.forEach((s) => s()); };
export const syncState = () => state;
export const subscribeSync = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
// Жариялау кезінде берілген мәндер болса, әр құрылғыда қолмен теру қажет емес (publishable кілт ашық болуы қалыпты)
const ENV_URL = import.meta.env?.VITE_SUPABASE_URL as string | undefined, ENV_KEY = import.meta.env?.VITE_SUPABASE_KEY as string | undefined;
export const builtIn = !!(ENV_URL && ENV_KEY);
export const getConfig = (): Config | null => (ENV_URL && ENV_KEY ? { url: ENV_URL, key: ENV_KEY } : read<Config | null>(CFG, null));
export const conflicts = versions;
export const clearConflicts = () => { clearVersions(); set({}); };
export const pendingCount = () => store.allRecords().filter((r) => r.dirty).length;

export function checkConfig(url: string, key: string): string {
  if (!/^https:\/\/[^\s/]+$/.test(url)) return 'URL https://xxxx.supabase.co түрінде болуы керек.';
  if (!key) return 'Кілт бос.';
  if (key.startsWith('sb_secret_')) return 'Бұл құпия (secret) кілт. Оны мұнда қоюға болмайды: publishable немесе anon кілтін алыңыз.';
  if (key.split('.').length === 3) {
    try { if (JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role') return 'Бұл service_role құпия кілті. anon кілтін алыңыз.'; } catch {}
  }
  return '';
}
export function saveConfig(c: Config | null) {
  if (c) keep(CFG, c); else localStorage.removeItem(CFG);
  location.reload();
}

export function startSync() {
  const cfg = getConfig();
  if (!cfg || checkConfig(cfg.url, cfg.key)) return;
  client = createClient(cfg.url, cfg.key);
  set({ configured: true });
  client.auth.onAuthStateChange((_e, session) => {
    userId = session?.user.id ?? null;
    set({ email: session?.user.email ?? null });
    if (userId) setTimeout(() => void syncNow(), 0);
  });
  let timer = 0;
  store.onLocalWrite(() => { clearTimeout(timer); timer = window.setTimeout(() => void syncNow(), 2500); });
  window.addEventListener('online', () => void syncNow());
  document.addEventListener('visibilitychange', () => void syncNow());
  setInterval(() => void syncNow(), 60000);
}

export async function signIn(email: string, password: string, register: boolean) {
  if (!client) return 'Алдымен Supabase мәліметтерін сақтаңыз.';
  const { data, error } = register ? await client.auth.signUp({ email, password }) : await client.auth.signInWithPassword({ email, password });
  if (error) { log('Аккаунтқа кіру сәтсіз'); return error.message; }
  if (register && !data.session) return 'Тіркелдіңіз. Поштаңыздағы растау сілтемесін басып, содан кейін кіріңіз.';
  return '';
}
export async function signOut() { await client?.auth.signOut(); }

// Басқа аккаунттың дерегі араласып кетпеуі үшін
export async function adoptLocal(mode: 'upload' | 'discard') {
  if (mode === 'discard') {
    // өшірер алдында толық көшірме
    await store.saveSnapshot({ name: `${todayKZ()} аккаунт ауыстыру алдында`, json: snapJSON(), count: store.allRecords().length }, true);
    store.wipeLocal();
  }
  else store.writeRaw(store.allRecords().map((r) => ({ ...r, dirty: true })));
  keep(META, { owner: userId, cursor: 0, last: 0 });
  set({ blockedOwner: false });
  void syncNow();
}

// дерек үлгісінің таңбасы: түр не өріс қосылса өзгереді
const SHAPE = Object.entries(DEFAULTS).map(([k, v]) => k + ':' + Object.keys(v)).join('|');
let running = false, again = false;
export async function syncNow(): Promise<void> {
  if (!client || !userId || !navigator.onLine) return;
  if (running) { again = true; return; }
  running = true; set({ busy: true });
  const uid = userId;
  try {
    let meta = read(META, { owner: '', cursor: 0, last: 0 });
    if (meta.owner && meta.owner !== uid) { set({ blockedOwner: true }); return; }
    if (meta.owner !== uid) meta = { owner: uid, cursor: 0, last: 0 };
    // Жаңартудан кейін жаңа түрлер не жаңа өрістер пайда болса, серверден бәрін қайта оқимыз
    const kinds = SHAPE, since = meta.cursor;
    if ((meta as any).kinds !== kinds) meta.cursor = 0;
    // 1) алу (қабаттасып алу қауіпсіз: біріктіру қайталанса да нәтиже өзгермейді)
    let cursor = Math.max(0, meta.cursor - 50);
    for (;;) {
      const { data, error } = await client.from('records').select('id,kind,data,deleted,updated_at,seq').neq('kind', 'bodyphoto').gt('seq', cursor).order('seq').limit(500);
      if (error) throw error;
      const take: Rec[] = [], lost: Rec[] = [];
      for (const row of data) {
        cursor = Math.max(cursor, Number(row.seq));
        const remote = normalize({ id: row.id, kind: row.kind, data: row.data, deleted: row.deleted, updatedAt: Number(row.updated_at), dirty: false });
        if (!remote) continue;
        const m = mergeRemote(store.rawRecord(remote.id), remote, Number(row.seq) > since);
        if (m.take) take.push(m.take);
        if (m.conflict) lost.push(m.conflict);
      }
      keepVersions(lost);
      store.writeRaw(take);
      if (data.length < 500) break;
    }
    // дене фотолары ауыр: алдымен тізімі ғана оқылады, сосын жетіспейтіні аздап алынады
    let pics = (meta as any).kinds !== kinds ? 0 : Math.max(0, (Number((meta as any).pics) || 0) - 50);
    for (;;) {
      const { data, error } = await client.from('records').select('id,kind,updated_at,seq').eq('kind', 'bodyphoto').gt('seq', pics).order('seq').limit(500);
      if (error) throw error;
      const mine = (data as any[]).filter((r) => r.kind === 'bodyphoto'), need = mine.filter((r) => (store.rawRecord(r.id)?.updatedAt ?? -1) < Number(r.updated_at)).map((r) => r.id as string);
      for (let i = 0; i < need.length; i += 5) {
        const got = await client.from('records').select('id,kind,data,deleted,updated_at').in('id', need.slice(i, i + 5)); if (got.error) throw got.error;
        store.writeRaw((got.data as any[]).filter((r) => need.includes(r.id)).map((r) => normalize({ id: r.id, kind: r.kind, data: r.data, deleted: r.deleted, updatedAt: Number(r.updated_at), dirty: false })).filter((r): r is Rec => !!r && (store.rawRecord(r.id)?.updatedAt ?? -1) < r.updatedAt));
      }
      for (const r of mine) pics = Math.max(pics, Number(r.seq));
      if (data.length < 500) break;
    }
    // 2) жіберу
    const dirty = store.allRecords().filter((r) => r.dirty);
    for (let i = 0; i < dirty.length;) {
      // бір жіберілім 200 жазбадан да, шамамен 1,5 МБ-тан да аспайды
      let n = 0, size = 0; while (i + n < dirty.length && n < 200 && (!n || size < 1_500_000)) size += dirty[i + n++].kind === 'bodyphoto' ? JSON.stringify(dirty[i + n - 1].data ?? '').length : 500;
      const batch = dirty.slice(i, i + n); i += n;
      const { error } = await client.from('records').upsert(
        batch.map((r) => ({ user_id: uid, id: r.id, kind: r.kind, data: r.data, deleted: r.deleted, updated_at: r.updatedAt })),
        { onConflict: 'user_id,id' });
      if (error) throw error;
      // жіберу кезінде қайта өзгерген жазба "жіберілмеген" болып қалады
      store.writeRaw(batch.filter((r) => store.rawRecord(r.id)?.updatedAt === r.updatedAt).map((r) => ({ ...r, dirty: false })));
    }
    const last = Date.now();
    keep(META, { owner: uid, cursor, last, kinds, pics });
    set({ last, error: '' });
  } catch (e: any) {
    set({ error: e?.message || 'Синхрондау қатесі' });
    if (navigator.onLine) log('Синхрондау қатесі');
  } finally {
    running = false; set({ busy: false });
    if (again) { again = false; void syncNow(); }
  }
}

export interface HistoryRow { n: number; id: string; kind: string; data: any; updated_at: number; saved_at: string }
export async function history(): Promise<HistoryRow[]> {
  if (!client || !userId) throw new Error('Алдымен синхрондауға кіріңіз.');
  const { data, error } = await client.from('records_history').select('n,id,kind,data,updated_at,saved_at').order('n', { ascending: false }).limit(100);
  if (error) throw new Error('Серверден тарих алынбады. Интернетті тексеріңіз.');
  return data as HistoryRow[];
}
