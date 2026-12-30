import React, { useState } from 'react';
import * as store from '../../lib/store';
import { DEFAULTS } from '../../lib/types';
import { catName, type M } from '../../lib/money';
import { COLORS, ICONS, leafOf, lookOf, parentOf, type Cat } from '../../lib/category';
import { Card, Tabs, DeleteButton } from '../ui';

export const useCats = () => store.useList('category') as Cat[];

export function CatIcon({ name, cats, size = 36, icon, color }: { name: string; cats: Cat[]; size?: number; icon?: string; color?: string }) {
  const l = lookOf(name, cats), Icon = ICONS[icon || l.icon] ?? ICONS.tag, c = color || l.color;
  return <span aria-hidden data-icon={icon || l.icon} className="inline-flex shrink-0 items-center justify-center rounded-full" style={{ width: size, height: size, background: c + '26', color: c }}><Icon size={Math.round(size * 0.55)} /></span>;
}

// Бір түрдегі санаттар: қолданылғаны мен қолмен қосылғаны
export function catNames(list: M[], cats: Cat[], type: string) {
  const n = new Map<string, number>();
  list.filter((t) => t.type === type).forEach((t) => { const c = catName(t.category); n.set(c, (n.get(c) ?? 0) + 1); });
  cats.filter((c) => c.type === type && !n.has(catName(c.name))).forEach((c) => n.set(catName(c.name), 0));
  n.delete('Санатсыз');
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

// Атын өзгерту: операциялар мен ішкі санаттар бірге көшеді. Бар атау жазылса, екеуі бірігеді.
export function renameCategory(list: M[], cats: Cat[], from: string, to: string) {
  const next = (name: string) => (catName(name) === from ? to : catName(name).startsWith(from + ' / ') ? to + catName(name).slice(from.length) : null);
  store.putMany('money', list.filter((t) => t.type !== 'transfer' && next(t.category)).map((t) => { const { id, ...d } = t; return [id, { ...d, category: next(t.category)! }]; }));
  for (const c of cats) {
    const n = next(c.name);
    if (!n) continue;
    const { id, ...d } = c;
    store.remove(id);
    if (!cats.some((x) => catName(x.name) === n)) store.put('category', 'category:' + n, { ...d, name: n });
  }
}

function Editor({ name, list, cats, type, onDone }: { name: string; list: M[]; cats: Cat[]; type: string; onDone: () => void }) {
  const own = cats.find((c) => catName(c.name) === name);
  const [title, setTitle] = useState(name ? leafOf(name) || name : '');
  const [parent, setParent] = useState(name && leafOf(name) ? parentOf(name) : '');
  const [icon, setIcon] = useState(own?.icon ?? '');
  const [color, setColor] = useState(own?.color ?? '');
  const parents = catNames(list, cats, type).map((x) => x[0]).filter((x) => !x.includes(' / ') && x !== name);
  const full = parent && title.trim() ? `${parent} / ${title.trim()}` : title.trim();
  const look = lookOf(full || 'x', cats);
  const used = name && list.some((t) => catName(t.category) === name || catName(t.category).startsWith(name + ' / '));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!full || full === 'Санатсыз') return;
    if (name && name !== full) renameCategory(list, cats, name, full);
    store.put('category', 'category:' + full, { ...DEFAULTS.category, name: full, type, icon: icon || (own ? look.icon : ''), color: color || (own ? look.color : '') });
    onDone();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-xl bg-soft p-3" data-cateditor>
      <div className="flex items-center gap-3"><CatIcon name={full || 'x'} cats={cats} icon={icon || (name ? lookOf(name, cats).icon : '')} color={color || (name ? lookOf(name, cats).color : '')} size={44} />
        <input autoFocus className="input min-w-0 flex-1" aria-label="Санат атауы" placeholder="Санат атауы" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      <label className="lbl">Қай санаттың ішінде<select className="input" aria-label="Ата-санат" value={parent} onChange={(e) => setParent(e.target.value)}><option value="">Негізгі санат</option>{[...new Set([...parents, ...(parent ? [parent] : [])])].map((p) => <option key={p}>{p}</option>)}</select></label>
      <div className="flex flex-wrap gap-1">{Object.keys(ICONS).map((k) => { const I = ICONS[k]; return <button type="button" key={k} aria-label={`Иконка ${k}`} aria-pressed={icon === k} onClick={() => setIcon(k)} className={`flex h-10 w-10 items-center justify-center rounded-lg ${icon === k ? 'bg-accent text-white' : 'bg-card'}`}><I size={18} /></button>; })}</div>
      <div className="flex flex-wrap gap-2">{COLORS.map((c) => <button type="button" key={c} aria-label={`Түс ${c}`} aria-pressed={color === c} onClick={() => setColor(c)} className="h-9 w-9 rounded-full border-4" style={{ background: c, borderColor: color === c ? 'var(--ink)' : 'transparent' }} />)}</div>
      <div className="flex flex-wrap gap-2"><button className="btn primary">Сақтау</button><button type="button" className="btn" onClick={onDone}>Бас тарту</button>
        {own && !used && <DeleteButton label="Санатты өшіру" onDelete={() => { store.remove(own.id); onDone(); }} />}</div>
    </form>
  );
}

export function Categories({ list }: { list: M[] }) {
  const cats = useCats();
  const [type, setType] = useState('expense'), [edit, setEdit] = useState<string | null>(null);
  const names = catNames(list, cats, type).map((x) => x[0]);
  const all = [...new Set([...names, ...names.map(parentOf)])].sort((a, b) => a.localeCompare(b));
  return (
    <Card title="Санаттар">
      <Tabs value={type} onChange={(t) => { setType(t); setEdit(null); }} items={[['expense', 'Шығыс'], ['income', 'Кіріс']]} />
      <button className="btn self-start" onClick={() => setEdit('')}>+ Жаңа санат</button>
      {edit === '' && <Editor name="" list={list} cats={cats} type={type} onDone={() => setEdit(null)} />}
      {all.map((n) => edit === n
        ? <Editor key={n} name={n} list={list} cats={cats} type={type} onDone={() => setEdit(null)} />
        : <button key={n} className={`row gap-3 text-left ${leafOf(n) ? 'ml-8' : ''}`} onClick={() => setEdit(n)} data-cat={n}><CatIcon name={n} cats={cats} /><span className="min-w-0 truncate">{leafOf(n) || n}</span></button>)}
      <p className="muted text-sm">Санатты бассаңыз, атауын, иконкасын, түсін өзгертесіз. Басқа санаттың атауын жазсаңыз, екеуі бірігеді.</p>
    </Card>
  );
}
