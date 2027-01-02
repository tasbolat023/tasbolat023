// «Менің шежірем»: бір дерек, бірнеше көрініс
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronsDownUp, ChevronsUpDown, Download, Plus, Search, X } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type LifeProf } from '../lib/types';
import { diffDays } from '../lib/dates';
import { Card, DeleteButton, Drawer, Empty, Head, Tabs, usePage, useToday } from '../components/ui';
import { Unlock } from '../body/Guard';
import { profId } from '../lifecal/model';
import Canvas, { type Aim } from './Canvas';
import { exportTree } from './export';
import { mindLayout, treeLayout } from './layout';
import { ME, SIDES, addRelative, ataName, findPeople, isDead, ageOf, lifeSpan, nameOf, plain, readDate, showDate, type P, type Side } from './model';
import { AddButton, AddPerson, AskParent, Album, DateField, Face, PersonCard, useFamily, type Ev, type Go } from './parts';
import Profile from './Profile';

const TABS: [string, string][] = [['map', 'Mind Map'], ['tree', 'Ағаш'], ['cards', 'Карточкалар'], ['ata', 'Жеті ата'], ['time', 'Оқиғалар']];

export default function FamilyPage({ arg, sub, go }: { arg?: string; sub?: string; go: Go }) {
  const [add, setAdd] = useState(false), bar = useRef<HTMLDivElement>(null), [find, setFind] = useState<Aim>({ id: '', n: 0 });
  // таңдалған бөлім тар экранда да көрініп тұрады
  useEffect(() => { const b = bar.current?.querySelector<HTMLElement>('[aria-pressed=true]'), s = b?.parentElement; if (b && s) s.scrollLeft = b.offsetLeft - s.offsetLeft - (s.clientWidth - b.offsetWidth) / 2; }, [arg]);
  if (arg === 'p' && sub) return <Profile key={sub} id={sub} go={go} />;
  const tab = TABS.some((t) => t[0] === arg) ? arg! : 'map';
  return <>
    <div className="flex items-start justify-between gap-3"><Head title="Менің шежірем" /><AddButton onClick={() => setAdd(true)} /></div>
    {tab !== 'cards' && <Finder pick={(id) => (tab === 'map' || tab === 'tree' ? setFind((a) => ({ id, n: a.n + 1 })) : go('family/p/' + id))} live={tab === 'map' || tab === 'tree'} />}
    <div ref={bar}><Tabs value={tab} onChange={(t) => go(t === 'map' ? 'family' : 'family/' + t)} items={TABS} /></div>
    <Unlock />
    {(tab === 'map' || tab === 'tree') && <MapView key={tab} kind={tab} start={arg === 'at' ? sub : ''} find={find} go={go} />}
    {tab === 'cards' && <Cards go={go} />}{tab === 'ata' && <Ata go={go} />}{tab === 'time' && <Time go={go} />}
    {add && <AddPerson onClose={() => setAdd(false)} go={go} />}
  </>;
}

// Іздеу: бір ғана адам қалса, карта жазып жатқанда-ақ соған барады; Enter бірінші тұрғанын ашады
function Finder({ pick, live }: { pick: (id: string) => void; live: boolean }) {
  const { g, faces } = useFamily(), [q, setQ] = useState(''), [open, setOpen] = useState(false), found = useMemo(() => findPeople(g, q).slice(0, 8), [g, q]), one = found.length === 1 ? found[0].id : '';
  useEffect(() => { if (live && open && one) pick(one); }, [one]);
  const take = (id: string) => { setOpen(false); setQ(''); pick(id); (document.activeElement as HTMLElement | null)?.blur(); };
  return <form className="relative z-20" role="search" onSubmit={(e) => { e.preventDefault(); if (found[0]) take(found[0].id); }}>
    <div className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 focus-within:border-accent"><Search size={18} className="shrink-0 text-accent" /><input aria-label="Адам іздеу" type="text" enterKeyHint="search" autoComplete="off" style={{ outline: "none" }} className="min-h-[46px] w-full min-w-0 bg-transparent outline-none" placeholder="Адамның атын жазыңыз" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onKeyDown={(e) => { if (e.key === 'Escape') { setQ(''); setOpen(false); } }} />{q && <button type="button" aria-label="Іздеуді тазалау" className="grid h-10 w-10 shrink-0 place-items-center text-mute" onClick={() => { setQ(''); setOpen(false); }}><X size={18} /></button>}</div>
    {open && q.trim() && <div className="absolute inset-x-0 top-full mt-1 flex flex-col rounded-xl border border-line bg-card p-1 shadow-lg" data-found>{found.length ? found.map((p) => <button key={p.id} type="button" className="row items-center gap-3" onClick={() => take(p.id)}><Face src={faces.get(p.id)} size={32} dead={isDead(p)} /><span className="min-w-0 flex-1 truncate text-left font-semibold">{nameOf(g, p.id)}</span><span className="max-w-[45%] shrink-0 truncate text-sm text-mute">{[g.rel.get(p.id)!.label, p.born.slice(0, 4)].filter(Boolean).join(', ')}</span></button>) : <p className="p-2 text-sm text-mute">Ондай адам табылмады.</p>}</div>}
  </form>;
}

// «Өмір күнтізбесінде» бар есім мен туған күнді қайта жаздырмайды
function FromLife() {
  const { g } = useFamily(), get = (w: 'me' | 'dad' | 'mom') => store.get<'lifeprof'>(profId(w)) as LifeProf | undefined, me = g.byId.get(ME)!;
  const miss = ([['me', me], ['dad', g.byId.get(me.father)], ['mom', g.byId.get(me.mother)]] as const).filter(([w, p]) => { const l = get(w); return l && readDate(l.birth) && !p?.born; });
  if (!miss.length) return null;
  const run = () => miss.forEach(([w, p]) => { const l = get(w)!, name = /^(мен|әкем|анам|менің өмірім)$/i.test(l.name.trim()) ? '' : l.name.trim(); if (p || w === 'me') { const id = w === 'me' ? ME : p!.id, cur = store.get<'person'>(id) ?? { ...DEFAULTS.person, sex: 'm' as const }; store.put('person', id, { ...cur, born: l.birth, name: cur.name || name }); } else addRelative(ME, w === 'dad' ? 'father' : 'mother', { name, sex: '', born: l.birth, dead: false, call: '' }); });
  return <div className="row justify-between gap-3 bg-soft text-sm" data-from-life><span>«Өмір күнтізбесінде» {miss.map((x) => ({ me: 'менің', dad: 'әкемнің', mom: 'анамның' })[x[0]]).join(', ')} туған күні бар.</span><button type="button" className="shrink-0 font-semibold text-accent" onClick={run}>Қосу</button></div>;
}

function MapView({ kind, start, find, go }: { kind: string; start?: string; find: Aim; go: Go }) {
  const { g, faces } = useFamily(), [closed, setClosed] = useState<Set<string>>(new Set()), [aim, setAim] = useState<Aim>({ id: start || '', n: 0 }), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const layout = useMemo(() => (kind === 'tree' ? treeLayout : mindLayout)(g, closed), [g, closed, kind]), alone = g.list.filter((p) => g.rel.get(p.id)!.side === 'other').length;
  const show = (id: string) => { setClosed(new Set()); setTimeout(() => setAim((a) => ({ id, n: a.n + 1 })), 0); }, flip = (id: string) => setClosed((c) => { const n = new Set(c); if (!n.delete(id)) n.add(id); return n; });
  const was = useRef(find.n); useEffect(() => { if (find.id && find.n !== was.current) { was.current = find.n; show(find.id); } }, [find]);
  const give = async (k: 'png' | 'pdf') => { setBusy(true); try { setMsg(await exportTree(k, g, layout, 'Менің шежірем', faces)); } catch { setMsg('Файл жасалмады. Кейбір тармақты жауып, қайта көріңіз.'); } setBusy(false); };
  return <>
    <FromLife /><AskParent g={g} />
    <Canvas layout={layout} aim={aim} home={ME} node={(n) => <><PersonCard small g={g} p={g.byId.get(n.id)!} face={faces.get(n.id)} mark={aim.id === n.id && !!aim.id} onClick={() => go('family/p/' + n.id)} />
      {n.can && <button type="button" data-fold={n.id} aria-expanded={!closed.has(n.id)} aria-label={`${closed.has(n.id) ? 'Тармақты ашу' : 'Тармақты жабу'}: ${nameOf(g, n.id)}`} className={`absolute -right-2.5 -top-2.5 grid h-8 min-w-[32px] place-items-center rounded-full border border-line px-1 text-xs font-bold ${closed.has(n.id) ? 'bg-accent text-white' : 'bg-card text-mute'}`} onClick={() => flip(n.id)}>{closed.has(n.id) ? `+${n.hidden}` : '−'}</button>}</>} />
    {g.list.length === 1 && <p className="text-sm text-mute">Әзірге тек өзіңіз тұрсыз. «Адам қосу» басып, әкеңіз бен анаңыздан бастаңыз.</p>}
    <div className="flex flex-wrap gap-2"><button type="button" className="btn" onClick={() => setClosed(closed.size ? new Set() : new Set(layout.nodes.filter((n) => n.can && n.id !== ME).map((n) => n.id)))}>{closed.size ? <ChevronsUpDown size={16} /> : <ChevronsDownUp size={16} />}{closed.size ? 'Бәрін ашу' : 'Бәрін жабу'}</button><button type="button" className="btn" disabled={busy} onClick={() => void give('png')}><Download size={16} />Сурет</button><button type="button" className="btn" disabled={busy} onClick={() => void give('pdf')}><Download size={16} />PDF</button></div>
    {msg && <p role="status" className="text-sm text-mute">{msg}</p>}
    {alone > 0 && <button type="button" className="self-start text-sm font-semibold text-accent" onClick={() => go('family/cards')}>Картаға кірмейтін байланыссыз адам: {alone} →</button>}
  </>;
}

function Cards({ go }: { go: Go }) {
  const { g, faces } = useFamily(), [q, setQ] = useState(''), [side, setSide] = useState<Side | ''>(''), [more, setMore] = useState('');
  const list = g.list.filter((p) => (!side || g.rel.get(p.id)!.side === side) && (more === 'alive' ? !isDead(p) : more === 'dead' ? isDead(p) : more === 'blank' ? !p.name.trim() || !p.born : true) && plain(`${nameOf(g, p.id)} ${g.rel.get(p.id)!.label} ${p.place} ${p.bio} ${p.history}`).includes(plain(q.trim()))).sort((a, b) => { const x = g.rel.get(a.id)!, y = g.rel.get(b.id)!; return x.steps.length - y.steps.length || x.gen - y.gen || a.created - b.created; });
  const [shown, rest] = usePage(list, 40, q + side + more), chip = (v: Side | '', l: string) => <button key={v} type="button" aria-pressed={side === v} className={`min-h-[36px] whitespace-nowrap rounded-full border px-3 text-sm font-semibold ${side === v ? 'border-accent bg-accent-soft text-accent' : 'border-line text-mute'}`} onClick={() => setSide(v)}>{l}</button>;
  return <><div className="flex gap-2"><input aria-label="Адам іздеу" className="input min-w-0 flex-1" placeholder="Аты, туыстығы, жері" value={q} onChange={(e) => setQ(e.target.value)} /><select aria-label="Сүзгі" className="input !w-auto" value={more} onChange={(e) => setMore(e.target.value)}><option value="">Барлығы</option><option value="alive">Тірі</option><option value="dead">Қайтыс болған</option><option value="blank">Мәліметі аз</option></select></div>
    <div className="flex gap-1.5 overflow-x-auto pb-1">{chip('', 'Бәрі')}{SIDES.filter(([s]) => s === 'father' || s === 'mother' || g.list.some((p) => g.rel.get(p.id)!.side === s)).map(([s, l]) => chip(s, l))}</div>
    <p className="text-sm text-mute" data-count>{list.length} адам</p>{!list.length && <Empty>Адам табылмады.</Empty>}
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" data-cards>{shown.map((p) => <PersonCard key={p.id} g={g} p={p} face={faces.get(p.id)} onClick={() => go('family/p/' + p.id)} />)}</div>{rest}</>;
}

function Ata({ go }: { go: Go }) {
  const { g, faces } = useFamily(), [side, setSide] = useState<'father' | 'mother'>('father'), [add, setAdd] = useState<{ base: string } | null>(null), mother = side === 'mother';
  const chain: P[] = []; for (let p = g.byId.get(mother ? g.byId.get(ME)!.mother : g.byId.get(ME)!.father); p && chain.length < 40 && !chain.includes(p); p = g.byId.get(p.father)) chain.push(p);
  const rows = Math.max(6, chain.length), known = chain.filter((p) => p.name.trim()).length + 1, next = chain.length ? chain[chain.length - 1].id : ME;
  return <><Tabs value={side} onChange={setSide} items={[['father', 'Әке жағы'], ['mother', 'Ана жағы']]} /><p className="text-sm text-mute">{Math.min(known, 7)} / 7 белгілі</p>
    <ol className="flex flex-col gap-2" data-ata>{[g.byId.get(ME)!, ...Array.from({ length: rows }, (_, i) => chain[i])].map((p, i) => { const wife = p && i > 0 ? g.spouses(p.id) : [], kids = p && i > 0 ? g.kids(p.id).length : 0; return <li key={i} className="flex items-stretch gap-2" data-level={i + 1}><span className="grid w-9 shrink-0 place-items-center rounded-xl bg-accent-soft font-bold text-accent">{i + 1}</span><div className="min-w-0 flex-1">{p ? <><PersonCard g={g} p={p} face={faces.get(p.id)} onClick={() => go('family/p/' + p.id)} />{(wife.length > 0 || kids > 1 || p.place) && <p className="px-1 pt-1 text-xs text-mute">{[p.place, wife.length && `жұбайы: ${wife.map((w) => nameOf(g, w.id)).join(', ')}`, kids > 1 && `${kids} бала`].filter(Boolean).join(' · ')}</p>}</> : <button type="button" disabled={i !== chain.length + 1} className="flex min-h-[56px] w-full items-center justify-between gap-2 rounded-xl border border-dashed border-line px-3 text-left text-mute" onClick={() => setAdd({ base: next })}><span>{ataName(i, mother)}</span>{i === chain.length + 1 ? <span className="flex items-center gap-1 font-semibold text-accent"><Plus size={16} />Қосу</span> : <span className="text-xs">алдымен алдыңғысы</span>}</button>}</div></li>; })}</ol>
    {chain.length >= 6 && <button type="button" className="btn self-start" onClick={() => setAdd({ base: next })}><Plus size={16} />Одан арғы атаны қосу</button>}
    <p className="text-xs text-mute">Бір атаның атын білмесеңіз, «Атын білмеймін» басып, одан арғысын жалғастыра беріңіз.</p>
    {add && <AddPerson base={add.base} first={add.base === ME && mother ? 'mother' : 'father'} onClose={() => setAdd(null)} go={go} />}</>;
}

const MONTH = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
function Time({ go }: { go: Go }) {
  const { g } = useFamily(), today = useToday(), events = store.useList('famevent') as Ev[], [open, setOpen] = useState<string | null>(null), cur = events.find((e) => e.id === open);
  // жақын туған күндер: 29 ақпан кібісе емес жылы 1 наурызға түседі
  const next = (born: string) => { const y = +today.slice(0, 4), on = (n: number) => { const d = `${n}-${born.slice(5)}`; return born.slice(5) === '02-29' && !(n % 4 === 0 && (n % 100 !== 0 || n % 400 === 0)) ? `${n}-03-01` : d; }; return on(y) >= today ? on(y) : on(y + 1); };
  const soon = g.list.filter((p) => p.born.length === 10 && !isDead(p)).map((p) => ({ p, at: next(p.born) })).sort((a, b) => a.at.localeCompare(b.at)).slice(0, 8);
  const line = [...g.list.flatMap((p) => [p.born && { key: p.id + 'b', date: p.born, text: `${nameOf(g, p.id)} дүниеге келді`, to: () => go('family/p/' + p.id) }, p.died && { key: p.id + 'd', date: p.died, text: `${nameOf(g, p.id)} қайтыс болды`, to: () => go('family/p/' + p.id) }]), ...events.map((e) => ({ key: e.id, date: e.date, text: e.title, to: () => setOpen(e.id), own: true, note: e.text }))].filter(Boolean).sort((a: any, b: any) => (a.date || '9').localeCompare(b.date || '9')) as { key: string; date: string; text: string; to: () => void; own?: boolean; note?: string }[];
  const [shown, rest] = usePage(line, 60), add = () => { const id = store.newId('famevent'); store.put('famevent', id, { ...DEFAULTS.famevent, date: '', created: Date.now() }); setOpen(id); };
  const close = () => { if (cur && !cur.title.trim() && !cur.text.trim() && !store.list('personphoto').some((p) => p.person === cur.id)) store.remove(cur.id); setOpen(null); }, set = (x: Partial<Ev>) => store.patch('famevent', cur!.id, x);
  return <>
    <Card title="Жақын туған күндер">{!soon.length ? <Empty>Толық туған күні (күн, ай, жыл) жазылған адамдар осында шығады.</Empty> : <div className="flex flex-col" data-birthdays>{soon.map(({ p, at }) => { const d = diffDays(today, at); return <button key={p.id} type="button" className="row justify-between gap-3" onClick={() => go('family/p/' + p.id)}><span className="min-w-0"><b className="block truncate">{nameOf(g, p.id)}</b><span className="text-sm text-mute">{g.rel.get(p.id)!.label} · {+at.slice(8)} {MONTH[+at.slice(5, 7) - 1]}, {ageOf(p, at)} жас</span></span><span className={`shrink-0 text-sm font-semibold ${d <= 7 ? 'text-warn' : 'text-mute'}`}>{d === 0 ? 'бүгін' : d === 1 ? 'ертең' : `${d} күн`}</span></button>; })}</div>}</Card>
    <Card title="Хронология" action={<button type="button" className="btn primary" onClick={add}><Plus size={16} />Оқиға, естелік</button>}>{!line.length ? <Empty>Той, көшу, марапат не отбасылық естелік қосыңыз.</Empty> : <ol className="flex flex-col" data-line>{shown.map((e) => <li key={e.key}><button type="button" className="row w-full items-start gap-3" onClick={e.to}><span className="w-[5.6rem] shrink-0 text-sm tabular-nums text-mute">{showDate(e.date) || 'күні жоқ'}</span><span className="min-w-0 [overflow-wrap:anywhere]">{e.own ? <b>{e.text || 'Атаусыз'}</b> : e.text}{e.note && <span className="line-clamp-2 block text-sm text-mute">{e.note}</span>}</span></button></li>)}</ol>}{rest}</Card>
    {cur && <Drawer title="Оқиға, естелік" onClose={close}><label className="lbl">Атауы<input id="e-title" className="input" autoFocus value={cur.title} onChange={(e) => set({ title: e.target.value })} /></label><DateField key={cur.id} id="e-date" label="Күні не жылы" value={cur.date} onChange={(date) => set({ date })} /><label className="lbl">Естелік<textarea id="e-text" rows={4} className="input grow-area" value={cur.text} onChange={(e) => set({ text: e.target.value })} /></label>
      <div className="flex flex-col gap-2"><b className="text-sm text-mute">Қатысқан адамдар</b><div className="flex flex-wrap gap-1.5">{cur.people.map((id) => g.byId.has(id) && <button key={id} type="button" className="chip !bg-accent-soft text-accent" aria-label={`Алып тастау: ${nameOf(g, id)}`} onClick={() => set({ people: cur.people.filter((x) => x !== id) })}>{nameOf(g, id)} ✕</button>)}</div><select className="input" aria-label="Адам таңдау" value="" onChange={(e) => e.target.value && set({ people: [...cur.people, e.target.value] })}><option value="">Адам қосу…</option>{g.list.filter((p) => !cur.people.includes(p.id) && (p.name.trim() || p.id === ME)).map((p) => <option key={p.id} value={p.id}>{nameOf(g, p.id)} ({g.rel.get(p.id)!.label}{lifeSpan(p) ? `, ${lifeSpan(p)}` : ''})</option>)}</select></div>
      <Album owner={cur.id} /><div className="flex justify-between gap-2"><DeleteButton onDelete={() => { store.remove(cur.id); setOpen(null); }} /><button type="button" className="btn primary" onClick={close}>Дайын</button></div></Drawer>}
  </>;
}
