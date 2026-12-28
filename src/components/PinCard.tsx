import React, { useEffect, useState } from 'react';
import { faceSupported, hasFace, enableFace, removeFace } from '../lib/face';
import { checkPin, getPin, removePin, savePin, validPin } from '../lib/pin';
import { Card } from './ui';

export default function PinCard({ email }: { email: string | null }) {
  const [on, setOn] = useState(() => !!getPin());
  const [old, setOld] = useState(''), [a, setA] = useState(''), [b, setB] = useState(''), [msg, setMsg] = useState('');
  const [can, setCan] = useState(false), [face, setFace] = useState(hasFace);
  useEffect(() => { void faceSupported().then(setCan); }, []);
  const toggleFace = async () => {
    if (face) { removeFace(); setFace(false); return setMsg('Face ID өшірілді.'); }
    try { await enableFace(); setFace(true); setMsg('Face ID қосылды. PIN да жұмыс істейді.'); } catch { setMsg('Face ID қосылмады.'); }
  };
  const clear = (m: string) => { setOld(''); setA(''); setB(''); setMsg(m); setOn(!!getPin()); };
  const field = (label: string, id: string, v: string, set: (s: string) => void) => (
    <label className="lbl">{label}<input id={id} type="password" inputMode="numeric" maxLength={6} autoComplete="off" className="input" value={v} onChange={(e) => set(e.target.value)} /></label>
  );
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (on && !(await checkPin(old))) return setMsg('Қазіргі PIN қате.');
    if (!validPin(a)) return setMsg('PIN 4–6 саннан тұруы керек.');
    if (a !== b) return setMsg('Екі PIN бірдей емес.');
    await savePin(a, email || getPin()!.email);
    clear('PIN сақталды.');
  }
  async function off() {
    if (!(await checkPin(old))) return setMsg('Қазіргі PIN қате.');
    removePin(); setFace(false); clear('PIN өшірілді.');
  }
  return (
    <Card title="PIN-код">
      {!on && !email ? <p className="muted">PIN қою үшін алдымен төмендегі синхрондауға кіріңіз. PIN ұмытылса, аккаунт паролімен алынады.</p> : (
        <form onSubmit={save} className="flex flex-col gap-2">
          <p className="muted">{on ? 'PIN қосулы.' : 'Қосымша ашылғанда 4–6 сан сұрайды.'} Тек осы құрылғыға қойылады.</p>
          {on && field('Қазіргі PIN', 'pin-old', old, setOld)}
          {field(on ? 'Жаңа PIN' : 'PIN (4–6 сан)', 'pin-new', a, setA)}
          {field('PIN-ды қайталаңыз', 'pin-again', b, setB)}
          <div className="flex flex-wrap gap-2"><button className="btn primary">{on ? 'PIN ауыстыру' : 'PIN қою'}</button>{on && <button type="button" className="btn" onClick={off}>PIN өшіру</button>}</div>
        </form>
      )}
      {on && can && <button type="button" className="btn self-start" onClick={toggleFace}>{face ? 'Face ID өшіру' : 'Face ID қосу'}</button>}
      {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
    </Card>
  );
}
