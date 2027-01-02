// Фото қорғанысы: шифрлауды қосу, басқа құрылғыда ашу, құпиясөзді ауыстыру
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Copy, Lock, ShieldCheck } from 'lucide-react';
import * as store from '../lib/store';
import * as sync from '../lib/sync';
import { Card } from '../components/ui';
import { MIN_PASS, loadKey, lock, ready, suggest, unlock } from './vault';

const SQL = "delete from public.records_history where kind in ('bodyphoto','mealphoto','lifephoto','personphoto') and not (data ? 'enc');";
export function useGuard() {
  store.useVersion(); const s = useSyncExternalStore(sync.subscribeSync, sync.syncState), [, tick] = useState(0); useEffect(() => { void loadKey().then(() => tick(1)); }, []);
  return { s, state: !s.email ? 'local' : !lock() ? 'off' : ready() ? 'on' : 'locked' } as const;
}
const Pass = ({ id, label, value, set, show, fresh }: { id: string; label: string; value: string; set: (v: string) => void; show: boolean; fresh?: boolean }) => <label className="lbl">{label}<input id={id} className="input" type={show ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={value} onChange={(e) => set(e.target.value)} /></label>;

export function Unlock() {
  const { s, state } = useGuard(), [p, setP] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false); if (state !== 'locked') return null;
  const go = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setMsg(''); const ok = await unlock(p); setBusy(false); if (!ok) return setMsg('Құпиясөз дұрыс емес.'); setP(''); sync.photosAgain(); };
  return <Card title={<span className="flex items-center gap-2"><Lock size={17} className="text-accent" />Фотолар құлыпталған</span>}><form className="flex flex-col gap-3" data-guard="locked" onSubmit={go}><p className="text-sm text-mute">{s.locked ? `Серверде шифрланған ${s.locked} фото бар. ` : ''}Фотоға қойған құпиясөзді осы құрылғыда бір рет жазыңыз.</p><Pass id="vault-pass" label="Фото құпиясөзі" value={p} set={setP} show={false} />{msg && <p role="alert" className="text-sm font-semibold text-bad">{msg}</p>}<button className="btn primary self-start" disabled={busy || !p.trim()}>{busy ? 'Ашылуда…' : 'Ашу'}</button></form></Card>;
}

export function Guard() {
  const { state } = useGuard(), [form, setForm] = useState(false), [a, setA] = useState(''), [b, setB] = useState(''), [show, setShow] = useState(false), [wrote, setWrote] = useState(false), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [plain, setPlain] = useState(0), [copied, setCopied] = useState(false);
  // шифрлауға дейін серверге түсіп қалған ашық нұсқа бар ма
  useEffect(() => { if (state === 'on') void sync.plainPhotos().then(setPlain, () => {}); }, [state, msg]);
  if (state === 'locked') return null;
  const close = () => { setForm(false); setA(''); setB(''); setWrote(false); setShow(false); setErr(''); };
  const make = () => { const p = suggest(); setA(p); setB(p); setShow(true); setErr(''); };
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (a.trim().length < MIN_PASS) return setErr(`Кемінде ${MIN_PASS} таңба керек.`); if (a.trim() !== b.trim()) return setErr('Екі құпиясөз бірдей емес.'); if (!wrote) return setErr('Алдымен құпиясөзді жазып алып, белгі қойыңыз.');
    setBusy(true); setErr(''); const r = await sync.protectPhotos(a, state === 'on'); setBusy(false); if (r) return setErr(r); close(); setMsg(state === 'on' ? 'Құпиясөз ауысты. Фотолар жаңа кілтпен қайта жіберіледі.' : 'Шифрлау қосылды.');
  };
  return (
    <Card title={<span className="flex items-center gap-2"><ShieldCheck size={17} className={state === 'on' ? 'text-ok' : 'text-mute'} />Фото қорғанысы</span>}><div className="flex flex-col gap-3" data-guard={state}>
      {state === 'local' && <p className="text-sm">Аккаунтқа кірмегенсіз. Фотолар тек осы құрылғыда тұрады, серверге жіберілмейді.</p>}
      {state === 'off' && <><p className="text-sm"><b>Қазір фотолар тек осы құрылғыда.</b> Шифрлау қосылмайынша серверге жіберілмейді.</p><p className="text-sm text-mute">Қоссаңыз, фото телефонның өзінде шифрланып, содан кейін ғана жіберіледі. Сонда ноутбукта да көрінеді, телефон жоғалса да қалады.</p></>}
      {state === 'on' && <p className="text-sm"><b className="text-ok">Шифрланған.</b> Дене, тамақ, шежіре және «Болашақтағы мен» фотолары: серверде тек шифр тұрады. Құпиясөзсіз оны ешкім аша алмайды.</p>}
      {msg && <p role="status" className="text-sm font-semibold text-ok">{msg}</p>}
      {state === 'on' && plain > 0 && <div className="flex flex-col gap-2 rounded-xl bg-soft p-3 text-sm" data-plain><b className="text-bad">Сервер тарихында ашық қалған ескі нұсқа: {plain}</b><p>Шифрлауға дейін жіберілген. Өшіру үшін: Supabase → SQL Editor → төмендегіні қойып, Run басыңыз.</p><code className="rounded-lg bg-card p-2 text-xs [overflow-wrap:anywhere]">{SQL}</code><button className="btn self-start" onClick={() => void navigator.clipboard.writeText(SQL).then(() => setCopied(true), () => {})}><Copy size={15} />{copied ? 'Көшірілді' : 'Көшіру'}</button></div>}
      {state !== 'local' && (form ? <form className="flex flex-col gap-3 rounded-xl bg-soft p-3" data-guard-form onSubmit={save}>
        <button type="button" className="btn self-start" onClick={make}>Мықты құпиясөз жасап бер</button>
        <Pass id="vault-a" label="Фото құпиясөзі" value={a} set={setA} show={show} fresh /><Pass id="vault-b" label="Қайталаңыз" value={b} set={setB} show={show} fresh />
        <label className="flex min-h-[36px] items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={show} onChange={(e) => setShow(e.target.checked)} />Құпиясөзді көрсету</label>
        <p className="text-sm">Ұмытсаңыз, оны <b>ешкім қайтара алмайды</b>. Аккаунттың құпиясөзінен бөлек болсын.</p>
        <label className="flex min-h-[36px] items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-5 w-5" id="vault-wrote" checked={wrote} onChange={(e) => setWrote(e.target.checked)} />Қағазға жазып алдым</label>
        {err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}<div className="flex gap-2"><button className="btn primary" disabled={busy}>{busy ? 'Күтіңіз…' : state === 'on' ? 'Ауыстыру' : 'Шифрлауды қосу'}</button><button type="button" className="btn" onClick={close}>Бас тарту</button></div></form>
        : <button className={`btn self-start ${state === 'off' ? 'primary' : ''}`} onClick={() => { setForm(true); setMsg(''); }}>{state === 'on' ? 'Құпиясөзді ауыстыру' : 'Шифрлауды қосу'}</button>)}
      <p className="text-xs text-mute">Құрылғының өзінде фотолар ашық тұрады, оны айфонның құлып коды қорғайды. Шифрланған көшірме файлына фото кіреді, шифрсыз файлға кірмейді.</p></div></Card>
  );
}
