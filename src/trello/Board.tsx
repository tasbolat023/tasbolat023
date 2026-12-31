import React, { useEffect, useState } from 'react';
import { ArrowLeft, Archive, Plus, CheckSquare, MessageSquare, Paperclip, AlignLeft, Clock, MoreHorizontal, RotateCcw, Filter, ChevronRight, ChevronDown } from 'lucide-react';
import * as store from '../lib/store';
import { Drawer, DeleteButton, Empty } from '../components/ui';
import { byPos, colorOf, progress, type TBoard, type TList, type TCard } from './model';
import * as act from './actions';
import { useDrag } from './useDrag';
import CardModal, { COLOR_NAMES } from './CardModal';
import { toStrategy, toControlBoard, type Write } from './sections';
import { exportJSON } from '../lib/backup';
import { todayKZ } from '../lib/dates';

export const fmtDue = (iso: string) => { const d = new Date(iso); return Number.isNaN(+d) ? '' : d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }); };

export function AddForm({ label, placeholder, onAdd, multi }: { label: string; placeholder: string; onAdd: (v: string) => void; multi?: boolean }) {
  const [open, setOpen] = useState(false), [v, setV] = useState('');
  if (!open) return <button className="btn w-full !justify-start !bg-transparent text-mute" onClick={() => setOpen(true)}><Plus size={16} />{label}</button>;
  return (
    <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(''); } }}>
      {multi ? <textarea autoFocus rows={v.length > 40 || v.includes('\n') ? 6 : 1} className="input resize-y" placeholder={placeholder} aria-label={placeholder} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); if (e.key === 'Enter' && !e.shiftKey && !v.includes('\n')) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
        : <input autoFocus className="input" placeholder={placeholder} aria-label={placeholder} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)} />}
      <div className="flex gap-2"><button className="btn primary">Қосу</button><button type="button" className="btn" onClick={() => { setOpen(false); setV(''); }}>Жабу</button></div>
    </form>
  );
}

const Face = React.memo(function Face({ c }: { c: TCard }) {
  const p = progress(c), overdue = c.due && !c.dueDone && Date.parse(c.due) < Date.now();
  return (
    <>
      {c.cover && <div className="-mx-2.5 -mt-2 mb-2 h-8 rounded-t-lg" style={{ background: colorOf(c.cover) }} />}
      {c.labels.length > 0 && <div className="mb-1 flex flex-wrap gap-1">{c.labels.map((l, i) => <span key={i} className="min-h-[8px] min-w-[32px] rounded px-1.5 text-[11px] font-semibold text-white" style={{ background: colorOf(l.color) }}>{l.name}</span>)}</div>}
      <div className="text-sm [overflow-wrap:anywhere]">{c.title}</div>
      {(c.due || p.total > 0 || c.desc || c.comments.length > 0 || c.attachments.length > 0) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-mute">
          {c.due && <span className={`flex items-center gap-1 rounded px-1 ${c.dueDone ? 'bg-ok-soft text-ok' : overdue ? 'text-bad' : ''}`}><Clock size={12} />{fmtDue(c.due)}</span>}
          {c.desc && <AlignLeft size={13} aria-label="Сипаттамасы бар" />}
          {p.total > 0 && <span className={`flex items-center gap-1 ${p.done === p.total ? 'text-ok' : ''}`}><CheckSquare size={12} />{p.done}/{p.total} · {Math.round((p.done / p.total) * 100)}%</span>}
          {c.comments.length > 0 && <span className="flex items-center gap-1"><MessageSquare size={12} />{c.comments.length}</span>}
          {c.attachments.length > 0 && <span className="flex items-center gap-1"><Paperclip size={12} />{c.attachments.length}</span>}
        </div>
      )}
    </>
  );
});

// орыс пернетақтасымен жазса да табылсын
const FOLD: Record<string, string> = { ә: 'а', ғ: 'г', қ: 'к', ң: 'н', ө: 'о', ұ: 'у', ү: 'у', һ: 'х', і: 'и', ё: 'е' };
const fold = (s: string) => s.toLowerCase().replace(/[әғқңөұүһіё]/g, (c) => FOLD[c]);
const textOf = (c: TCard) => fold([c.title, c.desc, ...c.checklists.flatMap((l) => [l.title, ...l.items.map((i) => i.text)]), ...c.comments.map((m) => m.text), ...c.labels.map((l) => l.name)].join(' '));

// сүзгі
const NOFILTER = { label: '', due: '', check: '' };
function passes(c: TCard, f: typeof NOFILTER) {
  if (f.label && !c.labels.some((l) => `${l.name}|${l.color}` === f.label)) return false;
  const t = Date.parse(c.due), now = Date.now();
  if (f.due === 'none' && c.due) return false;
  if (f.due === 'done' && !c.dueDone) return false;
  if (f.due === 'over' && !(c.due && !c.dueDone && t < now)) return false;
  if (f.due === 'week' && !(c.due && !c.dueDone && t >= now && t < now + 7 * 864e5)) return false;
  const p = progress(c);
  if (f.check === 'open' && !(p.total && p.done < p.total)) return false;
  if (f.check === 'done' && !(p.total && p.done === p.total)) return false;
  return !(f.check === 'none' && p.total);
}

export function useNarrow() {
  const q = '(max-width: 767px)';
  const [narrow, set] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return narrow;
}

// control: тақта «Доска контроля» бетінің өзі ретінде ашылады
export default function Board({ id, cardId, go, control, work }: { id: string; cardId?: string; go: (p: string) => void; control?: boolean; work?: boolean }) {
  const base = work ? 'kaizen/board' : control ? 'constitution' : `settings/trello/${id}`;
  const version = store.useVersion();
  const board = store.useRec<'tboard'>(id);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(NOFILTER);
  const [filtering, setFiltering] = useState(false);
  const active = Object.values(filter).filter(Boolean).length;
  const [panel, setPanel] = useState<'' | 'board' | 'archive' | string>('');
  const { root, drag, clicked } = useDrag((d) => (d.kind === 'card' ? act.moveCard(d.id, d.listId, d.index) : act.moveList(d.id, d.index)));
  const { lists, cards } = React.useMemo(() => {
    const lists = act.listsOf(id), cards = new Map<string, (TCard & { id: string })[]>(lists.map((l) => [l.id, []]));
    for (const r of store.allRecords()) if (r.kind === 'tcard' && !r.deleted) { const c = r.data as TCard; if (c.boardId === id && !c.closed) cards.get(c.listId)?.push({ ...c, id: r.id }); }
    cards.forEach((x) => x.sort(byPos));
    return { lists, cards };
  }, [version, id]);
  const [sent, setSent] = useState('');
  // телефонда тізімдер бірінің астында тұрады, атауын басқанда ашылады
  const vertical = useNarrow();
  const openKey = `tos:open:${id}`;
  const [opened, setOpened] = useState<string[]>(() => { try { return JSON.parse(sessionStorage.getItem(openKey) || (work ? '["tlist:work-ideas"]' : '[]')); } catch { return []; } });
  const show = (l: string, on: boolean) => setOpened((old) => { const next = on ? [...new Set([...old, l])] : old.filter((x) => x !== l); try { sessionStorage.setItem(openKey, JSON.stringify(next)); } catch { /* жеке режим */ } return next; });
  useEffect(() => setPanel(''), [id]);
  if (!board) return <div className="flex flex-col gap-3"><Empty>Тақта табылмады.</Empty><button className="btn self-start" onClick={() => go('settings/trello')}>Тақталарға оралу</button></div>;

  const words = fold(query).split(/\s+/).filter(Boolean);
  // іздегенде бағандар емес, бір тізім шығады: атауы сәйкес келгені бірінші
  const found = words.length || active ? lists.flatMap((l) => (cards.get(l.id) ?? []).map((c) => ({ c, list: l.title }))).filter(({ c }) => { const x = textOf(c); return words.every((w) => x.includes(w)) && passes(c, filter); })
    .sort((a, b) => Number(words.every((w) => fold(b.c.title).includes(w))) - Number(words.every((w) => fold(a.c.title).includes(w)))) : null;
  const labels = new Map([...board.labels, ...[...cards.values()].flat().flatMap((c) => c.labels)].map((l) => [`${l.name}|${l.color}`, l.name || COLOR_NAMES[l.color.split('_')[0]] || l.color]));
  const pick = (key: keyof typeof NOFILTER, name: string, options: [string, string][]) => (
    <label className="lbl">{name}<select className="input min-h-[44px]" value={filter[key]} onChange={(e) => setFilter({ ...filter, [key]: e.target.value })}><option value="">Бәрі</option>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
  );
  const open = (c: string) => { if (!clicked()) return; sessionStorage.setItem('tos:tcard', c); go(`${base}/${c}`); };
  const close = () => { if (sessionStorage.getItem('tos:tcard') === cardId) { sessionStorage.removeItem('tos:tcard'); history.back(); } else location.replace(`#/${base}`); };
  const cardEl = (c: TCard & { id: string }) => (
    <div key={c.id} data-card={c.id} data-drag={`card:${c.id}`} role="button" tabIndex={0}
      onClick={() => open(c.id)} onKeyDown={(e) => e.key === 'Enter' && open(c.id)}
      className={`tcard ${drag?.id === c.id ? 'hidden' : ''}`}><Face c={c} /></div>
  );
  const placeholder = <div key="ph" className="shrink-0 rounded-lg border-2 border-dashed border-accent bg-accent-soft" style={{ height: drag?.h }} />;
  const column = (l: TList & { id: string }) => {
    const items = cards.get(l.id) ?? [], rest = drag?.kind === 'card' ? items.filter((c) => c.id !== drag.id) : items;
    const nodes = items.map(cardEl);
    // орынбасар сүйреліп жатқан карточканы есептемей қойылады
    if (drag?.kind === 'card' && drag.listId === l.id) { const before = rest[drag.index]; nodes.splice(before ? items.indexOf(before) : items.length, 0, placeholder); }
    const isOpen = !vertical || lists.length === 1 || opened.includes(l.id), name = l.title || 'Атаусыз тізім';
    const toggle = () => { if (vertical && clicked()) show(l.id, !isOpen); };
    return (
      <section key={l.id} data-col={l.id} data-open={isOpen} className={`tlist ${drag?.kind === 'list' && drag.id === l.id ? '!hidden' : ''} ${vertical && drag?.kind === 'card' && drag.listId === l.id ? '!border-accent' : ''}`} aria-label={l.title}>
        <header className="flex items-center gap-1">
          {vertical && <button className="icon-btn shrink-0" aria-label={`${name}: ${isOpen ? 'жабу' : 'ашу'}`} aria-expanded={isOpen} onClick={toggle}>{isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}</button>}
          <h2 data-drag={`list:${l.id}`} onClick={toggle} className={`min-w-0 flex-1 cursor-pointer select-none px-1 font-semibold [overflow-wrap:anywhere] ${vertical ? 'flex min-h-[44px] items-center justify-between gap-2 text-base' : 'text-sm'}`}>{name} <span className="text-mute">{items.length}</span></h2>
          <button className="icon-btn" aria-label={`${l.title}: тізім мәзірі`} onClick={() => setPanel(l.id)}><MoreHorizontal size={16} /></button>
        </header>
        <div data-cards hidden={!isOpen} className="flex min-h-[8px] flex-col gap-2 overflow-y-auto">{nodes}</div>
        {isOpen && <AddForm multi label="Карточка қосу" placeholder="Карточка атауы" onAdd={(v) => act.addCard(l.id, v)} />}
      </section>
    );
  };
  const columns = lists.map(column);
  // сүйреліп жатқан элемент DOM-да қалады (жасырылады), әйтпесе саусақпен сүйреу үзіледі
  if (drag?.kind === 'list') { const before = lists.filter((l) => l.id !== drag.id)[drag.index]; columns.splice(before ? lists.indexOf(before) : lists.length, 0, <div key="ph" className="tlist !border-2 !border-dashed !border-accent" style={{ height: drag.h }} />); }
  const ghost = drag?.kind === 'card' ? (cards.get([...cards.keys()].find((k) => cards.get(k)!.some((c) => c.id === drag.id)) ?? '') ?? []).find((c) => c.id === drag.id) : undefined;
  const send = async (target: 'strategy' | 'control') => {
    const mine = <T,>(kind: string) => store.allRecords().filter((r) => r.kind === kind && !r.deleted && (r.data as any).boardId === id).map((r) => ({ ...(r.data as T), id: r.id }));
    const writes: Write[] = target === 'strategy' ? toStrategy(mine('tlist'), mine('tcard'), store.rawRecord) : toControlBoard(board!.title, mine('tlist'), mine('tcard'), store.rawRecord);
    const count = store.allRecords().filter((r) => !r.deleted).length;
    await store.saveSnapshot({ name: `${todayKZ()} бөлімге көшіру алдында`, json: exportJSON(), count }, true).catch(() => {});
    writes.forEach((w) => store.put(w.kind, w.id, w.data as never));
    const n = writes.filter((w) => w.kind !== 'zone').length;
    setSent(!n ? (target === 'control' ? 'Жаңа ереже не алгоритм жоқ.' : 'Жаңа ештеңе жоқ: бәрі бұрын көшірілген.') : target === 'strategy' ? `Стратегияға көшірілді: ${n} бөлім.` : `Доска контроляға көшірілді: ${n} карточка.`);
  };
  const menuList = lists.find((l) => l.id === panel), menuIndex = lists.findIndex((l) => l.id === panel);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <header className="flex flex-wrap items-center gap-2">
        {!control && !work && <button className="icon-btn" aria-label="Тақталарға оралу" onClick={() => go('settings/trello')}><ArrowLeft size={18} /></button>}
        {!work && <><span className="h-4 w-4 shrink-0 rounded" style={{ background: colorOf(board.color) }} />
        <h1 className="min-w-0 flex-1 truncate text-xl font-bold">{control ? 'Доска контроля' : board.title}</h1></>}
        <input className="input !w-full" type="search" placeholder="Іздеу: сөз жазыңыз" aria-label="Карточка іздеу" value={query} onChange={(e) => setQuery(e.target.value)} />
        {!work && <>
        <button className={`btn ${active ? 'primary' : ''}`} aria-expanded={filtering} onClick={() => setFiltering(!filtering)}><Filter size={16} />Сүзгі{active ? ` (${active})` : ''}</button>
        <button className="btn" onClick={() => setPanel('board')}><MoreHorizontal size={16} />Тақта</button>
        <button className="btn" onClick={() => setPanel('archive')}><Archive size={16} />Архив</button>
        </>}
        {work && <button className="btn" onClick={() => setPanel('archive')}><Archive size={16} />Архив</button>}
      </header>
      {filtering && (
        <div className="card !gap-2 !p-3" data-filter>
          {pick('label', 'Белгі', [...labels])}
          {pick('due', 'Мерзім', [['over', 'Мерзімі өткен'], ['week', '7 күн ішінде'], ['done', 'Орындалды'], ['none', 'Мерзімі жоқ']])}
          {pick('check', 'Чек-лист', [['open', 'Аяқталмаған'], ['done', 'Толық орындалған'], ['none', 'Чек-листсіз']])}
          {!!active && <button className="btn self-start" onClick={() => setFilter(NOFILTER)}>Тазалау</button>}
        </div>
      )}
      {found && (
        <div className="flex flex-col gap-2" data-found>
          <p className="muted">Табылды: {found.length}</p>
          {found.map(({ c, list }) => (
            <button key={c.id} className="tcard text-left" onClick={() => go(`${base}/${c.id}`)}><b className="block break-words">{c.title}</b><span className="text-xs text-mute">{list}</span></button>
          ))}
        </div>
      )}
      <div ref={root} className="tboard" data-vertical={vertical ? '' : undefined} hidden={!!found} data-dragging={drag ? '' : undefined}>
        {columns}
        <div className={vertical ? '' : 'w-64 shrink-0 self-start'}><AddForm label="Тізім қосу" placeholder="Тізім атауы" onAdd={(v) => { act.addList(id, v); const made = act.listsOf(id).at(-1); if (made) show(made.id, true); }} /></div>
      </div>
      {drag && (
        <div className="pointer-events-none fixed z-40 rotate-2 opacity-90" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w }}>
          {drag.kind === 'card' && ghost ? <div className="tcard shadow-xl"><Face c={ghost} /></div> : <div className="tlist !h-24 shadow-xl"><h2 className="px-1 text-sm font-semibold">{lists.find((l) => l.id === drag.id)?.title}</h2></div>}
        </div>
      )}
      {cardId && <CardModal key={cardId} id={cardId} onClose={close} onBoard={(b) => location.replace(`#/settings/trello/${b}/${cardId}`)} />}
      {menuList && (
        <Drawer title="Тізім" onClose={() => setPanel('')}>
          <label className="lbl">Атауы<input className="input" value={menuList.title} onChange={(e) => store.patch('tlist', menuList.id, { title: e.target.value })} /></label>
          <div className="flex flex-wrap gap-2">
            <button className="btn" disabled={menuIndex === 0} onClick={() => act.moveList(menuList.id, menuIndex - 1)}>{vertical ? '↑ Жоғары' : '← Солға'}</button>
            <button className="btn" disabled={menuIndex === lists.length - 1} onClick={() => act.moveList(menuList.id, menuIndex + 1)}>{vertical ? '↓ Төмен' : 'Оңға →'}</button>
            <button className="btn" onClick={() => { store.patch('tlist', menuList.id, { closed: true }); setPanel(''); }}><Archive size={15} />Архивтеу</button>
            <DeleteButton label="Тізімді жою" onDelete={() => { act.removeList(menuList.id); setPanel(''); }} />
          </div>
        </Drawer>
      )}
      {panel === 'board' && (
        <Drawer title="Тақта" onClose={() => { setPanel(''); setSent(''); }}>
          <label className="lbl">Атауы<input className="input" value={board.title} onChange={(e) => store.patch('tboard', id, { title: e.target.value })} /></label>
          <label className="lbl">Сипаттамасы<textarea className="input grow-area" rows={4} value={board.desc} onChange={(e) => store.patch('tboard', id, { desc: e.target.value })} /></label>
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={() => { store.patch('tboard', id, { closed: !board.closed }); setPanel(''); }}><Archive size={15} />{board.closed ? 'Архивтен шығару' : 'Тақтаны архивтеу'}</button>
            <DeleteButton label="Тақтаны жою" onDelete={() => { act.removeBoard(id); go(control ? 'constitution' : 'settings/trello'); }} />
          </div>
          {control && <button className="btn self-start" onClick={() => go('constitution/old')}>Ескі доска материалдары</button>}
          {!control && <section className="flex flex-col gap-2 border-t border-line pt-3">
            <h3 className="font-semibold">Қосымшаның бөліміне көшіру</h3>
            <p className="muted">Тізімдер бөлімдерге, карточкалар тармақтарға айналады. Доска контроляға тек ережелер мен алгоритмдер өтеді (тізім не карточка атауында «ереже», «правило» не «алгоритм» болуы керек). Trello бөліміндегі түпнұсқа өзгермейді.</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn primary" onClick={() => send('strategy')}>Стратегия бөліміне</button>
              <button className="btn primary" onClick={() => send('control')}>Доска контроляға</button>
            </div>
            {sent && <p role="status" className="text-sm font-semibold">{sent}</p>}
          </section>}
        </Drawer>
      )}
      {panel === 'archive' && <ArchivePanel boardId={id} board={board} onClose={() => setPanel('')} onOpen={(c) => { setPanel(''); go(`${base}/${c}`); }} />}
    </div>
  );
}

function ArchivePanel({ boardId, onClose, onOpen }: { boardId: string; board: TBoard; onClose: () => void; onOpen: (c: string) => void }) {
  store.useVersion();
  const mine = store.allRecords().filter((r) => (r.kind === 'tlist' || r.kind === 'tcard') && r.data && (r.data as TList).boardId === boardId);
  const lists = mine.filter((r) => r.kind === 'tlist');
  const openList = new Set(lists.filter((r) => !r.deleted && !(r.data as TList).closed).map((r) => r.id));
  const closedLists = lists.filter((r) => !r.deleted && (r.data as TList).closed);
  // архивтегі тізімнің карточкалары тізіммен бірге қайтады, сондықтан бөлек көрсетілмейді
  const inClosed = new Set(closedLists.map((r) => r.id));
  const cards = mine.filter((r) => r.kind === 'tcard' && !r.deleted && ((r.data as TCard).closed || (!openList.has((r.data as TCard).listId) && !inClosed.has((r.data as TCard).listId))));
  const gone = mine.filter((r) => r.kind === 'tcard' && r.deleted);
  return (
    <Drawer title="Архив" onClose={onClose}>
      {!closedLists.length && !cards.length && !gone.length && <Empty>Архив бос.</Empty>}
      {closedLists.map((r) => <div key={r.id} className="row justify-between bg-soft"><span className="min-w-0 truncate">Тізім: {(r.data as TList).title}</span><button className="btn shrink-0" onClick={() => store.patch('tlist', r.id, { closed: false })}><RotateCcw size={14} />Қайтару</button></div>)}
      {cards.map((r) => <div key={r.id} className="row justify-between bg-soft" data-archived={r.id}><button className="min-w-0 truncate text-left" onClick={() => onOpen(r.id)}>{(r.data as TCard).title}</button><button className="btn shrink-0" onClick={() => act.reattach(r.id, r.data as TCard)}><RotateCcw size={14} />Қайтару</button></div>)}
      {gone.length > 0 && <h3 className="font-semibold">Жойылған карточкалар</h3>}
      {gone.map((r) => <div key={r.id} className="row justify-between bg-soft"><span className="min-w-0 truncate">{(r.data as TCard).title}</span><button className="btn shrink-0" onClick={() => act.restoreCard(r)}><RotateCcw size={14} />Қалпына келтіру</button></div>)}
    </Drawer>
  );
}
