import React, { useEffect, useRef, useState } from 'react';
import { Lock as Icon } from 'lucide-react';
import { checkPin, getPin, removePin } from '../lib/pin';
import { signIn } from '../lib/sync';

const AWAY = 60_000; // осыдан ұзақ жабық тұрса, PIN қайта сұралады
export default function Lock({ children }: { children: React.ReactNode }) {
  const [locked, setLocked] = useState(() => !!getPin());
  const [value, setValue] = useState('');
  const [forgot, setForgot] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const fails = useRef(0), hidden = useRef(0);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', localStorage.getItem('tos:theme') === 'dark');
    const f = () => {
      if (document.visibilityState === 'hidden') hidden.current = Date.now();
      else if (hidden.current && Date.now() - hidden.current > AWAY && getPin()) setLocked(true);
    };
    const now = () => { if (getPin()) setLocked(true); };
    document.addEventListener('visibilitychange', f); window.addEventListener('tos:lock', now);
    return () => { document.removeEventListener('visibilitychange', f); window.removeEventListener('tos:lock', now); };
  }, []);
  const open = () => { fails.current = 0; setValue(''); setMsg(''); setForgot(false); setLocked(false); };
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (busy || !value) return; setBusy(true);
    if (forgot) {
      const err = await signIn(getPin()!.email, value, false).catch(() => 'x');
      if (err) setMsg('Пароль дұрыс емес немесе интернет жоқ.'); else { removePin(); open(); }
    } else if (await checkPin(value)) open();
    else {
      setValue('');
      if (++fails.current >= 5) { setMsg('5 рет қате. 30 секунд күтіңіз.'); await new Promise((r) => setTimeout(r, 30_000)); fails.current = 0; setMsg(''); }
      else setMsg('PIN қате.');
    }
    setBusy(false);
  }
  return (
    <>
      <div hidden={locked}>{children}</div>
      {locked && (
        <div data-lock className="fixed inset-0 z-[9999] flex items-center justify-center p-6" style={{ background: 'var(--bg)', color: 'var(--ink)' }}>
          <form onSubmit={submit} className="card w-full max-w-xs items-center text-center">
            <Icon size={32} className="text-accent" />
            <b className="text-lg">{forgot ? 'Аккаунт паролі' : 'PIN-кодты жазыңыз'}</b>
            {forgot && <span className="muted break-all">{getPin()?.email}</span>}
            <input key={String(forgot)} id="lock-input" aria-label={forgot ? 'Аккаунт паролі' : 'PIN-код'} autoFocus type="password" className="input text-center" autoComplete={forgot ? 'current-password' : 'off'}
              inputMode={forgot ? 'text' : 'numeric'} maxLength={forgot ? undefined : 6} value={value} onChange={(e) => setValue(e.target.value)} />
            <button className="btn primary w-full justify-center" disabled={busy}>{forgot ? 'PIN-ды алып тастау' : 'Ашу'}</button>
            {msg && <p role="alert" className="text-sm font-semibold text-bad">{msg}</p>}
            <button type="button" className="text-sm text-mute underline" onClick={() => { setForgot(!forgot); setValue(''); setMsg(''); }}>{forgot ? 'Артқа' : 'PIN ұмытып қалдым'}</button>
          </form>
        </div>
      )}
    </>
  );
}
