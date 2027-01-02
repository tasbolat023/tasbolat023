import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as store from './store';
import { mergeRemote } from './merge';
import { DEFAULTS, normalize, type Rec } from './types';
import { todayKZ } from './dates';
import { snapJSON } from './backup';
import { addClash, versions, keepVersions, clearVersions } from './versions';
import { log } from './log';
import * as vault from '../body/vault';

const CFG = 'tos:supabase', META = 'tos:sync';
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') as T; } catch { return d; } };
const keep = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export interface Config { url: string; key: string }
export interface SyncState { configured: boolean; email: string | null; busy: boolean; error: string; last: number; blockedOwner: boolean; locked: number }
let client: SupabaseClient | null = null;
let userId: string | null = null;
let state: SyncState = { configured: false, email: null, busy: false, error: '', last: read(META, { last: 0 } as any).last || 0, blockedOwner: false, locked: 0 };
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
export const pendingCount = () => store.allRecords().filter((r) => r.dirty && sendable(r)).length;
// дене фотосы шифрланбай ешқашан жіберілмейді: кілт жоқ болса, құрылғыда қалады
const sendable = (r: Rec) => (r.kind === 'bodyphoto' ? vault.ready() : !vault.soft(r.kind) || (!vault.sealed(r.data) && (!vault.lock() || vault.ready())));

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
  // теріп жатқанда әр үзілісте емес, тоқтағанда жіберіледі: сервер тарихы босқа өспейді
  store.onLocalWrite(() => { clearTimeout(timer); timer = window.setTimeout(() => void syncNow(), 4000); });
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
    store.wipeLocal(); await vault.forget();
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
    await vault.loadKey(); await vault.openLocal();
    let meta = read(META, { owner: '', cursor: 0, last: 0 });
    if (meta.owner && meta.owner !== uid) { set({ blockedOwner: true }); return; }
    if (meta.owner !== uid) meta = { owner: uid, cursor: 0, last: 0 };
    // Жаңартудан кейін жаңа түрлер не жаңа өрістер пайда болса, серверден бәрін қайта оқимыз
    const kinds = SHAPE, since = meta.cursor;
    if ((meta as any).kinds !== kinds) meta.cursor = 0;
    // 1) алу (қабаттасып алу қауіпсіз: біріктіру қайталанса да нәтиже өзгермейді)
    // Бұрын синхрондалған құрылғы алдымен тізімді ғана сұрайды, мазмұны тек керек жолға (реттік нөмірімен) жүктеледі: фото қайта-қайта түспейді.
    // Осы сәтте өзгеріп кеткен жол жаңа нөмір алады да, келесі синхрондауда келеді
    let cursor = Math.max(0, meta.cursor - 50); const quick = meta.cursor > 0, FULL = 'id,kind,data,deleted,updated_at,seq';
    for (;;) {
      const start = cursor, page = (cols: string) => client!.from('records').select(cols).neq('kind', 'bodyphoto').gt('seq', start).order('seq').limit(500);
      const first = await page(quick ? 'id,kind,updated_at,seq' : FULL); if (first.error) throw first.error;
      const heads = first.data as any[]; let rows = heads;
      if (quick) {
        const need = heads.filter((h) => { const r = store.rawRecord(h.id), at = Number(h.updated_at); return !r || r.updatedAt < at || (r.dirty && r.updatedAt !== at && Number(h.seq) > since); }).map((h) => Number(h.seq));
        rows = [];
        if (need.length > 60) { const all = await page(FULL); if (all.error) throw all.error; rows = all.data as any[]; }
        else for (let i = 0; i < need.length; i += 15) { const part = need.slice(i, i + 15), got = await client.from('records').select(FULL).in('seq', part); if (got.error) throw got.error; rows.push(...(got.data as any[]).filter((r) => part.includes(Number(r.seq)))); }
      }
      const take: Rec[] = [], lost: Rec[] = [];
      for (const row of rows) {
        if (row.kind === 'bodyphoto') continue;
        const shut = vault.soft(row.kind) && vault.sealed(row.data); let data = row.data;
        if (shut && vault.canOpen(data)) try { data = await vault.openBox(row.id, data); } catch { log('Бір фотоның шифры ашылмады'); }
        let remote = normalize({ id: row.id, kind: row.kind, data, deleted: row.deleted, updatedAt: Number(row.updated_at), dirty: false });
        if (!remote) continue;
        // ескі нұсқадағы құрылғы ашық жіберген фото бірден шифрланып, орнына қойылады
        if (vault.soft(row.kind) && !shut && remote.data && vault.ready() && (store.rawRecord(remote.id)?.updatedAt ?? -1) < remote.updatedAt) remote = { ...remote, dirty: true, updatedAt: Math.max(Date.now(), remote.updatedAt + 1) };
        const m = mergeRemote(store.rawRecord(remote.id), remote, Number(row.seq) > since);
        if (m.take) take.push(m.take);
        if (m.conflict) lost.push(m.conflict);
      }
      for (const h of heads) cursor = Math.max(cursor, Number(h.seq));
      keepVersions(lost); addClash(lost.length);
      store.writeRaw(take);
      if (heads.length < 500) break;
    }
    // дене фотолары ауыр: алдымен тізімі ғана оқылады, сосын жетіспейтіні аздап алынады
    const from = (meta as any).kinds !== kinds ? 0 : Math.max(0, (Number((meta as any).pics) || 0) - 50); let pics = from, locked = 0;
    for (;;) {
      const { data, error } = await client.from('records').select('id,kind,updated_at,seq').eq('kind', 'bodyphoto').gt('seq', pics).order('seq').limit(500);
      if (error) throw error;
      const mine = (data as any[]).filter((r) => r.kind === 'bodyphoto'), need = mine.filter((r) => (store.rawRecord(r.id)?.updatedAt ?? -1) < Number(r.updated_at)).map((r) => r.id as string);
      for (let i = 0; i < need.length; i += 5) {
        const got = await client.from('records').select('id,kind,data,deleted,updated_at').in('id', need.slice(i, i + 5)); if (got.error) throw got.error;
        for (const row of got.data as any[]) {
          if (!need.includes(row.id)) continue;
          let body = row.data, open = false;
          if (vault.sealed(body)) { if (!vault.canOpen(body)) { if (!row.deleted) locked++; continue; } try { body = await vault.openBox(row.id, body); } catch { log('Бір фотоның шифры ашылмады'); continue; } } else open = !!body;
          const r = normalize({ id: row.id, kind: row.kind, data: body, deleted: row.deleted, updatedAt: Number(row.updated_at), dirty: false });
          // серверде ашық жатқан ескі фото кілт болса бірден шифрланып, орнына жіберіледі
          if (r && (store.rawRecord(r.id)?.updatedAt ?? -1) < r.updatedAt) store.writeRaw([open && vault.ready() ? { ...r, dirty: true, updatedAt: Math.max(Date.now(), r.updatedAt + 1) } : r]);
        }
      }
      for (const r of mine) pics = Math.max(pics, Number(r.seq));
      if (data.length < 500) break;
    }
    // құлыптаулы фото қалса, құпиясөз жазылғаннан кейін қайта оқылады
    if (locked) pics = from;
    // шифрлау қосылған соң, серверде ашық не ескі кілтпен жатқан тамақ және болашақ фотолары бір рет қайта шифрланады
    const kid = vault.ready() ? vault.lock()!.kid : ''; let sealedKid = (meta as any).sealed ?? '';
    if (kid && sealedKid !== kid) {
      let at = 0, fine = true; const stale: string[] = [];
      for (;;) {
        const { data, error } = await client.from('records').select('id,kind,deleted,kid:data->>kid').in('kind', vault.SOFT).order('id').range(at, at + 499);
        if (error) { fine = false; break; }
        for (const x of data as any[]) if (!x.deleted && x.kid !== kid) stale.push(x.id);
        if (data.length < 500) break; at += 500;
      }
      if (fine) { store.writeRaw(stale.flatMap((id) => { const r = store.rawRecord(id); return r?.data && vault.soft(r.kind) && !vault.sealed(r.data) ? [{ ...r, dirty: true, updatedAt: Math.max(Date.now(), r.updatedAt + 1) }] : []; })); sealedKid = kid; }
    }
    // 2) жіберу
    const dirty = store.allRecords().filter((r) => r.dirty && sendable(r));
    for (let i = 0; i < dirty.length;) {
      // бір жіберілім 200 жазбадан да, шамамен 1,5 МБ-тан да аспайды
      let n = 0, size = 0; while (i + n < dirty.length && n < 200 && (!n || size < 1_500_000)) size += /photo$|^wfile$/.test(dirty[i + n++].kind) ? JSON.stringify(dirty[i + n - 1].data ?? '').length : 500;
      const batch = dirty.slice(i, i + n); i += n;
      const rows = await Promise.all(batch.map(async (r) => ({ r, data: r.kind === 'bodyphoto' || (vault.soft(r.kind) && vault.ready()) ? await vault.seal(r) : r.data })));
      const { error } = await client.from('records').upsert(
        rows.map(({ r, data }) => ({ user_id: uid, id: r.id, kind: r.kind, data, deleted: r.deleted, updated_at: r.updatedAt })),
        { onConflict: 'user_id,id' });
      if (error) throw error;
      // жіберу кезінде қайта өзгерген жазба "жіберілмеген" болып қалады
      store.writeRaw(batch.flatMap((r): Rec[] => { const now = store.rawRecord(r.id); return !now ? [] : now.updatedAt === r.updatedAt ? [{ ...r, dirty: false, base: undefined }] : now.dirty && r.data && !r.deleted && !/photo$|^wfile$/.test(r.kind) ? [{ ...now, base: r.data }] : []; }));
    }
    const last = Date.now();
    keep(META, { owner: uid, cursor, last, kinds, pics, sealed: sealedKid });
    set({ last, error: '', locked: locked + vault.sealedHere().length });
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
  const { data, error } = await client.from('records_history').select('n,id,kind,data,updated_at,saved_at').not('kind', 'in', `(${[...vault.SECRET, 'bookphoto', 'wfile']})`).order('n', { ascending: false }).limit(100);
  if (error) throw new Error('Серверден тарих алынбады. Интернетті тексеріңіз.');
  return (data as HistoryRow[]).filter((r) => !vault.SECRET.includes(r.kind) && r.kind !== 'bodykey');
}

// ── дене фотоларының қорғанысы ──
export const photosAgain = () => { const m = read(META, {} as any); keep(META, { ...m, pics: 0 }); set({ locked: 0 }); void syncNow(); };
export async function protectPhotos(pass: string, change: boolean): Promise<string> {
  if (!client || !userId) return 'Алдымен аккаунтқа кіріңіз.'; if (!navigator.onLine) return 'Интернет керек: алдымен серверде кілт бар-жоғы тексеріледі.';
  // басқа құрылғыда қосылған кілттің үстіне жазылмайды
  const { data, error } = await client.from('records').select('id,kind,data,deleted,updated_at').eq('id', vault.KEY_ID); if (error) return 'Серверге қосылмады. Кейін қайталап көріңіз.';
  const row = (data as any[]).find((r) => r.id === vault.KEY_ID && !r.deleted), r = row && normalize({ id: row.id, kind: row.kind, data: row.data, deleted: false, updatedAt: Number(row.updated_at), dirty: false }), local = vault.lock();
  if (r && (r.data as any).kid !== local?.kid) { store.writeRaw([r]); return change ? 'Құпиясөз басқа құрылғыда ауысқан. Жаңасын жазып ашыңыз.' : 'Шифрлау басқа құрылғыда қосылған. Сол құпиясөзді жазыңыз.'; }
  if (change && state.locked) return 'Алдымен барлық фото осы құрылғыға жүктелуі керек.';
  await vault.create(pass); log(change ? 'Фото құпиясөзі ауысты' : 'Фотоларды шифрлау қосылды'); void syncNow(); return '';
}
// сервер тарихында шифрланбай қалған нұсқа саны
export async function plainPhotos(): Promise<number> {
  if (!client || !userId || !navigator.onLine) return 0;
  const { count, error } = await client.from('records_history').select('n', { count: 'exact', head: true }).in('kind', vault.SECRET).is('data->>enc', null).not('data', 'is', null); return error ? 0 : count ?? 0;
}
