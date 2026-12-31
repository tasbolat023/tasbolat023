import React, { useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type Meal } from '../lib/types';
import { isDate, todayKZ } from '../lib/dates';
import { SAFE, shrink } from '../lib/photo';
import { DeleteButton, Drawer } from '../components/ui';
import { ENERGY, FEEL, KINDS, LEVELS, SIZES, WHY, YESNO, fullText, guessKind, hungerText, levelOf, num, recentFoods, type M } from './model';

export const useMeals = () => store.useList('meal') as M[];
export const nowTime = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(11, 16);
const DRAFT = 'tos:meal-draft';
export const readDraft = (): (Meal & { id: string }) | null => { try { const d = JSON.parse(localStorage.getItem(DRAFT) || 'null'); return d && typeof d.id === 'string' ? { ...DEFAULTS.meal, ...d } : null; } catch { return null; } };
const keep = (d: unknown) => { try { if (d) localStorage.setItem(DRAFT, JSON.stringify(d)); else localStorage.removeItem(DRAFT); } catch { /* жеке режим */ } };

// 0–10 шкаласы: екі қатар, бір қолмен басуға ыңғайлы. Қайта басса, белгі алынады.
export function Scale({ id, label, value, onPick, kind }: { id: string; label: string; value: string; onPick: (v: string) => void; kind: 'hunger' | 'full' }) {
  const n = num(value), tone = kind === 'hunger' ? 'var(--accent)' : 'var(--ok)';
  return (
    <div className="flex flex-col gap-1.5" role="group" aria-label={label} data-scale={id}>
      <div className="flex items-baseline justify-between gap-2"><b className="text-sm">{label}</b><span className="text-sm text-mute" data-word>{n === null ? '0–10' : `${n}: ${kind === 'hunger' ? hungerText(n) : fullText(n)}`}</span></div>
      <div className="grid grid-cols-11 gap-1">{Array.from({ length: 11 }, (_, i) => <button type="button" key={i} aria-pressed={n === i} aria-label={`${label}: ${i}`} onClick={() => onPick(n === i ? '' : String(i))} className="min-h-[44px] rounded-lg border border-line text-sm font-semibold tabular-nums" style={n === i ? { background: tone, color: '#fff', borderColor: tone } : n !== null && i < n ? { background: `color-mix(in srgb, ${tone} 22%, var(--card))` } : undefined}>{i}</button>)}</div>
      <div className="flex justify-between text-[11px] text-mute">{(kind === 'hunger' ? ['аш емеспін', 'қалыпты', 'өте ашпын'] : ['тоқ емеспін', 'жайлы 5–7', 'шектен тыс']).map((t) => <span key={t}>{t}</span>)}</div>
    </div>
  );
}
export const Pick = ({ label, items, on, toggle }: { label?: string; items: [string, string][]; on: string[]; toggle: (k: string) => void }) => (
  <div className="flex flex-col gap-1.5" role="group" aria-label={label}>{label && <b className="text-sm">{label}</b>}<div className="flex flex-wrap gap-1.5">{items.map(([k, l]) => <button type="button" key={k} aria-pressed={on.includes(k)} onClick={() => toggle(k)} className={`min-h-[38px] rounded-full border px-3 text-sm ${on.includes(k) ? 'border-accent bg-accent text-white' : 'border-line bg-soft'}`}>{l}</button>)}</div></div>
);
function Photo({ meal }: { meal: string }) {
  const id = 'mealphoto:' + meal, p = store.useRec<'mealphoto'>(id), input = useRef<HTMLInputElement>(null), [msg, setMsg] = useState('');
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setMsg('Жүктелуде…'); try { store.put('mealphoto', id, { meal, data: await shrink(f) }); setMsg(''); } catch { setMsg('Фото ашылмады.'); } };
  return <div className="flex flex-col gap-2">{p && SAFE.test(p.data) && <img src={p.data} alt="Тамақ фотосы" className="max-h-64 w-full rounded-xl object-contain" />}<div className="flex flex-wrap items-center gap-2"><button type="button" className="btn" onClick={() => input.current?.click()}><Camera size={16} />{p ? 'Фотоны ауыстыру' : 'Фото қосу'}</button>{p && <DeleteButton label="Фотоны жою" onDelete={() => store.remove(id)} />}{msg && <span role="status" className="text-sm">{msg}</span>}</div><input ref={input} id="meal-photo" type="file" accept="image/*" hidden onChange={pick} /></div>;
}

export function MealForm({ id, date, onClose, onSaved }: { id?: string; date: string; onClose: () => void; onSaved: (text: string) => void }) {
  const all = useMeals(), old = id ? all.find((m) => m.id === id) : undefined, today = todayKZ();
  // жаңа жазбаның id-і ашылғанда бір рет беріледі: екі рет басылса да, бір ғана жазба болады
  const [d, setD] = useState<M>(() => { if (old) return old; const k = readDraft(); if (k) return k; const time = nowTime(); return { ...DEFAULTS.meal, id: store.newId('meal'), date, time, kind: guessKind(time, all.filter((m) => m.date === date)) }; });
  const [err, setErr] = useState(''), [kindSet, setKindSet] = useState(!!old);
  const set = (p: Partial<Meal>) => setD((x) => { const n = { ...x, ...p }; if (!old) keep(n); return n; });
  const flip = (k: string) => set({ why: d.why.includes(k) ? d.why.filter((x) => x !== k) : [...d.why, k] }), one = (k: keyof Meal) => (v: string) => set({ [k]: d[k] === v ? '' : v });
  const photo = !!store.useRec<'mealphoto'>('mealphoto:' + d.id), empty = !d.food.trim() && !d.hunger && !d.full && !photo, foods = recentFoods(all.filter((m) => m.id !== d.id), d.kind).filter((f) => !d.food.toLowerCase().includes(f.toLowerCase())), level = levelOf(d);
  const save = () => {
    if (!isDate(d.date) || d.date > today) return setErr('Күні бүгіннен кейін болмауы керек.'); if (!/^\d\d:\d\d$/.test(d.time)) return setErr('Уақытын таңдаңыз.'); if (d.date === today && d.time > nowTime()) return setErr('Уақыты әлі келген жоқ.');
    if (empty) return setErr('Кемі біреуін белгілеңіз: не жедіңіз, аштық не тоқтық.');
    const { id: key, ...data } = d; store.put('meal', key, { ...DEFAULTS.meal, ...data, food: d.food.trim(), note: d.note.trim() }); if (!old) keep(null); onSaved(d.full ? 'Сақталды.' : 'Сақталды. Тамақтан кейін тоқтықты белгілеңіз.'); onClose();
  };
  const cancel = () => { if (!old) { keep(null); if (photo) store.remove('mealphoto:' + d.id); } onClose(); };
  return (
    <Drawer title={old ? 'Жазбаны өзгерту' : 'Тамақтануды тіркеу'} sub="Бәрі міндетті емес, білгеніңізді ғана белгілеңіз" onClose={onClose}>
      <div className="flex flex-col gap-5" data-meal-form>
        <div className="grid grid-cols-2 gap-2"><label className="lbl min-w-0">Қай уақытта жедім<input id="meal-time" type="time" className="input font-semibold" value={d.time} onChange={(e) => set({ time: e.target.value, ...(kindSet || !e.target.value ? {} : { kind: guessKind(e.target.value, all.filter((m) => m.date === d.date && m.id !== d.id)) }) })} /></label><label className="lbl min-w-0">Күні<input id="meal-date" type="date" max={today} className="input" value={d.date} onChange={(e) => set({ date: e.target.value })} /></label></div>
        <Pick items={KINDS} on={[d.kind]} toggle={(k) => { setKindSet(true); set({ kind: k }); }} />
        <label className="lbl">Не жедім?<input id="meal-food" className="input" value={d.food} placeholder="мысалы: палау, салат" onChange={(e) => set({ food: e.target.value })} /></label>
        {foods.length > 0 && <div className="-mt-3 flex flex-wrap gap-1.5" data-foods>{foods.map((f) => <button type="button" key={f} className="chip min-h-[34px] max-w-full truncate" onClick={() => set({ food: d.food.trim() ? `${d.food.trim()}, ${f}` : f })}>{f}</button>)}</div>}
        <Scale id="hunger" kind="hunger" label="Тамаққа дейін: аштық" value={d.hunger} onPick={(v) => set({ hunger: v })} />
        <Pick label="Не себепті жегім келді?" items={WHY} on={d.why} toggle={flip} />
        <Scale id="full" kind="full" label="Тамақтан кейін: тоқтық" value={d.full} onPick={(v) => set({ full: v })} />
        {!d.full && <p className="-mt-3 text-xs text-mute">Әлі жеп отырсаңыз, бос қалдырып сақтаңыз. Кейін бір басып белгілейсіз.</p>}
        {level && <p className="rounded-xl bg-soft p-3 text-sm" data-level={level.level}><b>{LEVELS.find((l) => l[0] === level.level)![1]}</b><span className="block text-mute">Негізі: {level.why.join(', ')}</span></p>}
        <details className="rounded-xl border border-line p-3" open={!!old && !!(d.size || d.slow || d.phone || d.taste || d.more || d.feel || d.energy || d.again || d.note || d.own || photo)}><summary className="min-h-[32px] cursor-pointer font-semibold text-accent">Толығырақ (міндетті емес)</summary>
          <div className="mt-3 flex flex-col gap-4">
            <Pick label="Мөлшері" items={SIZES} on={[d.size]} toggle={one('size')} />
            <Pick label="Асықпай жедім бе?" items={YESNO} on={[d.slow]} toggle={one('slow')} /><Pick label="Телефон қарадым ба?" items={YESNO} on={[d.phone]} toggle={one('phone')} /><Pick label="Дәмін сезініп жедім бе?" items={YESNO} on={[d.taste]} toggle={one('taste')} /><Pick label="Ойлағанымнан артық жедім бе?" items={YESNO} on={[d.more]} toggle={one('more')} />
            <Pick label="Кейін қалай сезіндім?" items={FEEL} on={[d.feel]} toggle={one('feel')} /><Pick label="Энергиям" items={ENERGY} on={[d.energy]} toggle={one('energy')} /><Pick label="Тағы жегім келе ме?" items={YESNO} on={[d.again]} toggle={one('again')} />
            <Pick label="Өз бағам (жүйенің бағасы дәл келмесе)" items={LEVELS.map((l) => [l[0], l[1]])} on={[d.own]} toggle={one('own')} />
            <label className="lbl">Түсініктеме<textarea id="meal-note" className="input grow-area" rows={2} value={d.note} onChange={(e) => set({ note: e.target.value })} /></label>
            <Photo meal={d.id} />
          </div></details>
      </div>
      <div className="sticky -bottom-6 -mx-4 flex flex-col gap-2 border-t border-line bg-card px-4 py-3">{err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}<div className="flex gap-2"><button className="btn primary min-h-[46px] flex-1 justify-center" onClick={save}>Сақтау</button><button className="btn min-h-[46px]" onClick={cancel}>Бас тарту</button></div></div>
    </Drawer>
  );
}
