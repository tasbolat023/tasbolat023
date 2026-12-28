// «Нәтижелер»: сессиялардың жеке даму тарихы
import React, { useState } from 'react';
import { Pencil } from 'lucide-react';
import * as store from '../lib/store';
import { useList } from '../lib/store';
import { MONTHS, longDate, shortDate } from '../lib/dates';
import { Card, Drawer, Field, Empty, Stat } from '../components/ui';
import { fold } from '../reflect/themes';
import { CopyButton } from './parts';
import { when } from '../lib/log';
import { DKEYS, entries, digestSections, totals, asText, byDay, dayText, type Entry } from './results';

const DIR = { problem: 'Проблеманы шешу', opt: 'Оптимизация' };

function Edit({ e, onClose }: { e: Entry; onClose: () => void }) {
  const kind = e.dir === 'opt' ? 'improve' : 'session';
  // тек автоматты мәтіннен өзгеше өрістер сақталады
  const set = (k: keyof Entry['d'], v: string) => {
    const own: Record<string, string> = { ...(store.get<'session'>(e.id)?.digest ?? {}), [k]: v };
    if (v === e.auto[k]) delete own[k];
    store.patch(kind, e.id, { digest: own });
  };
  return (
    <Drawer title="Қорытындыны өзгерту" sub={`${longDate(e.date)} · ${DIR[e.dir]}`} onClose={onClose}>
      {DKEYS.map(([k, l]) => <Field key={k} id={'r-' + k} label={l} value={e.d[k]} onChange={(v) => set(k, v)} />)}
      <div className="flex flex-wrap gap-2">
        <button className="btn primary" onClick={onClose}>Дайын</button>
        {e.edited && <button className="btn" onClick={() => store.patch(kind, e.id, { digest: {} })}>Автоматты мәтінге қайтару</button>}
      </div>
    </Drawer>
  );
}

export const useEntries = () => entries({ sessions: useList('session'), opt: useList('improve'), problems: useList('problem'), ideas: useList('idea'), tasks: useList('task'), algorithms: useList('algorithm'), resources: useList('resource') });

// күн бойынша жазбалар: басты бетте де, «Нәтижелерде» де бірдей
export function DayCards({ list, go }: { list: Entry[]; go: (p: string) => void }) {
  const [edit, setEdit] = useState<string | null>(null);
  const editing = list.find((e) => e.id === edit);
  const [picked, setPicked] = useState<string[]>([]);
  const days = byDay(list), chosen = days.filter(([d]) => picked.includes(d));
  const toggle = (d: string) => setPicked((l) => (l.includes(d) ? l.filter((x) => x !== d) : [...l, d]));
  return (
    <>
      {days.map(([date, parts]) => (
        <Card key={date} title={longDate(date)} className={picked.includes(date) ? '!border-accent !border-2' : ''} action={
          <label className={`chip flex min-h-[36px] shrink-0 cursor-pointer items-center gap-2 ${picked.includes(date) ? '!bg-accent !text-white' : ''}`}>
            <input type="checkbox" className="h-5 w-5" aria-label={`${longDate(date)} таңдау`} checked={picked.includes(date)} onChange={() => toggle(date)} />Таңдау
          </label>}>
          <div data-day={date} className="flex flex-col gap-4">
            {parts.map((e) => (
              <div key={e.id} data-result={e.date} data-dir={e.dir} className={`flex flex-col gap-1 border-l-4 pl-3 ${e.dir === 'opt' ? 'border-l-ok' : 'border-l-accent'}`}>
                <button className="flex flex-col gap-1 text-left" onClick={() => go(e.path)}>
                  <span className="flex flex-wrap items-center justify-between gap-1 text-xs font-semibold">
                    <span className={e.dir === 'opt' ? 'text-ok' : 'text-accent'}>{DIR[e.dir]}</span>
                    <span className={`chip ${e.finished ? '!bg-ok-soft !text-ok' : ''}`}>{e.finished ? 'Аяқталған' : 'Аяқталмаған'}</span>
                  </span>
                  <b className="[overflow-wrap:anywhere]">{e.d.title}</b>
                  <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{e.finished || e.edited ? e.d.summary || 'Сессияда мәтін жазылмаған.' : 'Қорытынды сессия аяқталғанда шығады.'}</p>
                  {e.d.decision && !((e.finished || e.edited) && e.d.summary.includes(e.d.decision)) && <p className="text-sm [overflow-wrap:anywhere]"><span className="text-mute">Шешім: </span>{e.d.decision}</p>}
                </button>
                <details>
                  <summary className="cursor-pointer text-sm font-semibold text-accent">Толығырақ</summary>
                  {DKEYS.slice(2).map(([k, l]) => <p key={k} className="mt-1 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]"><span className="text-mute">{l}: </span>{e.d[k] || '—'}</p>)}
                </details>
                <p className="text-xs text-mute">Жаңартылды: {when(store.rawRecord(e.id)?.updatedAt ?? 0)}</p>
                <button className="btn self-start" onClick={() => setEdit(e.id)}><Pencil size={14} />Өзгерту</button>
              </div>
            ))}
          </div>
          <CopyButton label="Осы күнді көшіру" done="Көшірілді." text={() => dayText(date, parts)} />
        </Card>
      ))}
      {chosen.length > 0 && (
        <div className="card sticky bottom-24 z-10 !gap-2 shadow-lg" data-picked>
          <b className="text-sm">Таңдалды: {chosen.length} күн</b>
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton label="Таңдалғанды көшіру" done="Көшірілді." text={() => chosen.map(([d, parts]) => dayText(d, parts)).join('\n\n')} />
            <button className="btn" onClick={() => setPicked([])}>Болдырмау</button>
          </div>
        </div>
      )}
      {editing && <Edit e={editing} onClose={() => setEdit(null)} />}
    </>
  );
}

export default function Results({ go }: { go: (p: string) => void }) {
  const all = useEntries();
  const [text, setText] = useState(''), [day, setDay] = useState(''), [dir, setDir] = useState(''), [year, setYear] = useState(''), [part, setPart] = useState('');
  const years = [...new Set(all.map((e) => e.date.slice(0, 4)))].sort().reverse();
  const inPart = (d: string) => !part || (part[0] === 'q' ? Math.ceil(+d.slice(5, 7) / 3) === +part.slice(1) : +d.slice(5, 7) === +part);
  const list = all.filter((e) => (!text.trim() || fold(e.d.title).includes(fold(text.trim()))) && (!day || e.date === day) && (!dir || e.dir === dir) && (!year || e.date.startsWith(year)) && (!year || inPart(e.date)));
  const period = day ? longDate(day) : !year ? 'Барлық уақыт' : `${year} жыл${!part ? '' : part[0] === 'q' ? `, ${part.slice(1)}-тоқсан` : `, ${MONTHS[+part - 1]}`}`;
  const sections = digestSections(list), t = totals(list);
  return (
    <>
      <div className="flex flex-col gap-2">
        <input className="input" aria-label="Тақырып бойынша іздеу" placeholder="Тақырып бойынша іздеу" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <select id="r-year" aria-label="Жыл" className="input" value={year} onChange={(e) => { setYear(e.target.value); setPart(''); }}><option value="">Барлық жыл</option>{years.map((y) => <option key={y} value={y}>{y} жыл</option>)}</select>
          <select id="r-part" aria-label="Ай немесе тоқсан" className="input" disabled={!year} value={part} onChange={(e) => setPart(e.target.value)}>
            <option value="">{year ? 'Бүкіл жыл' : 'Алдымен жыл'}</option>
            {[1, 2, 3, 4].map((n) => <option key={n} value={'q' + n}>{n}-тоқсан</option>)}
            {MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
          </select>
          <select id="r-dir" aria-label="Бағыты" className="input" value={dir} onChange={(e) => setDir(e.target.value)}><option value="">Екі бағыт</option><option value="problem">{DIR.problem}</option><option value="opt">{DIR.opt}</option></select>
          <input id="r-day" type="date" aria-label="Күні бойынша іздеу" className="input min-w-0" value={day} onChange={(e) => setDay(e.target.value)} />
        </div>
        {(text || day || dir || year) && <button className="btn self-start" onClick={() => { setText(''); setDay(''); setDir(''); setYear(''); }}>Сүзгіні тазалау</button>}
      </div>
      {list.length > 0 && (
        <Card title={`Кайдзеннің жалпы нәтижесі · ${period}`}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-totals>
            <Stat good label="Кайдзен сессиясы" value={t.sessions} /><Stat good label="Кайдзен сағаты" value={t.hours} />
            <Stat label="Проблеманы шешу" value={t.problem} /><Stat label="Оптимизация" value={t.opt} />
            <Stat label="Шешілген проблема" value={t.solved} /><Stat label="Енгізілген өзгеріс" value={t.changed} />
            <Stat label="Қабылданған шешім" value={t.decisions} /><Stat label="Орындалмаған шешім" value={t.open} />
          </div>
          <CopyButton label="Бәрін көшіру" done="Көшірілді." text={() => asText(period, list)} />
          <details data-digest>
            <summary className="cursor-pointer text-sm font-semibold text-accent">Нақты не істелді?</summary>
            <div className="mt-2 flex flex-col gap-3">
              {sections.map(([h, l]) => (
                <div key={h}>
                  <b className="text-sm">{h} ({l.length})</b>
                  {l.length ? <ul className="ml-4 list-disc text-sm">{l.map((x, i) => <li key={i} className="[overflow-wrap:anywhere]">{x}</li>)}</ul> : <p className="muted">Жазылмаған.</p>}
                </div>
              ))}
            </div>
          </details>
        </Card>
      )}
      {!list.length && <Empty>{all.length ? 'Сүзгіге сай сессия жоқ.' : 'Әзірге сессия жоқ. Алғашқы сессиядан кейін нәтиже осында жиналады.'}</Empty>}
      {/* жазбалардың тізімі күнтізбенің астында ғана тұрады; мұнда тек іздегенде шығады */}
      {text || day || dir || year ? <DayCards list={list} go={go} /> : <p className="muted">Жазбалар «Басты» бетте, күнтізбенің астында. Іздесеңіз немесе сүзгі таңдасаңыз, табылғаны осында шығады.</p>}
    </>
  );
}
