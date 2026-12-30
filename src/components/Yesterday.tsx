import React, { useEffect, useRef, useState } from 'react';
import { useRec } from '../lib/store';
import { addDays, longDate } from '../lib/dates';
import { QUESTIONS } from '../reflect/stats';

// Kaizen кезінде сессия күнінің алдындағы күннің рефлексиясы: тек оқу үшін.
// Жаза бастағанда кішірейіп, экранның үстіне бекиді; «Толық ашу» басқанша солай тұрады.
export function YesterdayReflect({ date }: { date: string }) {
  const day = addDays(date, -1);
  const rec = useRec<'reflect'>('reflect:' + day);
  const filled = QUESTIONS.filter(([k]) => rec?.fields[k]?.trim());
  const [pinned, setPinned] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const has = filled.length > 0;
  useEffect(() => {
    if (!has) return;
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLElement;
      if (!el.matches('textarea, input:not([type=checkbox])')) return;
      setPinned(true);
      // карточка кішірейген соң жазу өрісі экранда қалсын
      setTimeout(() => el.scrollIntoView({ block: 'center' }), 60);
    };
    document.addEventListener('focusin', onFocus);
    return () => document.removeEventListener('focusin', onFocus);
  }, [has]);
  return (
    <div ref={box} className={pinned ? 'sticky z-10' : ''} style={pinned ? { top: 'calc(env(safe-area-inset-top, 0px) + 4px)' } : undefined}>
      <details className="card !items-stretch" open={has} data-yesterday>
        <summary className="cursor-pointer font-bold">Кешегі рефлексия · {longDate(day)}</summary>
        {!has ? <p className="muted">Бұл күні рефлексия жазылмаған.</p> : (
          <>
            <div className={'flex flex-col gap-2' + (pinned ? ' overflow-y-auto' : '')} style={pinned ? { maxHeight: '26vh' } : undefined} data-yesterday-text>
              {filled.map(([k, title]) => (
                <div key={k}>
                  <p className="text-sm text-mute">{title}</p>
                  <p className="whitespace-pre-wrap break-words">{rec!.fields[k].trim()}</p>
                </div>
              ))}
            </div>
            {pinned && <button type="button" className="btn self-start" onClick={() => { setPinned(false); setTimeout(() => box.current?.scrollIntoView({ block: 'start' }), 60); }}>Толық ашу</button>}
          </>
        )}
      </details>
    </div>
  );
}
