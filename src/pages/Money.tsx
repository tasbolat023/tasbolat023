import React, { useMemo, useState } from 'react';
import { Plus, Upload } from 'lucide-react';
import { BarChart, Bar as RBar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import * as store from '../lib/store';
import { DEFAULTS, type Money } from '../lib/types';
import { MONTHS, addMonths, shortDate, todayKZ } from '../lib/dates';
import { exportJSON } from '../lib/backup';
import { csv, fileName, saveFile } from '../lib/export';
import { ACC_KINDS, accKind, balanceOf, catName, fmt, parseAmount, parseZenmoney, sum, type A, type M, type Parsed } from '../lib/money';
import { CatIcon, Categories, catNames, useCats } from '../components/money/Category';
import { Capital } from '../components/money/Capital';
import { Deposit } from '../components/money/Deposit';
import { leafOf, lookOf, parentOf } from '../lib/category';
import { Card, Head, Tabs, Stepper, Stat, Empty, DeleteButton, useToday } from '../components/ui';

const TYPES: [Money['type'], string][] = [['expense', 'Шығыс'], ['income', 'Кіріс'], ['transfer', 'Аударым']];
const monthLabel = (m: string) => `${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;

function useMoney() {
  const list = store.useList('money') as M[];
  const accounts = store.useList('account') as A[];
  return { list, accounts: useMemo(() => [...accounts].sort((a, b) => a.name.localeCompare(b.name)), [accounts]) };
}

function TxForm({ tx, onDone }: { tx?: M; onDone: () => void }) {
  const { list, accounts } = useMoney();
  const today = useToday();
  const last = useMemo(() => [...list].sort((a, b) => b.created - a.created)[0], [list]);
  const [type, setType] = useState<Money['type']>(tx?.type ?? 'expense');
  const [amount, setAmount] = useState(tx ? String(tx.amount) : '');
  const [category, setCategory] = useState(tx?.category ?? '');
  const [account, setAccount] = useState(tx?.account ?? last?.account ?? accounts.find((a) => a.kind !== 'debt')?.id ?? '');
  const [toAccount, setTo] = useState(tx?.toAccount ?? '');
  const [date, setDate] = useState(tx?.date ?? today);
  const [note, setNote] = useState(tx?.note ?? '');
  const [error, setError] = useState('');
  const cats = useCats();
  const top = useMemo(() => catNames(list, cats, type).map((x) => x[0]), [list, cats, type]);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!value) return setError('Соманы жазыңыз.');
    if (!date) return setError('Күнін таңдаңыз.');
    if (type === 'transfer' && (!account || !toAccount || account === toAccount)) return setError('Екі түрлі шотты таңдаңыз.');
    let from = account;
    // алғашқы жазбада шот әлі жоқ болса, «Kaspi» өзі ашылады
    if (!from) { from = 'account:Kaspi Bank'; store.put('account', from, { ...DEFAULTS.account, name: 'Kaspi Bank' }); }
    const { id: _, ...old } = tx ?? ({} as M);
    store.put('money', tx?.id ?? store.newId('money'), { ...DEFAULTS.money, ...old, created: tx?.created || Date.now(), date, type, amount: value, category: type === 'transfer' ? '' : category, account: from, toAccount: type === 'transfer' ? toAccount : '', note: note.trim() });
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
      <Tabs value={type} onChange={setType} items={TYPES} />
      <input autoFocus className="input !text-2xl" inputMode="decimal" aria-label="Сома" placeholder="Сома, ₸" value={amount} onChange={(e) => { setAmount(e.target.value); setError(''); }} />
      {type !== 'transfer' && <>
        <div className="flex flex-wrap gap-1">{top.slice(0, 8).map((c) => <button type="button" key={c} aria-pressed={category === c} className={`chip flex min-h-[40px] items-center gap-1.5 ${category === c ? '!bg-accent !text-white' : ''}`} onClick={() => setCategory(c)}><CatIcon name={c} cats={cats} size={24} />{c}</button>)}</div>
        <input className="input" list="money-cats" aria-label="Санат" placeholder="Санат" value={category} onChange={(e) => setCategory(e.target.value)} />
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

function Overview({ list, accounts, month, setMonth, openCat }: { list: M[]; accounts: A[]; month: string; setMonth: (m: string) => void; openCat: (c: string) => void }) {
  const prev = addMonths(month + '-01', -1).slice(0, 7);
  const of = (m: string, type: string) => list.filter((t) => t.type === type && t.date.startsWith(m));
  const inc = sum(of(month, 'income')), out = sum(of(month, 'expense'));
  const money = accounts.filter((a) => a.kind !== 'debt'), known = money.map((a) => balanceOf(a, list, todayKZ())).filter((v): v is number => v !== null);
  const meta = useCats(), [opened, setOpened] = useState('');
  const group = (rows: M[], key: (c: string) => string) => { const c = new Map<string, M[]>(); rows.forEach((t) => c.set(key(t.category), [...(c.get(key(t.category)) ?? []), t])); return new Map([...c].map(([k, v]) => [k, sum(v)])); };
  const spent = of(month, 'expense');
  const now = group(spent, parentOf), before = group(of(prev, 'expense'), parentOf), cats = [...now].sort((a, b) => b[1] - a[1]);
  const year = month.slice(0, 4), yi = sum(of(year, 'income')), yo = sum(of(year, 'expense'));
  const data = Array.from({ length: 12 }, (_, i) => { const m = addMonths(month + '-01', i - 11).slice(0, 7); return { name: MONTHS[+m.slice(5) - 1].slice(0, 3), 'Кіріс': sum(of(m, 'income')), 'Шығыс': sum(of(m, 'expense')) }; });
  return (
    <>
      <Card>
        <div><p className="text-sm text-mute">Қолдағы ақша</p>
          {known.length ? <p className="text-3xl font-bold tabular-nums">{fmt(known.reduce((a, b) => a + b, 0))}</p> : <p className="muted">Қалдық енгізілмеген. «Шоттар» бетінде қазіргі қалдықты жазыңыз.</p>}
          {known.length > 0 && known.length < money.length && <p className="muted text-sm">{money.length - known.length} шоттың қалдығы енгізілмеген, ол қосылмады.</p>}
        </div>
      </Card>
      <div className="flex justify-center"><Stepper name="ай" label={monthLabel(month)} onPrev={() => setMonth(prev)} onNext={() => setMonth(addMonths(month + '-01', 1).slice(0, 7))} /></div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Кіріс" value={<span className="text-base">{fmt(inc)}</span>} good />
        <Stat label="Шығыс" value={<span className="text-base">{fmt(out)}</span>} />
        <Stat label="Айырма" value={<span className="text-base">{fmt(inc - out)}</span>} />
      </div>
      <Card title="Ақша қайда кетті">
        {!cats.length && <Empty>Бұл айда шығыс жоқ.</Empty>}
        {cats.map(([c, v]) => {
          const inside = spent.filter((t) => parentOf(t.category) === c), subs = [...group(inside, catName)].sort((a, b) => b[1] - a[1]);
          const hasSubs = subs.some(([n]) => n !== c);
          return (
            <div key={c} className="flex flex-col gap-1">
              <button className="flex items-center gap-3 text-left" aria-expanded={hasSubs ? opened === c : undefined} onClick={() => (hasSubs ? setOpened(opened === c ? '' : c) : openCat(c))} data-break={c}>
                <CatIcon name={c} cats={meta} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex justify-between gap-2 text-sm"><span className="min-w-0 truncate">{c}{hasSubs ? ' ▾' : ''}</span><b className="shrink-0 tabular-nums">{fmt(v)}</b></span>
                  <span className="h-2 overflow-hidden rounded-full bg-line"><span className="block h-full" style={{ width: `${(v / cats[0][1]) * 100}%`, background: lookOf(c, meta).color }} /></span>
                  <span className="text-xs text-mute">{Math.round((v / out) * 100)}%{before.get(c) ? ` · өткен ай ${fmt(before.get(c)!)}` : ''}</span>
                </span>
              </button>
              {opened === c && <>
                {subs.map(([n, x]) => <p key={n} className="ml-12 flex items-center gap-2 text-sm"><CatIcon name={n} cats={meta} size={24} /><span className="min-w-0 flex-1 truncate">{leafOf(n) || 'Ішкі санатсыз'}</span><span className="tabular-nums">{fmt(x)}</span></p>)}
                <button className="ml-12 self-start text-sm text-accent underline" onClick={() => openCat(c)}>Операцияларын көру</button>
              </>}
            </div>
          );
        })}
      </Card>
      <Card title="Соңғы 12 ай">
        <div className="h-56 text-xs"><ResponsiveContainer><BarChart data={data} margin={{ left: -10, right: 4 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" stroke="var(--mute)" tickLine={false} /><YAxis stroke="var(--mute)" tickLine={false} tickFormatter={(v) => v / 1000 + 'k'} />
          <Tooltip formatter={(v: number) => fmt(v)} contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10 }} cursor={{ fill: 'var(--soft)' }} /><Legend />
          <RBar dataKey="Кіріс" fill="var(--ok)" isAnimationActive={false} /><RBar dataKey="Шығыс" fill="var(--accent)" isAnimationActive={false} />
        </BarChart></ResponsiveContainer></div>
      </Card>
      <Card title={`${year} жыл`}>
        {([['Кіріс', yi], ['Шығыс', yo], ['Айырма', yi - yo]] as const).map(([l, v]) => <p key={l} className="flex justify-between gap-3"><span className="text-mute">{l}</span><b className="whitespace-nowrap tabular-nums">{fmt(v)}</b></p>)}
      </Card>
    </>
  );
}

function History({ list, accounts, month, cat, setCat, onOpen }: { list: M[]; accounts: A[]; month: string; cat: string; setCat: (c: string) => void; onOpen: (t: M) => void }) {
  const [q, setQ] = useState(''), [m, setM] = useState(cat ? month : ''), [type, setType] = useState(''), [limit, setLimit] = useState(50);
  const months = [...new Set(list.map((t) => t.date.slice(0, 7)))].sort().reverse();
  const years = [...new Set(months.map((x) => x.slice(0, 4)))];
  const cats = [...new Set(list.filter((t) => t.type !== 'transfer').flatMap((t) => [catName(t.category), parentOf(t.category)]))].sort();
  const picked = cats.includes(cat) ? cat : ''; // аты өзгерген санаттың сүзгісі қалып қоймасын
  const found = list.filter((t) => (!m || t.date.startsWith(m)) && (!type || t.type === type) && (!picked || (t.type !== 'transfer' && (catName(t.category) === picked || catName(t.category).startsWith(picked + ' / ')))) && (!q || `${t.category} ${t.note} ${t.payee} ${t.amount} ${shortDate(t.date)}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
  const accName = (id: string) => accounts.find((a) => a.id === id)?.name ?? '';
  const download = () => void saveFile(fileName('qarzhy', 'csv'), csv([['Күні', 'Түрі', 'Сома', 'Санат', 'Шот', 'Қай шотқа', 'Түсініктеме', 'Дереккөз'],
    ...found.map((t) => [t.date, TYPES.find((x) => x[0] === t.type)![1], t.amount, t.category, accName(t.account), accName(t.toAccount), t.note, t.source || 'қолмен'])]), 'text/csv');
  return (
    <>
      <input className="input" aria-label="Іздеу" placeholder="Іздеу: санат, түсініктеме, сома…" value={q} onChange={(e) => { setQ(e.target.value); setLimit(50); }} />
      <div className="grid grid-cols-3 gap-2">
        <select className="input" aria-label="Кезең" value={m} onChange={(e) => { setM(e.target.value); setLimit(50); }}><option value="">Барлық кезең</option>{years.map((y) => <option key={y} value={y}>{y} жыл</option>)}{months.map((x) => <option key={x} value={x}>{monthLabel(x)}</option>)}</select>
        <select className="input" aria-label="Түрі" value={type} onChange={(e) => setType(e.target.value)}><option value="">Барлық түрі</option>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="input" aria-label="Санат сүзгісі" value={picked} onChange={(e) => { setCat(e.target.value); setLimit(50); }}><option value="">Барлық санат</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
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
  const [value, setValue] = useState(''), [open, setOpen] = useState(false);
  const b = balanceOf(a, list, todayKZ()), used = list.some((t) => t.account === a.id || t.toAccount === a.id);
  const save = () => {
    const n = Number(value.replace(/\s/g, '').replace(',', '.'));
    if (!value.trim() || !Number.isFinite(n)) return;
    const { id, ...d } = a;
    store.put('account', id, { ...d, balance: n, balanceDate: todayKZ(), balanceAt: Date.now() });
    setValue(''); setOpen(false);
  };
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-soft p-3" data-account={a.name}>
      <button className="flex justify-between gap-3 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="min-w-0"><span className="block truncate font-semibold">{a.name}</span><span className="text-xs text-mute">{ACC_KINDS.find((k) => k[0] === a.kind)?.[1]}</span></span>
        <b className="shrink-0 tabular-nums">{b === null ? 'қалдық жоқ' : fmt(b)}</b>
      </button>
      {(open || b === null) && <>
        <div className="flex gap-2"><input className="input min-w-0 flex-1" inputMode="decimal" aria-label={`${a.name}: қазіргі қалдық`} placeholder="Қазіргі қалдық, ₸" value={value} onChange={(e) => setValue(e.target.value)} /><button className="btn primary shrink-0" onClick={save}>Сақтау</button></div>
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
  const [month, setMonth] = useState(today.slice(0, 7));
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
      {tab === 'home' && (list.length ? <Overview list={list} accounts={accounts} month={month} setMonth={setMonth} openCat={(c) => { setCat(c); go('money/list'); }} />
        : <ImportCard />)}
      {tab === 'list' && <History list={list} accounts={accounts} month={month} cat={cat} setCat={setCat} onOpen={show} />}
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
