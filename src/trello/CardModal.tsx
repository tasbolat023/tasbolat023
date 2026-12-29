import { splitText } from './split';
import { toChecklist } from './actions';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { Archive, Copy, Plus, Star, Trash2 } from 'lucide-react';
import * as store from '../lib/store';
import { Bar, DeleteButton, Drawer, Empty } from '../components/ui';
import { COLORS, colorOf, progress, type TCard, type TChecklist, type TItem, type TLabel } from './model';
import * as act from './actions';

const local = (iso: string) => { const d = new Date(iso); return iso && !Number.isNaN(+d) ? new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''; };
const same = (a: TLabel, b: TLabel) => a.name === b.name && a.color === b.color;
export const COLOR_NAMES: Record<string, string> = { green: 'жасыл', yellow: 'сары', orange: 'қызғылт сары', red: 'қызыл', purple: 'күлгін', blue: 'көк', sky: 'көгілдір', lime: 'ашық жасыл', pink: 'алқызыл', black: 'сұр' };
const DO = /не\s*істеу|что\s+(нужно\s+|надо\s+)?делать/i, DONT = /не\s*істемеу|не\s+делать|нельзя/i;
const tone = (t: string) => (DONT.test(t) ? 'text-bad' : DO.test(t) ? 'text-ok' : '');
const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : undefined);

// мәтінге қарай биіктейтін өріс (field-sizing қолдамайтын браузерлер үшін де)
function Auto(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const fit = () => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`; };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [props.value]);
  return <textarea ref={ref} {...props} />;
}

function Adder({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const [v, setV] = useState('');
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(''); } }}>
      <input className="input" placeholder={placeholder} aria-label={placeholder} value={v} onChange={(e) => setV(e.target.value)} />
      <button className="icon-btn" aria-label={placeholder}><Plus size={16} /></button>
    </form>
  );
}

interface Props { id: string; onClose: () => void; onBoard?: (boardId: string) => void; fav?: boolean; onFav?: () => void }
export default function CardModal({ id, onClose, onBoard, fav, onFav }: Props) {
  const c = store.useRec<'tcard'>(id);
  const [color, setColor] = useState('green');
  const [link, setLink] = useState('');
  const [hideDone, setHideDone] = useState(false);
  if (!c) return <Drawer title="Карточка" onClose={onClose}><Empty>Карточка табылмады.</Empty></Drawer>;
  const set = (part: Partial<TCard>) => store.patch('tcard', id, part);
  const setList = (cid: string, f: (x: TChecklist) => TChecklist) => set({ checklists: c.checklists.map((x) => (x.id === cid ? f(x) : x)) });
  const setItem = (cid: string, iid: string, part: Partial<TItem>) => setList(cid, (x) => ({ ...x, items: x.items.map((i) => (i.id === iid ? { ...i, ...part } : i)) }));
  const board = store.get<'tboard'>(c.boardId), list = store.get<'tlist'>(c.listId);
  const boards = act.boards(), lists = act.listsOf(c.boardId);
  const known: TLabel[] = [...(board?.labels ?? [])];
  for (const l of c.labels) if (!known.some((k) => same(k, l))) known.push(l);
  const p = progress(c);
  const toggle = (l: TLabel) => set({ labels: c.labels.some((x) => same(x, l)) ? c.labels.filter((x) => !same(x, l)) : [...c.labels, l] });
  const moveTo = (listId: string) => act.moveCard(id, listId, act.cardsOf(listId).length);

  return (
    <Drawer title={c.title || 'Карточка'} sub={`${board?.title ?? ''} · ${list?.title ?? ''}${c.closed ? ' · архивте' : ''}`} onClose={onClose}>
      <div className="flex shrink-0 gap-2">
        <label className="lbl min-w-0 flex-1">Тізім (категория)<select id="t-list" className="input min-h-[44px]" value={c.listId} onChange={(e) => moveTo(e.target.value)}>{!lists.some((l) => l.id === c.listId) && <option value={c.listId}>—</option>}{lists.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select></label>
        {onFav && <button className="btn mt-6 min-h-[44px] shrink-0" aria-label="Таңдаулы" aria-pressed={fav} onClick={onFav}><Star size={18} className={fav ? 'fill-current text-accent' : ''} /></button>}
      </div>
      {p.total > 0 && <div className="flex shrink-0 items-center gap-2 text-sm tabular-nums" data-total><b>{Math.round((p.done / p.total) * 100)}%</b><div className="min-w-0 flex-1"><Bar pct={(p.done / p.total) * 100} label="Карточка прогресі" /></div><span className="muted">{p.done}/{p.total}</span></div>}
      <label className="lbl">Атауы<Auto id="t-title" className="input grow-area font-semibold" rows={2} value={c.title} onChange={(e) => set({ title: e.target.value })} /></label>
      {c.title.length > 100 && <button className="btn primary shrink-0 self-start" onClick={() => { const s = splitText(c.title); set({ title: s.title, desc: [s.desc, c.desc].filter(Boolean).join('\n\n'), checklists: s.items.length ? [...c.checklists, toChecklist(s.items)] : c.checklists }); }}>Ұзын мәтінді ішіне салу</button>}
      <label className="lbl">Сипаттамасы<Auto id="t-desc" className="input grow-area !max-h-[28rem]" rows={c.desc ? 5 : 2} value={c.desc} onChange={(e) => set({ desc: e.target.value })} /></label>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Чек-листтер {p.total > 0 && <span className="muted" data-percent>{Math.round((p.done / p.total) * 100)}% ({p.done}/{p.total})</span>}</h3>
          {p.done > 0 && <button className="btn" onClick={() => setHideDone(!hideDone)}>{hideDone ? 'Орындалғанды көрсету' : 'Орындалғанды жасыру'}</button>}</div>
        {c.checklists.map((cl) => { const q = progress({ checklists: [cl] }); return (
          <div key={cl.id} className="flex shrink-0 flex-col gap-1.5 rounded-xl border border-line p-2" data-checklist={cl.title}>
            <div className="flex items-center gap-2">
              <input className={`input !border-transparent !bg-soft font-semibold ${tone(cl.title)}`} style={tone(cl.title) ? { color: `var(--${tone(cl.title).slice(5)})` } : undefined} aria-label="Чек-лист атауы" value={cl.title} onChange={(e) => setList(cl.id, (x) => ({ ...x, title: e.target.value }))} />
              <DeleteButton label="" confirm="Растау" onDelete={() => set({ checklists: c.checklists.filter((x) => x.id !== cl.id) })} />
            </div>
            <div className="flex items-center gap-2 px-1 text-xs tabular-nums text-mute"><span className="w-9" data-list-percent>{q.total ? Math.round((q.done / q.total) * 100) : 0}%</span><div className="min-w-0 flex-1"><Bar pct={q.total ? (q.done / q.total) * 100 : 0} label={cl.title} /></div></div>
            {cl.items.filter((i) => !hideDone || !i.done).map((i) => (
              <div key={i.id} className="flex items-start gap-2" data-item>
                <input type="checkbox" className="mt-2.5 h-5 w-5 shrink-0" aria-label={i.text} checked={i.done} onChange={(e) => setItem(cl.id, i.id, { done: e.target.checked })} />
                <Auto className={`input grow-area !min-h-0 !max-h-none !resize-none !border-transparent !bg-transparent !px-1 ${i.done ? '!text-[var(--mute)] line-through' : ''}`} rows={1} aria-label="Тапсырма мәтіні" value={i.text} onChange={(e) => setItem(cl.id, i.id, { text: e.target.value })} />
                <button className="icon-btn !bg-transparent text-mute" aria-label="Тапсырманы жою" onClick={() => setList(cl.id, (x) => ({ ...x, items: x.items.filter((y) => y.id !== i.id) }))}><Trash2 size={14} /></button>
              </div>
            ))}
            <Adder placeholder="Тапсырма қосу" onAdd={(text) => setList(cl.id, (x) => ({ ...x, items: [...x.items, { id: act.uid(), text, done: false, pos: (x.items.at(-1)?.pos ?? 0) + 65536, due: '' }] }))} />
          </div>
        ); })}
        {(([['Не істеу керек?', DO], ['Не істемеу керек?', DONT]] as const).filter(([, re]) => !c.checklists.some((x) => re.test(x.title)))).map(([title]) => (
          <button key={title} className={`btn min-h-[44px] self-start ${tone(title)}`} onClick={() => set({ checklists: [...c.checklists, { id: act.uid(), title, pos: (c.checklists.at(-1)?.pos ?? 0) + 65536, items: [] }] })}><Plus size={16} />{title}</button>
        ))}
        <Adder placeholder="Жаңа чек-лист" onAdd={(title) => set({ checklists: [...c.checklists, { id: act.uid(), title, pos: (c.checklists.at(-1)?.pos ?? 0) + 65536, items: [] }] })} />
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Ескертулер мен комментарийлер</h3>
        <Adder placeholder="Пікір жазу" onAdd={(text) => set({ comments: [...c.comments, { id: act.uid(), author: '', date: new Date().toISOString(), text }] })} />
        {[...c.comments].reverse().map((m) => (
          <div key={m.id} className="rounded-xl bg-soft p-2">
            <div className="flex items-center justify-between gap-2 text-xs text-mute"><span>{m.author} {m.date && new Date(m.date).toLocaleString('ru-RU')}</span><button aria-label="Пікірді жою" onClick={() => set({ comments: c.comments.filter((x) => x.id !== m.id) })}><Trash2 size={13} /></button></div>
            <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{m.text}</p>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Белгілер</h3>
        <div className="flex flex-wrap gap-1.5">{known.map((l, i) => { const on = c.labels.some((x) => same(x, l)); return (
          <button key={i} aria-pressed={on} onClick={() => toggle(l)} className="rounded-md px-2 py-1 text-xs font-semibold text-white" style={{ background: colorOf(l.color), opacity: on ? 1 : 0.35 }}>{on ? '✓ ' : ''}{l.name || '—'}</button>); })}</div>
        <div className="flex gap-2">
          <select className="input !w-28" aria-label="Белгі түсі" value={color} onChange={(e) => setColor(e.target.value)}>{Object.keys(COLORS).map((k) => <option key={k} value={k}>{COLOR_NAMES[k] ?? k}</option>)}</select>
          <span className="w-4 rounded" style={{ background: colorOf(color) }} />
          <div className="min-w-0 flex-1"><Adder placeholder="Жаңа белгі" onAdd={(name) => { const l = { name, color }; toggle(l); if (board) store.patch('tboard', c.boardId, { labels: [...board.labels, l] }); }} /></div>
        </div>
        <label className="lbl">Карточка түсі<select className="input" value={c.cover.split('_')[0]} onChange={(e) => set({ cover: e.target.value })}><option value="">Түссіз</option>{Object.keys(COLORS).map((k) => <option key={k} value={k}>{COLOR_NAMES[k] ?? k}</option>)}</select></label>
      </section>

      <div className="grid grid-cols-2 gap-2">
        <label className="lbl">Басталуы<input type="datetime-local" className="input" value={local(c.start)} onChange={(e) => set({ start: e.target.value ? new Date(e.target.value).toISOString() : '' })} /></label>
        <label className="lbl">Дедлайн<input id="t-due" type="datetime-local" className="input" value={local(c.due)} onChange={(e) => set({ due: e.target.value ? new Date(e.target.value).toISOString() : '' })} /></label>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={c.dueDone} onChange={(e) => set({ dueDone: e.target.checked })} />Орындалды</label>

      <div className="flex flex-col gap-2">
        <label className="lbl">Тақта<select className="input" value={c.boardId} onChange={(e) => {
          if (!act.listsOf(e.target.value)[0]) act.addList(e.target.value, 'Жаңа тізім');
          moveTo(act.listsOf(e.target.value)[0].id);
          onBoard?.(e.target.value);
        }}>{boards.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select></label>
      </div>
      <label className="lbl">Көшірмесін жасау<select className="input" value="" onChange={(e) => e.target.value && act.copyCard(id, e.target.value)}>
        <option value="">Тізімді таңдаңыз…</option>
        {boards.map((b) => <optgroup key={b.id} label={b.title}>{act.listsOf(b.id).map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</optgroup>)}
      </select></label>

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Тіркемелер</h3>
        {c.attachments.map((a) => (
          <div key={a.id} className="row justify-between bg-soft">
            {safeUrl(a.url) ? <a className="min-w-0 truncate text-accent underline" href={a.url} target="_blank" rel="noreferrer">{a.name}</a> : <span className="min-w-0 truncate">{a.name}</span>}
            <button className="icon-btn" aria-label="Тіркемені жою" onClick={() => set({ attachments: c.attachments.filter((x) => x.id !== a.id) })}><Trash2 size={14} /></button>
          </div>
        ))}
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const url = safeUrl(link.trim()); if (url) { set({ attachments: [...c.attachments, { id: act.uid(), name: url, url }] }); setLink(''); } }}>
          <input className="input" type="url" placeholder="Сілтеме қосу (https://…)" aria-label="Сілтеме" value={link} onChange={(e) => setLink(e.target.value)} />
          <button className="icon-btn" aria-label="Сілтеме қосу"><Plus size={16} /></button>
        </form>
      </section>

      {(c.members.length > 0 || c.extra || c.createdAt || c.url) && (
        <section className="muted flex flex-col gap-1">
          <h3 className="font-semibold">Қосымша ақпарат</h3>
          {c.members.length > 0 && <p>Қатысушылар: {c.members.join(', ')}</p>}
          {c.extra && <p className="whitespace-pre-wrap">{c.extra}</p>}
          {c.createdAt && <p>Жасалған: {new Date(c.createdAt).toLocaleDateString('ru-RU')}</p>}
          {safeUrl(c.url) && <a className="underline" href={c.url} target="_blank" rel="noreferrer">Trello-дағы түпнұсқа</a>}
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {c.closed ? <button className="btn" onClick={() => act.reattach(id, c)}><Archive size={15} />Архивтен қайтару</button>
          : <button className="btn" onClick={() => { set({ closed: true }); onClose(); }}><Archive size={15} />Архивтеу</button>}
        <button className="btn" onClick={() => act.copyCard(id, c.listId)}><Copy size={15} />Осында көшіру</button>
        <DeleteButton label="Карточканы жою" onDelete={() => { store.remove(id); onClose(); }} />
      </div>
    </Drawer>
  );
}
