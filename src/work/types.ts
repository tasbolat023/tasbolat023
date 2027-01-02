// «Жұмыс» модулінің дерегі. Бәрі records кестесінде, бірақ өз түрлерімен (w…): жеке бөлімдердің жазбасымен араласпайды.
// wtask: тапсырма. Жалғыз түпнұсқа осы: тақта, жоспар, күнтізбе, жоба, мақсат, аналитика соны оқиды
//   due: мерзімі, start: басталу күні, main: «негізгі 3» қатарына қойылған күн, first: ең алғашқы мерзімі, moved: неше рет кейінге жылжыды
//   series, anchor: қайталанатын тізбектің аты мен бірінші күні; log: уақыт → не өзгерді
export interface WCheck { id: string; text: string; done: boolean }
export interface WUrl { id: string; label: string; text: string }
export interface WTask { title: string; desc: string; note: string; cat: string; imp: string; urgent: boolean; start: string; due: string; time: string; who: string; checks: WCheck[]; tags: string[]; urls: WUrl[]; col: string; pos: number; project: string; goal: string; main: string; meet: boolean; quality: number; moved: number; first: string; repeat: string; series: string; anchor: string; remind: string; created: number; doneAt: number; archived: boolean; log: Record<string, string> }
export interface WProj { title: string; desc: string; aim: string; start: string; due: string; who: string; status: string; goal: string; note: string; urls: WUrl[]; created: number; archived: boolean; log: Record<string, string> }
// key: 2027 | 2027-Q1 | 2027-01 | 2027-01-04 (апта, дүйсенбісі). Прогресі сақталмайды, тапсырмалардан есептеледі
export interface WGoal { level: string; key: string; title: string; note: string; parent: string; done: boolean; created: number }
// id = wday:<күн>; status бос болса, күн кесте бойынша есептеледі
export interface WDay { date: string; status: string; title: string; from: string; to: string; note: string; result: string }
// id = wrev:<кезең>; апта, ай, тоқсан, жыл қорытындысы
export interface WRev { key: string; text: string }
// Жұмыс кестесі. from: осы күннен бастап күшінде, сондықтан кесте ауысса, өткен күндердің есебі бұзылмайды
export interface WPlan { from: string; mode: string; days: number[]; on: number; off: number; start: string; end: string; lunch: number }
export interface WSet { plans: WPlan[]; notify: boolean }
export interface WFile { owner: string; name: string; mime: string; size: number; data: string; created: number }

export type WKind = 'wtask' | 'wproj' | 'wgoal' | 'wday' | 'wrev' | 'wset' | 'wfile';
export const WORK_KINDS: WKind[] = ['wtask', 'wproj', 'wgoal', 'wday', 'wrev', 'wset', 'wfile'];
export const isWork = (k: string) => (WORK_KINDS as string[]).includes(k);
export interface WMap { wtask: WTask; wproj: WProj; wgoal: WGoal; wday: WDay; wrev: WRev; wset: WSet; wfile: WFile }
export const W_DEFAULTS: WMap = {
  wtask: { title: '', desc: '', note: '', cat: '', imp: 'normal', urgent: false, start: '', due: '', time: '', who: '', checks: [], tags: [], urls: [], col: 'inbox', pos: 0, project: '', goal: '', main: '', meet: false, quality: 0, moved: 0, first: '', repeat: '', series: '', anchor: '', remind: '', created: 0, doneAt: 0, archived: false, log: {} },
  wproj: { title: '', desc: '', aim: '', start: '', due: '', who: '', status: 'active', goal: '', note: '', urls: [], created: 0, archived: false, log: {} },
  wgoal: { level: 'month', key: '', title: '', note: '', parent: '', done: false, created: 0 },
  wday: { date: '', status: '', title: '', from: '', to: '', note: '', result: '' },
  wrev: { key: '', text: '' },
  wset: { plans: [], notify: false },
  wfile: { owner: '', name: '', mime: '', size: 0, data: '', created: 0 },
};

const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const obj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const oneOf = (v: string, l: string[], d: string) => (l.includes(v) ? v : d);
export const COL_IDS = ['inbox', 'plan', 'doing', 'wait', 'done', 'cancel'];
// Сырттан келген (сервер, импорт) деректің ішкі бөліктерін тексереді. Қате өріс бос болып қалады, жазбаның өзі жоғалмайды
export function normalizeWork(kind: WKind, out: any, raw: Record<string, any>, isDate: (s: unknown) => boolean) {
  const dates = (...keys: string[]) => { for (const k of keys) if (out[k] && !isDate(out[k])) out[k] = ''; };
  const list = (v: unknown) => (Array.isArray(v) ? v.filter(obj) : []);
  if (out.log) out.log = Object.fromEntries(Object.entries(out.log).filter(([, v]) => typeof v === 'string'));
  if (kind === 'wtask') {
    dates('start', 'due', 'main', 'first', 'anchor');
    if (!HM.test(out.time)) out.time = '';
    if (out.remind && !(isDate(out.remind.slice(0, 10)) && HM.test(out.remind.slice(11)))) out.remind = '';
    out.checks = list(raw.checks).map((c) => ({ id: String(c.id ?? ''), text: String(c.text ?? ''), done: c.done === true }));
    out.col = oneOf(out.col, COL_IDS, 'inbox'); out.imp = oneOf(out.imp, ['top', 'high', 'normal', 'low'], 'normal');
  }
  if (kind === 'wproj') dates('start', 'due');
  if (kind === 'wday') { if (!isDate(out.date)) return null; if (!HM.test(out.from)) out.from = ''; if (!HM.test(out.to)) out.to = ''; out.status = oneOf(out.status, ['work', 'off', 'holiday', 'moved', 'extra'], ''); }
  if (kind === 'wset') out.plans = list(raw.plans).filter((p) => isDate(p.from)).map((p) => ({
    from: p.from, mode: p.mode === 'cycle' ? 'cycle' : 'week', days: (Array.isArray(p.days) ? p.days : []).filter((n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 7),
    on: Math.min(31, Math.max(1, Math.round(Number(p.on)) || 1)), off: Math.min(31, Math.max(0, Math.round(Number(p.off)) || 0)), start: HM.test(p.start) ? p.start : '', end: HM.test(p.end) ? p.end : '', lunch: Math.min(240, Math.max(0, Number(p.lunch) || 0)) }));
  return out;
}
