import React, { useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS } from '../lib/types';
import { longDate, shortDate } from '../lib/dates';
import { Card, DeleteButton, Drawer, Field, Stat, Tabs } from '../components/ui';
import { AGES, QUESTIONS, okBirth, until } from './model';
import { ProfileForm, useProf } from './parts';

const MAX = 12, SAFE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
// фото кішірейтіліп сақталады: қосымша баяуламайды, көшірме файлы да шағын болады
async function shrink(f: File): Promise<string> {
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL('image/jpeg', 0.72); if (!SAFE.test(out)) throw new Error('image'); return out;
  } finally { URL.revokeObjectURL(url); }
}
function Photos({ age }: { age: number }) {
  const all = store.useList('lifephoto').filter((p) => p.age === age && SAFE.test(p.data)).sort((a, b) => a.created - b.created), input = useRef<HTMLInputElement>(null), [msg, setMsg] = useState(''), [open, setOpen] = useState(''), cur = all.find((p) => p.id === open);
  const add = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])]; e.target.value = ''; setMsg('Жүктелуде…'); let bad = 0; const take = files.slice(0, MAX - all.length);
    for (const f of take) try { store.put('lifephoto', store.newId('lifephoto'), { age, data: await shrink(f), caption: '', created: Date.now() }); } catch { bad++; }
    setMsg([bad && `${bad} файл ашылмады: сурет емес немесе бүлінген.`, files.length > take.length && `Бір межеге ең көбі ${MAX} фото.`].filter(Boolean).join(' '));
  };
  return (
    <Card title={`Фотолар (${all.length})`}>
      {all.length > 0 && <div className="grid grid-cols-3 gap-2">{all.map((p) => <button key={p.id} data-photo onClick={() => setOpen(p.id)} className="overflow-hidden rounded-xl bg-soft"><img src={p.data} alt={p.caption || 'Фото'} className="aspect-square w-full object-cover" /></button>)}</div>}
      {all.length < MAX && <button className="btn self-start" onClick={() => input.current?.click()}><ImagePlus size={16} />Фото қосу</button>}
      <input ref={input} id="life-photo" type="file" accept="image/*" multiple hidden onChange={add} />{msg && <p role="status" className="text-sm">{msg}</p>}
      {cur && <Drawer title="Фото" sub={`${age} жас`} onClose={() => setOpen('')}><img src={cur.data} alt={cur.caption || 'Фото'} className="max-h-[65vh] w-full rounded-xl object-contain" /><label className="lbl">Жазуы<input className="input" value={cur.caption} onChange={(e) => store.patch('lifephoto', cur.id, { caption: e.target.value })} /></label><DeleteButton label="Фотоны жою" onDelete={() => { store.remove(cur.id); setOpen(''); }} /></Drawer>}
    </Card>
  );
}
function Goals({ age }: { age: number }) {
  const all = store.useList('lifeitem').filter((i) => i.age === age).sort((a, b) => a.order - b.order), [text, setText] = useState('');
  return (
    <Card title={`Мақсаттар мен жоспарлар (${all.filter((i) => i.done).length}/${all.length})`}>
      {all.map((i) => <div key={i.id} data-lifeitem className="flex items-start gap-2"><input type="checkbox" className="mt-2.5 h-5 w-5 shrink-0" aria-label={`Орындалды: ${i.text}`} checked={i.done} onChange={(e) => store.patch('lifeitem', i.id, { done: e.target.checked })} /><textarea aria-label="Мақсат мәтіні" rows={1} className={`input grow-area !min-h-0 ${i.done ? 'line-through opacity-70' : ''}`} value={i.text} onChange={(e) => store.patch('lifeitem', i.id, { text: e.target.value })} /><DeleteButton label="" confirm="Жою" onDelete={() => store.remove(i.id)} /></div>)}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; store.put('lifeitem', store.newId('lifeitem'), { age, text: text.trim(), done: false, order: Math.max(0, ...all.map((i) => i.order)) + 1 }); setText(''); }}><input id="life-goal" className="input min-w-0 flex-1" placeholder="Жаңа мақсат" aria-label="Жаңа мақсат" value={text} onChange={(e) => setText(e.target.value)} /><button className="btn primary shrink-0">Қосу</button></form>
    </Card>
  );
}
export function Future({ arg, today, go }: { arg?: string; today: string; go: (p: string) => void }) {
  const me = useProf('me'), known = okBirth(me.birth, today), next = known ? AGES.find((a) => !until(me.birth, a, today).done) ?? 60 : 30, age = AGES.includes(Number(arg)) ? Number(arg) : next;
  const id = `life:goal:${age}`, rec = store.useRec<'lifegoal'>(id) ?? DEFAULTS.lifegoal, u = known ? until(me.birth, age, today) : null;
  const put = (p: Partial<typeof rec>) => store.put('lifegoal', id, { ...rec, ...p, age });
  return (
    <>
      <Tabs value={age} onChange={(a) => go(`settings/life/future/${a}`)} items={AGES.map((a) => [a, `${a} жас`])} />
      {!u ? <Card title="Алдымен туған күніңіз"><p>Қанша уақыт қалғаны сізді туған күніңізбен есептеледі. Мақсаттарды қазірден жаза беруге болады.</p><ProfileForm who="me" today={today} /></Card> : (
        <Card title={u.done ? `${age} жасқа ${longDate(u.date)} күні толдыңыз` : `${age} жасқа толатын күн: ${longDate(u.date)}`}>
          <div className="grid grid-cols-3 gap-2" data-until>{([['жыл', u.years], ['ай', u.months], ['күн', u.rest]] as const).map(([l, v]) => <Stat key={l} label={`${u.done ? 'Өткен' : 'Қалған'} ${l}`} value={v} good={!u.done} />)}</div>
          <div className="grid grid-cols-2 gap-2"><Stat label={u.done ? 'Барлығы күн өтті' : 'Барлығы күн қалды'} value={u.days.toLocaleString('ru-RU')} /><Stat label={u.done ? 'Барлығы ай өтті' : 'Барлығы ай қалды'} value={u.allMonths} /></div>
          <p className="text-sm" data-diff>Қазіргі жасыңыз: {u.now}. {u.done ? `Бұл межеден ${u.years} жыл ${u.months} ай ${u.rest} күн үлкенсіз.` : `Айырмашылығы: ${u.years} жыл ${u.months} ай ${u.rest} күн.`}</p>
        </Card>
      )}
      <Card title={`${age} жастағы мен`}>{QUESTIONS(age).map(([k, q]) => <Field key={age + k} id={`life-${k}`} label={q} value={rec.answers[k] ?? ''} onChange={(v) => put({ answers: { ...rec.answers, [k]: v } })} />)}</Card>
      <Goals key={'g' + age} age={age} />
      <Card title="Жазбалар"><Field id="life-note" label={`${age} жас туралы ойларым`} rows={4} value={rec.note} onChange={(v) => put({ note: v })} /></Card>
      <Photos key={'p' + age} age={age} />
      {u && !u.done && <p className="muted">{shortDate(u.date)} күні осы жазғандарыңызды қайта оқисыз.</p>}
    </>
  );
}
