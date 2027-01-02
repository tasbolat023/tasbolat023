// Ой қайдан алынды: кітап, тек автор не еркін идея. Тізімнен іздеп табуға болады
import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Lightbulb, UserRound } from 'lucide-react';
import { norm, type B, type C } from './model';

const match = (text: string, q: string) => { const t = norm(text); return norm(q).split(' ').filter(Boolean).every((w) => t.includes(w)); };
export const findBooks = (books: B[], q: string) => books.filter((b) => match(`${b.title} ${b.author}`, q));
// авторлар бөлек сақталмайды: кітаптар мен ойлардан жиналады, жазылуы сәл өзгеше болса да біреу болып саналады
export interface Author { name: string; books: number; cards: number }
export function authorsOf(books: B[], cards: Pick<C, 'book' | 'author'>[]): Author[] {
  const m = new Map<string, Author>(), by = new Map(books.map((b) => [b.id, b.author]));
  const at = (name: string) => { const k = norm(name); if (!k) return; if (!m.has(k)) m.set(k, { name: name.trim(), books: 0, cards: 0 }); return m.get(k)!; };
  for (const b of books) { const a = at(b.author); if (a) a.books++; }
  for (const c of cards) { const a = at(c.book ? by.get(c.book) ?? '' : c.author); if (a) a.cards++; }
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
}
export function BookPick({ books, cards, value, author, onChange }: { books: B[]; cards: C[]; value: string; author: string; onChange: (book: string, author: string) => void }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(''), [tab, setTab] = useState<'book' | 'author'>('book'), now = books.find((b) => b.id === value), list = findBooks(books, q);
  const all = authorsOf(books, cards), found = all.filter((a) => match(a.name, q)), typed = q.trim(), isNew = !!norm(typed) && !all.some((a) => norm(a.name) === norm(typed));
  const box = useRef<HTMLDivElement>(null);
  // пернетақта тізімді жауып қалмауы үшін өріс жоғарыға көтеріледі
  useEffect(() => { if (!open) return; const t = setTimeout(() => box.current?.scrollIntoView({ block: 'start' }), 300); return () => clearTimeout(t); }, [open]);
  const pick = (id: string, name = '') => { onChange(id, name); setOpen(false); setQ(''); }, mine = (name: string) => !value && !!author && norm(name) === norm(author), tick = <Check size={16} className="shrink-0 text-accent" />;
  const enter = () => { if (!typed) return; if (tab === 'book') { if (list[0]) pick(list[0].id); } else pick('', isNew ? typed : all.find((a) => norm(a.name) === norm(typed))!.name); };
  const toggle = () => { setTab(!value && author ? 'author' : 'book'); setOpen(!open); setQ(''); };
  const person = (a: Author) => <button key={a.name} type="button" role="option" aria-selected={mine(a.name)} data-author={a.name} className="row min-h-[44px] shrink-0" onClick={() => pick('', a.name)}><UserRound size={17} className="shrink-0 text-accent" /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{a.name}<span className="block text-xs text-mute">{[a.books > 0 && `${a.books} кітап`, a.cards > 0 && `${a.cards} ой`].filter(Boolean).join(' · ')}</span></span>{mine(a.name) && tick}</button>;
  return <div ref={box} className={`flex min-w-0 scroll-mt-2 flex-col gap-1 ${open ? 'col-span-2' : ''}`} data-bookpick>
    <span className="text-sm text-mute" id="card-book-label">{value ? 'Кітап' : author ? 'Автор' : 'Кітап не автор'}</span>
    <button type="button" id="card-book" aria-labelledby="card-book-label card-book" aria-expanded={open} className="input flex min-h-[42px] items-center gap-2 text-left" onClick={toggle}><span className={`min-w-0 flex-1 truncate ${now || !value ? '' : 'text-mute'}`}>{now?.title ?? (value ? 'Таңдаңыз' : author || 'Еркін идея')}</span><ChevronDown size={16} className={`shrink-0 text-mute ${open ? 'rotate-180' : ''}`} /></button>
    {open && <div className="flex flex-col gap-2 rounded-xl border border-line p-2">
      <button type="button" data-free aria-pressed={!value && !author} className="row min-h-[44px] bg-soft font-semibold" onClick={() => pick('')}><Lightbulb size={17} className="shrink-0 text-accent" /><span className="min-w-0 flex-1">Еркін идея<span className="block text-xs font-normal text-mute">кітапсыз, авторсыз</span></span>{!value && !author && tick}</button>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-line p-1">{([['book', 'Кітап'], ['author', 'Тек автор']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`min-h-[36px] rounded-lg text-sm font-semibold ${tab === k ? 'bg-card text-accent' : 'text-mute'}`}>{l}</button>)}</div>
      <input type="search" id="card-book-search" className="input" aria-label={tab === 'book' ? 'Кітап іздеу' : 'Автор іздеу'} placeholder={tab === 'book' ? 'Кітап не автор іздеу' : 'Автор іздеу не жаңасын жазу'} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); enter(); } }} />
      <div className="flex max-h-64 flex-col overflow-y-auto overscroll-contain" role="listbox" aria-label={tab === 'book' ? 'Кітаптар' : 'Авторлар'}>
        {tab === 'author' ? <>
          {isNew && <button type="button" data-new-author className="row min-h-[44px] shrink-0 font-semibold text-accent" onClick={() => pick('', typed)}><UserRound size={17} className="shrink-0" /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">«{typed}» авторын қосу</span></button>}
          {found.map(person)}{!found.length && !isNew && <p className="muted p-2">Автор әлі жоқ. Атын жазсаңыз, қосылады.</p>}
        </> : <>
          {list.map((b) => <button key={b.id} type="button" role="option" aria-selected={b.id === value} data-book={b.id} className="row min-h-[44px] shrink-0" onClick={() => pick(b.id)}><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{b.title}{b.author && <span className="block text-xs text-mute">{b.author}</span>}</span>{b.id === value && tick}</button>)}
          {!list.length && <p className="muted p-2">Мұндай кітап табылмады.</p>}
          {!!typed && found.length > 0 && <><span className="px-2 pt-2 text-xs text-mute">Кітапсыз, тек авторы:</span>{found.map(person)}</>}
        </>}
      </div></div>}
  </div>;
}
