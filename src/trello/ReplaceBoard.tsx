import React, { useState } from 'react';
import * as store from '../lib/store';
import { exportJSON } from '../lib/backup';
import { todayKZ } from '../lib/dates';
import type { T } from '../lib/lang';
import { toControlBoard, REPLACED } from './sections';

// «Зона Контроля» Trello тақтасы бар болса: бір батырмамен доскадағының орнына қою
export function ReplaceBoard({ t }: { t: T }) {
  store.useVersion();
  const [ask, setAsk] = useState(false), [msg, setMsg] = useState('');
  const live = store.allRecords().filter((r) => !r.deleted);
  const board = live.find((r) => r.kind === 'tboard' && /зона\s*контрол/i.test((r.data as any).title) && !(r.data as any).closed);
  if (msg) return <p role="status" className="banner">{msg}</p>;
  if (!board || live.some((r) => r.id.startsWith(`zone:${REPLACED}`))) return null;
  const mine = (kind: string) => live.filter((r) => r.kind === kind && (r.data as any).boardId === board.id).map((r) => ({ ...(r.data as any), id: r.id }));
  const title = (board.data as any).title as string;
  const writes = toControlBoard(title, mine('tlist'), mine('tcard'), () => undefined, true);
  const n = writes.filter((w) => w.kind === 'material').length;
  const old = live.filter((r) => r.kind === 'material' || r.kind === 'zone');
  const oldCards = old.filter((r) => r.kind === 'material').length;
  const run = async () => {
    try { await store.saveSnapshot({ name: `${todayKZ()} доска ауыстыру алдында`, json: exportJSON(), count: live.length }, true); }
    catch { setMsg(t('Көшірме жасалмады, сондықтан ештеңе өзгертілмеді.', 'Копию сделать не удалось, ничего не изменено.')); return; }
    store.replaceMany(old.map((r) => r.id), writes);
    setMsg(t(`Дайын: ${n} карточка доскада. Бұрынғылары себетте.`, `Готово: ${n} карточек на доске. Прежние в корзине.`));
  };
  if (!n) return null;
  return (
    <div className="card" data-replace>
      <b>{t(`Trello «${title}» тақтасы: ${n} карточка`, `Доска Trello «${title}»: ${n} карточек`)}</b>
      {!ask ? <button type="button" className="btn primary self-start" onClick={() => setAsk(true)}>{t('Доскаға көшіру', 'Перенести на доску')}</button> : (
        <>
          <p>{t(`Доскадағы қазіргі ${oldCards} материал себетке өтеді, орнына ${n} карточка келеді.`, `Текущие материалы (${oldCards}) уйдут в корзину, вместо них встанут ${n} карточек.`)}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn primary" onClick={run}>{t('Иә, ауыстыру', 'Да, заменить')}</button>
            <button type="button" className="btn" onClick={() => setAsk(false)}>{t('Бас тарту', 'Отмена')}</button>
          </div>
        </>
      )}
    </div>
  );
}
