// Trello кеңістігі: тақта, тізім, карточка. Идентификатор Trello-ның өз id-іне сүйенеді,
// сондықтан қайта импорт дубликат жасамайды.
export interface TLabel { name: string; color: string }
export interface TItem { id: string; text: string; done: boolean; pos: number; due: string }
export interface TChecklist { id: string; title: string; pos: number; items: TItem[] }
export interface TComment { id: string; author: string; date: string; text: string }
export interface TAttachment { id: string; name: string; url: string }
export interface TBoard { title: string; desc: string; color: string; pos: number; closed: boolean; labels: TLabel[]; src: string }
export interface TList { boardId: string; title: string; pos: number; closed: boolean; src: string }
export interface TCard { boardId: string; listId: string; title: string; desc: string; pos: number; closed: boolean; start: string; due: string; dueDone: boolean; cover: string; labels: TLabel[]; checklists: TChecklist[]; comments: TComment[]; attachments: TAttachment[]; members: string[]; extra: string; url: string; createdAt: string; src: string }

export const T_DEFAULTS = {
  tboard: { title: '', desc: '', color: '', pos: 0, closed: false, labels: [], src: '' } as TBoard,
  tlist: { boardId: '', title: '', pos: 0, closed: false, src: '' } as TList,
  tcard: { boardId: '', listId: '', title: '', desc: '', pos: 0, closed: false, start: '', due: '', dueDone: false, cover: '', labels: [], checklists: [], comments: [], attachments: [], members: [], extra: '', url: '', createdAt: '', src: '' } as TCard,
};

const obj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const arr = <T,>(v: unknown, f: (x: Record<string, any>) => T): T[] => (Array.isArray(v) ? v.filter(obj).map(f) : []);
const label = (x: any): TLabel => ({ name: str(x.name), color: str(x.color) });
const item = (x: any): TItem => ({ id: str(x.id), text: str(x.text), done: x.done === true, pos: num(x.pos), due: str(x.due) });

// Сырттан келген (сақтық көшірме, сервер) деректі үлгіге келтіреді
export function normalizeTrello(kind: keyof typeof T_DEFAULTS, raw: Record<string, any>) {
  const out: any = {};
  for (const [k, def] of Object.entries(T_DEFAULTS[kind])) {
    const v = raw[k];
    out[k] = Array.isArray(def) ? [] : typeof v === typeof def && (typeof v !== 'number' || Number.isFinite(v)) ? v : def;
  }
  if (kind !== 'tlist') out.labels = arr(raw.labels, label);
  if (kind === 'tcard') {
    out.checklists = arr(raw.checklists, (c): TChecklist => ({ id: str(c.id), title: str(c.title), pos: num(c.pos), items: arr(c.items, item) }));
    out.comments = arr(raw.comments, (c): TComment => ({ id: str(c.id), author: str(c.author), date: str(c.date), text: str(c.text) }));
    out.attachments = arr(raw.attachments, (a): TAttachment => ({ id: str(a.id), name: str(a.name), url: str(a.url) }));
    out.members = Array.isArray(raw.members) ? raw.members.filter((m: unknown) => typeof m === 'string') : [];
  }
  return out;
}

export const COLORS: Record<string, string> = { green: '#1f845a', yellow: '#cf9f02', orange: '#e56910', red: '#c9372c', purple: '#8270db', blue: '#0c66e4', sky: '#1d9ab8', lime: '#5b7f24', pink: '#ae4787', black: '#626f86' };
// Trello түстері: green_dark, blue_light сияқты нұсқалары негізгі түске келеді
export const colorOf = (c: string) => COLORS[c.split('_')[0]] ?? (/^#[0-9a-f]{6}$/i.test(c) ? c : '#8c9bab');

export const progress = (c: { checklists: TChecklist[] }) => {
  const items = c.checklists.flatMap((l) => l.items);
  return { done: items.filter((i) => i.done).length, total: items.length };
};
export const byPos = <T extends { pos: number; id?: string }>(a: T, b: T) => a.pos - b.pos || String(a.id).localeCompare(String(b.id));
export const STEP = 65536;
// index орнына қою үшін көршілердің арасындағы мән; орын қалмаса null
export function posAt(sorted: { pos: number }[], index: number): number | null {
  const a = sorted[index - 1]?.pos, b = sorted[index]?.pos;
  if (a === undefined) return b === undefined ? STEP : b - STEP;
  if (b === undefined) return a + STEP;
  const mid = (a + b) / 2;
  return mid > a && mid < b ? mid : null;
}
