// Жұмыс доскасы: мақсатсыз ой жазатын тізім-карточкалар
import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import * as store from '../lib/store';
import Board from '../trello/Board';
import * as act from '../trello/actions';
import { T_DEFAULTS, STEP } from '../trello/model';

export const WORK = 'tboard:work';
const LISTS = [['tlist:work-ideas', 'Ойлар'], ['tlist:work-doing', 'Істеліп жатыр'], ['tlist:work-done', 'Дайын']] as const;

export function WorkBoard({ cardId, go }: { cardId?: string; go: (p: string) => void }) {
  const version = store.useVersion();
  const [text, setText] = useState('');
  const exists = !!store.get<'tboard'>(WORK);
  useEffect(() => {
    if (exists) return;
    store.put('tboard', WORK, { ...T_DEFAULTS.tboard, title: 'Жұмыс доскасы', color: 'blue', pos: (act.boards().at(-1)?.pos ?? 0) + STEP });
    LISTS.forEach(([id, title], i) => { if (!store.get<'tlist'>(id)) store.put('tlist', id, { ...T_DEFAULTS.tlist, boardId: WORK, title, pos: (i + 1) * STEP }); });
  }, [exists, version]);
  if (!exists) return null;
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const first = act.listsOf(WORK)[0];
    if (!text.trim()) return;
    if (!first) act.addList(WORK, LISTS[0][1]);
    act.addCard(act.listsOf(WORK)[0].id, text.trim());
    setText('');
  };
  return (
    <>
      <form className="flex items-start gap-2" onSubmit={add}>
        <textarea rows={text.length > 40 || text.includes('\n') ? 6 : 1} className="input min-w-0 flex-1 resize-y" aria-label="Жаңа ой" placeholder="Ойыңызға келгенін жазыңыз…" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn primary shrink-0"><Plus size={16} />Қосу</button>
      </form>
      <Board id={WORK} cardId={cardId} go={go} work />
    </>
  );
}
