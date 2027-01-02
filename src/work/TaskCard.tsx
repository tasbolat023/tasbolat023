// Тапсырманың толық карточкасы мен жылдам қосу терезесі
import React, { useState } from 'react';
import { Archive, CalendarPlus, Copy, Download, ExternalLink, Paperclip, Plus, Star, X } from 'lucide-react';
import * as store from '../lib/store';
import { DeleteButton, Drawer } from '../components/ui';
import { when as stamp } from '../lib/log';
import { addDays } from '../lib/dates';
import { saveFile } from '../lib/export';
import type { WFile, WTask, WUrl } from './types';
import { COLS, LEVELS, REPEATS, keyLabel, type T } from './model';
import { addFile, addTask, copyTask, openFile, removeTask, restore, setTask, taskICS } from './data';
import { DateIn, Fold, ImpPick, Sel, Txt, useCtx } from './parts';

const uid = () => Math.random().toString(36).slice(2, 10);
export const split = (v: string) => [...new Set(v.split(/[,#]/).map((x) => x.trim()).filter(Boolean))];
export const useGoalItems = () => { const { goals } = useCtx(); return LEVELS.slice().reverse().flatMap(([l, n]) => goals.filter((g) => g.level === l).sort((a, b) => b.key.localeCompare(a.key)).map((g) => [g.id, `${n}: ${g.title} (${keyLabel(l, g.key)})`] as [string, string])); };

// Файлдар мен сілтемелер: тапсырмаға да, жобаға да ортақ
export function Files({ owner, urls, onUrls }: { owner: string; urls: WUrl[]; onUrls: (u: WUrl[]) => void }) {
  const files = (store.useList('wfile') as (WFile & { id: string })[]).filter((f) => f.owner === owner).sort((a, b) => a.created - b.created), { say } = useCtx(), [link, setLink] = useState(''), [msg, setMsg] = useState('');
  const add = async (l: FileList | null) => { const bad: string[] = []; for (const f of Array.from(l ?? [])) { const e = await addFile(owner, f); if (e) bad.push(e); } setMsg(bad.join(' ')); };
  const addLink = (e: React.FormEvent) => { e.preventDefault(); let u: URL; try { u = new URL(/^[a-z]+:\/\//i.test(link.trim()) ? link.trim() : 'https://' + link.trim()); } catch { return setMsg('Сілтеме дұрыс емес.'); } if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return setMsg('Сілтеме дұрыс емес.'); onUrls([...urls, { id: uid(), label: u.hostname.replace(/^www\./, ''), text: u.href }]); setLink(''); setMsg(''); };
  return <div className="flex flex-col gap-2" data-files>
    {files.map((f) => <div key={f.id} className="row bg-soft"><Paperclip size={15} className="shrink-0" /><span className="min-w-0 flex-1 truncate text-sm">{f.name} <span className="text-mute">· {Math.max(1, Math.round(f.size / 1024))} КБ</span></span><button type="button" className="icon-btn" aria-label={`${f.name}: жүктеп алу`} onClick={() => openFile(f)}><Download size={15} /></button><button type="button" className="icon-btn" aria-label={`${f.name}: алып тастау`} onClick={() => { store.remove(f.id); say('Файл алынды', () => store.restore(f.id)); }}><X size={15} /></button></div>)}
    {urls.map((u) => <div key={u.id} className="row bg-soft"><ExternalLink size={15} className="shrink-0" /><a href={/^https?:/.test(u.text) ? u.text : undefined} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-sm text-accent">{u.text}</a><button type="button" className="icon-btn" aria-label="Сілтемені алып тастау" onClick={() => onUrls(urls.filter((x) => x.id !== u.id))}><X size={15} /></button></div>)}
    <div className="flex flex-wrap items-center gap-2"><label className="btn cursor-pointer"><Paperclip size={15} />Файл<input type="file" multiple className="sr-only" aria-label="Файл тіркеу" onChange={(e) => { void add(e.target.files); e.target.value = ''; }} /></label>
      <form className="flex min-w-[12rem] flex-1 gap-2" onSubmit={addLink}><input className="input" inputMode="url" aria-label="Сілтеме" placeholder="Сілтеме қосу" value={link} onChange={(e) => setLink(e.target.value)} />{link.trim() && <button className="btn" aria-label="Сілтемені сақтау"><Plus size={15} /></button>}</form></div>
    {msg && <p role="alert" className="text-sm font-semibold text-bad">{msg}</p>}
  </div>;
}
export const History = ({ log }: { log: Record<string, string> }) => <div className="flex max-h-60 flex-col gap-1 overflow-y-auto text-sm" data-history>{Object.entries(log).sort((a, b) => b[0].localeCompare(a[0])).map(([k, v]) => <div key={k} className="flex gap-2"><span className="shrink-0 tabular-nums text-mute">{stamp(+k.split('-')[0])}</span><span className="min-w-0 break-words">{v}</span></div>)}</div>;

function Checks({ t }: { t: T }) {
  const [v, setV] = useState(''), save = (checks: WTask['checks']) => setTask(t.id, { checks }), done = t.checks.filter((c) => c.done).length;
  return <div className="flex flex-col gap-1" data-checks>
    <div className="flex items-center justify-between text-sm font-semibold"><span>Чек-лист</span>{t.checks.length > 0 && <span className="tabular-nums text-mute">{done}/{t.checks.length}</span>}</div>
    {t.checks.map((c) => <div key={c.id} className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 shrink-0" aria-label={c.text} checked={c.done} onChange={() => save(t.checks.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))} /><div className={`min-w-0 flex-1 ${c.done ? 'opacity-60' : ''}`}><Txt hide id={'ch-' + c.id} label="Тармақ" value={c.text} onSave={(x) => save((store.get<'wtask'>(t.id)?.checks ?? []).flatMap((y) => (y.id !== c.id ? [y] : x.trim() ? [{ ...y, text: x.trim() }] : [])))} /></div><button type="button" className="icon-btn" aria-label={`${c.text}: тармақты алу`} onClick={() => save(t.checks.filter((x) => x.id !== c.id))}><X size={14} /></button></div>)}
    <form onSubmit={(e) => { e.preventDefault(); if (!v.trim()) return; save([...t.checks, { id: uid(), text: v.trim(), done: false }]); setV(''); }}><input className="input" aria-label="Чек-лист тармағы" placeholder="+ Тармақ қосу" value={v} onChange={(e) => setV(e.target.value)} /></form>
  </div>;
}

export function TaskCard({ id, onClose }: { id: string; onClose: () => void }) {
  const { tasks, projs, say, open, today } = useCtx(), goalItems = useGoalItems(), t = tasks.find((x) => x.id === id); if (!t) return null;
  const set = (p: Partial<WTask>) => setTask(id, p), date = t.due || t.start, uniq = (f: (x: T) => string[]) => [...new Set(tasks.flatMap(f).filter(Boolean))].sort();
  const del = () => { removeTask(id); onClose(); say('Себетке түсті', () => restore(id)); };
  const remindDay = t.remind.slice(0, 10), remindTime = t.remind.slice(11) || t.time || '09:00';
  return (
    <Drawer title="Тапсырма" sub={`Құрылды: ${stamp(t.created)}${t.doneAt ? ` · Аяқталды: ${stamp(t.doneAt)}` : ''}`} onClose={onClose}>
      <Txt hide strong id="t-title" label="Тапсырма атауы" rows={1} value={t.title} onSave={(v) => v.trim() && set({ title: v.trim() })} />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Күйі" data-status={t.col}>{COLS.map(([k, e, l]) => <button key={k} type="button" aria-pressed={t.col === k} className={`min-h-[36px] rounded-full border px-3 text-sm font-semibold ${t.col === k ? 'border-accent bg-accent-soft text-accent' : 'border-line text-mute'}`} onClick={() => set({ col: k })}>{e} {l}</button>)}</div>
      {t.col === 'done' && <div className="flex items-center gap-1" data-quality><span className="mr-1 text-sm text-mute">Нәтиже сапасы</span>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className="grid h-9 w-8 place-items-center" aria-label={`Сапасы ${n}`} aria-pressed={t.quality === n} onClick={() => set({ quality: t.quality === n ? 0 : n })}><Star size={19} fill={n <= t.quality ? 'var(--warn)' : 'none'} color={n <= t.quality ? 'var(--warn)' : 'var(--mute)'} /></button>)}</div>}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><DateIn id="t-start" label="Басталу күні" value={t.start} onSave={(start) => set({ start })} /><DateIn id="t-due" label="Аяқталу мерзімі" value={t.due} onSave={(due) => set({ due })} /></div>
      {t.moved > 0 && <p className="text-sm text-warn" data-moved>Мерзімі {t.moved} рет кейінге жылжыды{t.first && `, алғашқысы ${t.first.split('-').reverse().join('.')}`}.</p>}
      <div className="flex flex-col gap-1"><span className="text-sm text-mute">Маңыздылығы</span><ImpPick value={t.imp} onChange={(imp) => set({ imp })} /></div>
      <label className="flex min-h-[40px] items-center gap-2 font-semibold"><input id="t-urgent" type="checkbox" className="h-5 w-5" checked={t.urgent} onChange={() => set({ urgent: !t.urgent })} />Шұғыл</label>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><Sel id="t-project" label="Жобасы" none="Жобасыз" value={projs.some((p) => p.id === t.project) ? t.project : ''} onChange={(project) => set({ project })} items={projs.map((p) => [p.id, p.title])} /><Sel id="t-goal" label="Мақсаты" none="Мақсатсыз" value={goalItems.some((g) => g[0] === t.goal) ? t.goal : ''} onChange={(goal) => set({ goal })} items={goalItems} /></div>
      <Txt id="t-desc" label="Сипаттама" rows={2} value={t.desc} onSave={(desc) => set({ desc })} />
      <Checks t={t} />
      <Fold title="Уақыты, еске салу, қайталау" open={!!(t.time || t.remind || t.repeat || t.meet)}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><Txt id="t-time" type="time" label="Уақыты" value={t.time} onSave={(time) => set({ time })} /><Sel id="t-repeat" label="Қайталану" value={t.repeat} onChange={(repeat) => set({ repeat, ...(repeat && !date ? { due: today } : {}), ...(repeat ? { anchor: date || today } : {}) })} items={REPEATS} />
          <DateIn id="t-remind" label="Еске салу күні" value={remindDay} onSave={(d) => { set({ remind: d ? `${d}T${remindTime}` : '' }); if (d && 'Notification' in window && Notification.permission === 'default') void Notification.requestPermission(); }} />{t.remind && <Txt id="t-remind-time" type="time" label="Еске салу уақыты" value={remindTime} onSave={(v) => v && set({ remind: `${remindDay}T${v}` })} />}</div>
        {t.repeat && <p className="muted">Аяқтаған сәтте келесісі өзі құрылады. Тоқтату үшін «Қайталанбайды» деңіз.</p>}
        <label className="flex min-h-[40px] items-center gap-2"><input id="t-meet" type="checkbox" className="h-5 w-5" checked={t.meet} onChange={() => set({ meet: !t.meet })} />Бұл кездесу</label>
        {date && <button type="button" className="btn self-start" data-ics onClick={() => void saveFile('tapsyrma.ics', taskICS(t), 'text/calendar').then((m) => say(m))}><CalendarPlus size={15} />Телефон күнтізбесіне қосу</button>}
        <p className="muted">Қосымша ашық тұрғанда хабарлама осы жерден шығады. Жабық кезде де еске салсын десеңіз, телефон күнтізбесіне қосыңыз.</p>
      </Fold>
      <Fold title="Санаты, жауапты, тегтер" open={!!(t.cat || t.who || t.tags.length)}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><Txt id="t-cat" label="Санаты" value={t.cat} list={uniq((x) => [x.cat])} onSave={(v) => set({ cat: v.trim() })} /><Txt id="t-who" label="Жауапты адам" value={t.who} list={uniq((x) => [x.who])} onSave={(v) => set({ who: v.trim() })} /></div>
        <Txt id="t-tags" label="Тегтер (үтірмен)" value={t.tags.join(', ')} onSave={(v) => set({ tags: split(v) })} />
      </Fold>
      <Fold title="Ескертпелер" open={!!t.note}><Txt hide id="t-note" label="Ескертпелер" rows={3} value={t.note} onSave={(note) => set({ note })} /></Fold>
      <Fold title="Файлдар мен сілтемелер" open={t.urls.length > 0} count={store.list('wfile').filter((f) => f.owner === id).length + t.urls.length}><Files owner={id} urls={t.urls} onUrls={(urls) => set({ urls })} /></Fold>
      <Fold title="Тарихы" count={Object.keys(t.log).length}><History log={t.log} /></Fold>
      <div className="flex flex-wrap gap-2 border-t border-line pt-3"><button type="button" className="btn" onClick={() => { const c = copyTask(id); open(c); say('Көшірмесі ашылды'); }}><Copy size={15} />Көшіру</button><button type="button" className="btn" onClick={() => { const on = !t.archived; set({ archived: on }); say(on ? 'Архивке түсті' : 'Архивтен қайтты', () => setTask(id, { archived: !on })); if (on) onClose(); }}><Archive size={15} />{t.archived ? 'Архивтен қайтару' : 'Архивтеу'}</button><DeleteButton onDelete={del} /></div>
    </Drawer>
  );
}

// Жылдам қосу: тек атауы міндетті
export function NewTask({ preset, onClose }: { preset: Partial<WTask>; onClose: () => void }) {
  const { today, projs, say, open } = useCtx(), goalItems = useGoalItems(), [t, setT] = useState<Partial<WTask>>({ title: '', imp: 'normal', ...preset }), set = (p: Partial<WTask>) => setT((x) => ({ ...x, ...p })), [err, setErr] = useState('');
  const save = (e?: React.FormEvent, full = false) => { e?.preventDefault(); if (!t.title?.trim()) return setErr('Тапсырма атауын жазыңыз.'); const id = addTask(t); onClose(); if (full) open(id); else say('Қосылды'); };
  const chip = (l: string, d: string) => <button key={l} type="button" aria-pressed={(t.due ?? '') === d} className={`min-h-[40px] rounded-full border px-3 text-sm font-semibold ${(t.due ?? '') === d ? 'border-accent bg-accent-soft text-accent' : 'border-line text-mute'}`} onClick={() => set({ due: d })}>{l}</button>;
  return <Drawer title="Жаңа тапсырма" onClose={onClose}><form className="flex flex-col gap-3" onSubmit={save}>
    <input id="n-title" autoFocus className="input !text-lg" aria-label="Тапсырма атауы" placeholder="Не істеу керек?" value={t.title} onChange={(e) => { set({ title: e.target.value }); setErr(''); }} />{err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}
    <div className="flex flex-col gap-1.5"><span className="text-sm text-mute">Қашан</span><div className="flex flex-wrap gap-1.5">{chip('Бүгін', today)}{chip('Ертең', addDays(today, 1))}{chip('Күнсіз', '')}</div><div className="grid grid-cols-2 gap-2"><DateIn id="n-due" label="Мерзімі" value={t.due ?? ''} onSave={(due) => set({ due })} /><label className="lbl min-w-0" htmlFor="n-time">Уақыты<input id="n-time" type="time" className="input" value={t.time ?? ''} onChange={(e) => set({ time: e.target.value })} /></label></div></div>
    <div className="flex flex-col gap-1.5"><span className="text-sm text-mute">Қаншалықты маңызды</span><ImpPick value={t.imp ?? 'normal'} onChange={(imp) => set({ imp })} /></div>
    <div className="flex flex-wrap gap-x-5"><label className="flex min-h-[40px] items-center gap-2"><input id="n-urgent" type="checkbox" className="h-5 w-5" checked={!!t.urgent} onChange={() => set({ urgent: !t.urgent })} />Шұғыл</label><label className="flex min-h-[40px] items-center gap-2"><input id="n-meet" type="checkbox" className="h-5 w-5" checked={!!t.meet} onChange={() => set({ meet: !t.meet })} />Кездесу</label></div>
    {projs.length > 0 && <Sel id="n-project" label="Жобасы" none="Жобасыз" value={t.project ?? ''} onChange={(project) => set({ project })} items={projs.filter((p) => !p.archived).map((p) => [p.id, p.title])} />}
    {goalItems.length > 0 && <Sel id="n-goal" label="Мақсаты" none="Мақсатсыз" value={t.goal ?? ''} onChange={(goal) => set({ goal })} items={goalItems} />}
    <div className="flex flex-wrap gap-2"><button className="btn primary min-h-[44px] flex-1 justify-center">Сақтау</button><button type="button" className="btn min-h-[44px]" onClick={() => save(undefined, true)}>Толығырақ</button></div>
  </form></Drawer>;
}
