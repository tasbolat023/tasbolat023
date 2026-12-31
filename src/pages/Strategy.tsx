import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULT_SECTIONS } from '../lib/strategy';
import { THEORY, type Block } from '../lib/theory';
import { useDraft } from '../lib/useDraft';
import type { Item, Strategy } from '../lib/types';
import { todayKZ, shortDate } from '../lib/dates';
import { Card, Head, Tabs, Empty, DeleteButton } from '../components/ui';
import { MindMap } from '../components/MindMap';

const Theory = ({ blocks }: { blocks: Block[] }) => (
  <article className="flex max-w-[68ch] flex-col gap-2 leading-relaxed" lang="ru">
    {blocks.map((b, i) => typeof b === 'string' ? <p key={i}>{b}</p> : 'h' in b ? <h3 key={i} className="mt-2 text-lg font-bold">{b.h}</h3>
      : <ul key={i} className="list-inside list-disc">{b.list.map((x) => <li key={x}>{x}</li>)}</ul>)}
  </article>
);
type Def = (typeof DEFAULT_SECTIONS)[number];
// Дайын бөлімдерден кейін қосылған бөлімдер (мысалы, Trello-дан) тізімнің соңында тұрады
const sectionsOf = (saved: (Strategy & { id: string })[]): Def[] => [...DEFAULT_SECTIONS,
  ...[...saved].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((x) => ({ id: x.id.slice('strategy:'.length), title: x.title, prompts: [] })).filter((x) => !DEFAULT_SECTIONS.some((d) => d.id === x.id))];
const initial = (id: string): Strategy => { const d = DEFAULT_SECTIONS.find((s) => s.id === id) ?? { title: '', prompts: [] as string[] }; return { title: d.title, items: d.prompts.map((label, i) => ({ id: 'p' + i, label, text: '' })) }; };

function Section({ id }: { id: string }) {
  const def: Partial<Def> = DEFAULT_SECTIONS.find((s) => s.id === id) ?? {};
  const { value, update, saved } = useDraft('strategy', 'strategy:' + id, initial(id), () => false);
  const [showTheory, setShow] = useState(id === 'what' || id === 'principles');
  // Күннің алғашқы өзгерісі алдындағы күй тарихқа жазылады
  const keep = () => {
    const stored = store.get<'strategy'>('strategy:' + id), date = todayKZ(), key = `shist:${id}:${date}`;
    if (stored && stored.items.some((i) => i.text) && !store.rawRecord(key)) store.put('shist', key, { section: id, date, title: stored.title, items: stored.items });
  };
  const change = (part: (d: Strategy) => Partial<Strategy>) => { keep(); update(part); };
  const item = (iid: string, p: Partial<Item>) => change((d) => ({ items: d.items.map((x) => (x.id === iid ? { ...x, ...p } : x)) }));
  return (
    <>
      {def.theory && (
        <Card>
          <button className="self-start text-sm font-semibold text-accent" aria-expanded={showTheory} onClick={() => setShow(!showTheory)}>{showTheory ? 'Теорияны жасыру' : 'Теорияны оқу'}</button>
          {showTheory && <Theory blocks={THEORY[def.theory]} />}
        </Card>
      )}
      <Card>
        <input id="section-title" aria-label="Бөлім атауы" className="bg-transparent text-lg font-bold" value={value.title} onChange={(e) => change(() => ({ title: e.target.value }))} />
        {value.items.map((i) => (
          <div key={i.id} className="flex flex-col gap-1 border-t border-line pt-2">
            <div className="flex items-center gap-2">
              <textarea aria-label="Тармақ атауы" rows={1} className="grow-area !min-h-0 min-w-0 flex-1 resize-none bg-transparent text-sm font-semibold text-accent" value={i.label} onChange={(e) => item(i.id, { label: e.target.value })} />
              <DeleteButton label="" onDelete={() => change((d) => ({ items: d.items.filter((x) => x.id !== i.id) }))} />
            </div>
            <textarea id={'st-' + i.id} aria-label={i.label} className="input grow-area" rows={3} value={i.text} onChange={(e) => item(i.id, { text: e.target.value })} />
          </div>
        ))}
        <button className="btn self-start" onClick={() => change((d) => ({ items: [...d.items, { id: store.newId('strategy').slice(-12), label: 'Жаңа тармақ', text: '' }] }))}><Plus size={16} />Тармақ қосу</button>
        <p className="muted">{saved ? 'Сақталды' : 'Автоматты сақталады'}</p>
      </Card>
    </>
  );
}
function History() {
  const list = store.useList('shist').sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      {!list.length && <Empty>Толтырылған бөлімді кейінгі күндері өзгерткенде, бұрынғы нұсқасы осында сақталады.</Empty>}
      {list.map((v) => (
        <details key={v.id} className="card"><summary className="cursor-pointer font-semibold">{shortDate(v.date)} өзгерісіне дейін · {v.title}</summary>
          {v.items.filter((i) => i.text).map((i) => <div key={i.id} className="mt-2"><div className="text-sm text-mute">{i.label}</div><p className="whitespace-pre-wrap break-words">{i.text}</p></div>)}
        </details>
      ))}
    </>
  );
}
export default function StrategyPage({ arg, go }: { arg?: string; go: (p: string) => void }) {
  const tab = arg === 'map' || arg === 'history' ? arg : 'work';
  const saved = store.useList('strategy');
  const sections = sectionsOf(saved);
  const [id, setId] = useState(() => (sections.some((s) => s.id === arg) ? arg! : 'what'));
  const at = sections.findIndex((s) => s.id === id);
  return (
    <>
      <button className="btn self-start" onClick={() => go('strategy')}>← Стратегия</button>
      <Head title="Ескі стратегия беті" sub="Оқу, ойлану, толтыру және дамыту кеңістігі" />
      <Tabs value={tab} onChange={(t) => go('strategy/old' + (t === 'work' ? '' : '/' + t))} items={[['work', 'Жұмыс кеңістігі'], ['map', 'Mind Map'], ['history', 'Тарих']]} />
      {tab === 'map' ? <MindMap /> : tab === 'history' ? <History /> : (
        <div className="grid items-start gap-3 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <select id="section-select" aria-label="Бөлім" className="input lg:hidden" value={id} onChange={(e) => setId(e.target.value)}>
            {sections.map((s, i) => <option key={s.id} value={s.id}>{i + 1}. {saved.find((x) => x.id === 'strategy:' + s.id)?.title || s.title}</option>)}
          </select>
          <nav className="card !gap-0.5 !p-2 max-lg:!hidden">
            {sections.map((s, i) => <button key={s.id} onClick={() => setId(s.id)} aria-current={s.id === id ? 'true' : undefined} className={`rounded-lg px-3 py-2 text-left text-sm ${s.id === id ? 'bg-accent-soft font-semibold text-accent' : 'hover:bg-soft'}`}>{i + 1}. {saved.find((x) => x.id === 'strategy:' + s.id)?.title || s.title}</button>)}
          </nav>
          <div className="flex min-w-0 flex-col gap-3">
            <Section key={id} id={id} />
            <div className="flex justify-between gap-2">
              <button className="btn" disabled={at === 0} onClick={() => setId(sections[at - 1].id)}>← Алдыңғы</button>
              <button className="btn" disabled={at === sections.length - 1} onClick={() => setId(sections[at + 1].id)}>Келесі →</button>
            </div>
            <button className="card text-left" onClick={() => go('strategy/old/map')}><b>Интерактивті Mind Map ашу →</b></button>
          </div>
        </div>
      )}
    </>
  );
}
