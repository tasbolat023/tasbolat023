// Сома жолы: өз батырмалары бар калькулятор. Айфон пернетақтасында + − жоқ, сондықтан белгілер жолдың астында тұрады
import React, { useRef } from 'react';
import { addOp, calc, plain } from '../../lib/calc';
import { fmt } from '../../lib/money';

export function CalcInput({ value, onChange, label, placeholder, big, bar, onFocus, auto, children }: { value: string; onChange: (v: string) => void; label: string; placeholder: string; big?: boolean; bar: boolean; onFocus?: () => void; auto?: boolean; children?: React.ReactNode }) {
  const ref = useRef<HTMLInputElement>(null), r = calc(value);
  const put = (v: string) => { onChange(v); const el = ref.current; if (el) { el.focus(); requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length)); } };
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2"><input ref={ref} autoFocus={auto} className={`input min-w-0 flex-1 ${big ? '!text-2xl' : ''}`} inputMode="decimal" autoComplete="off" aria-label={label} placeholder={placeholder} value={value} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} />{children}</div>
      {r.busy && <p className="text-sm" role="status" data-calc>{r.value ? <>= <b className="text-base tabular-nums">{r.value % 1 ? plain(r.value) + ' ₸' : fmt(r.value)}</b></> : <span className="text-mute">Есептеу аяқталмаған</span>}</p>}
      {bar && <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Калькулятор">{([['+', 'Қосу'], ['−', 'Алу'], ['×', 'Көбейту'], ['÷', 'Бөлу']] as const).map(([o, l]) => <button key={o} type="button" tabIndex={-1} aria-label={l} className="min-h-[42px] rounded-lg bg-soft text-xl font-semibold" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => put(addOp(value, o))}>{o}</button>)}
        <button type="button" tabIndex={-1} aria-label="Есептеу" disabled={!r.busy || !r.value} className="min-h-[42px] rounded-lg bg-accent text-xl font-semibold text-white disabled:opacity-40" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => put(plain(r.value))}>=</button></div>}
    </div>
  );
}
