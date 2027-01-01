// Резервтік көшірме беті
import React, { useEffect, useState } from 'react';
import * as store from '../lib/store';
import * as sync from '../lib/sync';
import { backupNow, verifyAll, status, setStatus, encrypt, EVERY } from '../lib/protect';
import { exportJSON, snapJSON } from '../lib/backup';
import { normalize } from '../lib/types';
import { readLog, when } from '../lib/log';
import { todayKZ } from '../lib/dates';
import { Card, Empty, DeleteButton } from './ui';

export function saveFile(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export default function BackupCard() {
  const [, refresh] = useState(0), [copies, setCopies] = useState(0), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const [a, setA] = useState(''), [b, setB] = useState('');
  const load = () => store.snapshotList().then((l) => { setCopies(l.length); refresh((n) => n + 1); }, () => {});
  useEffect(() => { void load(); }, []);
  const s = status(), log = readLog();
  const run = async (f: () => Promise<unknown>, done: string) => { setBusy(true); await f(); await load(); setBusy(false); setMsg(status().error || done); };
  const download = async (e: React.FormEvent) => {
    e.preventDefault();
    if (a.length < 8) return setMsg('Құпиясөз кемінде 8 таңба болсын.');
    if (a !== b) return setMsg('Екі құпиясөз бірдей емес.');
    setBusy(true); const name = `tasbolat-${todayKZ()}-shifr.json`, text = await encrypt(exportJSON(), a); setBusy(false);
    // iPhone: «Бөлісу» терезесінен бірден iCloud-қа сақталады; ол жоқ жерде кәдімгі жүктеу
    const file = new File([text], name, { type: 'application/json' });
    if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e: any) { if (e?.name === 'AbortError') return setMsg('Сақталмады: терезе жабылды.'); saveFile(name, text); } } else saveFile(name, text);
    setStatus({ downloaded: Date.now() }); setA(''); setB(''); setMsg('Шифрланған файл берілді. «Файлдар» → iCloud Drive-қа сақтаңыз.');
  };
  const warn = [
    s.error,
    s.bad.length ? `Бүлінген көшірме: ${s.bad.join(', ')}` : '',
    Date.now() - s.downloaded > 7 * 86400_000 ? 'Құрылғыдан тыс (файлға) көшірме 7 күннен бері алынбаған.' : '',
  ].filter(Boolean);
  const row = (k: string, v: React.ReactNode) => <div className="flex justify-between gap-3 text-sm"><span className="text-mute">{k}</span><b className="text-right">{v}</b></div>;
  return (
    <Card title="Көшірме күйі">
      <div className="flex flex-col gap-1" data-backup>
        {row('Соңғы көшірме', when(s.at))}
        {row('Көлемі', `${(s.size / 1024).toFixed(0)} КБ`)}
        {row('Сақталған көшірмелер', copies)}
        {row('Соңғы тексеріс', s.checked ? `${when(s.checked)} · ${s.bad.length ? `қате ${s.bad.length}` : `${s.ok} бүтін`}` : '—')}
        {row('Келесі көшірме', s.at ? `${when(s.at + EVERY)} (қосымша ашық болса)` : '—')}
        {row('Соңғы файл жүктеу', when(s.downloaded))}
      </div>
      {warn.map((w) => <p key={w} role="alert" className="text-sm font-semibold text-bad">⚠ {w}</p>)}
      <div className="flex flex-wrap gap-2">
        <button className="btn primary" disabled={busy} onClick={() => run(() => backupNow(true), 'Көшірме жасалды.')}>Қазір көшірме жасау</button>
        <button className="btn" disabled={busy} onClick={() => run(verifyAll, 'Тексерілді.')}>Тексеру</button>
      </div>
      <form className="flex flex-col gap-2 rounded-xl bg-soft p-3" onSubmit={download}>
        <b className="text-sm">Шифрланған көшірмені жүктеу</b>
        <p className="muted">Бұл құпиясөзді ұмытсаңыз, файлды ешкім аша алмайды. «Пароли» қосымшасына сақтап қойыңыз.</p>
        <input id="enc-a" type="password" autoComplete="new-password" className="input" placeholder="Құпиясөз (кемінде 8 таңба)" aria-label="Файл құпиясөзі" value={a} onChange={(e) => setA(e.target.value)} />
        <input id="enc-b" type="password" autoComplete="new-password" className="input" placeholder="Қайталаңыз" aria-label="Құпиясөзді қайталау" value={b} onChange={(e) => setB(e.target.value)} />
        <button className="btn primary self-start" disabled={busy}>Жүктеу</button>
      </form>
      {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
      {log.length > 0 && <details><summary className="cursor-pointer text-sm font-semibold text-accent">Қауіпсіздік журналы ({log.length})</summary>{log.map((l, i) => <p key={i} className="mt-1 text-xs text-mute">{when(l.at)} · {l.msg}</p>)}</details>}
    </Card>
  );
}

export function HistoryCard() {
  const [rows, setRows] = useState<sync.HistoryRow[] | null>(null), [msg, setMsg] = useState('');
  const load = async () => { setMsg('Күтіңіз…'); try { setRows(await sync.history()); setMsg(''); } catch (e: any) { setRows(null); setMsg(e?.message || 'Тарих ашылмады.'); } };
  const restore = async (h: sync.HistoryRow) => {
    const r = normalize({ id: h.id, kind: h.kind, data: h.data, updatedAt: Number(h.updated_at) });
    if (!r?.data) return setMsg('Бұл нұсқаның мазмұны жоқ.');
    const count = store.allRecords().filter((x) => !x.deleted).length;
    await store.saveSnapshot({ name: `${todayKZ()} ескі нұсқа алдында`, json: snapJSON(), count }, true);
    store.put(r.kind, r.id, r.data);
    setMsg('Ескі нұсқа қайтарылды.');
  };
  const name = (d: any) => String(d?.title || d?.text || d?.date || d?.fields?.summary || '').slice(0, 70);
  return (
    <Card title="Ескі нұсқалар (серверден)">
      <p className="muted">Жазба өзгергенде не өшкенде бұрынғы нұсқасы серверде сақталады.</p>
      <button className="btn self-start" onClick={load}>Соңғы 100 өзгерісті көрсету</button>
      {rows && !rows.length && <Empty>Әзірге ескі нұсқа жоқ.</Empty>}
      <div className="flex max-h-96 flex-col gap-1 overflow-y-auto">
        {rows?.map((h) => (
          <div key={h.n} data-version className="row justify-between bg-soft">
            <span className="min-w-0 flex-1 truncate text-sm">{when(Date.parse(h.saved_at))} · {name(h.data) || h.kind}</span>
            <DeleteButton label="Қайтару" confirm="Растау" onDelete={() => void restore(h)} />
          </div>
        ))}
      </div>
      {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
    </Card>
  );
}
