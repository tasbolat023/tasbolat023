import React, { useState } from 'react';
import { ArrowLeft, Pencil, Plus } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type Person } from '../lib/types';
import { Card, DeleteButton, Empty, Head, useToday } from '../components/ui';
import { AddPerson, AskParent, Album, DateField, ageHint, Face, PersonCard, useFamily, type Ev, type Go } from './parts';
import { ME, ageText, isDead, lifeSpan, lostWithout, nameOf, showDate, unlink, type Link, type P } from './model';

export default function Profile({ id, go }: { id: string; go: Go }) {
  const { g, faces } = useFamily(), p = g.byId.get(id), today = useToday(), [edit, setEdit] = useState(false), [add, setAdd] = useState<string | null>(null), events = (store.useList('famevent') as Ev[]).filter((e) => e.people.includes(id)).sort((a, b) => a.date.localeCompare(b.date));
  if (!p) return <><button className="btn self-start" onClick={() => go('family')}><ArrowLeft size={16} />Шежіре</button><Empty>Бұл адам шежіреде жоқ. Өшірілген болса, Баптаулардағы себеттен қайтаруға болады.</Empty></>;
  const r = g.rel.get(id)!, set = (x: Partial<Person>) => store.put('person', id, { ...(store.get<'person'>(id) ?? { ...DEFAULTS.person, sex: id === ME ? 'm' : '' }), ...x }), age = ageText(p, today), lost = edit && id !== ME ? lostWithout(g, id) : 0;
  const row = (title: string, l: P[], link: Link | '', one = false) => <div className="flex flex-col gap-2" data-kin-row={title}><div className="flex items-center justify-between gap-2"><b className="text-sm text-mute">{title}{!one && l.length > 1 ? ` · ${l.length}` : ''}</b>{(!one || !l.length) && <button type="button" className="btn" aria-label={`Қосу: ${title}`} onClick={() => setAdd(link)}><Plus size={15} />Қосу</button>}</div>
    {l.map((q) => <div key={q.id} className="flex items-center gap-2"><div className="min-w-0 flex-1"><PersonCard g={g} p={q} face={faces.get(q.id)} onClick={() => go('family/p/' + q.id)} /></div>{edit && (title !== 'Бауырлары') && <DeleteButton label="Ажырату" confirm="Растау" onDelete={() => unlink(id, q.id)} />}</div>)}</div>;
  const text = (k: 'bio' | 'history' | 'note', title: string) => p[k].trim() && <div><b className="text-sm text-mute">{title}</b><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{p[k]}</p></div>;
  const area = (k: 'bio' | 'history' | 'note', title: string, hint: string) => <label className="lbl">{title}<textarea id={'p-' + k} rows={3} className="input grow-area" placeholder={hint} value={p[k]} onChange={(e) => set({ [k]: e.target.value })} /></label>;
  const parents = [g.byId.get(p.father), g.byId.get(p.mother)];
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2"><button className="btn" onClick={() => go('family')}><ArrowLeft size={16} />Шежіре</button><button className={`btn ${edit ? 'primary' : ''}`} onClick={() => setEdit(!edit)}><Pencil size={15} />{edit ? 'Дайын' : 'Өңдеу'}</button></div>
    <Card><div className="flex items-center gap-4" data-profile={id}><Face src={faces.get(id)} size={84} dead={isDead(p)} /><div className="min-w-0"><Head title={nameOf(g, id)} /><p className="font-semibold text-accent" data-kin-label>{r.label}</p>{lifeSpan(p) && <p className="text-sm text-mute">{lifeSpan(p)}{age && ` · ${age}`}</p>}</div></div>
      {edit ? <div className="flex flex-col gap-3" data-edit>
        <label className="lbl">Аты-жөні<input id="p-name" className="input" value={p.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <div className="grid gap-3 sm:grid-cols-2"><DateField id="p-born" label="Туған күні" value={p.born} onChange={(born) => set({ born })} hint={ageHint(p)} />{(isDead(p)) && <DateField id="p-died" label="Қайтыс болған күні" value={p.died} onChange={(died) => set({ died, dead: true })} />}</div>
        {id !== ME && <label className="flex min-h-[40px] items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={isDead(p)} onChange={(e) => set({ dead: e.target.checked, ...(!e.target.checked && { died: '' }) })} />Қайтыс болған</label>}
        <div className="grid gap-3 sm:grid-cols-2"><label className="lbl">Өмір сүрген жері<input id="p-place" className="input" value={p.place} onChange={(e) => set({ place: e.target.value })} /></label><label className="lbl">Жынысы<select className="input" value={p.sex} disabled={g.kids(id).length > 0} onChange={(e) => set({ sex: e.target.value as Person['sex'] })}><option value="">Белгісіз</option><option value="m">Ер</option><option value="f">Әйел</option></select></label></div>
        {id !== ME && <label className="lbl">Өзім қалай атаймын (бос болса, қосымша өзі анықтайды)<input id="p-call" className="input" placeholder={r.label} value={p.call} onChange={(e) => set({ call: e.target.value })} /></label>}
        {area('bio', 'Өмірбаяны', 'Қайда туды, немен айналысты')}{area('history', 'Тарихи мәліметтер', 'Руы, заманы, естіген деректер')}{area('note', 'Қосымша', 'Телефоны, мекенжайы, басқа')}
        <p className="text-xs text-mute">Бәрі өзі сақталады. Білмегеніңізді бос қалдырыңыз.</p>
      </div> : <div className="flex flex-col gap-3">{p.born && <p className="text-sm"><span className="text-mute">Туған күні: </span>{showDate(p.born)}</p>}{p.died && <p className="text-sm"><span className="text-mute">Қайтыс болған күні: </span>{showDate(p.died)}</p>}{p.place && <p className="text-sm"><span className="text-mute">Өмір сүрген жері: </span>{p.place}</p>}{text('bio', 'Өмірбаяны')}{text('history', 'Тарихи мәліметтер')}{text('note', 'Қосымша')}{!p.born && !p.place && !p.bio && !p.history && !p.note && <p className="text-sm text-mute">Мәліметі әлі жоқ. Толтыру үшін «Өңдеу» басыңыз.</p>}</div>}
    </Card>
    <AskParent g={g} only={id} /><Card title="Туыстары"><div className="flex flex-col gap-4">{row('Әкесі', parents[0] ? [parents[0]] : [], 'father', true)}{row('Анасы', parents[1] ? [parents[1]] : [], 'mother', true)}{row('Жұбайы', g.spouses(id), 'spouse')}{row('Балалары', g.kids(id), '')}{row('Бауырлары', g.sibs(id), '')}</div></Card>
    <Card title="Фото мен құжаттар"><Album owner={id} face={p.face} onFace={(face) => set({ face })} /></Card>
    {events.length > 0 && <Card title="Естеліктер">{events.map((e) => <button key={e.id} type="button" className="row justify-between bg-soft" onClick={() => go('family/time')}><span className="min-w-0 [overflow-wrap:anywhere]">{e.title}</span><span className="shrink-0 text-sm text-mute">{showDate(e.date)}</span></button>)}</Card>}
    <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => go('family/at/' + id)}>Картадан көрсету</button>{edit && id !== ME && <DeleteButton label="Адамды өшіру" confirm={lost ? `${lost} адамның байланысы үзіледі. Өшіру?` : 'Растау: өшіру'} onDelete={() => { store.remove(id); go('family'); }} />}</div>
    {edit && lost > 0 && <p className="text-sm text-mute">Өшірсеңіз, осы адам арқылы байланысқан {lost} адам картадан шығып, «Байланыссыз» тізімінде қалады. Себеттен қайтарсаңыз, бәрі орнына келеді. Атын ғана тазалау үшін «Аты-жөнін» бос қалдырыңыз.</p>}
    {add !== null && <AddPerson base={id} first={add} onClose={() => setAdd(null)} go={go} />}
  </>;
}
