import React, { useEffect, useRef, useState } from 'react';
import { checkFace, hasFace } from '../lib/face';
import { log } from '../lib/log';
import { Lock as Icon } from 'lucide-react';
import { checkPin, getPin, removePin, tries, failed, succeeded } from '../lib/pin';
import { signIn } from '../lib/sync';

const AWAY = 60_000; // осыдан ұзақ жабық тұрса, PIN қайта сұралады
export default function Lock({ children }: { children: React.ReactNode }) {
  const [locked, setLocked] = useState(() => !!getPin());
  const [value, setValue] = useState('');
  const [forgot, setForgot] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [cover, setCover] = useState(false);
  const [now, setNow] = useState(Date.now());
  const hidden = useRef(0);
  const wait = Math.max(0, Math.ceil((tries().until - now) / 1000));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', localStorage.getItem('tos:theme') === 'dark');
    const f = () => {
      if (document.visibilityState === 'hidden') { hidden.current = Date.now(); if (getPin()) setCover(true); }
      else { setCover(false); if (hidden.current && Date.now() - hidden.current > AWAY && getPin()) setLocked(true); }
    };
    const lock = () => { if (getPin()) setLocked(true); };
    const tick = setInterval(() => setNow(Date.now()), 1000); // бұғаттау санағы
    document.addEventListener('visibilitychange', f); window.addEventListener('tos:lock', lock);
    return () => { clearInterval(tick); document.removeEventListener('visibilitychange', f); window.removeEventListener('tos:lock', lock); };
  }, []);
  const open = () => { succeeded(); setValue(''); setMsg(''); setForgot(false); setLocked(false); };
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (busy || !value) return; setBusy(true);
    if (forgot) {
      const err = await signIn(getPin()!.email, value, false).catch(() => 'x');
      if (err) setMsg('Пароль дұрыс емес немесе интернет жоқ.'); else { removePin(); open(); }
    } else if (wait) { /* күту уақыты */ }
    else if (await checkPin(value)) open();
    else {
      setValue('');
      const t = failed();
      if (t.until > Date.now()) { log('PIN 5 рет қате енгізілді, уақытша бұғатталды'); setMsg(''); setNow(Date.now()); }
      else setMsg(`PIN қате. ${5 - t.fails} мүмкіндік қалды.`);
    }
    setBusy(false);
  }
  return (
    <>
      <div hidden={locked}>{children}</div>
      {cover && !locked && <div data-cover className="fixed inset-0 z-[9998]" style={{ background: 'var(--bg)' }} />}
      {locked && (
        <div data-lock className="fixed inset-0 z-[9999] flex items-center justify-center p-6" style={{ background: 'var(--bg)', color: 'var(--ink)' }}>
          <form onSubmit={submit} className="card w-full max-w-xs items-center text-center">
            <Icon size={32} className="text-accent" />
            <b className="text-lg">{forgot ? 'Аккаунт паролі' : 'PIN-кодты жазыңыз'}</b>
            {forgot && <span className="muted break-all">{getPin()?.email}</span>}
            <input key={String(forgot)} id="lock-input" aria-label={forgot ? 'Аккаунт паролі' : 'PIN-код'} autoFocus type="password" className="input text-center" autoComplete={forgot ? 'current-password' : 'off'}
              inputMode={forgot ? 'text' : 'numeric'} maxLength={forgot ? undefined : 6} value={value} onChange={(e) => setValue(e.target.value)} />
            <button className="btn primary w-full justify-center" disabled={busy || (!forgot && wait > 0)}>{forgot ? 'PIN-ды алып тастау' : 'Ашу'}</button>
            {!forgot && hasFace() && <button type="button" className="btn w-full justify-center" onClick={async () => { if (await checkFace()) open(); else setMsg('Face ID өтпеді. PIN жазыңыз.'); }}>Face ID арқылы ашу</button>}
            {!forgot && wait > 0 && <p role="alert" className="text-sm font-semibold text-bad">Тым көп қате. {wait >= 60 ? `${Math.ceil(wait / 60)} минут` : `${wait} секунд`} күтіңіз.</p>}
            {msg && <p role="alert" className="text-sm font-semibold text-bad">{msg}</p>}
            <button type="button" className="text-sm text-mute underline" onClick={() => { setForgot(!forgot); setValue(''); setMsg(''); }}>{forgot ? 'Артқа' : 'PIN ұмытып қалдым'}</button>
          </form>
        </div>
      )}
    </>
  );
}
