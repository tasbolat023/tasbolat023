import React, { useRef, useState, useSyncExternalStore } from 'react';
import { Download, Upload, Copy, RefreshCw } from 'lucide-react';
import * as store from '../lib/store';
import * as sync from '../lib/sync';
import PinCard from '../components/PinCard';
import { openJSON, withoutOf, parseBackup, importRecords, snapJSON } from '../lib/backup';
import { DEFAULTS, type Kind, type Rec } from '../lib/types';
import { todayKZ, isDate } from '../lib/dates';
import { Card, Head, Tabs, DeleteButton } from '../components/ui';
import { Unlock } from '../body/Guard';
import { Safety } from '../components/Safety';
import BackupCard, { HistoryCard } from '../components/BackupCard';
import { isEncrypted, decrypt, setStatus } from '../lib/protect';
import schema from '../../supabase/schema.sql?raw';

export default function Settings({ theme, setTheme, go }: { theme: string; setTheme: (t: string) => void; go: (p: string) => void }) {
  store.useVersion();
  const s = useSyncExternalStore(sync.subscribeSync, sync.syncState);
  const term = store.useRec<'settings'>('settings') ?? DEFAULTS.settings;
  const [start, setStart] = useState(term.start), [end, setEnd] = useState(term.end);
  const [msg, setMsg] = useState('');
  const [incoming, setIncoming] = useState<Rec[] | null>(null), [absent, setAbsent] = useState<Kind[]>([]);
  const [lockedFile, setLockedFile] = useState(''), [filePass, setFilePass] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const cfg = sync.getConfig();
  const [url, setUrl] = useState(cfg?.url ?? ''), [key, setKey] = useState(cfg?.key ?? '');
  const [email, setEmail] = useState(''), [pass, setPass] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const count = store.allRecords().filter((r) => !r.deleted).length;

  const claude = (window as any).claude; // Claude ішінде ашылған уақытша нұсқа
  const download = async () => {
    if (claude) {
      try {
        const d = await claude.use('downloads');
        if (!d) return setMsg('Бұл жерде файл сақталмайды. «Көшіру» батырмасын пайдаланыңыз.');
        await d.save({ filename: `tasbolat-${todayKZ()}.json`, data: openJSON() });
        setStatus({ downloaded: Date.now() });
        return setMsg('Көшірме сақталды.');
      } catch { return setMsg('Файл сақталмады. «Көшіру» батырмасын пайдаланыңыз.'); }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([openJSON()], { type: 'application/json' }));
    a.download = `tasbolat-${todayKZ()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    setStatus({ downloaded: Date.now() });
    setMsg('Көшірме файлы жүктелуге берілді.');
  };
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    const text = await f.text();
    if (isEncrypted(text)) { setIncoming(null); setLockedFile(text); return setMsg('Файл шифрланған. Құпиясөзін жазыңыз.'); }
    open(text);
  };
  const open = (text: string) => { try { setIncoming(parseBackup(text)); setAbsent(withoutOf(text)); setLockedFile(''); setMsg(''); } catch { setIncoming(null); setMsg('Файл TASBOLAT көшірмесі емес немесе бүлінген. Ештеңе өзгерген жоқ.'); } };
  const unlockFile = async (e: React.FormEvent) => { e.preventDefault(); try { open(await decrypt(lockedFile, filePass)); setFilePass(''); } catch { setMsg('Құпиясөз қате немесе файл бүлінген.'); } };
  const run = async (mode: 'merge' | 'replace') => {
    // импорт алдында қазіргі күйдің көшірмесі
    await store.saveSnapshot({ name: `${todayKZ()} импорт алдында`, json: snapJSON(), count }, true).catch(() => {});
    const n = importRecords(incoming!, mode, absent); setIncoming(null); setMsg(`Импортталды: ${n} жазба.`); };
  const saveCfg = (e: React.FormEvent) => {
    e.preventDefault();
    const u = url.trim().replace(/\/+$/, ''), k = key.trim();
    const err = sync.checkConfig(u, k);
    if (err) return setAuthMsg(err);
    sync.saveConfig({ url: u, key: k });
  };
  const auth = async (register: boolean) => { setAuthMsg('Күтіңіз…'); setAuthMsg(await sync.signIn(email.trim(), pass, register)); };
  return (
    <>
      <Head title="Баптаулар" sub={`Бұл құрылғыда ${count} жазба сақталған`} />
      <Card title="Көрініс"><Tabs value={theme} onChange={setTheme} items={[['light', 'Ашық'], ['dark', 'Қараңғы']]} /></Card>
      <Unlock />
      <PinCard email={s.email} />
      <Card title="Құқықтар мерзімі">
        <button type="button" className="btn primary self-start" onClick={() => go('settings/license')}>Күнтізбені ашу</button>
        <form className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); if (isDate(start) && isDate(end) && start < end) { store.put('settings', 'settings', { start, end }); setMsg('Мерзім сақталды.'); } else setMsg('Аяқталу күні басталу күнінен кейін болуы керек.'); }}>
          <label className="lbl">Басталуы<input id="t-start" type="date" className="input" value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <label className="lbl">Аяқталуы<input id="t-end" type="date" className="input" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
          <button className="btn primary">Сақтау</button>
        </form>
      </Card>
      <BackupCard />
      <HistoryCard />
      <Card title="Файлдан қайтару және шифрсыз файл">
        <p className="muted">Сақтауға жоғарыдағы шифрланған файлды алыңыз. Шифрсыз файлды кез келген адам оқи алады, сондықтан оған дене фотолары кірмейді.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={download}><Download size={16} />Шифрсыз файл (JSON)</button>
          <button className="btn" onClick={() => navigator.clipboard.writeText(openJSON()).then(() => setMsg('JSON көшірілді.'), () => setMsg('Көшіру мүмкін болмады.'))}><Copy size={16} />Көшіру</button>
          <button className="btn" onClick={() => file.current?.click()}><Upload size={16} />Импорттау</button>
          <input id="import" ref={file} type="file" accept=".json,application/json" hidden onChange={pick} />
        </div>
        {lockedFile && (
          <form className="flex gap-2" onSubmit={unlockFile}>
            <input id="dec" type="password" className="input min-w-0 flex-1" aria-label="Шифр құпиясөзі" value={filePass} onChange={(e) => setFilePass(e.target.value)} />
            <button className="btn primary shrink-0">Ашу</button>
          </form>
        )}
        {incoming && (
          <div className="flex flex-col gap-2 rounded-xl bg-soft p-3">
            <p>Көшірмеде {incoming.filter((r) => !r.deleted).length} жазба (себетте: {incoming.filter((r) => r.deleted).length}). «Біріктіру» жаңарақ нұсқаны қалдырады.</p>
            <div className="flex flex-wrap gap-2"><button className="btn primary" onClick={() => run('merge')}>Біріктіру</button><DeleteButton label="Бәрін алмастыру" onDelete={() => run('replace')} /><button className="btn" onClick={() => setIncoming(null)}>Бас тарту</button></div>
          </div>
        )}
        {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
      </Card>
      {claude ? <Card title="Уақытша нұсқа"><p className="muted">Мұнда синхрондау жоқ. Тұрақты нұсқаға көшу үшін JSON экспорттап, сол жерде импорттаңыз.</p></Card> : <Card title="Құрылғылар арасында синхрондау (Supabase)">
        {!s.configured ? (
          <>
            <p className="muted">Қазір деректер тек осы құрылғыда. Қосу міндетті емес.</p>
            <ol className="list-inside list-decimal text-sm">
              <li>supabase.com сайтында тегін жоба ашыңыз.</li>
              <li>SQL Editor ішіне төмендегі схеманы қойып, Run басыңыз.</li>
              <li>Project Settings → API Keys бөлімінен publishable (немесе anon) кілтін, Data API бөлімінен Project URL алыңыз.</li>
            </ol>
            <button className="btn self-start" onClick={() => navigator.clipboard.writeText(schema).then(() => setAuthMsg('SQL схема көшірілді.'), () => setAuthMsg('Көшірілмеді: supabase/schema.sql файлын пайдаланыңыз.'))}><Copy size={16} />SQL схеманы көшіру</button>
            <form onSubmit={saveCfg} className="flex flex-col gap-2">
              <label className="lbl">Project URL<input id="sb-url" className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://xxxx.supabase.co" autoCapitalize="none" /></label>
              <label className="lbl">Publishable / anon кілті (secret кілтін қоймаңыз)<input id="sb-key" className="input" value={key} onChange={(e) => setKey(e.target.value)} autoCapitalize="none" /></label>
              <button className="btn primary self-start">Қосу</button>
            </form>
          </>
        ) : !s.email ? (
          <>
            <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void auth(false); }}>
              <label className="lbl">Email<input id="email" type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></label>
              <label className="lbl">Құпиясөз<input id="password" type="password" className="input" required minLength={6} value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" /></label>
              <div className="flex gap-2"><button className="btn primary">Кіру</button><button type="button" className="btn" onClick={() => void auth(true)}>Тіркелу</button></div>
            </form>
            {!sync.builtIn && <button className="self-start text-sm text-mute underline" onClick={() => sync.saveConfig(null)}>Supabase баптауын өшіру</button>}
          </>
        ) : (
          <>
            <p>Кірдіңіз: <b className="break-all">{s.email}</b></p>
            {s.blockedOwner && (
              <div className="flex flex-col gap-2 rounded-xl bg-soft p-3">
                <p>Бұл құрылғыдағы деректер басқа аккаунтқа тиесілі. Синхрондау тоқтатылды.</p>
                <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => sync.adoptLocal('upload')}>Осы аккаунтқа жүктеу</button><DeleteButton label="Жергілікті деректі өшіріп, жалғастыру" onDelete={() => sync.adoptLocal('discard')} /></div>
              </div>
            )}
            <p className="muted" id="sync-status">{s.busy ? 'Синхрондалуда…' : s.last ? 'Соңғы синхрондау: ' + new Date(s.last).toLocaleString('ru-RU', { timeZone: 'Etc/GMT-5' }) : 'Әлі синхрондалмаған'} · жіберілмеген: {sync.pendingCount()}</p>
            {s.error && <p className="text-sm text-bad">{s.error}</p>}
            <div className="flex gap-2"><button className="btn primary" onClick={() => void sync.syncNow()}><RefreshCw size={16} />Синхрондау</button><button className="btn" onClick={() => void sync.signOut()}>Шығу</button></div>
          </>
        )}
        {authMsg && <p role="status" className="text-sm font-semibold">{authMsg}</p>}
      </Card>}
      <Safety />
      <Card title="Архив"><p className="muted">Қазір мәзірде жоқ бұрынғы бөлімдер. Деректері сақтаулы.</p><div className="flex flex-wrap gap-2" data-old>{([['archive', 'Ескі заметкалар'], ['constitution', 'Конституция'], ['boards', 'Тақталар'], ['strategy/old', 'Ескі стратегия'], ['analytics/archive', 'Экспорт']] as const).map(([to, l]) => <button key={to} type="button" className="btn" onClick={() => go(to)}>{l}</button>)}</div></Card>
    </>
  );
}
