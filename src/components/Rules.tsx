// Басты беттегі «Ережелер мен алгоритмдер»: «Зона Контроля» тақтасындағы карточкалардың қарапайым тізімі.
// Деректер тақтаның өзінде сақталады, мұнда тек көрсетіледі және өзгертіледі.
import React, { useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import * as store from '../lib/store';
import { byPos, type TCard } from '../trello/model';
import { parseBoard, planImport, hash } from '../trello/importer';
import { isPatch, applyPatch } from '../trello/checkpatch';
import { saveSource } from '../trello/source';
import { exportJSON } from '../lib/backup';
import { todayKZ, shortDate } from '../lib/dates';
import { zoneBoard, boards, addCard, addList, moveCard, cardsOf, uid } from '../trello/actions';
import { useDrag, type Drag } from '../trello/useDrag';
import { Card } from './ui';

const FOLD: Record<string, string> = { ә: 'а', ғ: 'г', қ: 'к', ң: 'н', ө: 'о', ұ: 'у', ү: 'у', һ: 'х', і: 'и', ё: 'е' };
const fold = (s: string) => s.toLowerCase().replace(/[әғқңөұүһіё]/g, (c) => FOLD[c]);
const RULE_LIST = /систем|жүйе|окружени|люди|адамдар|денсаул|здоров|про прав|құқық|финанс|қаржы|алгоритм|правил|ереже/i;
const RULE_TITLE = /алгоритм|ереже|правил|^\W*(закон|заң)/i;
const textOf = (c: TCard) => fold([c.title, c.desc, ...c.checklists.flatMap((l) => [l.title, ...l.items.map((i) => i.text)]), ...c.comments.map((m) => m.text)].join(' '));

type C = TCard & { id: string };
const SECTIONS: [string, RegExp, string][] = [
  ['Не істеу керек?', /не\s*істеу|что\s+(нужно\s+|надо\s+)?делать/i, 'text-ok'],
  ['Не істемеу керек?', /не\s*істемеу|не\s+делать|нельзя/i, 'text-bad'],
];

function Adder({ label, onAdd }: { label: string; onAdd: (text: string) => void }) {
  const [v, setV] = useState('');
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(''); } }}>
      <input className="input" placeholder={label} aria-label={label} value={v} onChange={(e) => setV(e.target.value)} />
      <button className="btn">Қосу</button>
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
      <button type="button" className="btn self-start" onClick={() => file.current?.click()}>Trello файлын жүктеу</button>
      <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Trello файлы" onChange={pick} />
      {msg && <p className="muted" role="status">{msg}</p>}
    </div>
  );
}

function Editor({ c, groups }: { c: C; groups: { id: string; title: string }[] }) {
  const set = (p: Partial<TCard>) => store.patch('tcard', c.id, p);
  const setList = (id: string, items: TCard['checklists'][number]['items']) => set({ checklists: c.checklists.map((l) => (l.id === id ? { ...l, items } : l)) });
  const item = (text: string) => ({ id: uid(), text, done: false, pos: Date.now(), due: '' });
  // әр карточкада екі тұрақты бөлім; қалған чек-листтер олардан кейін тұрады
  const fixed = SECTIONS.map(([title, re, tone]) => ({ title, tone, l: c.checklists.find((l) => re.test(l.title)) }));
  const rest = c.checklists.filter((l) => !fixed.some((f) => f.l === l)).map((l) => ({ title: l.title || 'Чек-лист', tone: '', l }));
  const sections = [...fixed, ...rest];
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-line p-3">
      <label className="lbl">Атауы<textarea className="input [field-sizing:content]" rows={2} value={c.title} onChange={(e) => set({ title: e.target.value })} /></label>
      <label className="lbl">Басталған күні<input type="date" className="input" value={day(c.start)} onChange={(e) => set({ start: e.target.value })} /></label>
      {day(c.createdAt) && <span className="muted">Жазылған күні: {shortDate(day(c.createdAt))}</span>}
      {!c.checklists.some((l) => l.items.length) && (<><p className="muted">Trello-да толтырған болсаңыз, файлды жүктеңіз.</p><Upload /></>)}
      <label className="lbl">Категория<select className="input" value={c.listId} onChange={(e) => moveCard(c.id, e.target.value, cardsOf(e.target.value).length)}>{groups.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select></label>
      <label className="lbl">Мәтіні<textarea className="input" rows={Math.min(10, Math.max(2, c.desc.split('\n').length))} value={c.desc} onChange={(e) => set({ desc: e.target.value })} /></label>
      {sections.map(({ title, tone, l }) => (
        <div key={l?.id ?? title} className="flex flex-col gap-2" data-section={title}>
          <b className={tone}>{title}</b>
          {l?.items.map((i) => (
            <div key={i.id} className="flex items-start gap-2">
              <input type="checkbox" className="mt-2.5 h-5 w-5 shrink-0" aria-label={`Белгілеу: ${i.text}`} checked={i.done} onChange={(e) => setList(l.id, l.items.map((x) => (x.id === i.id ? { ...x, done: e.target.checked } : x)))} />
              <textarea className="input [field-sizing:content]" rows={2} aria-label="Тармақ" value={i.text} onChange={(e) => setList(l.id, l.items.map((x) => (x.id === i.id ? { ...x, text: e.target.value } : x)))} />
              <button className="mt-2.5 shrink-0 text-mute" aria-label="Тармақты жою" onClick={() => setList(l.id, l.items.filter((x) => x.id !== i.id))}><Trash2 size={16} /></button>
            </div>
          ))}
          <Adder label={`Қосу: ${title}`} onAdd={(t) => (l ? setList(l.id, [...l.items, item(t)]) : set({ checklists: [...c.checklists, { id: uid(), title, pos: Date.now(), items: [item(t)] }] }))} />
        </div>
      ))}
      <b>Комментарий</b>
      <Adder label="Комментарий жазу" onAdd={(text) => set({ comments: [...c.comments, { id: uid(), author: '', date: new Date().toISOString(), text }] })} />
      {[...c.comments].reverse().map((m) => (
        <div key={m.id} className="flex items-start justify-between gap-2 text-sm">
          <span className="min-w-0 whitespace-pre-wrap break-words">{m.text}{m.date && <span className="muted block">{new Date(m.date).toLocaleDateString('ru-RU')}</span>}</span>
          <button className="shrink-0 text-mute" aria-label="Комментарийді жою" onClick={() => set({ comments: c.comments.filter((x) => x.id !== m.id) })}><Trash2 size={14} /></button>
        </div>
      ))}
      <button className="btn danger self-start" onClick={() => store.remove(c.id)}><Trash2 size={14} />Өшіру (себетке)</button>
    </div>
  );
}

export function Rules({ go }: { go: (p: string) => void }) {
  store.useVersion();
  const board = zoneBoard();
  if (!board) return (
    <Card title="Ережелер мен алгоритмдер">
      <p className="muted">«Зона Контроля» тақтасы бұл құрылғыда жоқ. Trello-дан экспортталған JSON файлын жүктеңіз.</p>
      <button className="btn self-start" onClick={() => go('settings/trello')}>Тақтаны жүктеу</button>
    </Card>
  );
  return <Groups key={board.id} boardId={board.id} />;
}

function Groups({ boardId }: { boardId: string }) {
  const lists = store.useList('tlist'), cards = store.useList('tcard');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState('');
  const [group, setGroup] = useState('');
  // қосымшада ашылған тізім (src бос) — пайдаланушының жаңа категориясы
  const all = lists.filter((l) => l.boardId === boardId && !l.closed).sort(byPos).map((l) => {
    const category = !l.src || RULE_LIST.test(l.title);
    return { l, category, cards: cards.filter((c) => c.listId === l.id && !c.closed && (category || RULE_TITLE.test(c.title))).sort(byPos) };
  });
  const words = fold(query).split(/\s+/).filter(Boolean);
  const shown = all.map((g) => ({ ...g, cards: words.length ? g.cards.filter((c) => words.every((w) => textOf(c).includes(w))) : g.cards }))
    .filter((g) => g.cards.length || (!words.length && g.category));
  const targets = all.filter((g) => g.category || g.cards.length).map((g) => g.l);

  const drop = (d: Drag) => {
    const to = all.find((g) => g.l.id === d.listId), card = store.get<'tcard'>(d.id);
    // категория емес тізімге қарапайым карточка түссе, көрінбей қалар еді
    if (!to || !card || (!to.category && card.listId !== d.listId && !RULE_TITLE.test(card.title))) return;
    const full = cardsOf(d.listId).filter((c) => c.id !== d.id);
    const visible = (shown.find((g) => g.l.id === d.listId)?.cards ?? []).filter((c) => c.id !== d.id);
    const expanded = !!words.length || group === d.listId;
    const next = expanded ? visible[d.index] : undefined;
    moveCard(d.id, d.listId, next ? full.findIndex((c) => c.id === next.id) : full.length);
    setGroup(d.listId);
  };
  const { root, drag, clicked } = useDrag(drop);

  const row = (c: C) => {
    const items = c.checklists.flatMap((l) => l.items);
    return (
      <div key={c.id} data-card={c.id} className={`flex min-w-0 flex-col gap-1 ${drag?.id === c.id ? 'opacity-40' : ''}`} data-rule={c.title}>
        <button data-drag={`card:${c.id}`} className="row min-w-0 select-none !items-start border border-line [-webkit-touch-callout:none]" aria-expanded={open === c.id} onClick={() => clicked() && setOpen(open === c.id ? '' : c.id)}>
          <span aria-hidden>{open === c.id ? '▾' : '▸'}</span>
          <span className="min-w-0 flex-1 break-words">{c.title}{day(c.start) && <span className="muted block">{shortDate(day(c.start))} бастап</span>}</span>
          {!!items.length && <span className="muted shrink-0 tabular-nums">☑ {items.length}</span>}
        </button>
        {open === c.id && <Editor c={c} groups={targets} />}
      </div>
    );
  };
  const empty = all.every((g) => g.cards.every((c) => !c.checklists.length));
  return (
    <Card title="Ережелер мен алгоритмдер">
      <input className="input" type="search" placeholder="Іздеу" aria-label="Ереже іздеу" value={query} onChange={(e) => setQuery(e.target.value)} />
      <p className="muted">Жылжыту: карточканы басып тұрып сүйреңіз.</p>
      {empty && <p className="muted">Карточкалардың бірде-бірінде чек-лист жоқ. Төмендегі батырмамен чек-лист файлын жүктесеңіз, толады.</p>}
      <div ref={root} data-vertical="" className="flex min-w-0 flex-col gap-1">
        {shown.map(({ l, category, cards }) => {
          const isOpen = !!words.length || group === l.id;
          return (
            <div key={l.id} data-col={l.id} data-group={l.title} className={`flex min-w-0 flex-col gap-1 rounded-lg ${drag && drag.listId === l.id ? 'bg-line' : ''}`}>
              <button className="row justify-between font-semibold" aria-expanded={isOpen} onClick={() => setGroup(group === l.id ? '' : l.id)}>
                <span className="min-w-0 break-words">{isOpen ? '▾' : '▸'} {l.title}</span><span className="muted tabular-nums">{cards.length}</span>
              </button>
              {isOpen && <div data-cards className="flex flex-col gap-1">{cards.map(row)}</div>}
              {isOpen && !words.length && category && <Adder label="Жаңа ереже немесе алгоритм" onAdd={(t) => { addCard(l.id, t); const id = cardsOf(l.id).at(-1)?.id; if (id) store.patch('tcard', id, { start: todayKZ() }); }} />}
              {isOpen && !words.length && !l.src && (
                <div className="flex gap-2">
                  <input className="input" aria-label="Категория атауы" value={l.title} onChange={(e) => store.patch('tlist', l.id, { title: e.target.value })} />
                  {!cardsOf(l.id).length && <button className="btn danger" onClick={() => store.remove(l.id)}>Өшіру</button>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {!shown.length && <p className="muted">{words.length ? 'Ештеңе табылмады' : 'Ереже немесе алгоритм жоқ'}</p>}
      {!words.length && <Adder label="Жаңа категория" onAdd={(t) => addList(boardId, t)} />}
      <Upload />
      {drag && <div className="pointer-events-none fixed z-50 rounded-lg border border-line bg-card px-3 py-2 text-sm shadow-lg" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w }}>{store.get<'tcard'>(drag.id)?.title}</div>}
    </Card>
  );
}
