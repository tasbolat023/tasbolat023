import React, { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Check, Plus, Upload } from 'lucide-react';
import { Overview, applyFilter, NO_FILTER, type Filter } from '../components/money/Overview';
import { periodOf, type Period } from '../lib/period';
import * as store from '../lib/store';
import { DEFAULTS, type Money } from '../lib/types';
import { MONTHS, shortDate, todayKZ } from '../lib/dates';
import { exportJSON } from '../lib/backup';
import { csv, fileName, saveFile } from '../lib/export';
import { toNumber, ACC_KINDS, accKind, balanceOf, catName, fmt, inPeriod, parseZenmoney, periodKey, sum, type A, type M, type Parsed } from '../lib/money';
import { OPS, addOp, calcAmount, isCalc, restOf, settle } from '../lib/calc';
import { CatIcon, Categories, catNames, useCats } from '../components/money/Category';
import { Capital } from '../components/money/Capital';
import { Deposit } from '../components/money/Deposit';
import { parentOf } from '../lib/category';
import { Card, Head, Tabs, Empty, DeleteButton, useToday } from '../components/ui';

const TYPES: [Money['type'], string][] = [['expense', 'Шығыс'], ['income', 'Кіріс'], ['transfer', 'Аударым']];
const monthLabel = (m: string) => `${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const keyLabel = (k: string) => (k.includes('..') ? k.split('..').map(shortDate).join(' – ') : k.length === 4 ? `${k} жыл` : k[5] === 'Q' ? `${k[6]}-тоқсан ${k.slice(0, 4)}` : monthLabel(k));

function useMoney() {
  const list = store.useList('money') as M[];
  const accounts = store.useList('account') as A[];
  return { list, accounts: useMemo(() => [...accounts].sort((a, b) => a.name.localeCompare(b.name)), [accounts]) };
}

// iPhone сандық пернетақтасында амал белгілері жоқ, сондықтан олар өрістің астында тұрады.
// Пернетақтаның ✓ түймесі өрістен шығарады, сол кезде де есептеледі.
function AmountInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const result = isCalc(value) ? calcAmount(value) : 0;
  const keep = (e: React.MouseEvent) => e.preventDefault(); // түймені басқанда пернетақта жабылмасын
  const put = (v: string) => { flushSync(() => onChange(v)); ref.current?.focus(); ref.current?.setSelectionRange(v.length, v.length); };
  return (
    <div className="flex flex-col gap-2">
      <input ref={ref} autoFocus autoComplete="off" className="input !text-2xl" inputMode="decimal" aria-label="Сома" placeholder="Сома, ₸" value={value} onChange={(e) => onChange(e.target.value)} onBlur={() => { const v = settle(value); if (v !== value) onChange(v); }} />
      <div className="grid grid-cols-[1fr_1fr_1fr_1fr_2.6fr] gap-1.5">
        {OPS.map((op, i) => <button type="button" key={op} aria-label={['Қосу', 'Азайту', 'Көбейту', 'Бөлу'][i]} className="btn !min-h-[44px] justify-center !px-0 !text-xl" onMouseDown={keep} onClick={() => put(addOp(value, op))}>{op}</button>)}
        <button type="button" aria-label="Есептеу" className={`btn !min-h-[44px] min-w-0 justify-center !px-1 tabular-nums ${result ? 'primary' : ''}`} onMouseDown={keep} onClick={() => put(settle(value))}>{result ? <span className="truncate">= {result.toLocaleString('ru-RU', { maximumFractionDigits: 2 })}</span> : <Check size={20} />}</button>
      </div>
    </div>
  );
}

function TxForm({ tx, onDone }: { tx?: M; onDone: () => void }) {
  const { list, accounts } = useMoney();
  const today = useToday();
  const last = useMemo(() => [...list].sort((a, b) => b.created - a.created)[0], [list]);
  const [type, setType] = useState<Money['type']>(tx?.type ?? 'expense');
  const [amount, setAmount] = useState(tx ? String(tx.amount) : '');
  const [category, setCategory] = useState(tx?.category ?? '');
  // екінші санат: сома екеуіне бөлініп, екі бөлек жазба болады, сондықтан есептерде екі рет саналмайды
  const [second, setSecond] = useState('');
  const [part, setPart] = useState<{ i: number; v: string }>({ i: 0, v: '' });
  const [account, setAccount] = useState(tx?.account ?? last?.account ?? accounts.find((a) => a.kind !== 'debt')?.id ?? '');
  const [toAccount, setTo] = useState(tx?.toAccount ?? '');
  const [date, setDate] = useState(tx?.date ?? today);
  const [note, setNote] = useState(tx?.note ?? '');
  const [error, setError] = useState('');
  const cats = useCats();
  const top = useMemo(() => catNames(list, cats, type).map((x) => x[0]), [list, cats, type]);
  const two = type !== 'transfer' && !!category && !!second;
  const partOf = (i: number) => (i === part.i ? calcAmount(part.v) : restOf(calcAmount(amount), calcAmount(part.v)));
  const pick = (c: string) => {
    setError('');
    if (c === second) { setSecond(''); setPart({ i: 0, v: '' }); }
    else if (c === category) { setCategory(second); setSecond(''); setPart({ i: 0, v: '' }); }
    else if (!top.includes(category)) setCategory(c); // бос немесе толық терілмеген мәтін
    else { setSecond(c); setPart({ i: 0, v: '' }); }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = calcAmount(amount);
    if (!value) return setError(isCalc(amount) ? 'Есеп шықпады, соманы тексеріңіз.' : 'Соманы жазыңыз.');
    if (!date) return setError('Күнін таңдаңыз.');
    if (type === 'transfer' && (!account || !toAccount || account === toAccount)) return setError('Екі түрлі шотты таңдаңыз.');
    if (two && (!partOf(0) || !partOf(1))) return setError('Әр санатқа қанша кеткенін жазыңыз: екеуі де нөлден көп болсын.');
    let from = account;
    // алғашқы жазбада шот әлі жоқ болса, «Kaspi» өзі ашылады
    if (!from) { from = 'account:Kaspi Bank'; store.put('account', from, { ...DEFAULTS.account, name: 'Kaspi Bank' }); }
    const { id: _, ...old } = tx ?? ({} as M);
    const created = tx?.created || Date.now();
    const rec = { ...DEFAULTS.money, ...old, created, date, type, amount: two ? partOf(0) : value, category: type === 'transfer' ? '' : category, account: from, toAccount: type === 'transfer' ? toAccount : '', note: note.trim() };
    store.put('money', tx?.id ?? store.newId('money'), rec);
    if (two) store.put('money', store.newId('money'), { ...DEFAULTS.money, created: created + 1, date, type, amount: partOf(1), category: second, account: from, note: rec.note });
    onDone();
  };
  const accSelect = (label: string, value: string, set: (v: string) => void) => (
    <label className="lbl">{label}<select className="input" aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      {!accounts.length && <option value="">Kaspi Bank</option>}
      {accounts.length > 0 && !value && <option value="">Таңдаңыз</option>}
      {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
    </select></label>
  );
  return (
    <form onSubmit={submit} className="flex flex-col gap-3" data-txform>
      <Tabs value={type} onChange={(v) => { setType(v); setSecond(''); }} items={TYPES} />
      <AmountInput value={amount} onChange={(v) => { setAmount(v); setError(''); }} />
      {type !== 'transfer' && <>
        <div className="flex flex-wrap gap-1">{top.slice(0, 8).map((c) => <button type="button" key={c} aria-pressed={category === c || second === c} className={`chip flex min-h-[40px] items-center gap-1.5 ${category === c || second === c ? '!bg-accent !text-white' : ''}`} onClick={() => pick(c)}><CatIcon name={c} cats={cats} size={24} />{c}</button>)}</div>
        {two ? <div className="grid grid-cols-2 items-end gap-2" data-split>{[category, second].map((c, i) => <label className="lbl min-w-0" key={i}><span className="truncate">{c}</span><input className="input" inputMode="decimal" autoComplete="off" aria-label={`${c}: сомасы`} placeholder="Қанша, ₸" value={i === part.i ? part.v : partOf(i) ? String(partOf(i)).replace('.', ',') : ''} onChange={(e) => { setPart({ i, v: e.target.value }); setError(''); }} onBlur={() => { if (i === part.i) setPart({ i, v: settle(part.v) }); }} /></label>)}</div>
          : <input className="input" list="money-cats" aria-label="Санат" placeholder="Санат" value={category} onChange={(e) => setCategory(e.target.value)} />}
        <datalist id="money-cats">{top.map((c) => <option key={c} value={c} />)}</datalist>
      </>}
      <div className="grid grid-cols-2 gap-2">
        {accSelect(type === 'transfer' ? 'Қай шоттан' : 'Шот', account, setAccount)}
        {type === 'transfer' && accSelect('Қай шотқа', toAccount, setTo)}
        <label className="lbl">Күні<input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      <input className="input" aria-label="Түсініктеме" placeholder="Түсініктеме (міндетті емес)" value={note} onChange={(e) => setNote(e.target.value)} />
      {error && <p className="text-sm font-semibold text-bad" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn primary">Сақтау</button>
        <button type="button" className="btn" onClick={onDone}>Бас тарту</button>
        {tx && <DeleteButton onDelete={() => { store.remove(tx.id); onDone(); }} />}
      </div>
    </form>
  );
}

function Row({ t, accounts, onOpen }: { t: M; accounts: A[]; onOpen: () => void }) {
  const name = (id: string) => accounts.find((a) => a.id === id)?.name ?? '—';
  const cats = useCats();
  return (
    <button className="row justify-between gap-3 text-left" onClick={onOpen} data-tx>
      {t.type === 'transfer' ? <CatIcon name="Аударым" cats={cats} icon="wallet" color="#64748b" /> : <CatIcon name={catName(t.category)} cats={cats} />}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{t.type === 'transfer' ? `${name(t.account)} → ${name(t.toAccount)}` : catName(t.category)}</span>
        <span className="block truncate text-xs text-mute">{shortDate(t.date)}{t.note ? ' · ' + t.note : ''}</span>
      </span>
      <b className={`shrink-0 tabular-nums ${t.type === 'income' ? 'text-ok' : ''}`}>{t.type === 'income' ? '+' : t.type === 'expense' ? '−' : ''}{fmt(t.amount)}</b>
    </button>
  );
}

function History({ list: every, filter, accounts, period, cat, setCat, onOpen }: { list: M[]; accounts: A[]; filter: Filter; period: string; cat: string; setCat: (c: string) => void; onOpen: (t: M) => void }) {
  // Шолудағы санаттан келсе, ондағы сүзгі де қолданылады
  const [kept, setKept] = useState(cat ? filter : NO_FILTER);
  const list = useMemo(() => applyFilter(every, kept), [every, kept]);
  const [q, setQ] = useState(''), [m, setM] = useState(cat ? period : ''), [type, setType] = useState(''), [limit, setLimit] = useState(50);
  const months = [...new Set(list.map((t) => t.date.slice(0, 7)))].sort().reverse();
  const years = [...new Set(months.map((x) => x.slice(0, 4)))];
  const quarters = [...new Set(months.map((x) => periodKey(x, 3)))];
  const cats = [...new Set(list.filter((t) => t.type !== 'transfer').flatMap((t) => [catName(t.category), parentOf(t.category)]))].sort();
  const picked = cats.includes(cat) ? cat : ''; // аты өзгерген санаттың сүзгісі қалып қоймасын
  const found = list.filter((t) => (!m || inPeriod(t.date, m)) && (!type || t.type === type) && (!picked || (t.type !== 'transfer' && (catName(t.category) === picked || catName(t.category).startsWith(picked + ' / ')))) && (!q || `${t.category} ${t.note} ${t.payee} ${t.amount} ${shortDate(t.date)}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
  const accName = (id: string) => accounts.find((a) => a.id === id)?.name ?? '';
  const download = () => void saveFile(fileName('qarzhy', 'csv'), csv([['Күні', 'Түрі', 'Сома', 'Санат', 'Шот', 'Қай шотқа', 'Түсініктеме', 'Дереккөз'],
    ...found.map((t) => [t.date, TYPES.find((x) => x[0] === t.type)![1], t.amount, t.category, accName(t.account), accName(t.toAccount), t.note, t.source || 'қолмен'])]), 'text/csv');
  return (
    <>
      <input className="input" aria-label="Іздеу" placeholder="Іздеу: санат, түсініктеме, сома…" value={q} onChange={(e) => { setQ(e.target.value); setLimit(50); }} />
      <div className="grid grid-cols-3 gap-2">
        <select className="input" aria-label="Кезең" value={m} onChange={(e) => { setM(e.target.value); setLimit(50); }}><option value="">Барлық кезең</option>{[...(m.includes('..') ? [m] : []), ...years, ...quarters, ...months].map((x) => <option key={x} value={x}>{keyLabel(x)}</option>)}</select>
        <select className="input" aria-label="Түрі" value={type} onChange={(e) => setType(e.target.value)}><option value="">Барлық түрі</option>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="input" aria-label="Санат сүзгісі" value={picked} onChange={(e) => { setCat(e.target.value); setLimit(50); }}><option value="">Барлық санат</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      {(kept.offAccounts.length > 0 || kept.cats.length > 0) && <button className="self-start text-sm text-accent underline" onClick={() => setKept(NO_FILTER)}>Шолудағы сүзгі қосулы, алып тастау</button>}
      <p className="muted text-sm">{found.length} жазба · кіріс {fmt(sum(found.filter((t) => t.type === 'income')))} · шығыс {fmt(sum(found.filter((t) => t.type === 'expense')))}</p>
      <Card>
        {!found.length && <Empty>Жазба жоқ.</Empty>}
        {found.slice(0, limit).map((t) => <Row key={t.id} t={t} accounts={accounts} onOpen={() => onOpen(t)} />)}
        {found.length > limit && <button className="btn self-start" onClick={() => setLimit(limit + 100)}>Тағы көрсету ({found.length - limit})</button>}
      </Card>
      {found.length > 0 && <button className="btn self-start" onClick={download}>CSV (Excel) жүктеу</button>}
    </>
  );
}

function AccountRow({ a, list }: { a: A; list: M[] }) {
  const [value, setValue] = useState(''), [open, setOpen] = useState(false), [error, setError] = useState('');
  // iPhone сан пернетақтасында минус жоқ, сондықтан қарыздың бағыты батырмамен таңдалады
  const [owe, setOwe] = useState(a.balance < 0);
  const b = balanceOf(a, list, todayKZ()), used = list.some((t) => t.account === a.id || t.toAccount === a.id);
  const save = () => {
    const n = toNumber(value);
    if (!Number.isFinite(n)) return setError('Санды тексеріңіз. Мысалы: 4100000');
    setError('');
    const { id, ...d } = a;
    store.put('account', id, { ...d, balance: a.kind === 'debt' && (owe || n < 0) ? -Math.abs(n) : n, balanceDate: todayKZ(), balanceAt: Date.now() });
    setValue(''); setOpen(false);
  };
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-account={a.name}>
      <button className="flex justify-between gap-3 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="min-w-0"><span className="block truncate font-semibold">{a.name}</span><span className="text-xs text-mute">{ACC_KINDS.find((k) => k[0] === a.kind)?.[1]}</span></span>
        <b className="shrink-0 tabular-nums">{b === null ? 'қалдық жоқ' : (b < 0 ? '−' : '') + fmt(Math.abs(b))}</b>
      </button>
      {(open || b === null) && <>
        {a.kind === 'debt' && <Tabs value={owe ? 'owe' : 'owed'} onChange={(v) => setOwe(v === 'owe')} items={[['owed', 'Маған қарыз'], ['owe', 'Мен қарызбын']]} />}
        <div className="flex gap-2"><input className="input min-w-0 flex-1" inputMode="decimal" aria-label={`${a.name}: қазіргі қалдық`} placeholder={a.kind === 'debt' ? 'Қарыз сомасы, ₸' : 'Қазіргі қалдық, ₸'} value={value} onChange={(e) => setValue(e.target.value)} /><button className="btn primary shrink-0" onClick={save}>Сақтау</button></div>
        {error && <p role="alert" className="text-sm font-semibold text-bad">{error}</p>}
        {open && <>
          <select className="input" aria-label="Шот түрі" value={a.kind} onChange={(e) => { const { id, ...d } = a; store.put('account', id, { ...d, kind: e.target.value }); }}>{ACC_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          {!used && <div className="self-start"><DeleteButton label="Шотты өшіру" onDelete={() => store.remove(a.id)} /></div>}
        </>}
      </>}
    </div>
  );
}

function ImportCard() {
  const [p, setP] = useState<Parsed | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const fresh = p ? p.items.filter((x) => !store.rawRecord(x.id)) : [];
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    try { setP(parseZenmoney(await f.text())); setMsg(''); } catch (err: any) { setP(null); setMsg(err?.message || 'Файл оқылмады.'); }
  };
  const run = async () => {
    setBusy(true);
    try {
      const count = store.allRecords().filter((r) => !r.deleted).length;
      if (count) await store.saveSnapshot({ name: `${todayKZ()} қаржы импорты алдында`, json: exportJSON(), count }, true);
      store.putMany('account', p!.accounts.filter((a) => store.rawRecord(a.id)?.deleted !== false).map((a) => [a.id, { ...DEFAULTS.account, name: a.name, kind: a.kind || accKind(a.name) }]));
      store.putMany('money', fresh.map(({ id, ...d }) => [id, d]));
      setMsg(`${fresh.length} жазба қосылды.`); setP(null);
    } catch { setMsg('Импорт орындалмады: алдымен көшірме жасалмады. Ештеңе өзгерген жоқ.'); }
    setBusy(false);
  };
  return (
    <Card title="Дзен-маниден енгізу">
      <p className="muted">Дзен-маниде «Ещё → Настройки → Экспорт операций в CSV» арқылы алынған файлды таңдаңыз. Қайта енгізсеңіз, бар жазбалар қосарланбайды.</p>
      <label className="btn self-start cursor-pointer"><Upload size={16} />CSV файлын таңдау<input type="file" accept=".csv,text/csv" className="sr-only" aria-label="Дзен-мани файлы" onChange={pick} /></label>
      {p && <div className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-preview>
        <p>Файлда: <b>{p.total}</b> жол</p>
        <p>Жаңа: <b>{fresh.length}</b></p>
        <p>Бұрын енгізілген: <b>{p.items.length - fresh.length}</b></p>
        <p>Қате: <b>{p.errors.length}</b></p>
        {p.errors.slice(0, 10).map((x) => <p key={x} className="text-sm text-bad">{x}</p>)}
        {p.lookalike > 0 && <p className="muted text-sm">{p.lookalike} жазба басқасына ұқсас (күні, санаты, сомасы бірдей). Олар да енгізіледі.</p>}
        <div className="flex gap-2"><button className="btn primary" disabled={busy || !fresh.length} onClick={() => void run()}>Енгізу</button><button className="btn" onClick={() => setP(null)}>Бас тарту</button></div>
      </div>}
      {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
    </Card>
  );
}

export default function MoneyPage({ arg, go }: { arg?: string; go: (p: string) => void }) {
  const { list, accounts } = useMoney();
  const today = useToday();
  const tab = arg === 'list' || arg === 'capital' ? arg : arg === 'accounts' || arg === 'cats' || arg === 'deposit' ? 'more' : 'home';
  const [period, setPeriod] = useState<Period>(() => periodOf('m', today));
  const [filter, setFilter] = useState<Filter>(NO_FILTER);
  const [cat, setCat] = useState('');
  const [form, setForm] = useState<M | 'new' | null>(null);
  const [name, setName] = useState('');
  const show = (t: M | 'new') => { setForm(t); window.scrollTo(0, 0); };
  const addAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    store.put('account', store.newId('account'), { ...DEFAULTS.account, name: name.trim(), kind: accKind(name) });
    setName('');
  };
  return (
    <>
      <Head title="Қаржы" />
      {form ? <Card title={form === 'new' ? 'Жаңа жазба' : 'Жазбаны өзгерту'}><TxForm key={form === 'new' ? 'new' : form.id} tx={form === 'new' ? undefined : form} onDone={() => setForm(null)} /></Card>
        : <button className="btn primary justify-center !min-h-[48px] !text-base" onClick={() => show('new')}><Plus size={18} />Жазба қосу</button>}
      <Tabs value={tab} onChange={(t) => go(t === 'home' ? 'money' : t === 'more' ? 'money/accounts' : 'money/' + t)} items={[['home', 'Шолу'], ['list', 'Операциялар'], ['capital', 'Капитал'], ['more', 'Тағы']]} />
      {tab === 'more' && <Tabs value={arg as string} onChange={(t) => go('money/' + t)} items={[['accounts', 'Шоттар'], ['cats', 'Санаттар'], ['deposit', 'Депозит']]} />}
      {tab === 'capital' && <Capital list={list} accounts={accounts} goAccounts={() => go('money/accounts')} />}
      {arg === 'cats' && <Categories list={list} />}
      {arg === 'deposit' && <Deposit />}
      {tab === 'home' && (list.length ? <Overview list={list} accounts={accounts} period={period} setPeriod={setPeriod} filter={filter} setFilter={setFilter} openCat={(c) => { setCat(c); go('money/list'); }} />
        : <ImportCard />)}
      {tab === 'list' && <History list={list} accounts={accounts} filter={filter} period={`${period.from}..${period.to}`} cat={cat} setCat={setCat} onOpen={show} />}
      {arg === 'accounts' && <>
        <Card title="Шоттар">
          {!accounts.length && <Empty>Әзірге шот жоқ.</Empty>}
          {accounts.map((a) => <AccountRow key={a.id} a={a} list={list} />)}
          <form className="flex gap-2" onSubmit={addAccount}><input className="input min-w-0 flex-1" aria-label="Жаңа шот атауы" placeholder="Жаңа шот: Halyk, депозит…" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn shrink-0" disabled={!name.trim()}>Қосу</button></form>
        </Card>
        <ImportCard />
      </>}
    </>
  );
}
