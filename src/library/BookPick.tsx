// Кітап таңдау: тізімнен іздеп табу (атауы не авторы бойынша)
import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Lightbulb } from 'lucide-react';
import { norm, type B } from './model';

export const findBooks = (books: B[], q: string) => { const words = norm(q).split(' ').filter(Boolean); return books.filter((b) => { const t = norm(`${b.title} ${b.author}`); return words.every((w) => t.includes(w)); }); };
export function BookPick({ books, value, onChange }: { books: B[]; value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(''), now = books.find((b) => b.id === value), list = findBooks(books, q);
  const box = useRef<HTMLDivElement>(null);
  // пернетақта тізімді жауып қалмауы үшін өріс жоғарыға көтеріледі
  useEffect(() => { if (!open) return; const t = setTimeout(() => box.current?.scrollIntoView({ block: 'start' }), 300); return () => clearTimeout(t); }, [open]);
  const pick = (id: string) => { onChange(id); setOpen(false); setQ(''); };
  return <div ref={box} className={`flex min-w-0 scroll-mt-2 flex-col gap-1 ${open ? 'col-span-2' : ''}`} data-bookpick>
    <span className="text-sm text-mute" id="card-book-label">Кітап</span>
    <button type="button" id="card-book" aria-labelledby="card-book-label card-book" aria-expanded={open} className="input flex min-h-[42px] items-center gap-2 text-left" onClick={() => { setOpen(!open); setQ(''); }}><span className={`min-w-0 flex-1 truncate ${now || !value ? '' : 'text-mute'}`}>{now?.title ?? (value ? 'Таңдаңыз' : 'Еркін идея')}</span><ChevronDown size={16} className={`shrink-0 text-mute ${open ? 'rotate-180' : ''}`} /></button>
    {open && <div className="flex flex-col gap-1 rounded-xl border border-line p-2">
      <button type="button" data-free aria-pressed={!value} className="row min-h-[44px] bg-soft font-semibold" onClick={() => pick('')}><Lightbulb size={17} className="shrink-0 text-accent" /><span className="min-w-0 flex-1">Еркін идея<span className="block text-xs font-normal text-mute">кітапсыз, авторсыз</span></span>{!value && <Check size={16} className="shrink-0 text-accent" />}</button>
      <input type="search" id="card-book-search" className="input" aria-label="Кітап іздеу" placeholder="Кітап не автор іздеу" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (q.trim() && list[0]) pick(list[0].id); } }} />
      <div className="flex max-h-64 flex-col overflow-y-auto overscroll-contain" role="listbox" aria-label="Кітаптар">
        {list.map((b) => <button key={b.id} type="button" role="option" aria-selected={b.id === value} data-book={b.id} className="row min-h-[44px] shrink-0" onClick={() => pick(b.id)}><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{b.title}{b.author && <span className="block text-xs text-mute">{b.author}</span>}</span>{b.id === value && <Check size={16} className="shrink-0 text-accent" />}</button>)}
        {!list.length && <p className="muted p-2">Мұндай кітап табылмады.</p>}
      </div></div>}
  </div>;
}
