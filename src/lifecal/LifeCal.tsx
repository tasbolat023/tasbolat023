// Баптаулар → Өмір күнтізбесі: жалпы баптау, менің өмірім, әкем, анам, болашақтағы мен
import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Upload } from 'lucide-react';
import * as store from '../lib/store';
import { exportJSON, importRecords, parseBackup, snapJSON } from '../lib/backup';
import { DEFAULTS, LIFE_KINDS, type LifeSet, type Rec } from '../lib/types';
import { todayKZ } from '../lib/dates';
import { Card, Head, Tabs, useToday } from '../components/ui';
import { COLORS, DESIGNS, PEOPLE, STATS, ageAt, hex, okBirth, type Design, type Who } from './model';
import { EventForm, EventList, LifeView, ProfileForm, color, useEvents, useProf, useSet } from './parts';
import { Future } from './Future';

function Common({ today }: { today: string }) {
  const set = useSet(), events = useEvents(), [adding, setAdding] = useState(false), [msg, setMsg] = useState(''), [incoming, setIncoming] = useState<Rec[] | null>(null), file = useRef<HTMLInputElement>(null);
  const put = (p: Partial<LifeSet>) => store.put('lifeset', 'life:set', { ...set, ...p });
  const css = (v: string) => (hex(v) ? v : (() => { const m = /var\((--[\w-]+)\)/.exec(v), c = m ? getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() : ''; return hex(c) ? c : '#888888'; })());
  const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportJSON(LIFE_KINDS)], { type: 'application/json' })); a.download = `omir-kuntizbesi-${todayKZ()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); setMsg('Файл жүктелуге берілді.'); };
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const l = parseBackup(await f.text()).filter((r) => LIFE_KINDS.includes(r.kind)); setIncoming(l.length ? l : null); setMsg(l.length ? '' : 'Бұл файлда өмір күнтізбесінің дерегі жоқ.'); } catch { setIncoming(null); setMsg('Файл оқылмады. Ештеңе өзгерген жоқ.'); } };
  const run = async () => { await store.saveSnapshot({ name: `${todayKZ()} импорт алдында`, json: snapJSON(), count: store.allRecords().filter((r) => !r.deleted).length }, true).catch(() => {}); setMsg(`Импортталды: ${importRecords(incoming!, 'merge')} жазба.`); setIncoming(null); };
  return (
    <>
      {PEOPLE.map(([w, l]) => <Card key={w} title={w === 'me' ? 'Өзім' : l}><ProfileForm key={w + (store.rawRecord(`life:${w}`)?.updatedAt ?? 0)} who={w} today={today} /></Card>)}
      <Card title="Күнтізбе дизайны"><Tabs value={(DESIGNS.some((d) => d[0] === set.design) ? set.design : 'weeks') as Design} onChange={(design) => put({ design })} items={DESIGNS} /><p className="muted">Өмір торының бір шаршысы нені білдіретіні.</p></Card>
      <Card title="Түстер">{COLORS.map(([k, l, d]) => <label key={k} className="flex items-center justify-between gap-3 text-sm">{l}<span className="flex items-center gap-2">{hex(set[k]) && <button type="button" className="text-xs text-accent underline" onClick={() => put({ [k]: '' })}>бастапқысы</button>}<input id={`color-${k}`} type="color" className="h-9 w-14 rounded-lg border border-line bg-card" value={css(hex(set[k]) ? set[k] : d)} onChange={(e) => put({ [k]: e.target.value })} /></span></label>)}</Card>
      <Card title="Көрсетілетін статистика">{STATS.map(([k, l]) => <label key={k} className="flex min-h-[36px] items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={!set.hide.includes(k)} onChange={(e) => put({ hide: e.target.checked ? set.hide.filter((h) => h !== k) : [...set.hide, k] })} />{l}</label>)}</Card>
      <Card title={`Маңызды оқиғалар (${events.length})`}><EventList items={events} names />{adding ? <EventForm onDone={() => setAdding(false)} /> : <button className="btn self-start" onClick={() => setAdding(true)}>Оқиға қосу</button>}</Card>
      <Card title="Экспорт және импорт"><p className="muted">Тек өмір күнтізбесінің дерегі. Қалған бөлімдерге тимейді.</p>
        <div className="flex flex-wrap gap-2"><button className="btn primary" onClick={save}><Download size={16} />Экспорттау</button><button className="btn" onClick={() => file.current?.click()}><Upload size={16} />Импорттау</button><input ref={file} id="life-import" type="file" accept=".json,application/json" hidden onChange={pick} /></div>
        {incoming && <div className="flex flex-col gap-2 rounded-xl bg-soft p-3"><p>Файлда {incoming.length} жазба бар. Қазіргі деректеріңізбен біріктіріледі, жаңарағы қалады.</p><div className="flex gap-2"><button className="btn primary" onClick={() => void run()}>Біріктіру</button><button className="btn" onClick={() => setIncoming(null)}>Бас тарту</button></div></div>}
        {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}</Card>
    </>
  );
}
function Row({ title, sub, onClick }: { title: string; sub: string; onClick: () => void }) { return <button className="flex min-h-[56px] items-center justify-between gap-3 rounded-xl bg-soft px-4 py-2 text-left" onClick={onClick}><span><b className="block">{title}</b><span className="text-sm text-mute">{sub}</span></span><ChevronRight size={18} className="shrink-0 text-mute" /></button>; }
const Person = ({ who, title, today, go }: { who: Who; title: string; today: string; go: (p: string) => void }) => { const p = useProf(who); return <Row title={title} sub={okBirth(p.birth, today) ? `${ageAt(p.birth, today)} жас` : 'Туған күні жазылмаған'} onClick={() => go('settings/life/' + who)} />; };

const TITLES: Record<string, string> = { common: 'Жалпы баптаулар', me: 'Менің өмірім', dad: 'Әкем', mom: 'Анам', future: 'Болашақтағы мен' };
export default function LifeCal({ arg = '', sub, go }: { arg?: string; sub?: string; go: (p: string) => void }) {
  const today = useToday(), tab = arg in TITLES ? arg : '';
  return (
    <>
      <button className="btn self-start" onClick={() => go(tab ? 'settings/life' : 'settings')}><ChevronLeft size={16} />{tab ? 'Өмір күнтізбесі' : 'Баптаулар'}</button>
      <Head title={tab ? TITLES[tab] : 'Өмір күнтізбесі'} />
      {!tab && <Card><Row title={TITLES.common} sub="Туған күндер, түстер, оқиғалар, көшірме" onClick={() => go('settings/life/common')} />{PEOPLE.map(([w, l]) => <Person key={w} who={w} title={l} today={today} go={go} />)}<Row title={TITLES.future} sub="30, 40, 50 және 60 жас" onClick={() => go('settings/life/future')} /></Card>}
      {tab === 'common' && <Common today={today} />}
      {(tab === 'me' || tab === 'dad' || tab === 'mom') && <LifeView key={tab} who={tab} today={today} />}
      {tab === 'future' && <Future arg={sub} today={today} go={go} />}
    </>
  );
}
