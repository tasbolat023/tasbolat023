// «+»: күнде жазылатын нәрсенің бәрі бір жерден. Өз формасы жоқ, әр бөлімнің бар формасын ашады.
import React, { useState } from 'react';
import { BookOpen, CheckSquare, HelpCircle, Scale as Weight, Utensils, Wallet } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS } from '../lib/types';
import { todayKZ } from '../lib/dates';
import { Drawer } from './ui';
import { TxForm } from '../pages/Money';
import { MealForm } from '../food/Form';
import { BodyForm } from '../body/Form';
import { QuickCard } from '../library/Cards';
import { addProblem } from '../kaizen/parts';

const ITEMS = [['money', 'Шығын', Wallet], ['food', 'Тамақ', Utensils], ['body', 'Салмақ', Weight], ['task', 'Іс', CheckSquare], ['problem', 'Проблема', HelpCircle], ['book', 'Кітаптан ой', BookOpen]] as const;
type Kind = (typeof ITEMS)[number][0];

function Line({ kind, onSave }: { kind: 'task' | 'problem'; onSave: () => void }) {
  const [text, setText] = useState('');
  const save = (e: React.FormEvent) => {
    e.preventDefault(); const l = text.split('\n').map((x) => x.trim()).filter(Boolean); if (!l.length) return;
    l.forEach((title) => (kind === 'task' ? store.put('task', store.newId('task'), { ...DEFAULTS.task, title, due: todayKZ() }) : addProblem(title, todayKZ()))); onSave();
  };
  return <form className="flex flex-col gap-3" onSubmit={save}><textarea id="quick-text" autoFocus rows={2} className="input grow-area" aria-label={kind === 'task' ? 'Бүгінгі іс' : 'Проблема'} placeholder={kind === 'task' ? 'Бүгін не істеймін? Әр жол бөлек іс' : 'Не мазалап тұр? Талдауын кейін жазасыз'} value={text} onChange={(e) => setText(e.target.value)} /><button className="btn primary min-h-[46px] justify-center" disabled={!text.trim()}>Сақтау</button></form>;
}

export default function QuickAdd({ onClose, onSaved, go }: { onClose: () => void; onSaved: (text: string) => void; go: (p: string) => void }) {
  const [kind, setKind] = useState<Kind>('money'), [day, setDay] = useState(todayKZ), done = (text: string) => { onSaved(text); onClose(); };
  if (kind === 'food') return <MealForm date={todayKZ()} onClose={onClose} onSaved={onSaved} />;
  if (kind === 'body') return <BodyForm key={day} date={day} onClose={onClose} onSaved={onSaved} open={setDay} />;
  if (kind === 'book') return <QuickCard onClose={onClose} go={go} />;
  return (
    <Drawer title="Жазу" onClose={onClose}>
      <div className="grid grid-cols-3 gap-1.5" data-quick>{ITEMS.map(([k, l, Icon]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`flex min-h-[64px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold ${kind === k ? 'bg-accent text-white' : 'bg-soft'}`}><Icon size={20} />{l}</button>)}</div>
      {kind === 'money' ? <TxForm onDone={onClose} onSaved={() => done('Сақталды')} /> : <Line key={kind} kind={kind} onSave={() => done('Сақталды')} />}
    </Drawer>
  );
}
