import React, { useEffect, useRef, useState } from 'react';
import { Upload, Cloud, Download } from 'lucide-react';
import * as store from '../lib/store';
import { exportJSON } from '../lib/backup';
import { todayKZ } from '../lib/dates';
import { Card } from '../components/ui';
import { parseBoard, planImport, hash, type Parsed } from './importer';
import { listBoards, fetchBoard } from './api';
import { saveSource, sources, type Source } from './source';
import { isPatch, applyPatch } from './checkpatch';
import { boards as allBoards } from './actions';

interface Incoming { parsed: Parsed; json: string }

export default function Import() {
  const [incoming, setIncoming] = useState<Incoming[]>([]);
  const [msg, setMsg] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const [key, setKey] = useState(''), [token, setToken] = useState('');
  const [remote, setRemote] = useState<{ id: string; name: string; closed: boolean; on: boolean }[]>([]);
  const [saved, setSaved] = useState<Source[]>([]);
  const file = useRef<HTMLInputElement>(null);
  const load = () => sources().then(setSaved, () => {});
  useEffect(() => { void load(); }, []);

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])]; e.target.value = '';
    const ok: Incoming[] = [], bad: string[] = [];
    for (const f of files) {
      try {
        const json = await f.text(), data = JSON.parse(json);
        // дайын чек-лист файлы бірден қосылады
        if (isPatch(data)) {
          const count = store.allRecords().filter((r) => !r.deleted).length;
          if (count) await store.saveSnapshot({ name: `${todayKZ()} чек-лист жүктеу алдында`, json: exportJSON(), count }, true);
          const r = applyPatch(data);
          bad.push(store.storageError() || (r.items ? `Дайын: ${r.filled + r.created} карточкаға ${r.items} тармақ қосылды.` : 'Бәрі бұрыннан толтырулы, жаңа тармақ жоқ.'));
          continue;
        }
        ok.push({ json, parsed: parseBoard(data) });
      }
      catch { bad.push(`«${f.name}» Trello тақтасының JSON экспорты емес немесе бүлінген. Ол импортталмайды.`); }
    }
    setIncoming(ok); setMsg(bad);
  };
  const connect = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy('Trello-ға қосылып жатырмын…'); setMsg([]);
    try { setRemote((await listBoards(key.trim(), token.trim())).map((b) => ({ ...b, on: !b.closed }))); }
    catch (x: any) { setMsg([x?.message === 'Failed to fetch' ? 'Trello-ға қосылу мүмкін болмады. Интернетті тексеріңіз.' : String(x?.message ?? x)]); }
    setBusy('');
  };
  const fetchSelected = async () => {
    const got: Incoming[] = [], bad: string[] = [];
    for (const [i, b] of remote.filter((x) => x.on).entries()) {
      setBusy(`Жүктелуде ${i + 1}: ${b.name}`);
      try { const j = await fetchBoard(b.id, key.trim(), token.trim()); got.push({ json: JSON.stringify(j), parsed: parseBoard(j) }); }
      catch (x: any) { bad.push(`«${b.name}» жүктелмеді: ${x?.message ?? x}`); }
    }
    setIncoming(got); setMsg(bad); setBusy('');
  };
  const run = async () => {
    setBusy('Импортталып жатыр…');
    try {
      // алдымен бастапқы файлдар мен қазіргі күй сақталады
      for (const x of incoming) await saveSource({ key: `${x.parsed.id}:${hash(x.json)}`, title: x.parsed.title, at: new Date().toISOString(), json: x.json });
      const count = store.allRecords().filter((r) => !r.deleted).length;
      if (count) await store.saveSnapshot({ name: `${todayKZ()} Trello импорты алдында`, json: exportJSON(), count }, true);
      const plan = planImport(incoming.map((x) => x.parsed), store.rawRecord, allBoards().at(-1)?.pos ?? 0);
      store.writeRaw(plan.write);
      // тексеру: файлдағы әр элемент базада бар ма
      const report = incoming.map(({ parsed: b }) => {
        const have = (ids: { id: string }[]) => ids.filter((x) => store.rawRecord(x.id)).length;
        return `${b.title}: тізім ${have(b.lists)}/${b.lists.length}, карточка ${have(b.cards)}/${b.cards.length}`;
      });
      setMsg([`Жаңа: ${plan.added}, жаңарған: ${plan.updated}, өзгеріссіз: ${plan.same}. Қосымшада өзгертілгендіктен сақталды: ${plan.kept}. Бұрын жойылғандықтан қайтарылмады: ${plan.deleted}.`, ...report, ...(store.storageError() ? [store.storageError()] : [])]);
      setIncoming([]); void load();
    } catch { setMsg(['Импорт орындалмады: бастапқы файлды сақтауға орын жетпеуі мүмкін. Ештеңе өзгерген жоқ.']); }
    setBusy('');
  };
  const download = (s: Source) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([s.json], { type: 'application/json' }));
    a.download = `trello-${s.title}-${s.at.slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };

  return (
    <Card title="Trello-дан импорттау">
      <div className="flex flex-wrap gap-2">
        <button className="btn primary" disabled={!!busy} onClick={() => file.current?.click()}><Upload size={16} />JSON файлдарын таңдау</button>
        <input id="trello-files" ref={file} type="file" accept=".json,application/json" multiple hidden onChange={pick} />
      </div>
      <p className="muted">Trello-да тақтаны ашыңыз → мәзір (⋯) → «Print, export, and share» → «Export as JSON». Бірнеше файлды бірден таңдауға болады.</p>
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-accent"><Cloud size={15} className="mr-1 inline" />API арқылы (барлық тақта бірден)</summary>
        <form className="mt-2 flex flex-col gap-2" onSubmit={connect}>
          <p className="muted">trello.com/power-ups/admin бетінде Power-Up ашып, API key алыңыз. Содан кейін Token сілтемесімен тек оқуға рұқсат беріңіз (scope=read). Кілт пен токен сақталмайды.</p>
          <input className="input" placeholder="API key" aria-label="API key" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
          {key.trim() && <a className="text-sm text-accent underline" target="_blank" rel="noreferrer" href={`https://trello.com/1/authorize?expiration=1day&scope=read&response_type=token&name=TASBOLAT&key=${encodeURIComponent(key.trim())}`}>Токен алу (1 күнге, тек оқу)</a>}
          <input className="input" type="password" placeholder="Token" aria-label="Token" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} />
          <button className="btn self-start" disabled={!!busy || !key.trim() || !token.trim()}>Тақталарды көрсету</button>
        </form>
        {remote.length > 0 && (
          <div className="mt-2 flex flex-col gap-1">
            {remote.map((b) => <label key={b.id} className="row bg-soft"><input type="checkbox" checked={b.on} onChange={() => setRemote(remote.map((x) => (x.id === b.id ? { ...x, on: !x.on } : x)))} />{b.name}{b.closed && <span className="muted">(жабық)</span>}</label>)}
            <button className="btn primary self-start" disabled={!!busy || !remote.some((b) => b.on)} onClick={fetchSelected}>Таңдалғанды жүктеу</button>
          </div>
        )}
      </details>
      {busy && <p role="status" className="text-sm font-semibold">{busy}</p>}
      {incoming.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-preview>
          <b>Импорт алдындағы талдау</b>
          {incoming.map(({ parsed: b }) => (
            <div key={b.id} className="text-sm">
              <b>{b.title}</b>: {b.stats.lists} тізім · {b.stats.cards} карточка (архивте {b.stats.archived}) · {b.stats.checklists} чек-лист · {b.stats.itemsDone}/{b.stats.items} тармақ орындалған · {b.stats.comments} пікір · {b.stats.attachments} тіркеме
              {b.warnings.map((w) => <p key={w} className="text-bad">{w}</p>)}
            </div>
          ))}
          <div className="flex gap-2"><button className="btn primary" disabled={!!busy} onClick={run}>Импорттау</button><button className="btn" onClick={() => setIncoming([])}>Бас тарту</button></div>
        </div>
      )}
      {msg.map((m, i) => <p key={i} role="status" className="text-sm font-semibold">{m}</p>)}
      <p className="muted">Көшірілмейтіндер: жүктелген тіркеме файлдарының өзі, Inbox, автоматтандырулар (Butler), Power-Up деректері және әрекет тарихы. Trello-дағы деректер өзгермейді.</p>
      {saved.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold">Сақталған бастапқы файлдар ({saved.length})</summary>
          {saved.map((s) => <div key={s.key} className="row justify-between bg-soft"><span className="min-w-0 truncate text-sm">{s.title} · {s.at.slice(0, 10)}</span><button className="btn shrink-0" onClick={() => download(s)}><Download size={14} />Жүктеу</button></div>)}
        </details>
      )}
    </Card>
  );
}
