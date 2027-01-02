import { secretRec, useHide } from '../lib/secret';
import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import * as store from '../lib/store';
import { isPhotos, restoreSnapshot } from '../lib/backup';
import { versions, clearVersions, seenClash } from '../lib/versions';
import type { Rec } from '../lib/types';
import { Card, Empty, DeleteButton } from './ui';
import { isWork } from '../work/types';
import { restoreCard } from '../trello/actions';

const KIND = { path: 'Тиімділік тақырыбы', act: 'Жоспардан тыс әрекет', proc: 'Процесс', effset: 'Тиімділік баптауы', wtask: 'Жұмыс: тапсырма', wproj: 'Жұмыс: жоба', wgoal: 'Жұмыс: мақсат', wday: 'Жұмыс: күн', wrev: 'Жұмыс: қорытынды', wset: 'Жұмыс: баптау', wfile: 'Жұмыс: файл', book: 'Кітап', bookread: 'Оқу кезеңі', bookcard: 'Кітаптан алынған ой', bookthink: 'Ойлану сессиясы', bookphoto: 'Кітап мұқабасы', bookset: 'Кітапхана баптауы', person: 'Шежіре: адам', personphoto: 'Шежіре: фото', famevent: 'Шежіре: оқиға', bodykey: 'Фото кілті', body: 'Салмақ өлшеуі', bodyphoto: 'Дене фотосы', bodyset: 'Салмақ мақсаты', nprog: 'Жаңа мен: бағдарлама', nday: 'Жаңа мен: күн', npattern: 'Жаңа мен: ескі үлгі', nlog: 'Жаңа мен: бақылау', nsess: 'Жаңа мен: медитация', nmed: 'Өз медитациям', ncheck: 'Жаңа мен: кешкі жауап', npair: 'Жаңа мен: қасиет', meal: 'Тамақтану', mealphoto: 'Тамақ фотосы', lifeprof: 'Өмір профилі', lifeset: 'Өмір күнтізбесінің баптауы', lifeevent: 'Өмірдегі оқиға', lifegoal: 'Болашақтағы мен', lifeitem: 'Болашақ мақсаты', lifephoto: 'Болашақ фотосы', lifecount: 'Әлі қанша рет', sitem: 'Стратегия карточкасы', strat: 'Стратегия мерзімі', sreview: 'Стратегия талдауы', entry: 'Жазба', session: 'Kaizen', algorithm: 'Алгоритм', goal: 'Мақсат', task: 'Тапсырма', cycle: 'Цикл', settings: 'Баптау', habit: 'Әрекет', check: 'Белгі', strategy: 'Стратегия', shist: 'Стратегия тарихы', node: 'Карта түйіні', edge: 'Карта байланысы', summary: 'Қорытынды', quit: 'Зиянды әдет', qrelapse: 'Қайта бастау', qcost: 'Шығын', qnote: 'Әдет жазбасы', material: 'Конституция', mver: 'Нұсқа', zone: 'Бөлім', tboard: 'Trello тақтасы', tlist: 'Trello тізімі', tcard: 'Trello карточкасы', pin: 'Таңдаулы', reflect: 'Рефлексия', problem: 'Проблема', resource: 'Ресурс', qslip: 'Әдет тіркеуі', improve: 'Оптимизация сессиясы', idea: 'Оптимизация ұсынысы', workout: 'Жаттығу', hstudy: 'Әдет зерттеуі', hobs: 'Әдет бақылауы', hexp: 'Әдет эксперименті', hmark: 'Әдет нәтижесі', money: 'Қаржы', account: 'Шот', category: 'Санат', asset: 'Актив', value: 'Актив бағасы', capgoal: 'Капитал мақсаты', scenario: 'Депозит сценарийі', track: 'Күнделікті әдет', mark: 'Әдет белгісі', daynote: 'Әдет комментарийі' } as const;
const label = (r: Rec) => {
  const d = r.data as any;
  return `${KIND[r.kind]} · ${d?.title || d?.name || (d?.food && `${d.date} ${d.food}`) || (d?.amount ? `${d.date} ${d.amount} ₸ ${d.note ?? ''}` : '') || d?.date || d?.period || d?.at?.slice(0, 10) || ''} ${d?.text || d?.fields?.conclusion || d?.fields?.happened || (typeof d?.text === 'string' ? d.text : '')}`.slice(0, 90);
};

export function Safety() {
  store.useVersion();
  const hide = useHide();
  const [snaps, setSnaps] = useState<store.SnapshotInfo[]>([]);
  const [, refresh] = useState(0);
  const [msg, setMsg] = useState('');
  const load = () => store.snapshotList().then((l) => setSnaps(l.sort((a, b) => (b.at ?? 0) - (a.at ?? 0))), () => {});
  useEffect(() => { void load(); seenClash(); }, []);
  const trash = store.allRecords().filter((r) => r.deleted && r.data && !isWork(r.kind) && !(hide && secretRec(r)) && r.kind !== 'check' && r.kind !== 'edge' && r.kind !== 'qcost' && r.kind !== 'mver').sort((a, b) => b.updatedAt - a.updatedAt);
  const old = versions();
  return (
    <>
      <Card title={`Себет (${trash.length})`}>
        {!trash.length && <Empty>Өшірілген жазбалар осында сақталады.</Empty>}
        <div className="flex max-h-80 flex-col gap-1 overflow-y-auto">
          {trash.map((r) => (
            <div key={r.id} className="row justify-between bg-soft" data-trash={r.id}>
              <span className="min-w-0 truncate text-sm">{label(r)}</span>
              <button className="btn shrink-0" onClick={() => (r.kind === 'tcard' ? restoreCard(r) : store.restore(r.id))}><RotateCcw size={14} />Қалпына келтіру</button>
            </div>
          ))}
        </div>
      </Card>
      <Card title="Авто-көшірмелер">
        <p className="muted">Өзгеріс болса әр 5 минут сайын, оған қоса күндік, апталық, айлық көшірме жасалады. Күндіктің соңғы 30-ы, апталықтың 8-і, айлықтың 12-сі қалады. Фотолар орын алмауы үшін бөлек көшірмеде тұрады. Бәрі осы құрылғыда, сондықтан файлды бөлек сақтауды алмастырмайды.</p>
        {!snaps.length && <Empty>Әзірге көшірме жоқ.</Empty>}
        {snaps.map((s) => (
          <div key={s.name} className="row justify-between bg-soft">
            <span className="text-sm">{s.name} · {s.count} жазба</span>
            <DeleteButton label="Осы күйге қайтару" confirm="Растау: қайтару" onDelete={() => store.getSnapshot(s.name).then((full) => restoreSnapshot(full!)).then(() => { setMsg('Қайтарылды. Артық жазбалар себетте.'); void load(); }, () => setMsg('Қайтару мүмкін болмады.'))} />
          </div>
        ))}
        {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
      </Card>
      {old.length > 0 && (
        <Card title={`Сақталған нұсқалар (${old.length})`}>
          <p className="muted">Бір жолды екі құрылғыда әртүрлі жазғанда не себеттегі жазбаны ауыстырғанда қалған бұрынғы нұсқалар.</p>
          {old.map((v, i) => hide && secretRec(v.rec) ? null : (
            <div key={i} className="row justify-between bg-soft">
              <span className="min-w-0 truncate text-sm">{label(v.rec)}</span>
              <DeleteButton label="Осы нұсқаны алу" confirm="Растау" onDelete={() => { if (v.rec.data) store.put(v.rec.kind, v.rec.id, v.rec.data); refresh((n) => n + 1); }} />
            </div>
          ))}
          <button className="btn self-start" onClick={() => { clearVersions(); refresh((n) => n + 1); }}>Тізімді тазарту</button>
        </Card>
      )}
    </>
  );
}
