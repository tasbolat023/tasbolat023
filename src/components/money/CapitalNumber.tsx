// Капиталдың басты саны. Қолмен қойылса, операциялар оны өзгертпейді: тек «Өзгерту» арқылы ауысады.
import React, { useState } from 'react';
import * as store from '../../lib/store';
import { DEFAULTS } from '../../lib/types';
import { shortDate } from '../../lib/dates';
import { fmt, toNumber } from '../../lib/money';
import { MANUAL, manualAt, type Value } from '../../lib/capital';
import { useToday } from '../ui';

export function CapitalNumber({ title, auto, children }: { title: string; auto: number | null; children?: React.ReactNode }) {
  const today = useToday(), values = store.useList('value') as Value[], manual = manualAt(values, today);
  const [edit, setEdit] = useState(false), [text, setText] = useState(''), [error, setError] = useState('');
  const shown = manual ? manual.value : auto;
  const start = () => { setText(shown === null ? '' : shown.toLocaleString('ru-RU')); setError(''); setEdit(true); };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const n = toNumber(text);
    if (!text.trim() || !Number.isFinite(n) || n < 0) return setError('Соманы санмен жазыңыз.');
    // бір күнге бір жазба: күні сақталады, сондықтан өсу тарихы да көрінеді
    store.put('value', 'value:manual:' + today, { ...DEFAULTS.value, asset: MANUAL, date: today, value: n, at: Date.now() });
    setEdit(false);
  };
  const back = () => { values.filter((v) => v.asset === MANUAL).forEach((v) => store.remove(v.id)); setEdit(false); };
  return (
    <div className="flex flex-col gap-2" data-capnumber>
      <div data-networth><p className="text-sm text-mute">{title}</p>{shown === null ? children : <p className="text-3xl font-bold tabular-nums">{shown < 0 ? '−' : ''}{fmt(Math.abs(shown))}</p>}</div>
      {manual && !edit && <p className="muted text-xs">Өзіңіз қойған сан, {shortDate(manual.date)}. Кіріс пен шығыс оны өзгертпейді.</p>}
      {!manual && shown !== null && children}
      {!edit ? <button className="btn self-start" onClick={start}>Өзгерту</button> : (
        <form className="flex flex-col gap-2" onSubmit={save}>
          <input className="input" inputMode="decimal" aria-label="Капитал сомасы" autoFocus value={text} onChange={(e) => setText(e.target.value)} />
          {error && <p role="alert" className="text-sm text-bad">{error}</p>}
          <div className="flex flex-wrap gap-2"><button className="btn primary">Сақтау</button><button type="button" className="btn" onClick={() => setEdit(false)}>Бас тарту</button></div>
          {manual && <button type="button" className="self-start text-sm text-accent underline" onClick={back}>Автоматты есепке қайту</button>}
        </form>
      )}
    </div>
  );
}
