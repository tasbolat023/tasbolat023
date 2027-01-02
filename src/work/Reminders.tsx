// Еске салу: қосымша ашық тұрғанда жарты минут сайын тексереді. Әр ескерту осы құрылғыда бір-ақ рет шығады
import React, { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';
import * as store from '../lib/store';
import { todayKZ } from '../lib/dates';
import { isOpen, isOver, type T } from './model';
import { nowKZ, setting } from './data';

const KEY = 'tos:work:seen';
const seen = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const mark = (k: string) => { try { localStorage.setItem(KEY, JSON.stringify([...seen(), k].slice(-300))); } catch { /* жеке режим */ } };
export const opener = { id: '' }; // хабарламадан ашылатын тапсырма
export default function Reminders() {
  const [list, setList] = useState<{ key: string; id: string; text: string }[]>([]);
  useEffect(() => {
    const check = () => {
      const now = nowKZ(), today = todayKZ(), old = new Set(seen()), tasks = (store.list('wtask') as T[]).filter((t) => isOpen(t) && !t.archived), out: typeof list = [];
      for (const t of tasks) if (t.remind && t.remind <= now && !old.has(t.id + t.remind)) out.push({ key: t.id + t.remind, id: t.id, text: t.title });
      if (setting().notify && !old.has('day' + today)) { const due = tasks.filter((t) => t.due === today).length, late = tasks.filter((t) => isOver(t, today)).length; if (due || late) out.push({ key: 'day' + today, id: '', text: [due && `бүгін мерзімі ${due} тапсырма`, late && `мерзімі өткені ${late}`].filter(Boolean).join(', ') }); }
      if (!out.length) return;
      out.forEach((x) => { mark(x.key); try { if ('Notification' in window && Notification.permission === 'granted') navigator.serviceWorker?.getRegistration?.().then((r) => { if (r) void r.showNotification('Жұмыс', { body: x.text, tag: x.key, icon: './icon-180.png' }); else new Notification('Жұмыс', { body: x.text, tag: x.key }); }).catch(() => {}); } catch { /* рұқсат жоқ */ } });
      setList((l) => [...l, ...out]);
    };
    const first = setTimeout(check, 1500), i = setInterval(check, 30000); document.addEventListener('visibilitychange', check);
    return () => { clearTimeout(first); clearInterval(i); document.removeEventListener('visibilitychange', check); };
  }, []);
  if (!list.length) return null;
  return <div className="safe-top fixed inset-x-3 top-0 z-50 mx-auto flex max-w-md flex-col gap-2" role="alert" data-reminders>{list.slice(0, 3).map((x) => <div key={x.key} className="flex items-center gap-2 rounded-xl border border-line bg-card p-3 shadow-lg"><Bell size={18} className="shrink-0 text-accent" /><button type="button" className="min-w-0 flex-1 text-left" onClick={() => { opener.id = x.id; location.hash = x.id ? '/work/tasks/list' : '/work'; window.dispatchEvent(new Event('tos:work-open')); setList((l) => l.filter((y) => y.key !== x.key)); }}><span className="block text-xs text-mute">Жұмыс</span><span className="block break-words text-sm font-semibold">{x.text}</span></button><button type="button" className="icon-btn" aria-label="Ескертуді жабу" onClick={() => setList((l) => l.filter((y) => y.key !== x.key))}><X size={16} /></button></div>)}</div>;
}
