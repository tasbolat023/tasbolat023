// Басты беттегі «Ережелер мен алгоритмдер»: «Зона Контроля» тақтасындағы карточкалар (телефонға бейімделген).
// Деректер тақтаның өзінде сақталады, мұнда тек көрсетіледі және өзгертіледі.
import React, { useRef, useState } from 'react';
import { Car, ChevronDown, ChevronRight, Columns3, Folder, HeartPulse, Pencil, Plus, Search, Settings2, Star, Users, Wallet, X } from 'lucide-react';
import * as store from '../lib/store';
import { byPos, type TCard } from '../trello/model';
import { parseBoard, planImport, hash } from '../trello/importer';
import { isPatch, applyPatch } from '../trello/checkpatch';
import { saveSource } from '../trello/source';
import { exportJSON } from '../lib/backup';
import { todayKZ, shortDate } from '../lib/dates';
import { zoneBoard, boards, addCard, addList, moveCard, cardsOf, uid } from '../trello/actions';
import { useDrag, type Drag } from '../trello/useDrag';
import { Card, DeleteButton, Tabs } from './ui';
import CardModal from '../trello/CardModal';

const FOLD: Record<string, string> = { ә: 'а', ғ: 'г', қ: 'к', ң: 'н', ө: 'о', ұ: 'у', ү: 'у', һ: 'х', і: 'и', ё: 'е' };
const fold = (s: string) => s.toLowerCase().replace(/[әғқңөұүһіё]/g, (c) => FOLD[c]);
const RULE_LIST = /систем|жүйе|окружени|люди|адамдар|денсаул|здоров|про прав|құқық|финанс|қаржы|алгоритм|правил|ереже/i;
const RULE_TITLE = /алгоритм|ереже|правил|^\W*(закон|заң)/i;
const textOf = (c: TCard) => fold([c.title, c.desc, ...c.checklists.flatMap((l) => [l.title, ...l.items.map((i) => i.text)]), ...c.comments.map((m) => m.text)].join(' '));

type C = TCard & { id: string };
function Adder({ label, onAdd }: { label: string; onAdd: (text: string) => void }) {
  const [v, setV] = useState('');
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(''); } }}>
      <input className="input" placeholder={label} aria-label={label} value={v} onChange={(e) => setV(e.target.value)} />
      <button className="btn min-h-[44px] shrink-0">Қосу</button>
    </form>
  );
}

const day = (s: string) => (s && !Number.isNaN(Date.parse(s)) ? todayKZ(Date.parse(s)) : '');

// Trello-дан экспортталған JSON файлын басты беттен бірден жүктеу
function Upload() {
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    try {
      const json = await f.text(), data = JSON.parse(json);
      if (isPatch(data)) {
        const n = store.allRecords().filter((r) => !r.deleted).length;
        if (n) await store.saveSnapshot({ name: `${todayKZ()} чек-лист жүктеу алдында`, json: exportJSON(), count: n }, true);
        const r = applyPatch(data);
        setMsg(store.storageError() || (r.items ? `Дайын: ${r.filled + r.created} карточкаға ${r.items} тармақ қосылды.` : 'Бәрі бұрыннан толтырулы, жаңа тармақ жоқ.'));
        return;
      }
      const parsed = parseBoard(data);
      await saveSource({ key: `${parsed.id}:${hash(json)}`, title: parsed.title, at: new Date().toISOString(), json });
      const count = store.allRecords().filter((r) => !r.deleted).length;
      if (count) await store.saveSnapshot({ name: `${todayKZ()} Trello импорты алдында`, json: exportJSON(), count }, true);
      const plan = planImport([parsed], store.rawRecord, boards().at(-1)?.pos ?? 0);
      store.writeRaw(plan.write);
      const items = parsed.cards.reduce((n, c) => n + c.checklists.reduce((m, l) => m + l.items.length, 0), 0);
      setMsg(store.storageError() || `«${parsed.title}»: файлда ${parsed.cards.length} карточка, ${items} чек-лист тармағы. Қосылды: ${plan.added}, толықты: ${plan.updated}.`);
    } catch { setMsg('Бұл файл Trello тақтасының JSON экспорты емес. Ештеңе өзгерген жоқ.'); }
  };
  return (
    <div className="flex flex-col gap-1">
      <button type="button" className="btn min-h-[44px] self-start" onClick={() => file.current?.click()}>Trello файлын жүктеу</button>
      <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Trello файлы" onChange={pick} />
      {msg && <p className="muted" role="status">{msg}</p>}
    </div>
  );
}

// категория белгісі мен түсі (атауына қарай)
const LOOK: [RegExp, typeof Folder, string][] = [
  [/денсаул|здоров/i, HeartPulse, '#e5534b'], [/окружени|люди|адам/i, Users, '#8270db'], [/систем|жүйе/i, Settings2, '#2f81f7'],
  [/прав|құқық/i, Car, '#d29922'], [/финанс|қаржы/i, Wallet, '#2ea043'],
];
const lookOf = (title: string) => LOOK.find(([re]) => re.test(title)) ?? [null, Folder, '#8c9bab'] as const;

// іздеу сөзі атауынан басқа жерден табылса, сол жолды көрсетеді
function snippet(c: C, words: string[]) {
  if (words.every((w) => fold(c.title).includes(w))) return '';
  const lines = [...c.desc.split('\n'), ...c.checklists.flatMap((l) => [l.title, ...l.items.map((i) => i.text)]), ...c.comments.map((m) => m.text)];
  const hit = lines.find((t) => words.some((w) => fold(t).includes(w))) ?? '';
  const at = Math.max(0, Math.min(...words.map((w) => fold(hit).indexOf(w)).filter((n) => n >= 0)) - 30);
  return (at > 0 && Number.isFinite(at) ? '…' : '') + hit.slice(Number.isFinite(at) ? at : 0);
}

const RECENT = 'tos:recent';
const readRecent = (): string[] => { try { const v = JSON.parse(localStorage.getItem(RECENT) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

export function Rules({ go }: { go: (p: string) => void }) {
  store.useVersion();
  const board = zoneBoard();
  if (!board) return (
    <Card title="Ережелер мен алгоритмдер">
      <p className="muted">«Зона Контроля» тақтасы бұл құрылғыда жоқ. Trello-дан экспортталған JSON файлын жүктеңіз.</p>
      <button className="btn self-start" onClick={() => go('settings/trello')}>Тақтаны жүктеу</button>
    </Card>
  );
  return <Groups key={board.id} boardId={board.id} go={go} />;
}

function Groups({ boardId, go }: { boardId: string; go: (p: string) => void }) {
  const lists = store.useList('tlist'), cards = store.useList('tcard'), pins = store.useList('pin');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState('');
  const [group, setGroup] = useState('');
  const [tab, setTab] = useState<'all' | 'fav' | 'recent'>('all');
  const [recent, setRecent] = useState(readRecent);
  const [renaming, setRenaming] = useState('');
  const [adding, setAdding] = useState(false);
  const [newIn, setNewIn] = useState('');
  // қосымшада ашылған немесе атауы өзгертілген тізім (src бос) — пайдаланушының категориясы
  const all = lists.filter((l) => l.boardId === boardId && !l.closed).sort(byPos).map((l) => {
    const category = !l.src || RULE_LIST.test(l.title);
    return { l, category, cards: cards.filter((c) => c.listId === l.id && !c.closed && (category || RULE_TITLE.test(c.title))).sort(byPos) };
  });
  const words = fold(query).split(/\s+/).filter(Boolean);
  const shown = all.filter((g) => g.cards.length || g.category);
  const flat = all.flatMap((g) => g.cards);
  const nameOf = (c: C) => all.find((g) => g.l.id === c.listId)?.l.title ?? '';
  const found = words.length ? flat.filter((c) => words.every((w) => textOf(c).includes(w))) : [];
  const favs = new Set(pins.map((p) => p.cardId));
  const toggleFav = (id: string) => (favs.has(id) ? store.remove(`pin:${id}`) : store.put('pin', `pin:${id}`, { cardId: id }));
  const show = (id: string) => {
    const next = [id, ...recent.filter((x) => x !== id)].slice(0, 10);
    setRecent(next); setOpen(id);
    try { localStorage.setItem(RECENT, JSON.stringify(next)); } catch { /* соңғылар тек ыңғайлылық үшін */ }
  };
  const create = (listId: string, title: string) => {
    addCard(listId, title);
    const id = cardsOf(listId).at(-1)?.id;
    if (!id) return;
    store.patch('tcard', id, { start: todayKZ() }); setAdding(false); show(id);
  };

  const drop = (d: Drag) => {
    const to = all.find((g) => g.l.id === d.listId), card = store.get<'tcard'>(d.id);
    // категория емес тізімге қарапайым карточка түссе, көрінбей қалар еді
    if (!to || !card || (!to.category && card.listId !== d.listId && !RULE_TITLE.test(card.title))) return;
    const full = cardsOf(d.listId).filter((c) => c.id !== d.id);
    const visible = to.cards.filter((c) => c.id !== d.id);
    const next = group === d.listId ? visible[d.index] : undefined;
    moveCard(d.id, d.listId, next ? full.findIndex((c) => c.id === next.id) : full.length);
    setGroup(d.listId);
  };
  const { root, drag, clicked } = useDrag(drop);

  const row = (c: C, opts: { drag?: boolean; where?: boolean; hint?: string } = {}) => {
    const n = c.checklists.reduce((m, l) => m + l.items.length, 0);
    const meta = [opts.where && nameOf(c), !!n && `☑ ${n}`, day(c.start) && `${shortDate(day(c.start))} бастап`].filter(Boolean).join(' · ');
    return (
      <div key={c.id} data-card={opts.drag ? c.id : undefined} data-rule={c.title} className={`flex min-w-0 items-stretch border-t border-line ${drag?.id === c.id ? 'opacity-40' : ''}`}>
        <button data-drag={opts.drag ? `card:${c.id}` : undefined} className="min-h-[48px] min-w-0 flex-1 select-none px-3 py-2 text-left [-webkit-touch-callout:none]" onClick={() => clicked() && show(c.id)}>
          <span className="line-clamp-3 break-words text-[15px] leading-snug">{c.title}</span>
          {opts.hint && <span className="line-clamp-2 break-words text-sm text-accent">{opts.hint}</span>}
          {meta && <span className="block text-xs text-mute tabular-nums">{meta}</span>}
        </button>
        <button className="grid w-11 shrink-0 place-items-center text-mute" aria-label={`Таңдаулы: ${c.title}`} aria-pressed={favs.has(c.id)} onClick={() => toggleFav(c.id)}><Star size={18} className={favs.has(c.id) ? 'fill-current text-accent' : ''} /></button>
      </div>
    );
  };
  const flatList = (items: C[], empty: string, hint?: (c: C) => string) => (items.length
    ? <div className="overflow-hidden rounded-xl border border-line [&>:first-child]:border-t-0">{items.map((c) => row(c, { where: true, hint: hint?.(c) }))}</div>
    : <p className="muted py-2">{empty}</p>);
  const current = cards.find((c) => c.id === open && !c.closed);
  const empty = !!flat.length && flat.every((c) => !c.checklists.length);
  const categories = all.filter((g) => g.category).map((g) => g.l);

  return (
    <Card title="Ережелер мен алгоритмдер" action={<button className="icon-btn !h-11 !w-11" aria-label="Жаңа карточка" aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? <X size={20} /> : <Plus size={20} />}</button>}>
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
        <input className="input min-h-[44px] !px-10 [&::-webkit-search-cancel-button]:hidden" type="search" enterKeyHint="search" placeholder="Барлық мәтіннен іздеу" aria-label="Ереже іздеу" value={query} onChange={(e) => setQuery(e.target.value)} />
        {query && <button className="absolute right-0 top-0 grid h-full w-11 place-items-center text-mute" aria-label="Іздеуді тазалау" onClick={() => setQuery('')}><X size={18} /></button>}
      </div>
      {adding && (
        <div className="flex flex-col gap-2 rounded-xl bg-soft p-3">
          <label className="lbl">Қай категорияға<select className="input min-h-[44px]" value={newIn || categories[0]?.id} onChange={(e) => setNewIn(e.target.value)}>{categories.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select></label>
          {categories.length ? <Adder label="Жаңа карточка атауы" onAdd={(t) => create(newIn || categories[0].id, t)} /> : <p className="muted">Алдымен категория қосыңыз.</p>}
        </div>
      )}
      {empty && <p className="muted">Карточкалардың бірде-бірінде чек-лист жоқ. Төмендегі батырмамен чек-лист файлын жүктесеңіз, толады.</p>}
      {!words.length && <Tabs value={tab} onChange={setTab} items={[['all', 'Категориялар'], ['fav', `Таңдаулы ${flat.filter((c) => favs.has(c.id)).length || ''}`], ['recent', 'Соңғы']]} />}
      {!!words.length && <><p className="muted" aria-live="polite">Табылды: {found.length}</p>{flatList(found, 'Ештеңе табылмады', (c) => snippet(c, words))}</>}
      {!words.length && tab === 'fav' && flatList(flat.filter((c) => favs.has(c.id)), 'Жұлдызшаны басқан карточкалар осында жиналады.')}
      {!words.length && tab === 'recent' && flatList(recent.flatMap((id) => flat.find((c) => c.id === id) ?? []), 'Ашқан карточкаларыңыз осында көрінеді.')}
      <div ref={root} data-vertical="" className={`min-w-0 flex-col gap-2 ${!words.length && tab === 'all' ? 'flex' : 'hidden'}`}>
        {shown.map(({ l, category, cards }) => {
          const isOpen = group === l.id;
          const [, Icon, color] = lookOf(l.title);
          return (
            <div key={l.id} data-col={l.id} data-group={l.title} className={`min-w-0 overflow-hidden rounded-xl border ${drag?.listId === l.id ? 'border-accent bg-accent-soft' : 'border-line'}`} style={{ borderLeft: `4px solid ${color}` }}>
              <button className="flex min-h-[56px] w-full items-center gap-3 px-3 text-left" aria-expanded={isOpen} onClick={() => { setGroup(isOpen ? '' : l.id); setRenaming(''); }}>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-soft" style={{ color }}><Icon size={18} /></span>
                <span className="min-w-0 flex-1 break-words font-semibold">{l.title}</span>
                <span className="chip tabular-nums">{cards.length}</span>
                {isOpen ? <ChevronDown size={20} className="shrink-0 text-mute" /> : <ChevronRight size={20} className="shrink-0 text-mute" />}
              </button>
              {isOpen && <div data-cards>{cards.map((c) => row(c, { drag: true }))}</div>}
              {isOpen && (
                <div className="flex flex-col gap-2 border-t border-line p-2">
                  {!cards.length && <p className="muted px-1">Әзірге карточка жоқ.</p>}
                  {category && <Adder label="Жаңа ереже немесе алгоритм" onAdd={(t) => create(l.id, t)} />}
                  {renaming === l.id ? (
                    <div className="flex gap-2">
                      {/* атауы өзгерген категория ережелер тізімінде қалуы үшін src тазаланады */}
                      <input className="input" aria-label="Категория атауы" autoFocus value={l.title} onChange={(e) => store.patch('tlist', l.id, { title: e.target.value, ...(category && { src: '' }) })} />
                      <button className="btn min-h-[44px] shrink-0" onClick={() => setRenaming('')}>Дайын</button>
                    </div>
                  ) : <button className="btn min-h-[44px] self-start !bg-transparent text-mute" onClick={() => setRenaming(l.id)}><Pencil size={15} />Атауын өзгерту</button>}
                  {renaming === l.id && !cardsOf(l.id).length && <DeleteButton label="Категорияны өшіру" onDelete={() => store.remove(l.id)} />}
                </div>
              )}
            </div>
          );
        })}
        {!shown.length && <p className="muted">Ереже немесе алгоритм жоқ</p>}
        {!!shown.length && <p className="muted">Жылжыту: карточканы басып тұрып сүйреңіз.</p>}
        <Adder label="Жаңа категория" onAdd={(t) => addList(boardId, t)} />
      </div>
      {!words.length && tab === 'all' && <Upload />}
      <button className="btn min-h-[44px] justify-center" onClick={() => go(`settings/trello/${boardId}`)}><Columns3 size={16} />Тақта түрінде ашу (архив, сүзгі)</button>
      {current && <CardModal key={current.id} id={current.id} fav={favs.has(current.id)} onFav={() => toggleFav(current.id)} onClose={() => setOpen('')} onBoard={() => setOpen('')} />}
      {drag && <div className="pointer-events-none fixed z-50 rounded-lg border border-line bg-card px-3 py-2 text-sm shadow-lg" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w }}>{store.get<'tcard'>(drag.id)?.title}</div>}
    </Card>
  );
}
