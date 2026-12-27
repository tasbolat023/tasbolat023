// Басты беттегі «Ережелер мен алгоритмдер»: «Зона Контроля» тақтасындағы карточкалардың қарапайым тізімі.
// Деректер тақтаның өзінде сақталады, мұнда тек көрсетіледі және өзгертіледі.
import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import * as store from '../lib/store';
import { byPos, type TCard } from '../trello/model';
import { zoneBoard, addCard, uid } from '../trello/actions';
import { Card } from './ui';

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
      <button className="btn">Қосу</button>
    </form>
  );
}

function Editor({ c }: { c: C }) {
  const set = (p: Partial<TCard>) => store.patch('tcard', c.id, p);
  const setList = (id: string, items: TCard['checklists'][number]['items']) => set({ checklists: c.checklists.map((l) => (l.id === id ? { ...l, items } : l)) });
  const item = (text: string) => ({ id: uid(), text, done: false, pos: Date.now(), due: '' });
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-line p-3">
      <label className="lbl">Атауы<input className="input" value={c.title} onChange={(e) => set({ title: e.target.value })} /></label>
      <label className="lbl">Мәтіні<textarea className="input" rows={Math.min(10, Math.max(2, c.desc.split('\n').length))} value={c.desc} onChange={(e) => set({ desc: e.target.value })} /></label>
      {c.checklists.map((l) => (
        <div key={l.id} className="flex flex-col gap-2">
          {l.title && <b>{l.title}</b>}
          {l.items.map((i) => (
            <div key={i.id} className="flex items-start gap-2">
              <input type="checkbox" className="mt-2.5 h-5 w-5 shrink-0" aria-label={`Белгілеу: ${i.text}`} checked={i.done} onChange={(e) => setList(l.id, l.items.map((x) => (x.id === i.id ? { ...x, done: e.target.checked } : x)))} />
              <textarea className="input [field-sizing:content]" rows={2} aria-label="Тармақ" value={i.text} onChange={(e) => setList(l.id, l.items.map((x) => (x.id === i.id ? { ...x, text: e.target.value } : x)))} />
              <button className="mt-2.5 shrink-0 text-mute" aria-label="Тармақты жою" onClick={() => setList(l.id, l.items.filter((x) => x.id !== i.id))}><Trash2 size={16} /></button>
            </div>
          ))}
          <Adder label="Жаңа тармақ" onAdd={(t) => setList(l.id, [...l.items, item(t)])} />
        </div>
      ))}
      {!c.checklists.length && <button className="btn self-start" onClick={() => set({ checklists: [{ id: uid(), title: 'Чек-лист', pos: Date.now(), items: [] }] })}>Чек-лист қосу</button>}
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
  const lists = store.useList('tlist'), cards = store.useList('tcard');
  store.useVersion();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState('');
  const [group, setGroup] = useState('');
  const board = zoneBoard();
  if (!board) return (
    <Card title="Ережелер мен алгоритмдер">
      <p className="muted">«Зона Контроля» тақтасы бұл құрылғыда жоқ. Trello-дан экспортталған JSON файлын жүктеңіз.</p>
      <button className="btn self-start" onClick={() => go('settings/trello')}>Тақтаны жүктеу</button>
    </Card>
  );
  const mine = lists.filter((l) => l.boardId === board.id && !l.closed).sort(byPos).map((l) => ({
    l, cards: cards.filter((c) => c.listId === l.id && !c.closed && (RULE_LIST.test(l.title) || RULE_TITLE.test(c.title))).sort(byPos),
  }));
  const words = fold(query).split(/\s+/).filter(Boolean);
  const shown = mine.map((g) => ({ ...g, cards: words.length ? g.cards.filter((c) => words.every((w) => textOf(c).includes(w))) : g.cards }));
  const groups = shown.filter((g) => g.cards.length);
  const row = (c: C) => (
    <div key={c.id} className="flex min-w-0 flex-col gap-1" data-rule={c.title}>
      <button className="row min-w-0 !items-start" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? '' : c.id)}>
        <span aria-hidden>{open === c.id ? '▾' : '▸'}</span><span className="min-w-0 break-words">{c.title}</span>
      </button>
      {open === c.id && <Editor c={c} />}
    </div>
  );
  return (
    <Card title="Ережелер мен алгоритмдер">
      <input className="input" type="search" placeholder="Іздеу" aria-label="Ереже іздеу" value={query} onChange={(e) => setQuery(e.target.value)} />
      {groups.map(({ l, cards }) => {
        const isOpen = !!words.length || group === l.id;
        return (
          <div key={l.id} className="flex min-w-0 flex-col gap-1">
            <button className="row justify-between font-semibold" aria-expanded={isOpen} onClick={() => setGroup(group === l.id ? '' : l.id)}>
              <span>{isOpen ? '▾' : '▸'} {l.title}</span><span className="muted tabular-nums">{cards.length}</span>
            </button>
            {isOpen && cards.map(row)}
            {isOpen && !words.length && <Adder label="Жаңа ереже немесе алгоритм" onAdd={(t) => addCard(l.id, RULE_LIST.test(l.title) || RULE_TITLE.test(t) ? t : `Ереже: ${t}`)} />}
          </div>
        );
      })}
      {!groups.length && <p className="muted">{words.length ? 'Ештеңе табылмады' : 'Ереже немесе алгоритм жоқ'}</p>}
    </Card>
  );
}
