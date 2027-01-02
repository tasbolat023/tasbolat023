import React, { useMemo, useRef, useState } from 'react';
import { FileText, ImagePlus, Plus, User } from 'lucide-react';
import * as store from '../lib/store';
import { SAFE, shrink } from '../lib/photo';
import { DEFAULTS, type FamEvent, type Person, type PersonPhoto } from '../lib/types';
import { todayKZ } from '../lib/dates';
import { DeleteButton, Drawer } from '../components/ui';
import { give } from './export';
import { ME, addRelative, adopt, ageText, build, ensureParent, isDead, lifeSpan, nameOf, orphansOf, people, readDate, sameName, sexFor, showDate, type Graph, type Link, type P } from './model';

export type Go = (p: string) => void;
export type Photo = PersonPhoto & { id: string };
export type Ev = FamEvent & { id: string };
const PDF = /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/;
export function useFamily() {
  const list = store.useList('person') as P[], photos = store.useList('personphoto') as Photo[], g = useMemo(() => build(list), [list]);
  const faces = useMemo(() => { const m = new Map<string, string>(), by = new Map(photos.map((p) => [p.id, p])); for (const p of [...photos].sort((a, b) => a.created - b.created)) if (!m.has(p.person) && SAFE.test(p.data)) m.set(p.person, p.data); for (const p of list) { const f = by.get(p.face); if (f && f.person === p.id && SAFE.test(f.data)) m.set(p.id, f.data); } return m; }, [photos, list]);
  return { g, photos, faces };
}
export const Face = ({ src, size = 44, dead }: { src?: string; size?: number; dead?: boolean }) => <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-line text-mute ${dead ? 'grayscale' : ''}`} style={{ width: size, height: size }}>{src ? <img src={src} alt="" draggable={false} className="h-full w-full object-cover" /> : <User size={size * 0.5} />}</span>;
export function PersonCard({ g, p, face, onClick, small, mark }: { g: Graph; p: P; face?: string; onClick?: () => void; small?: boolean; mark?: boolean }) {
  const span = [lifeSpan(p), ageText(p, todayKZ())].filter(Boolean).join(' · ').replace(small ? / – / : /$^/, '–').replace(small ? / жас$/ : /$^/, ' ж.').replace(small ? ' · ' : /$^/, ', '), edge = p.sex === 'm' ? 'var(--accent)' : p.sex === 'f' ? '#d977a8' : 'var(--line)';
  return <button type="button" data-person={p.id} onClick={onClick} className={`flex w-full min-w-0 items-center gap-2 rounded-xl bg-card text-left ${small ? 'h-full px-2' : 'p-3'}`} style={{ border: `${mark || p.id === ME ? 2.5 : 1.5}px solid ${edge}`, boxShadow: mark ? '0 0 0 4px var(--accent-soft)' : undefined }}>
    <Face src={face} size={small ? 40 : 48} dead={p.dead || !!p.died} />
    <span className="min-w-0 flex-1"><b className={`block ${small ? 'truncate text-[13px] leading-tight' : '[overflow-wrap:anywhere]'} ${p.name.trim() || p.id === ME ? '' : 'font-medium text-mute'}`}>{nameOf(g, p.id)}</b>{g.rel.get(p.id)!.label !== nameOf(g, p.id) && <span className={`block text-accent ${small ? 'truncate text-[11px] leading-tight' : 'text-sm'}`}>{g.rel.get(p.id)!.label}</span>}{span && <span className="block truncate text-[11px] leading-tight text-mute">{span}</span>}</span>
  </button>;
}
export const ageHint = (p: Person) => { const a = ageText(p, todayKZ()); return a && (isDead(p) ? `${a}ында қайтыс болған` : `${a}та`); };
export function DateField({ label, value, onChange, id, hint }: { hint?: string; label: string; value: string; onChange: (v: string) => void; id: string }) {
  const [text, setText] = useState(showDate(value)), bad = readDate(text) === null;
  return <label className="lbl">{label}<input id={id} className={`input ${bad ? '!border-bad' : ''}`} inputMode="text" placeholder="1950 немесе 12.05.1950" value={text} onChange={(e) => { setText(e.target.value); const d = readDate(e.target.value); if (d !== null) onChange(d); }} />{bad && <span className="text-xs text-bad">Жыл (1950) не толық күн (12.05.1950). Осылай болмаса сақталмайды.</span>}{!bad && hint && <b className="text-sm text-accent" data-age>{hint}</b>}</label>;
}

// ---------- адам қосу
type Path = { key: string; title: string; run: () => { base: string; link: Link } };
const at = (base: string, link: Link) => () => ({ base, link });
const FROM_ME: [string, Path[]][] = [
  ['Ата-анам', [{ key: 'father', title: 'Әке', run: at(ME, 'father') }, { key: 'mother', title: 'Ана', run: at(ME, 'mother') }, { key: 'ata', title: 'Ата', run: () => ({ base: ensureParent(ME, 'father'), link: 'father' }) }, { key: 'aje', title: 'Әже', run: () => ({ base: ensureParent(ME, 'father'), link: 'mother' }) }]],
  ['Бауырларым', [{ key: 'aga', title: 'Аға', run: at(ME, 'aga') }, { key: 'ini', title: 'Іні', run: at(ME, 'ini') }, { key: 'apke', title: 'Әпке', run: at(ME, 'apke') }, { key: 'qaryn', title: 'Қарындас / сіңлі', run: at(ME, 'qaryn') }]],
  ['Әкемнің бауырлары', [{ key: 'koke', title: 'Көке', run: () => ({ base: ensureParent(ME, 'father'), link: 'bro' }) }, { key: 'tate', title: 'Тәте', run: () => ({ base: ensureParent(ME, 'father'), link: 'sis' }) }]],
  ['Нағашы жағым', [{ key: 'nata', title: 'Нағашы ата', run: () => ({ base: ensureParent(ME, 'mother'), link: 'father' }) }, { key: 'naje', title: 'Нағашы әже', run: () => ({ base: ensureParent(ME, 'mother'), link: 'mother' }) }, ...([['naga', 'Нағашы аға', 'aga'], ['nini', 'Нағашы іні', 'ini'], ['napke', 'Нағашы әпке', 'apke'], ['nsin', 'Нағашы сіңлі', 'qaryn']] as [string, string, Link][]).map(([key, title, link]) => ({ key, title, run: () => ({ base: ensureParent(ME, 'mother'), link }) }))]],
  ['Өз отбасым', [{ key: 'spouse', title: 'Жұбай', run: at(ME, 'spouse') }, { key: 'son', title: 'Ұл', run: at(ME, 'son') }, { key: 'daughter', title: 'Қыз', run: at(ME, 'daughter') }]],
  ['', [{ key: 'other', title: 'Басқа туыс', run: at(ME, 'other') }]],
];
const near = (b: P): [string, Path[]][] => [['', ([['father', 'Әкесі'], ['mother', 'Анасы'], ['aga', 'Ағасы'], ['ini', 'Інісі'], ['apke', 'Әпкесі'], ['qaryn', b.sex === 'f' ? 'Сіңлісі' : 'Қарындасы'], ['spouse', 'Жұбайы'], ['son', 'Ұлы'], ['daughter', 'Қызы']] as [Link, string][]).map(([link, title]) => ({ key: link, title, run: at(b.id, link) }))]];
export const sexOfKey: Record<string, 'm' | 'f' | ''> = { father: 'm', ata: 'm', nata: 'm', aga: 'm', ini: 'm', koke: 'm', naga: 'm', nini: 'm', son: 'm', mother: 'f', aje: 'f', naje: 'f', apke: 'f', qaryn: 'f', tate: 'f', napke: 'f', nsin: 'f', daughter: 'f' };

export function AddPerson({ base = ME, first = '', onClose, go }: { base?: string; first?: string; onClose: () => void; go: Go }) {
  const { g } = useFamily(), b = g.byId.get(base)!, groups = base === ME ? FROM_ME : near(b), paths = groups.flatMap((x) => x[1]), mates = g.spouses(base);
  const [key, setKey] = useState(first), [name, setName] = useState(''), [born, setBorn] = useState(''), [dead, setDead] = useState(false), [died, setDied] = useState(''), [sex, setSex] = useState<'' | 'm' | 'f'>(''), [call, setCall] = useState(''), [other, setOther] = useState(mates.length === 1 ? mates[0].id : ''), [err, setErr] = useState(''), [apart, setApart] = useState(false), lone = orphansOf(g, base, ''), [theirs, setTheirs] = useState(!mates.length);
  const path = paths.find((p) => p.key === key), same = sameName(name, born, g.list).filter((p) => p.id !== base).slice(0, 4);
  // бір ғана орын бар туыстар (әке, ана, ата, әже): толса, қайта қосылмайды
  const f = g.byId.get(b.father), m = g.byId.get(b.mother), slot: Record<string, string | undefined> = { father: b.father, mother: b.mother, ata: f?.father, aje: f?.mother, nata: m?.father, naje: m?.mother };
  const taken = (k: string) => { const p = base === ME || k === 'father' || k === 'mother' ? g.byId.get(slot[k] ?? '') : undefined; return p?.name.trim() ? p : undefined; };
  const save = (existing?: string, blank = false) => {
    if (!path) return; if (!existing && !blank && !name.trim()) return setErr('Аты-жөнін жазыңыз.');
    if (!existing && same.length && !apart) { setApart(true); return setErr('Бұндай аты бар адам бар. Сол адам болса, төменнен таңдаңыз. Басқа адам болса, қайта «Сақтау» басыңыз.'); }
    const t = path.run(), sx = sexFor(g.byId.get(t.base), t.link) || sexOfKey[key] || sex, r = addRelative(t.base, t.link, { name, sex: sx, born, died, dead, call }, { existing, other: key === 'son' || key === 'daughter' ? other : '' });
    if (r.error) return setErr(r.error); if (key === 'spouse' && theirs && lone.length) adopt(base, r.id); onClose(); go('family/p/' + r.id);
  };
  return <Drawer title={base === ME ? 'Адам қосу' : `${nameOf(g, base)}: туысын қосу`} sub={path ? undefined : base === ME ? 'Ол маған кім болады?' : 'Ол бұл адамға кім болады?'} onClose={onClose}>
    {!path ? <div className="flex flex-col gap-4" data-kin>{groups.map(([title, l]) => <div key={title} className="flex flex-col gap-2">{title && <b className="text-sm text-mute">{title}</b>}<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{l.map((p) => { const t = taken(p.key); return <button key={p.key} type="button" data-kin-key={p.key} className={`min-h-[48px] min-w-0 rounded-xl border px-3 py-2 text-left font-semibold ${t ? 'border-line bg-soft text-mute' : 'border-line bg-card'}`} onClick={() => (t ? (onClose(), go('family/p/' + t.id)) : (setKey(p.key), setErr('')))}>{p.title}{t && <span className="block truncate text-xs font-normal">✓ {t.name}</span>}</button>; })}</div></div>)}</div>
      : <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <button type="button" className="self-start rounded-full bg-accent-soft px-3 py-2 text-sm font-semibold text-accent" onClick={() => { setKey(''); setErr(''); }}>{path.title} · өзгерту</button>
        <label className="lbl">Аты-жөні<input id="p-name" className="input" autoFocus autoComplete="off" value={name} onChange={(e) => { setName(e.target.value); setErr(''); setApart(false); }} /></label>
        {same.length > 0 && <div className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-same><b className="text-sm">Шежіреде бар. Сол адам ба?</b>{same.map((p) => <button key={p.id} type="button" className="btn justify-start text-left" onClick={() => save(p.id)}>Иә, осы: {p.name} ({g.rel.get(p.id)!.label}{lifeSpan(p) ? `, ${lifeSpan(p)}` : ''})</button>)}</div>}
        {(key === 'spouse' ? !sexFor(b, 'spouse') : key === 'other') && <label className="lbl">Жынысы<select className="input" value={sex} onChange={(e) => setSex(e.target.value as any)}><option value="">Белгісіз</option><option value="m">Ер</option><option value="f">Әйел</option></select></label>}
        {key === 'other' && <label className="lbl">Туыстығы (өз сөзіңізбен)<input id="p-call" className="input" placeholder="Мысалы: құда, өкіл әке" value={call} onChange={(e) => setCall(e.target.value)} /></label>}
        {(key === 'son' || key === 'daughter') && mates.length > 0 && <label className="lbl">{b.sex === 'f' ? 'Әкесі' : 'Анасы'}<select className="input" value={other} onChange={(e) => setOther(e.target.value)}><option value="">Белгісіз</option>{mates.map((s) => <option key={s.id} value={s.id}>{nameOf(g, s.id)}</option>)}</select></label>}
        {key === 'spouse' && lone.length > 0 && <label className="flex min-h-[40px] items-center gap-2"><input type="checkbox" data-theirs className="h-5 w-5 shrink-0" checked={theirs} onChange={(e) => setTheirs(e.target.checked)} /><span>Осы балалардың {b.sex === 'f' ? 'әкесі' : 'анасы'}: {lone.map((k) => nameOf(g, k.id)).join(', ')}</span></label>}
        <DateField id="p-born" label="Туған жылы не күні (білсеңіз)" value={born} onChange={setBorn} hint={ageHint({ ...DEFAULTS.person, born, dead, died: dead ? died : '' })} />
        <label className="flex min-h-[40px] items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={dead} onChange={(e) => setDead(e.target.checked)} />Қайтыс болған</label>
        {dead && <DateField id="p-died" label="Қайтыс болған жылы не күні (білсеңіз)" value={died} onChange={setDied} />}
        {err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}
        <button className="btn primary min-h-[46px] justify-center">Сақтау</button>{(key === 'father' || key === 'mother') && !name.trim() && !g.byId.has(b[key]) && <button type="button" className="btn min-h-[44px] justify-center" onClick={() => save(undefined, true)}>Атын білмеймін, орнын аша беру</button>}<p className="text-xs text-mute">Қалған мәліметі мен фотосын кейін профилінен толтырасыз.</p>
      </form>}
  </Drawer>;
}

// Жұбай болып қосылған, бірақ балаларға ата-ана болып жазылмаған кісі туралы бір сұрақ
const NO = 'tos:fam-no', noes = (): string[] => { try { return JSON.parse(localStorage.getItem(NO) || '[]'); } catch { return []; } };
export function AskParent({ g, only }: { g: Graph; only?: string }) {
  const [no, setNo] = useState(noes), pair = useMemo(() => { for (const a of g.list) for (const s of g.spouses(a.id)) { if (!s.name.trim() || (only && only !== a.id && only !== s.id) || no.includes(a.id + '|' + s.id)) continue; const kids = orphansOf(g, a.id, s.id); if (kids.length) return { a, s, kids }; } return null; }, [g, no, only]);
  if (!pair) return null; const { a, s, kids } = pair, skip = () => { const l = [...no, a.id + '|' + s.id]; setNo(l); try { localStorage.setItem(NO, JSON.stringify(l)); } catch { /* жады жабық */ } };
  return <div className="flex flex-col gap-2 rounded-xl bg-soft p-3 text-sm" data-ask><span><b>{s.name}</b> ({g.rel.get(s.id)!.label}) осы кісілердің {a.sex === 'm' ? 'анасы ма' : 'әкесі ме'}: {kids.map((k) => nameOf(g, k.id)).join(', ')}?</span><div className="flex gap-2"><button type="button" className="btn primary min-h-[44px]" onClick={() => adopt(a.id, s.id)}>Иә</button><button type="button" className="btn min-h-[44px]" onClick={skip}>Жоқ</button></div></div>;
}

// ---------- фото мен құжат (адамға не оқиғаға)
export function Album({ owner, face, onFace }: { owner: string; face?: string; onFace?: (id: string) => void }) {
  const all = (store.useList('personphoto') as Photo[]).filter((p) => p.person === owner).sort((a, b) => a.created - b.created), input = useRef<HTMLInputElement>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [open, setOpen] = useState(''), cur = all.find((p) => p.id === open), pics = all.filter((p) => SAFE.test(p.data)), docs = all.filter((p) => PDF.test(p.data)), shut = all.length - pics.length - docs.length;
  const add = async (l: FileList | null) => {
    if (!l?.length) return; setBusy(true); let bad = ''; 
    for (const f of [...l].slice(0, 20)) try {
      let data = ''; const pdf = f.type === 'application/pdf';
      if (pdf) { if (f.size > 3e6) { bad = 'PDF 3 МБ-тан аспасын.'; continue; } data = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(f); }); if (!PDF.test(data)) throw new Error('pdf'); }
      else data = await shrink(f, 1200, 0.78);
      store.put('personphoto', store.newId('personphoto'), { person: owner, data, caption: '', date: '', doc: pdf ? f.name : '', created: Date.now() });
    } catch { bad = 'Бір файл ашылмады. Фото не PDF таңдаңыз.'; }
    setBusy(false); setMsg(bad); if (input.current) input.current.value = '';
  };
  const show = async (p: Photo) => { const b = await (async () => { const s = atob(p.data.split(',')[1]); return new Blob([Uint8Array.from(s, (c) => c.charCodeAt(0))], { type: 'application/pdf' }); })(); setMsg(await give(p.doc || 'qujat.pdf', b)); };
  return <div className="flex flex-col gap-3" data-album>
    {pics.length > 0 && <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{pics.map((p) => <button key={p.id} type="button" aria-label={p.caption || 'Фотоны ашу'} className="relative aspect-square overflow-hidden rounded-xl bg-soft" onClick={() => setOpen(p.id)}><img src={p.data} alt={p.caption} className="h-full w-full object-cover" />{face === p.id && <span className="absolute bottom-1 left-1 rounded-full bg-accent px-2 text-[11px] font-semibold text-white">басты</span>}</button>)}</div>}
    {docs.map((p) => <div key={p.id} className="row bg-soft"><FileText size={18} className="shrink-0 text-accent" /><button type="button" className="min-w-0 flex-1 truncate text-left text-sm font-semibold" onClick={() => void show(p)}>{p.doc || 'Құжат'}</button><DeleteButton onDelete={() => store.remove(p.id)} /></div>)}
    {shut > 0 && <p className="text-sm text-warn">{shut} фото құлыптаулы. Баптаулардан фото құпиясөзін енгізіңіз.</p>}
    <label className={`btn cursor-pointer self-start ${busy ? 'opacity-50' : ''}`}><ImagePlus size={17} />{busy ? 'Қосылуда…' : 'Фото не PDF қосу'}<input ref={input} type="file" data-album-input accept="image/*,application/pdf" multiple className="sr-only" disabled={busy} onChange={(e) => void add(e.target.files)} /></label>
    {msg && <p role="status" className="text-sm text-mute">{msg}</p>}
    {cur && <Drawer title="Фото" onClose={() => setOpen('')}><img src={cur.data} alt={cur.caption || 'Фото'} className="max-h-[60vh] w-full rounded-xl object-contain" /><label className="lbl">Жазуы<input className="input" value={cur.caption} onChange={(e) => store.patch('personphoto', cur.id, { caption: e.target.value })} /></label><div className="flex flex-wrap gap-2">{onFace && face !== cur.id && <button type="button" className="btn primary" onClick={() => { onFace(cur.id); setOpen(''); }}>Басты фото қылу</button>}<DeleteButton onDelete={() => { store.remove(cur.id); setOpen(''); }} /></div></Drawer>}
  </div>;
}
export const AddButton = ({ onClick }: { onClick: () => void }) => <button type="button" className="btn primary min-h-[42px] shrink-0" data-add-person onClick={onClick}><Plus size={17} />Адам қосу</button>;
export { people };
