import React from 'react';
import { MONTHS, WD, daysInMonth, iso, weekday, longDate } from '../lib/dates';

export interface DayMark { cls?: string; dot?: boolean; dot2?: boolean; label?: string }
export function Month({ year, month, onSelect, mark, big }: { year: number; month: number; onSelect: (d: string) => void; mark: (d: string) => DayMark; big?: boolean }) {
  const offset = weekday(iso(year, month, 1));
  return (
    <section className="card !gap-2 !p-3 self-start">
      <h3 className="text-sm font-semibold">{MONTHS[month - 1]} <span className="text-mute">{year}</span></h3>
      <div className="grid grid-cols-7 gap-1">
        {WD.map((w) => <span key={w} className="text-center text-[11px] text-mute">{w}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={i} />)}
        {Array.from({ length: daysInMonth(year, month) }, (_, i) => {
          const d = iso(year, month, i + 1), m = mark(d);
          return (
            <button key={d} data-date={d} className={`day ${big ? 'big' : ''} ${m.cls ?? ''}`} onClick={() => onSelect(d)} aria-label={`${longDate(d)}${m.label ? ', ' + m.label : ''}`}>
              {i + 1}
              <span className="dots">{m.dot && <i className="bg-accent" />}{m.dot2 && <i className="bg-ok" />}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
export const Months = ({ year, onSelect, mark }: { year: number; onSelect: (d: string) => void; mark: (d: string) => DayMark }) => (
  <div className="grid grid-cols-[repeat(auto-fill,minmax(min(17rem,100%),1fr))] gap-3">
    {MONTHS.map((_, i) => <Month key={i} year={year} month={i + 1} onSelect={onSelect} mark={mark} />)}
  </div>
);
