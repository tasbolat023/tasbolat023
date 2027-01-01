// Стратегия: бір дерек, бірнеше көрініс (Шолу, Доска, Карта, Талдау)
import React, { useEffect, useMemo, useState } from 'react';
import { LayoutGrid, Network, RotateCcw } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type SItem } from '../lib/types';
import { isDate, shortDate, todayKZ } from '../lib/dates';
import { Bar, Card, DeleteButton, Head, Stat, Tabs, useToday } from '../components/ui';
import { AddForm } from '../trello/Board';
import { BoardView, Face } from './BoardView';
import { CardEditor } from './CardEditor';
import { MapView } from './MapView';
import { ASKS, QUESTIONS, askOf, asksIn, moveAsk, topsIn, yearsOf, REVIEW, STATE, YEAR_END, YEARS, childrenOf, clock, faceTitle, inPlace, leftText, merge, placeName, firstName, seen, setPlan, qid, shown, sorted, twins, wrongDates, type S } from './model';
import { add, all as readAll, apply, removeAll, restoreAll, setEnd as saveEnd, setUi } from './ops';

type Open = (id: string) => void;
const LIMIT = 6;
function Twice({ label, sure, onDo }: { label: string; sure: string; onDo: () => void }) { const [on, set] = useState(false); return <button className={`btn shrink-0 ${on ? 'primary' : ''}`} onBlur={() => set(false)} onClick={() => (on ? onDo() : set(true))}>{on ? sure : label}</button>; }
function List({ items, all, today, open, place, limit = 0, hideAsk, text }: { items: S[]; all: S[]; today: string; open: Open; place?: string; limit?: number; hideAsk?: boolean; text?: boolean }) {
  const [more, setMore] = useState(false), kids = childrenOf(all), l = limit && !more ? items.slice(0, limit) : items;
  return <div className="flex flex-col gap-2">{l.map((x) => <button key={x.id} className="tcard text-left" data-item={x.id} onClick={() => open(x.id)}><Face x={x} kids={kids.get(x.id)?.length ?? 0} parent={x.parentId ? all.find((y) => y.id === x.parentId) : undefined} today={today} hidePlace={place} hideAsk={hideAsk} />{text && x.desc.trim() && !x.id.startsWith('sitem:q:') && <span className="mt-1 line-clamp-4 whitespace-pre-line text-sm text-mute">{x.desc.trim().replace(/\n+/g, '\n')}</span>}</button>)}
    {l.length < items.length && <button className="self-start text-sm font-semibold text-accent" onClick={() => setMore(true)}>Тағы {items.length - l.length}</button>}</div>;
}
// сұрақтың жауабы: сол карточканың сипаттамасы (доскада да, картада да көрінеді)
function Answer({ id, place, title, order }: { id: string; place: string; title: string; order: number }) {
  const x = store.useRec<'sitem'>(id);
  const write = (desc: string) => store.put('sitem', id, { ...DEFAULTS.sitem, places: [place], order, ...x, title: x?.title || title, desc });
  return <label className="lbl">{x?.title || title}<textarea id={id.replace(/:/g, '-')} className="input grow-area" rows={2} value={x?.desc ?? ''} onChange={(e) => write(e.target.value)} /></label>;
}
function Questions({ place }: { place: string }) {
  const [on, setOn] = useState(false), q = QUESTIONS[place], done = q.filter((_, i) => store.get<'sitem'>(qid(place, i))?.desc.trim()).length;
  return <><button className="btn self-start" aria-expanded={on} onClick={() => setOn(!on)}>{on ? 'Сұрақтарды жабу' : `Сұрақтарға жауап беру (${done}/${q.length})`}</button>{on && q.map((t, i) => <Answer key={t} id={qid(place, i)} place={place} title={t} order={i - 100} />)}</>;
}

// Мақсат және оның тармақтары
function Tree({ items, all, today, open, place, sort }: { items: S[]; all: S[]; today: string; open: Open; place: string; sort?: boolean }) {
  const kids = childrenOf(all);
  return <div className="flex flex-col gap-2">{items.map((x) => { const sub = (kids.get(x.id) ?? []).filter((c) => inPlace(c, place)); return (
    <div key={x.id} className="flex flex-col gap-1">
      <button className="tcard text-left" data-item={x.id} onClick={() => open(x.id)}><Face x={x} kids={0} today={today} hidePlace={place} hideAsk /></button>
      {sort && <div className="flex flex-wrap gap-1" role="group" aria-label="Қай сұраққа жатады">{ASKS.map(([v, l]) => <button key={v} className="min-h-[32px] rounded-full border border-line px-2.5 text-xs text-accent" onClick={() => apply(moveAsk(readAll(), x.id, v))}>{l}</button>)}</div>}
      {sub.length > 0 && <details className="ml-3 border-l border-line pl-3"><summary className="min-h-[32px] cursor-pointer text-sm text-mute">Тармақтары ({sub.length})</summary><Tree items={sub} all={all} today={today} open={open} place={place} /></details>}
    </div>); })}</div>;
}
const askTitle = (v: string) => ASKS.find((a) => a[0] === v)?.[1] ?? 'Сұраққа бөлінбеген';
function Asks({ all, today, open, place }: { all: S[]; today: string; open: Open; place: string }) {
  const top = topsIn(all, place).filter((x) => x.id !== qid(place, 'end'));
  return <>{asksIn(top).map(([v]) => <section key={v} className="flex flex-col gap-2 border-t border-line pt-3" data-ask={v}><b className="text-sm text-accent">{askTitle(v)}</b>
    {v === 'none' && <p className="text-xs text-mute">Қай сұраққа жататынын басып таңдаңыз.</p>}
    <Tree items={top.filter((x) => askOf(x) === v)} all={all} today={today} open={open} place={place} sort={v === 'none'} />
    {v !== 'none' && <AddForm multi label="Мақсат қосу" placeholder={askTitle(v)} onAdd={(title) => add({ title, places: [place], ask: v })} />}</section>)}</>;
}

// Миссия → жылдар (мерзімімен) → үш сұрақ → мақсаттар
function Overview({ all, start, ends, today, open, go }: { all: S[]; start: string; ends: string[]; today: string; open: Open; go: (p: string) => void }) {
  const c = clock(start, today, ends), [edit, setEdit] = useState(false), at = (p: string) => sorted(all.filter((x) => inPlace(x, p))), [on, setOn] = useState<string[]>([`y${Math.min(5, Math.max(1, c.now))}`]), [note, setNote] = useState('');
  const goals = all.filter((x) => x.places.some((p) => YEARS.includes(p) || p === 'b') && !x.id.startsWith('sitem:q:'));
  const last = [...all].map((x) => ({ x, at: store.rawRecord(x.id)?.updatedAt ?? 0 })).filter((x) => x.at > 1e12).sort((a, b) => b.at - a.at).slice(0, 5);
  const stage = c.now === 0 ? 'Әлі басталған жоқ' : c.now === 6 ? 'Бес жыл аяқталды' : `Қазір ${c.now}-жыл`;
  const setEnd = (i: number, v: string) => { if (!isDate(v)) return; setNote(saveEnd(start, i, v) ? '' : YEARS[i]); };
  return (
    <>
      {seen(all, 'mission') && <section className="card !border-accent" data-mission><h2 className="text-lg font-bold">{placeName('mission') === firstName('mission') ? 'Миссиям' : placeName('mission')}</h2>{at('mission').length ? <List items={at('mission')} text all={all} today={today} open={open} place="mission" limit={LIMIT} /> : <p className="muted">Барлық мақсат миссиядан шығады. Алдымен миссияңызды жазыңыз.</p>}<Questions place="mission" /></section>}
      <Card title="Миссиядан шығатын мақсаттар" action={<button className="text-sm font-semibold text-accent" onClick={() => setEdit(!edit)}>Басталу күні</button>}>
        <div className="flex justify-between gap-3 text-sm" data-dates><span>{shortDate(c.start)}</span><b>{leftText(c.left)} қалды</b><span>{shortDate(c.end)}</span></div>
        <Bar pct={c.pct} label="5 жылдың өткені" /><p className="text-sm text-mute">{stage}</p>
        {edit && <label className="lbl">Басталу күні<input id="strat-start" type="date" className="input" value={start} onChange={(e) => { if (isDate(e.target.value)) store.patch('strat', 'strat:main', { start: e.target.value }); }} /><span className="text-xs text-mute">Жылдардың мерзімі өзі есептеледі. Қалаған жылдың мерзімін ішінен бөлек өзгертесіз.</span></label>}
        <div className="grid grid-cols-2 gap-2"><button className="btn primary" onClick={() => go('strategy/board')}><LayoutGrid size={16} />Доска</button><button className="btn primary" onClick={() => go('strategy/map')}><Network size={16} />Карта</button></div>
      </Card>
      {c.years.map((y, i) => {
        if (!seen(all, y.id)) return null;
        const l = all.filter((x) => inPlace(x, y.id) && x.id !== qid(y.id, 'end')), isOn = on.includes(y.id), done = l.filter((x) => x.status === 'done').length;
        return (
          <section key={y.id} className="card" data-year={y.id}>
            <button className="flex items-center justify-between gap-3 text-left" aria-expanded={isOn} onClick={() => setOn(isOn ? on.filter((k) => k !== y.id) : [...on, y.id])}>
              <span><b className="text-lg">{placeName(y.id)}{c.now === y.n && <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent">қазір</span>}</b><span className="block text-sm text-mute">Мерзімі: {shortDate(y.to)} дейін</span></span>
              <span className="shrink-0 text-sm text-mute">{done}/{l.length} {isOn ? '▾' : '▸'}</span>
            </button>
            {isOn && <>
              <label className="lbl">Мерзімі (басталуы {shortDate(y.from)})<input id={'end-' + y.id} type="date" className="input" value={y.to} onChange={(e) => setEnd(i, e.target.value)} />{note === y.id && <span role="alert" className="text-xs text-bad">Бұл күн {i < 4 ? `${shortDate(y.from)} мен келесі жылдың мерзімінің арасында` : `${shortDate(y.from)} кейін`} болуы керек.</span>}</label>
              <Asks all={all} today={today} open={open} place={y.id} />
              <Answer id={qid(y.id, 'end')} place={y.id} title={YEAR_END} order={9999} />
            </>}
          </section>
        );
      })}
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        {seen(all, 'a') && <div data-point="a"><Card title={placeName('a') === firstName('a') ? 'А нүктесі: қазіргі жағдай' : placeName('a')}>{at('a').length ? <List items={at('a')} text all={all} today={today} open={open} place="a" limit={LIMIT} /> : <p className="muted">Қазіргі жағдайыңызды жазыңыз. Болашақтағы қалауларды мұнда қоспаңыз.</p>}<Questions place="a" /></Card></div>}
        {seen(all, 'b') && <div data-point="b"><Card title={`${placeName('b')}: ${shortDate(c.end)}`}><Asks all={all} today={today} open={open} place="b" /></Card></div>}
      </div>
      <Card title="Мақсаттардың күйі"><div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-states>{STATE.filter((s) => s[0] !== 'stopped').map(([v, l]) => <Stat key={v} label={l} value={goals.filter((x) => x.status === v).length} good={v === 'done' && goals.some((x) => x.status === 'done')} />)}</div></Card>
      {last.length > 0 && <Card title="Соңғы өзгерістер">{last.map(({ x, at }) => <button key={x.id} className="flex justify-between gap-3 text-left text-sm" onClick={() => open(x.id)}><span className="min-w-0 truncate">{faceTitle(x)}</span><span className="shrink-0 text-mute">{shortDate(todayKZ(at))}</span></button>)}</Card>}
    </>
  );
}
function Areas({ all, areas }: { all: S[]; areas: string[] }) {
  const [name, setName] = useState(''), save = (l: string[]) => store.patch('strat', 'strat:main', { areas: l });
  return <Card title="Бағыттар"><p className="muted">Карточкаларды осы бағыттармен белгілейсіз. Өзіңіз қосып, алып тастай аласыз.</p>
    {areas.map((a) => <div key={a} className="row justify-between bg-soft text-sm" data-area={a}><span>{a} <span className="text-mute">{all.filter((x) => x.areas.includes(a)).length}</span></span><DeleteButton label="" onDelete={() => save(areas.filter((x) => x !== a))} /></div>)}
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const v = name.trim(); if (v && !areas.includes(v)) save([...areas, v]); setName(''); }}><input className="input min-w-0 flex-1" aria-label="Жаңа бағыт" placeholder="Жаңа бағыт" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn shrink-0">Қосу</button></form>
  </Card>;
}

type Saved = SItem & { id: string };
const parseSaved = (json: string): Saved[] => { try { const l = JSON.parse(json); return Array.isArray(l) ? l : []; } catch { return []; } };
function Past({ r, all }: { r: { id: string; date: string; answers: Record<string, string>; json: string }; all: S[] }) {
  const old = useMemo(() => parseSaved(r.json), [r.json]), now = new Map(all.map((x) => [x.id, x])), had = new Set(old.map((x) => x.id));
  const fields: (keyof SItem)[] = ['title', 'desc', 'result', 'status', 'due'];
  const gone = old.filter((x) => !now.has(x.id)), fresh = all.filter((x) => !had.has(x.id)), changed = old.filter((x) => { const n = now.get(x.id); return n && (fields.some((f) => n[f] !== x[f]) || n.places.join() !== x.places.join()); });
  const back = (x: Saved) => store.put('sitem', x.id, { ...DEFAULTS.sitem, ...Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'id')) });
  const block = (title: string, l: Saved[], restore: boolean) => l.length > 0 && <div className="flex flex-col gap-1"><b className="text-sm">{title} ({l.length})</b>{l.map((x) => <div key={x.id} className="flex items-start justify-between gap-2 text-sm"><span className="min-w-0 [overflow-wrap:anywhere]">{faceTitle(x)} <span className="text-mute">{x.places.map(placeName).join(', ')}</span></span>{restore && <Twice label="Осы күйін қайтару" sure="Растау" onDo={() => back(x)} />}</div>)}</div>;
  return <details className="card" data-past={r.date}><summary className="cursor-pointer font-semibold">{shortDate(r.date)} · {old.length} карточка</summary><div className="mt-3 flex flex-col gap-3">
    {REVIEW.map((q, i) => r.answers['r' + i]?.trim() && <p key={q} className="whitespace-pre-wrap text-sm"><span className="block text-mute">{q}</span>{r.answers['r' + i]}</p>)}
    {!gone.length && !fresh.length && !changed.length && <p className="muted">Содан бері карточкалар өзгерген жоқ.</p>}
    {block('Сол кезде басқаша болған', changed, true)}{block('Кейін жойылған', gone, true)}{block('Кейін қосылған', fresh, false)}
    <details><summary className="cursor-pointer text-sm font-semibold text-accent">Сол күнгі толық стратегия</summary>{block('Карточкалар', sorted(old), false)}</details>
  </div></details>;
}
function Review({ all, start, ends, areas, today, open }: { all: S[]; start: string; ends: string[]; areas: string[]; today: string; open: Open }) {
  const [a, setA] = useState<Record<string, string>>(() => { try { return JSON.parse(localStorage.getItem('tos:plan-review') || '{}'); } catch { return {}; } }), [msg, setMsg] = useState('');
  const write = (k: string, v: string) => { const n = { ...a, [k]: v }; setA(n); try { localStorage.setItem('tos:plan-review', JSON.stringify(n)); } catch { /* жеке режим */ } };
  const past = store.useList('sreview').sort((x, y) => y.date.localeCompare(x.date) || y.id.localeCompare(x.id)), dup = twins(all), dates = wrongDates(all, start, ends);
  const save = () => { store.put('sreview', `sreview:${today}:${Date.now()}`, { date: today, answers: a, json: JSON.stringify(store.list('sitem')) }); setA({}); localStorage.removeItem('tos:plan-review'); setMsg('Сақталды. Стратегияның қазіргі нұсқасы тарихта.'); };
  const at = (p: string) => sorted(all.filter((x) => inPlace(x, p)));
  return (
    <>
      <Card title="А мен Б арасы"><div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{(['a', 'b'] as const).map((p) => <div key={p} className="min-w-0"><b className="text-sm">{placeName(p)}</b>{at(p).length ? at(p).map((x) => <button key={x.id} className="mt-1 block w-full truncate text-left text-sm text-mute" onClick={() => open(x.id)}>• {faceTitle(x)}</button>) : <p className="muted">Толтырылмаған</p>}</div>)}</div></Card>
      <Card title="Стратегияны қайта қарау">{REVIEW.map((q, i) => <label key={q} className="lbl">{q}<textarea id={'rev-' + i} className="input grow-area" rows={2} value={a['r' + i] ?? ''} onChange={(e) => write('r' + i, e.target.value)} /></label>)}
        <p className="muted text-sm">Сақтағанда жауаптарыңызбен бірге барлық карточканың қазіргі нұсқасы тарихқа түседі.</p><button className="btn primary self-start" onClick={save}>Талдауды сақтау</button>{msg && <p role="status" className="text-sm font-semibold text-ok">{msg}</p>}</Card>
      {dup.length > 0 && <Card title={`Қайталанатын мақсаттар (${dup.length})`}><p className="muted text-sm">Мәтіні бірдей, тек жылы бөлек. Біріктірсеңіз, бір карточка бірнеше жылда тұрады, мәтіні мен күйі ортақ болады. Ескі мәтіндері жазбасында қалады. Біріктірмеуге де болады.</p>
        {dup.map((l) => <div key={l[0].id} className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-twins={l.length}><button className="text-left text-sm [overflow-wrap:anywhere]" onClick={() => open(l[0].id)}>{l[0].title}</button><div className="flex items-center justify-between gap-2"><span className="text-xs text-mute">{l.map((x) => x.places.map(placeName).join(', ') || 'Жылсыз').join(' · ')}</span><Twice label={`Біріктіру (${l.length})`} sure="Растау: біріктіру" onDo={() => { const m = merge(store.list('sitem') as S[], l.map((x) => x.id)); apply(m.patches); removeAll(m.gone); }} /></div></div>)}</Card>}
      {dates.length > 0 && <Card title={`Мерзімі жылына сәйкес емес (${dates.length})`}><List items={dates} all={all} today={today} open={open} /></Card>}
      <Card title="Бұрынғы нұсқалар">{!past.length && <p className="muted">Әзірге жоқ.</p>}</Card>{past.map((r) => <Past key={r.id} r={r} all={all} />)}
      <Areas all={all} areas={areas} />
    </>
  );
}

// Ескі «Стратегия» бетіндегі жазбалар: түпнұсқасы орнында қалады, қайта басса екі рет көшпейді
const OLD_PLACE: Record<string, [string[], string]> = { be: [['b'], 'be'], have: [['b'], 'have'], do: [['b'], 'do'], goals: [['b'], ''] };
function oldItems(): [string, SItem][] {
  const out: [string, SItem][] = [];
  for (const s of store.list('strategy')) { const sec = s.id.slice('strategy:'.length), [places, ask] = OLD_PLACE[sec] ?? [[], '']; s.items.forEach((i, n) => { if (i.text.trim() || (sec.startsWith('trello') && i.label.trim())) out.push([`sitem:old:${sec}:${i.id}`, { ...DEFAULTS.sitem, title: i.label || s.title, desc: i.text, note: `Ескі бөлім: ${s.title}`, places: sec === 'vision' && i.id === 'p0' ? ['a'] : sec === 'vision' && i.id === 'p1' ? ['b'] : places, ask, order: 2000 + n }]); }); }
  for (const n of store.list('node')) if (!/^node:(root|b\d+)$/.test(n.id) && n.text.trim()) out.push([`sitem:old:${n.id}`, { ...DEFAULTS.sitem, title: n.text, note: 'Ескі картадан', order: 3000 }]);
  return out.filter(([id]) => !store.rawRecord(id));
}

const TABS: [string, string][] = [['', 'Шолу'], ['board', 'Доска'], ['map', 'Карта'], ['review', 'Талдау']];
export default function PlanPage({ arg = '', go }: { arg?: string; go: (p: string) => void }) {
  const tab = TABS.some((t) => t[0] === arg) ? arg : '', today = useToday(), raw = store.useList('sitem') as S[], all = useMemo(() => shown(raw), [raw]);
  const rec = store.useRec<'strat'>('strat:main'); setPlan(rec);
  const start = rec && isDate(rec.start) ? rec.start : today, ends = rec?.ends ?? DEFAULTS.strat.ends, areas = rec?.areas ?? DEFAULTS.strat.areas;
  const due = useMemo(() => Object.fromEntries([...yearsOf(start, ends).map((y) => [y.id, `${shortDate(y.to)} дейін`]), ['b', shortDate(yearsOf(start, ends)[4].to)]]), [start, ends]);
  const [card, setCard] = useState(''), [undo, setUndo] = useState<{ ids: string[]; title: string; back?: () => void } | null>(null), old = oldItems();
  // бастапқы күн бірінші ашқанда бүгінмен белгіленеді; updatedAt=1, сондықтан басқа құрылғыдағы нақты күнді баспайды
  useEffect(() => { if (!store.rawRecord('strat:main')) store.writeRaw([{ id: 'strat:main', kind: 'strat', data: { ...DEFAULTS.strat, start: todayKZ() }, deleted: false, updatedAt: 1, dirty: true }]); }, []);
  useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 12000); return () => clearTimeout(t); }, [undo]);
  const open = (id: string) => { setUi({ focus: id }); setCard(id); };
  const remove = (ids: string[], title: string) => { removeAll(ids); setUndo({ ids, title }); };
  return (
    <>
      <Head title="Стратегия" />
      <Tabs value={tab} onChange={(t) => go('strategy' + (t ? '/' + t : ''))} items={TABS} />
      {!all.length && tab === '' && <Card title="Бастау"><p>Trello-дағы стратегияңыз бөлек файлда. Баптаулар → Импорттау → «Біріктіру» арқылы енгізіңіз, немесе төменнен өзіңіз жаза беріңіз.</p><button className="btn self-start" onClick={() => go('settings')}>Баптауларға өту</button></Card>}
      {tab === '' && <Overview {...{ all, start, ends, today, open, go }} />}
      {tab === 'board' && <BoardView {...{ all, ends: due, areas, today, open }} />}
      {tab === 'map' && <MapView all={all} ends={due} start={start} years={yearsOf(start, ends)} names={rec?.names ?? {}} hide={rec?.hide ?? []} openCard={open} onRemove={remove} onRemovePlace={(title, back) => setUndo({ ids: [], title, back })} />}
      {tab === 'review' && <Review {...{ all, start, ends, areas, today, open }} />}
      {tab === '' && <div className="flex flex-wrap gap-2">{old.length > 0 && <button className="btn" onClick={() => store.putMany('sitem', old)}>Ескі беттегі {old.length} жазбаны көшіру</button>}<button className="btn" onClick={() => go('strategy/old')}>Ескі стратегия беті</button></div>}
      {card && <CardEditor key={card} id={card} areas={areas} onClose={() => setCard('')} onOpen={open} onRemove={remove} show={(v, id) => { setUi({ focus: id }); setCard(''); if (tab === v) go('strategy'); setTimeout(() => go('strategy/' + v), tab === v ? 50 : 0); }} />}
      {undo && <div role="status" data-undo className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+76px)] z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-line bg-card p-3 shadow-xl"><span className="min-w-0 truncate text-sm">Жойылды: {undo.ids.length > 1 ? `${undo.ids.length} карточка` : undo.title}</span><button className="btn primary shrink-0" onClick={() => { if (undo.back) undo.back(); else restoreAll(undo.ids); setUndo(null); }}><RotateCcw size={15} />Қайтару</button></div>}
    </>
  );
}
