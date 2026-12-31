import React, { useState } from 'react';
import * as store from '../lib/store';
import { ALG_FIELDS, type Algorithm } from '../lib/types';
import { todayKZ } from '../lib/dates';
import { Field } from './ui';

export const hasDraft = (key: string) => { try { return !!localStorage.getItem('tos:alg-draft:' + key); } catch { return false; } };
export const validTitle = (t: string) => /^как\s+\S/i.test(t.trim());
export function AlgorithmForm({ id, initial, sessionDate, onDone, onSaved }: { id?: string; initial?: Algorithm; sessionDate?: string | null; onDone: () => void; onSaved?: (id: string) => void }) {
  const draftKey = 'tos:alg-draft:' + (id ?? sessionDate ?? (initial ? 'p:' + initial.fields.problem : 'new'));
  const [a, setA] = useState<Algorithm>(() => {
    try { const d = JSON.parse(localStorage.getItem(draftKey) || ''); if (d?.fields) return id ? d : { ...d, date: initial?.date ?? sessionDate ?? todayKZ(), sessionDate: initial ? initial.sessionDate : sessionDate ?? null }; } catch {}
    return initial ?? { title: 'Как ', category: '', fields: {}, date: sessionDate ?? todayKZ(), sessionDate: sessionDate ?? null };
  });
  const [error, setError] = useState('');
  const change = (next: Algorithm) => { setA(next); try { localStorage.setItem(draftKey, JSON.stringify(next)); } catch {} };
  const close = () => { localStorage.removeItem(draftKey); onDone(); };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    // бұрыннан бар атауды өзгертпесе, талап етілмейді
    if (!validTitle(a.title) && !(id && a.title === initial?.title)) return setError('Алгоритм атауы «Как» сөзінен басталуы керек.');
    const key = id ?? store.newId('algorithm');
    store.put('algorithm', key, { title: a.title.trim(), category: (a.category ?? '').trim(), fields: a.fields, date: a.date, sessionDate: a.sessionDate });
    onSaved?.(key);
    close();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-xl border border-line p-3">
      <label className="flex flex-col gap-1 text-sm text-mute">Алгоритм атауы
        <input id="alg-title" className="input" value={a.title} onChange={(e) => change({ ...a, title: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-sm text-mute">Санаты<input id="alg-category" className="input" list="alg-cats" value={a.category ?? ''} onChange={(e) => change({ ...a, category: e.target.value })} /></label>
      <datalist id="alg-cats">{['Денсаулық', 'Жұмыс', 'Оқу', 'Қаржы', 'Қарым-қатынас', 'Уақыт'].map((c) => <option key={c} value={c} />)}</datalist>
      {ALG_FIELDS.map(([k, label]) => <Field key={k} id={'alg-' + k} label={label} value={a.fields[k] ?? ''} rows={k === 'steps' ? 4 : 2} onChange={(v) => change({ ...a, fields: { ...a.fields, [k]: v } })} />)}
      {error && <p className="text-sm text-bad" role="alert">{error}</p>}
      <div className="flex gap-2"><button className="btn primary">Алгоритмді сақтау</button><button type="button" className="btn" onClick={close}>Бас тарту</button></div>
    </form>
  );
}
