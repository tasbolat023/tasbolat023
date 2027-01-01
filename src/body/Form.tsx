// Өлшеу: күні, салмағы, фотолары. «Сақтау» басылғанша ештеңе жазылмайды
import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, X } from 'lucide-react';
import * as store from '../lib/store';
import { isDate, longDate, todayKZ } from '../lib/dates';
import { DeleteButton, Drawer } from '../components/ui';
import { SIDES, bodyId, kg, parseKg, sideName, weights, type B } from './model';
import { dropEntry, readPic, saveEntry, useBody, usePhotos, type Pic } from './data';

const MORE = 6;
export function BodyForm({ date, onClose, onSaved, open }: { date: string; onClose: () => void; onSaved: (t: string) => void; open: (date: string) => void }) {
  const all = useBody(), photos = usePhotos(), today = todayKZ(), old = all.find((b) => b.date === date), kept = photos.filter((p) => p.date === date), edit = !!old || kept.length > 0;
  const [d, setD] = useState(date), [w, setW] = useState(old?.weight ? kg2(old.weight) : ''), [note, setNote] = useState(old?.note ?? ''), [pics, setPics] = useState<Pic[]>(() => kept.map((p) => ({ id: p.id, side: p.side, data: p.data, thumb: p.thumb || p.data }))), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [sure, setSure] = useState('');
  const input = useRef<HTMLInputElement>(null), side = useRef('front'), last = [...weights(all)].reverse().find((b) => b.date < d), busyDay = d !== date && (all.some((b) => b.date === d) || photos.some((p) => p.date === d));
  const pick = (s: string) => { side.current = s; if (input.current) { input.current.multiple = s === 'other'; input.current.click(); } };
  const add = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const s = side.current, files = [...(e.target.files ?? [])]; e.target.value = ''; if (!files.length) return; setErr(''); setBusy(true); const got: Pic[] = []; let bad = 0;
    const room = s === 'other' ? MORE - pics.filter((p) => p.side === 'other').length : 1; for (const f of files.slice(0, room)) try { got.push(await readPic(f, s)); } catch { bad++; }
    setPics((l) => (s === 'other' ? [...l, ...got] : got.length ? [...l.filter((p) => p.side !== s), ...got] : l)); setBusy(false);
    setErr([bad && 'Фото ашылмады: сурет емес немесе бүлінген.', files.length > room && s === 'other' && `Қосымша фото ең көбі ${MORE}.`].filter(Boolean).join(' '));
  };
  const save = () => {
    const n = w.trim() ? parseKg(w) : 0;
    if (!isDate(d) || d > today) return setErr('Күні бүгіннен кейін болмауы керек.'); if (busyDay) return setErr('Бұл күнде өлшеу бар. Төмендегі батырмамен соны ашыңыз.');
    if (w.trim() && !n) return setErr('Салмақты 20 мен 400 кг аралығында жазыңыз. Мысалы: 98,4'); if (!n && !pics.length) return setErr('Салмақ жазыңыз не фото қосыңыз.');
    // қате басылған сан (984, 48) ескертусіз сақталмайды
    if (n && last && Math.abs(n - last.weight) / last.weight > 0.08 && sure !== w) { setSure(w); return setErr(`Өткен өлшеу ${kg(last.weight)} кг еді. ${kg(n)} кг дұрыс болса, «Сақтау» батырмасын тағы бір рет басыңыз.`); }
    saveEntry(edit ? date : '', d, n, note, pics); onSaved(`Сақталды: ${longDate(d)}.`); onClose();
  };
  const slot = (s: string, name: string) => { const p = pics.find((x) => x.side === s); return <div key={s} className="flex min-w-0 flex-col gap-1" data-slot={s}><button type="button" aria-label={`${name}: фото ${p ? 'ауыстыру' : 'қосу'}`} onClick={() => pick(s)} className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-line bg-soft">{p ? <img src={p.thumb} alt={name} className="h-full w-full object-cover" /> : <Camera size={22} className="text-mute" />}</button><div className="flex min-h-[32px] items-center justify-between gap-1 text-xs"><span className="min-w-0 truncate">{name}</span>{p && <button type="button" className="icon-btn !h-8 !w-8 text-bad" aria-label={`${name}: фотоны алу`} onClick={() => setPics(pics.filter((x) => x !== p))}><X size={14} /></button>}</div></div>; };
  const other = pics.filter((p) => p.side === 'other');
  return (
    <Drawer title={edit ? 'Өлшеуді өзгерту' : 'Жаңа өлшеу'} sub="Салмақ не фото, біреуі де жеткілікті" onClose={onClose}>
      <div className="flex flex-col gap-4" data-body-form>
        <div className="grid grid-cols-2 gap-2"><label className="lbl min-w-0">Салмақ, кг<input id="body-weight" className="input text-xl font-bold" inputMode="decimal" autoComplete="off" placeholder={last ? kg(last.weight) : '0,0'} value={w} onChange={(e) => { setW(e.target.value); setErr(''); }} /></label><label className="lbl min-w-0">Күні<input id="body-date" type="date" className="input" max={today} value={d} onChange={(e) => { setD(e.target.value); setErr(''); }} /></label></div>
        {last && <p className="-mt-2 text-xs text-mute">Өткен өлшеу: {kg(last.weight)} кг, {longDate(last.date)}</p>}
        <div className="flex flex-col gap-2"><b className="text-sm">Фото</b><div className="grid grid-cols-3 gap-2">{SIDES.slice(0, 3).map(([s, n]) => slot(s, n))}</div>
          {other.length > 0 && <div className="grid grid-cols-4 gap-2">{other.map((p, i) => <div key={i} className="relative"><img src={p.thumb} alt={`Қосымша ${i + 1}`} className="aspect-[3/4] w-full rounded-lg object-cover" /><button type="button" className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white" aria-label={`Қосымша ${i + 1}: алу`} onClick={() => setPics(pics.filter((x) => x !== p))}><X size={14} /></button></div>)}</div>}
          {other.length < MORE && <button type="button" className="btn self-start" disabled={busy} onClick={() => pick('other')}><ImagePlus size={16} />Қосымша фото</button>}
          <p className="text-xs text-mute">Салыстыру дәл шығуы үшін: бірдей жарық, бірдей қашықтық, бірдей поза. {busy && <b role="status">Жүктелуде…</b>}</p></div>
        <label className="lbl">Түсініктеме (міндетті емес)<textarea id="body-note" className="input grow-area" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <input ref={input} id="body-photo" type="file" accept="image/*" hidden onChange={(e) => void add(e)} />
      </div>
      <div className="sticky -bottom-6 -mx-4 flex flex-col gap-2 border-t border-line bg-card px-4 py-3">{err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}{busyDay && <button className="btn self-start" onClick={() => open(d)}>{longDate(d)} өлшеуін ашу</button>}<div className="flex flex-wrap gap-2"><button className="btn primary min-h-[46px] flex-1 justify-center" disabled={busy} onClick={save}>Сақтау</button>{edit && <DeleteButton confirm="Растау: жою" onDelete={() => { dropEntry(date); onSaved('Жойылды. Баптаулар → Себеттен қайтаруға болады.'); onClose(); }} />}</div></div>
    </Drawer>
  );
}
const kg2 = (n: number) => String(n).replace('.', ',');
