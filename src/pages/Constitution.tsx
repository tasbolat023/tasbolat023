import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Plus, Star, Pencil, Archive, RotateCcw, History, Search, HelpCircle, Link2, X } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS, type Material } from '../lib/types';
import { TYPES, SPHERES, STATUSES, ZONES, isLive, fromAlgorithm, search, suggest, type Doc } from '../lib/constitution';
import { useLang, type T } from '../lib/lang';
import { todayKZ, shortDate, isDate } from '../lib/dates';
import { saveFile, fileName } from '../lib/export';
import { sectionCSV, sectionMarkdown } from '../lib/sections';
import { Card, Head, Stat, Tabs, Empty, DeleteButton } from '../components/ui';

type Go = (p: string) => void;
const BASE = 'constitution';
const typeName = (id: string, t: T) => { const x = TYPES.find((v) => v[0] === id) ?? TYPES[1]; return t(x[1], x[2]); };
const sphereName = (id: string, t: T) => { const x = SPHERES.find((v) => v[0] === id); return x ? t(x[1], x[2]) : ''; };
const statusName = (id: string, t: T) => { const x = STATUSES.find((v) => v[0] === id) ?? STATUSES[0]; return t(x[1], x[2]); };
const FIELDS: [keyof Material, string, string][] = [
  ['title', 'Атауы', 'Название'], ['type', 'Түрі', 'Тип'], ['category', 'Негізгі категория', 'Основная категория'], ['spheres', 'Өмір салалары', 'Сферы жизни'], ['status', 'Күйі', 'Статус'],
  ['description', 'Қысқаша сипаттама', 'Краткое описание'], ['problem', 'Қандай мәселені шешеді', 'Какую проблему решает'], ['when', 'Қашан қолдану керек', 'Когда применять'], ['goal', 'Мақсаты', 'Цель'],
  ['text', 'Толық мәтін', 'Полный текст'], ['steps', 'Қадамдар', 'Пошаговые действия'], ['actions', 'Нақты әрекеттер', 'Конкретные действия'], ['forbidden', 'Не істеуге болмайды', 'Чего нельзя делать'],
  ['result', 'Күтілетін нәтиже', 'Ожидаемый результат'], ['conclusion', 'Қорытынды', 'Итоговый вывод'], ['tags', 'Кілт сөздер мен тегтер', 'Ключевые слова и теги'], ['createdAt', 'Жасалған күні', 'Дата создания'],
];
const show = (k: keyof Material, m: Material, t: T): string => {
  if (k === 'type') return typeName(m.type, t);
  if (k === 'category') return sphereName(m.category, t);
  if (k === 'spheres') return m.spheres.map((s) => sphereName(s, t)).join(', ');
  if (k === 'status') return statusName(m.status, t);
  if (k === 'steps') return m.steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
  if (k === 'tags') return m.tags.join(', ');
  if (k === 'createdAt') return isDate(m.createdAt) ? shortDate(m.createdAt) : '';
  return String(m[k] ?? '');
};
const snippet = (m: Material) => (m.description || m.text || m.actions || m.steps[0] || m.when || m.problem || '').slice(0, 140);

function useDocs() {
  const materials = store.useList('material'), algorithms = store.useList('algorithm');
  return useMemo(() => ({
    own: materials as Doc[],
    // Kaizen алгоритмдері көшірілмейді: сол жазбаның өзі ізделеді
    all: [...(materials as Doc[]), ...algorithms.map((a) => fromAlgorithm(a, DEFAULTS.material))],
  }), [materials, algorithms]);
}

// Әр түзетудің алдындағы нұсқа бөлек жазба болып сақталады
const keep = (id: string) => {
  const old = store.get<'material'>(id);
  if (old) store.put('mver', store.newId('mver'), { materialId: id, at: new Date().toISOString(), json: JSON.stringify(old) });
};
const change = (id: string, part: Partial<Material>) => { keep(id); store.patch('material', id, part); };

function Item({ doc, t, go, note }: { doc: Doc; t: T; go: Go; note?: string }) {
  return (
    <article className="card !gap-1.5" data-mat={doc.title}>
      <div className="flex items-start gap-2">
        <button className="min-w-0 flex-1 text-left" onClick={() => go(`${BASE}/${doc.id}`)}>
          <span className="text-xs font-semibold text-accent">{typeName(doc.type, t)}{doc.category && ` · ${sphereName(doc.category, t)}`}{doc.external && ' · Kaizen'}{doc.status !== 'active' && ` · ${statusName(doc.status, t)}`}</span>
          <b className="block break-words">{doc.title || t('Атаусыз', 'Без названия')}</b>
          <span className="muted line-clamp-2 break-words">{snippet(doc)}</span>
          {note && <span className="block text-xs text-ok">{note}</span>}
        </button>
        {!doc.external && <button className="icon-btn shrink-0" aria-label={t('Таңдаулыға', 'В избранное')} aria-pressed={doc.favorite} onClick={() => store.patch('material', doc.id, { favorite: !doc.favorite })}><Star size={17} fill={doc.favorite ? 'currentColor' : 'none'} className={doc.favorite ? 'text-accent' : ''} /></button>}
      </div>
    </article>
  );
}
const Grid = ({ docs, t, go }: { docs: Doc[]; t: T; go: Go }) => <div className="grid gap-2 sm:grid-cols-2">{docs.map((d) => <Item key={d.id} doc={d} t={t} go={go} />)}</div>;

function Home({ t, go }: { t: T; go: Go }) {
  const { own, all } = useDocs();
  const read = () => { try { return JSON.parse(sessionStorage.getItem('tos:cq') || '{}'); } catch { return {}; } };
  const [f, setF] = useState<{ q: string; type: string; sphere: string; status: string; fav: boolean; sort: string }>(() => ({ q: '', type: '', sphere: '', status: '', fav: false, sort: 'rel', ...read() }));
  useEffect(() => { try { sessionStorage.setItem('tos:cq', JSON.stringify(f)); } catch {} }, [f]);
  const [msg, setMsg] = useState('');
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const filtering = !!(f.q.trim() || f.type || f.sphere || f.status || f.fav);
  const pool = all.filter((d) => (!f.type || d.type === f.type) && (!f.sphere || d.category === f.sphere || d.spheres.includes(f.sphere)) && (!f.fav || d.favorite)
    && (f.status === 'archive' ? !isLive(d) : f.status ? d.status === f.status : isLive(d)));
  let found = search(f.q, pool).map((x) => x.doc);
  if (f.sort === 'new') found = [...found].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (f.sort === 'title') found = [...found].sort((a, b) => a.title.localeCompare(b.title, 'kk'));
  const live = own.filter(isLive);
  const recent = [...live].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.order - a.order).slice(0, 4);
  return (
    <>
      <div className="flex flex-col gap-2">
        <label className="relative block"><Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
          <input id="c-search" type="search" className="input w-full !pl-10" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={t('Мәселені жазыңыз: ашу, ақша, шаршау…', 'Напишите проблему: злость, деньги, усталость…')} aria-label={t('Іздеу', 'Поиск')} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className="btn primary" onClick={() => go(`${BASE}/new`)}><Plus size={16} />{t('Материал қосу', 'Добавить материал')}</button>
          <button className="btn" onClick={() => go(`${BASE}/ask`)}><HelpCircle size={16} />{t('Не істеуім керек?', 'Что мне делать?')}</button>
        </div>
        <div className="flex flex-wrap gap-2">
          <select id="c-type" aria-label={t('Түрі', 'Тип')} className="input !w-auto max-w-full" value={f.type} onChange={(e) => set({ type: e.target.value })}><option value="">{t('Барлық түр', 'Все типы')}</option>{TYPES.map((x) => <option key={x[0]} value={x[0]}>{t(x[3], x[4])}</option>)}</select>
          <select id="c-sphere" aria-label={t('Сала', 'Сфера')} className="input !w-auto max-w-full" value={f.sphere} onChange={(e) => set({ sphere: e.target.value })}><option value="">{t('Барлық сала', 'Все сферы')}</option>{SPHERES.map((x) => <option key={x[0]} value={x[0]}>{t(x[1], x[2])}</option>)}</select>
          <select id="c-status" aria-label={t('Күйі', 'Статус')} className="input !w-auto max-w-full" value={f.status} onChange={(e) => set({ status: e.target.value })}><option value="">{t('Қолданыстағы', 'Действующие')}</option><option value="archive">{t('Архив', 'Архив')}</option>{STATUSES.map((x) => <option key={x[0]} value={x[0]}>{t(x[1], x[2])}</option>)}</select>
          <select id="c-sort" aria-label={t('Сұрыптау', 'Сортировка')} className="input !w-auto" value={f.sort} onChange={(e) => set({ sort: e.target.value })}><option value="rel">{t('Сәйкестігі бойынша', 'По релевантности')}</option><option value="new">{t('Жаңасы алдымен', 'Сначала новые')}</option><option value="title">{t('Атауы бойынша', 'По названию')}</option></select>
          <button className="btn" aria-pressed={f.fav} onClick={() => set({ fav: !f.fav })}><Star size={15} fill={f.fav ? 'currentColor' : 'none'} />{t('Таңдаулы', 'Избранное')}</button>
          {filtering && <button className="btn" onClick={() => setF({ q: '', type: '', sphere: '', status: '', fav: false, sort: 'rel' })}><X size={15} />{t('Тазарту', 'Сбросить')}</button>}
        </div>
      </div>
      {filtering ? (
        <div className="flex flex-col gap-2" data-results>
          <p className="muted">{t('Табылды', 'Найдено')}: {found.length}</p>
          <Grid docs={found} t={t} go={go} />
          {!found.length && <Empty>{t('Бұл бойынша сақталған материал жоқ.', 'Сохранённых материалов по запросу нет.')}</Empty>}
        </div>
      ) : (
        <>
          <Zones docs={all} t={t} go={go} open />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-counts>
            <Stat label={t('Барлық материал', 'Всего материалов')} value={own.length} />
            {TYPES.slice(0, 4).map((x) => <Stat key={x[0]} label={t(x[3], x[4])} value={own.filter((m) => m.type === x[0]).length} />)}
            <Stat label={t('Белсенді', 'Активных')} value={own.filter((m) => m.status === 'active').length} />
            <Stat label={t('Архивте', 'Архивных')} value={own.filter((m) => m.status === 'archived').length} />
          </div>
          <Card title={t('Категориялар', 'Категории')}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TYPES.map((x) => <button key={x[0]} className="row justify-between bg-soft" data-cat={x[0]} onClick={() => set({ type: x[0] })}><span className="min-w-0 text-sm font-semibold">{t(x[3], x[4])}</span><span className="text-mute">{live.filter((m) => m.type === x[0]).length}</span></button>)}
              <button className="row justify-between bg-soft" data-cat="archive" onClick={() => set({ status: 'archive' })}><span className="text-sm font-semibold">{t('Архив', 'Архив')}</span><span className="text-mute">{own.filter((m) => !isLive(m)).length}</span></button>
            </div>
            <div className="flex flex-wrap gap-1.5">{SPHERES.map((x) => { const n = live.filter((m) => m.category === x[0] || m.spheres.includes(x[0])).length; return <button key={x[0]} className="btn !min-h-[32px] !font-medium" onClick={() => set({ sphere: x[0] })}>{t(x[1], x[2])}{n > 0 && <span className="text-mute">{n}</span>}</button>; })}</div>
          </Card>
          {own.some((m) => m.favorite && isLive(m)) && <Card title={t('Таңдаулы материалдар', 'Избранные материалы')}><Grid docs={live.filter((m) => m.favorite)} t={t} go={go} /></Card>}
          <Card title={t('Соңғы қосылғандар', 'Последние добавленные')}>
            {!recent.length && <Empty>{t('Әзірге бос. Алғашқы ережеңізді қосыңыз: атауы мен мәтіні жеткілікті.', 'Пока пусто. Добавьте первое правило: достаточно названия и текста.')}</Empty>}
            <Grid docs={recent} t={t} go={go} />
          </Card>
          <Card title={t('Экспорт', 'Экспорт')}>
            <div className="flex flex-wrap gap-2">
              <button className="btn" onClick={() => saveFile(fileName('constitution', 'md'), sectionMarkdown('constitution'), 'text/markdown').then(setMsg)}>Markdown</button>
              <button className="btn" onClick={() => saveFile(fileName('constitution', 'csv'), sectionCSV('constitution'), 'text/csv').then(setMsg)}>CSV</button>
            </div>
            <p className="muted">{t('Толық көшірме мен импорт «Баптаулар» бөлімінде.', 'Полная копия и импорт находятся в «Настройках».')}</p>
            {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
          </Card>
        </>
      )}
    </>
  );
}

// Тұрақты бөлімдер + пайдаланушы ашқандары
function useZones(): [string, string, string][] {
  const own = store.useList('zone');
  return [...ZONES, ...[...own].sort((a, b) => a.order - b.order).map((z): [string, string, string] => [z.id, z.title, z.title])];
}

function ZoneName({ id, initial, label, done, t }: { id: string; initial: string; label: string; done?: () => void; t: T }) {
  const [title, setTitle] = useState(initial);
  return (
    <form className="flex gap-2 py-1" onSubmit={(e) => { e.preventDefault(); const v = title.trim(); if (!v) return;
      store.put('zone', id || store.newId('zone'), { title: v, order: store.get<'zone'>(id)?.order ?? Date.now() }); setTitle(''); done?.(); }}>
      <input className="input min-w-0 flex-1" aria-label={label} placeholder={label} value={title} onChange={(e) => setTitle(e.target.value)} />
      <button className="btn primary shrink-0">{t('Сақтау', 'Сохранить')}</button>
    </form>
  );
}

function OwnZone({ id, title, t }: { id: string; title: string; t: T }) {
  const [edit, setEdit] = useState(false);
  if (edit) return <ZoneName id={id} initial={title} label={t('Бөлім атауы', 'Название раздела')} done={() => setEdit(false)} t={t} />;
  return (
    <div className="flex flex-wrap gap-2 py-2">
      <button type="button" className="btn" onClick={() => setEdit(true)}>{t('Атын өзгерту', 'Переименовать')}</button>
      <DeleteButton label={t('Бөлімді өшіру', 'Удалить раздел')} confirm={t('Растау: өшіру', 'Точно удалить')} onDelete={() => store.remove(id)} />
    </div>
  );
}

// Бөлімдер бойынша тақта
function Zones({ docs, t, go, open }: { docs: Doc[]; t: T; go: Go; open: boolean }) {
  const cards = docs.filter((m) => !m.external && isLive(m)).sort((a, b) => a.order - b.order);
  const known = useZones();
  const zones: [string, string, string][] = [...known, ['', 'Басқа материалдар', 'Другие материалы']];
  const fixed = new Set(ZONES.map((z) => z[0]));
  return (
    <div className="flex flex-col gap-2" data-board>
      {zones.map(([id, kk, ru]) => {
        // өшірілген бөлімдегі материалдар «Басқаға» түседі
        const zone = cards.filter((m) => (id ? m.zone === id : !known.some((z) => z[0] === m.zone)));
        if (!id && !zone.length) return null;
        return (
          <details key={id} className="rounded-xl border border-line bg-card px-3 py-1" open={open} data-zone={id || 'other'}>
            <summary className="cursor-pointer py-2 font-semibold">{t(kk, ru)} <span className="font-normal text-mute">({zone.length})</span></summary>
            {TYPES.map((type) => {
              const list = zone.filter((m) => m.type === type[0]);
              return !list.length ? null : (
                <div key={type[0]} className="mb-2 flex flex-col">
                  <h3 className="text-sm font-semibold text-accent">{t(type[3], type[4])}</h3>
                  {list.map((m) => <button key={m.id} className="row min-h-[40px] justify-between border-b border-line text-left" data-card={m.title} onClick={() => go(`${BASE}/${m.id}`)}><span className="min-w-0 break-words">{m.title || t('Атаусыз', 'Без названия')}</span>{m.status === 'review' && <span className="shrink-0 text-xs text-bad">{statusName(m.status, t)}</span>}</button>)}
                </div>
              );
            })}
            {!zone.length && <Empty>{t('Бұл бөлім әзірге бос.', 'Раздел пока пуст.')}</Empty>}
            {open && id && !fixed.has(id) && <OwnZone id={id} title={kk} t={t} />}
          </details>
        );
      })}
      {open && <ZoneName id="" initial="" label={t('Жаңа бөлім атауы', 'Название нового раздела')} t={t} />}
    </div>
  );
}

// Басты беттегі «Доска контроля»
export function BoardOnHome({ go }: { go: Go }) {
  const { t } = useLang();
  const { all } = useDocs();
  const [q, setQ] = useState('');
  const found = q.trim() ? search(q, all.filter(isLive)).slice(0, 20) : [];
  return (
    <Card title="Доска контроля" action={<button className="text-sm font-semibold text-accent" onClick={() => go(BASE)}>{t('Толық ашу', 'Открыть всё')}</button>}>
      <input id="home-search" type="search" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Ереже мен алгоритм іздеу: кола, ақша, права…', 'Поиск правил и алгоритмов: кола, деньги, права…')} aria-label={t('Доска контроля бойынша іздеу', 'Поиск по доске контроля')} />
      <div className="flex flex-wrap gap-2">
        <button className="btn" onClick={() => go(`${BASE}/ask`)}><HelpCircle size={16} />{t('Не істеуім керек?', 'Что мне делать?')}</button>
        <button className="btn" onClick={() => go(`${BASE}/new`)}><Plus size={16} />{t('Материал қосу', 'Добавить материал')}</button>
      </div>
      {q.trim() ? (
        <div className="flex flex-col gap-2" data-home-results>
          <p className="muted">{t('Табылды', 'Найдено')}: {found.length}</p>
          {found.map((x) => <Item key={x.doc.id} doc={x.doc} t={t} go={go} />)}
          {!found.length && <Empty>{t('Бұл бойынша сақталған материал жоқ.', 'Сохранённых материалов по запросу нет.')}</Empty>}
        </div>
      ) : <Zones docs={all} t={t} go={go} open={false} />}
    </Card>
  );
}

function Ask({ t, go }: { t: T; go: Go }) {
  const { all } = useDocs();
  const [text, setText] = useState(() => { try { return sessionStorage.getItem('tos:cask') || ''; } catch { return ''; } });
  const type = (v: string) => { setText(v); try { sessionStorage.setItem('tos:cask', v); } catch {} };
  const found = useMemo(() => suggest(text, all).slice(0, 12), [text, all]);
  return (
    <Card title={t('Не істеуім керек?', 'Что мне делать?')}>
      <label className="lbl">{t('Қазіргі жағдайыңызды өз сөзіңізбен жазыңыз', 'Опишите свою ситуацию обычными словами')}
        <textarea id="c-ask" className="input grow-area" rows={3} value={text} onChange={(e) => type(e.target.value)} placeholder={t('Жұмыстан шаршап келдім, көп тамақ жегім келіп тұр', 'Пришёл домой после работы уставший, хочется много есть')} />
      </label>
      <p className="muted">{t('Тек өзіңіз сақтаған материалдар ұсынылады. Жүйе ереже ойдан шығармайды және өзгертпейді. Сөз бойынша ізделеді.', 'Предлагаются только ваши сохранённые материалы. Система не придумывает и не меняет правила. Поиск идёт по словам.')}</p>
      <div className="flex flex-col gap-2" data-suggest>
        {found.map((x) => <Item key={x.doc.id} doc={x.doc} t={t} go={go} note={`${t('Сәйкес келген сөз', 'Совпали слова')}: ${x.matched.join(', ')}`} />)}
        {text.trim() && !found.length && <Empty>{t('Бұл жағдайға сәйкес сақталған материал табылмады.', 'Сохранённых материалов для этой ситуации не найдено.')}</Empty>}
      </div>
    </Card>
  );
}

const tagList = (s: string) => [...new Set(s.split(/[,\n]/).map((x) => x.trim().replace(/^#/, '')).filter(Boolean))];

function Editor({ id, preset, t, go }: { id?: string; preset?: string; t: T; go: Go }) {
  const draftKey = 'tos:cdraft:' + (id ?? 'new');
  const zoneList = useZones();
  const old = id ? store.get<'material'>(id) : undefined;
  const [f, setF] = useState<Material & { tagText: string }>(() => {
    const base: Material = old ?? { ...DEFAULTS.material, type: TYPES.some((x) => x[0] === preset) ? preset! : 'rule', createdAt: todayKZ() };
    let draft = {}; try { draft = JSON.parse(localStorage.getItem(draftKey) || '{}'); } catch {}
    return { ...base, tagText: base.tags.join(', '), ...draft };
  });
  const [err, setErr] = useState('');
  const set = (p: Partial<typeof f>) => { const next = { ...f, ...p }; setF(next); try { localStorage.setItem(draftKey, JSON.stringify(next)); } catch {} };
  const forget = () => { try { localStorage.removeItem(draftKey); } catch {} };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const { tagText, ...m } = f;
    if (!m.title.trim() && !m.text.trim()) return setErr(t('Атауын немесе мәтінін жазыңыз.', 'Напишите название или текст.'));
    const data: Material = { ...m, title: m.title.trim() || m.text.trim().slice(0, 60), tags: tagList(tagText), steps: m.steps.filter((s) => s.trim()), order: old ? old.order : Date.now() };
    const key = id ?? store.newId('material');
    if (old) { if (JSON.stringify(data) !== JSON.stringify(old)) { keep(key); store.put('material', key, data); } }
    else store.put('material', key, data);
    forget(); go(`${BASE}/${key}`);
  };
  const algo = f.type === 'algorithm';
  const area = (k: 'description' | 'text' | 'when' | 'actions' | 'forbidden' | 'problem' | 'goal' | 'result' | 'conclusion', label: string, rows = 2) =>
    <label className="lbl">{label}<textarea id={'m-' + k} className="input grow-area" rows={rows} value={f[k]} onChange={(e) => set({ [k]: e.target.value })} /></label>;
  const whenF = area('when', t('Қашан / қандай жағдайда қолдану керек', 'Когда / в какой ситуации применять'));
  const noF = area('forbidden', t('Не істеуге болмайды', 'Чего нельзя делать'));
  return (
    <Card title={id ? t('Өңдеу', 'Редактирование') : t('Жаңа материал', 'Новый материал')}>
      <form onSubmit={save} className="flex flex-col gap-3">
        <label className="lbl">{t('Түрі', 'Тип')}<select id="m-type" className="input" value={f.type} onChange={(e) => set({ type: e.target.value })}>{TYPES.map((x) => <option key={x[0]} value={x[0]}>{t(x[1], x[2])}</option>)}</select></label>
        <label className="lbl">{t('Атауы', 'Название')}<input id="m-title" className="input" value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder={algo ? t('Как…', 'Как…') : f.type === 'ifthen' ? t('Егер …, онда …', 'Если …, то …') : ''} /></label>
        {algo && f.title && !/^как\s+\S/i.test(f.title) && <p className="muted">{t('Кеңес: алгоритм атауын «Как…» сөзінен бастаңыз.', 'Совет: начните название алгоритма со слова «Как…».')}</p>}
        {algo ? (
          <>
            {area('problem', t('Қандай мәселені шешеді', 'Какую проблему решает'))}
            {whenF}
            {area('goal', t('Мақсаты', 'Цель'))}
            <div className="flex flex-col gap-2">
              <span className="text-sm text-mute">{t('Қадамдық әрекеттер', 'Пошаговые действия')}</span>
              {f.steps.map((s, i) => (
                <div key={i} className="flex items-start gap-2"><span className="pt-2 text-sm font-semibold">{i + 1}.</span>
                  <textarea id={'m-step-' + i} aria-label={`${t('Қадам', 'Шаг')} ${i + 1}`} className="input grow-area min-w-0 flex-1" rows={1} value={s} onChange={(e) => set({ steps: f.steps.map((v, n) => (n === i ? e.target.value : v)) })} />
                  <button type="button" className="icon-btn" aria-label={`${t('Қадамды өшіру', 'Удалить шаг')} ${i + 1}`} onClick={() => set({ steps: f.steps.filter((_, n) => n !== i) })}><X size={15} /></button></div>
              ))}
              <button type="button" className="btn self-start" onClick={() => set({ steps: [...f.steps, ''] })}><Plus size={15} />{t('Қадам қосу', 'Добавить шаг')}</button>
            </div>
            {noF}
            {area('result', t('Күтілетін нәтиже', 'Ожидаемый результат'))}
            {area('conclusion', t('Қорытынды', 'Итоговый вывод'))}
            {area('text', t('Қосымша толық мәтін', 'Дополнительный полный текст'), 3)}
          </>
        ) : (
          <>
            {area('text', t('Толық мәтін', 'Полный текст'), 4)}
            {whenF}
            {area('actions', t('Нақты әрекеттер', 'Конкретные действия'))}
            {noF}
          </>
        )}
        {area('description', t('Қысқаша сипаттама', 'Краткое описание'))}
        <label className="lbl">{t('Негізгі категория', 'Основная категория')}<select id="m-category" className="input" value={f.category} onChange={(e) => set({ category: e.target.value })}><option value="">—</option>{SPHERES.map((x) => <option key={x[0]} value={x[0]}>{t(x[1], x[2])}</option>)}</select></label>
        <fieldset className="flex flex-col gap-1"><legend className="text-sm text-mute">{t('Өмір салалары (бірнешеуін таңдауға болады)', 'Сферы жизни (можно несколько)')}</legend>
          <div className="flex flex-wrap gap-1.5">{SPHERES.map((x) => { const on = f.spheres.includes(x[0]); return <button type="button" key={x[0]} data-sphere={x[0]} aria-pressed={on} className={`btn !min-h-[32px] !font-medium ${on ? '!bg-accent-soft !text-accent ring-1 ring-accent' : ''}`} onClick={() => set({ spheres: on ? f.spheres.filter((s) => s !== x[0]) : [...f.spheres, x[0]] })}>{t(x[1], x[2])}</button>; })}</div>
        </fieldset>
        <label className="lbl">{t('Доска контроля бөлімі', 'Раздел доски контроля')}<select id="m-zone" className="input" value={f.zone} onChange={(e) => set({ zone: e.target.value })}><option value="">{t('Тақтада жоқ', 'Не на доске')}</option>{zoneList.map((z) => <option key={z[0]} value={z[0]}>{t(z[1], z[2])}</option>)}</select></label>
        <label className="lbl">{t('Кілт сөздер мен тегтер (үтірмен)', 'Ключевые слова и теги (через запятую)')}<input id="m-tags" className="input" value={f.tagText} onChange={(e) => set({ tagText: e.target.value })} /></label>
        <div className="flex flex-wrap gap-2">
          <label className="lbl">{t('Күйі', 'Статус')}<select id="m-status" className="input" value={f.status} onChange={(e) => set({ status: e.target.value })}>{STATUSES.map((x) => <option key={x[0]} value={x[0]}>{t(x[1], x[2])}</option>)}</select></label>
          <label className="lbl">{t('Жасалған күні', 'Дата создания')}<input id="m-date" type="date" className="input" value={f.createdAt} onChange={(e) => set({ createdAt: e.target.value })} /></label>
        </div>
        {err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}
        <div className="flex flex-wrap gap-2"><button className="btn primary">{t('Сақтау', 'Сохранить')}</button><button type="button" className="btn" onClick={() => { forget(); go(id ? `${BASE}/${id}` : BASE); }}>{t('Бас тарту', 'Отмена')}</button></div>
      </form>
    </Card>
  );
}

function Versions({ id, current, t }: { id: string; current: Material; t: T }) {
  const list = store.useList('mver').filter((v) => v.materialId === id).sort((a, b) => b.at.localeCompare(a.at));
  const [a, setA] = useState(''), [b, setB] = useState('now');
  const parse = (v: string): Material => { try { return { ...DEFAULTS.material, ...JSON.parse(v) }; } catch { return DEFAULTS.material; } };
  const stamp = (at: string) => new Date(at).toLocaleString('ru-RU');
  const pick = list.find((v) => v.id === a) ?? list[0];
  if (!pick) return null;
  const left = parse(pick.json);
  const other = list.find((v) => v.id === b);
  const right = other ? parse(other.json) : current;
  const diff = FIELDS.filter(([k]) => show(k, left, t) !== show(k, right, t));
  const options = list.map((v) => <option key={v.id} value={v.id}>{stamp(v.at)}</option>);
  return (
    <Card title={`${t('Өзгерістер тарихы', 'История изменений')} (${list.length})`}>
      <div className="flex flex-wrap gap-2">
        <label className="lbl">{t('Ескі нұсқа (өзгерген уақыты)', 'Старая версия (дата изменения)')}<select id="v-a" className="input" value={pick.id} onChange={(e) => setA(e.target.value)}>{options}</select></label>
        <label className="lbl">{t('Салыстыру', 'Сравнить с')}<select id="v-b" className="input" value={other ? b : 'now'} onChange={(e) => setB(e.target.value)}><option value="now">{t('Қазіргі нұсқа', 'Текущая версия')}</option>{options}</select></label>
      </div>
      {!diff.length && <Empty>{t('Айырмашылық жоқ.', 'Различий нет.')}</Empty>}
      {diff.map(([k, kk, ru]) => (
        <div key={k} className="flex flex-col gap-1" data-diff={k}>
          <b className="text-sm">{t(kk, ru)}</b>
          <div className="grid gap-1 sm:grid-cols-2">
            <p className="whitespace-pre-wrap break-words rounded-lg bg-soft p-2 text-sm text-mute">{show(k, left, t) || '—'}</p>
            <p className="whitespace-pre-wrap break-words rounded-lg bg-ok-soft p-2 text-sm">{show(k, right, t) || '—'}</p>
          </div>
        </div>
      ))}
      <DeleteButton label={t('Ескі нұсқаны қалпына келтіру', 'Восстановить старую версию')} confirm={t('Растау: қалпына келтіру', 'Подтвердить')} onDelete={() => { change(id, left); setA(''); }} />
    </Card>
  );
}

function Links({ doc, all, t, go }: { doc: Doc; all: Doc[]; t: T; go: Go }) {
  const [q, setQ] = useState('');
  const linked = all.filter((d) => d.id !== doc.id && (doc.links.includes(d.id) || d.links.includes(doc.id)));
  const options = q.trim() ? search(q, all.filter((d) => d.id !== doc.id && !linked.includes(d))).slice(0, 6).map((x) => x.doc) : [];
  const unlink = (other: Doc) => {
    store.patch('material', doc.id, { links: doc.links.filter((x) => x !== other.id) });
    if (!other.external && other.links.includes(doc.id)) store.patch('material', other.id, { links: other.links.filter((x) => x !== doc.id) });
  };
  return (
    <Card title={`${t('Байланысты материалдар', 'Связанные материалы')} (${linked.length})`}>
      {linked.map((d) => (
        <div key={d.id} className="row justify-between bg-soft" data-link={d.title}>
          <button className="min-w-0 flex-1 break-words text-left text-sm font-semibold" onClick={() => go(`${BASE}/${d.id}`)}>{d.title} <span className="font-normal text-mute">· {typeName(d.type, t)}</span></button>
          <button className="icon-btn" aria-label={t('Байланысты үзу', 'Убрать связь')} onClick={() => unlink(d)}><X size={15} /></button>
        </div>
      ))}
      <label className="lbl"><span className="flex items-center gap-1"><Link2 size={14} />{t('Байланыстыру: атауын іздеңіз', 'Связать: найдите по названию')}</span><input id="l-search" className="input" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {options.map((d) => <button key={d.id} className="row justify-between bg-soft" data-option={d.title} onClick={() => { store.patch('material', doc.id, { links: [...doc.links, d.id] }); setQ(''); }}><span className="min-w-0 break-words text-sm">{d.title}</span><Plus size={15} className="shrink-0" /></button>)}
    </Card>
  );
}

function View({ id, t, go }: { id: string; t: T; go: Go }) {
  const { all } = useDocs();
  const doc = all.find((d) => d.id === id);
  if (!doc) return <Empty>{t('Материал табылмады. Себетте болуы мүмкін.', 'Материал не найден. Возможно, он в корзине.')}</Empty>;
  const body = FIELDS.filter(([k]) => !['title', 'type', 'category', 'spheres', 'status', 'createdAt', 'tags'].includes(k) && show(k, doc, t).trim());
  return (
    <>
      <article className="card" data-view>
        <span className="text-xs font-semibold text-accent">{typeName(doc.type, t)} · {statusName(doc.status, t)}{doc.external && ' · Kaizen'}</span>
        <h2 className="break-words text-xl font-bold">{doc.title}</h2>
        <p className="muted">{[sphereName(doc.category, t), ...doc.spheres.filter((s) => s !== doc.category).map((s) => sphereName(s, t))].filter(Boolean).join(' · ')}{isDate(doc.createdAt) && ` · ${shortDate(doc.createdAt)}`}</p>
        {body.map(([k, kk, ru]) => <div key={k}><h3 className="text-sm font-semibold text-mute">{t(kk, ru)}</h3><p className="whitespace-pre-wrap break-words">{show(k, doc, t)}</p></div>)}
        {doc.tags.length > 0 && <div className="flex flex-wrap gap-1">{doc.tags.map((x) => <span key={x} className="rounded-full bg-soft px-2 py-0.5 text-xs">#{x}</span>)}</div>}
      </article>
      {doc.external ? (
        <button className="btn self-start" onClick={() => go('kaizen/library')}>{t('Kaizen кітапханасында өзгерту', 'Изменить в библиотеке Kaizen')}</button>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <button className="btn primary" onClick={() => go(`${BASE}/${id}/edit`)}><Pencil size={15} />{t('Өңдеу', 'Изменить')}</button>
            <button className="btn" aria-pressed={doc.favorite} onClick={() => store.patch('material', id, { favorite: !doc.favorite })}><Star size={15} fill={doc.favorite ? 'currentColor' : 'none'} />{doc.favorite ? t('Таңдаулыдан алу', 'Убрать из избранного') : t('Таңдаулыға', 'В избранное')}</button>
            {doc.status === 'archived'
              ? <button className="btn" onClick={() => change(id, { status: 'active' })}><RotateCcw size={15} />{t('Архивтен қайтару', 'Восстановить из архива')}</button>
              : <button className="btn" onClick={() => change(id, { status: 'archived' })}><Archive size={15} />{t('Архивке', 'В архив')}</button>}
            <DeleteButton label={t('Жою', 'Удалить')} confirm={t('Растау: себетке', 'Подтвердить: в корзину')} onDelete={() => { store.remove(id); go(BASE); }} />
          </div>
          <Links doc={doc} all={all} t={t} go={go} />
          <Versions id={id} current={doc} t={t} />
        </>
      )}
    </>
  );
}

export default function Constitution({ arg, sub, go }: { arg?: string; sub?: string; go: Go }) {
  const { lang, setLang, t } = useLang();
  store.useVersion();
  const trash = store.allRecords().filter((r) => r.kind === 'material' && r.deleted && r.data);
  return (
    <>
      <Head title="Доска контроля" sub={t('Жеке Конституция: өз тәжірибеңізден шыққан дайын шешімдер', 'Личная Конституция: готовые решения из вашего опыта')}>
        <div className="flex gap-2">
          {arg && <button className="btn" onClick={() => go(sub === 'edit' ? `${BASE}/${arg}` : BASE)}><ArrowLeft size={15} />{t('Артқа', 'Назад')}</button>}
          <Tabs value={lang} onChange={setLang} items={[['kk', 'Қаз'], ['ru', 'Рус']]} />
        </div>
      </Head>
      {!arg ? <Home t={t} go={go} />
        : arg === 'ask' ? <Ask t={t} go={go} />
        : arg === 'new' ? <Editor preset={sub} t={t} go={go} />
        : sub === 'edit' && store.get(arg) ? <Editor key={arg} id={arg} t={t} go={go} />
        : <View key={arg} id={arg} t={t} go={go} />}
      {!arg && trash.length > 0 && (
        <Card title={`${t('Себет', 'Корзина')} (${trash.length})`}>
          {trash.map((r) => <div key={r.id} className="row justify-between bg-soft" data-mtrash><span className="min-w-0 truncate">{(r.data as Material).title}</span><button className="btn shrink-0" onClick={() => store.restore(r.id)}><RotateCcw size={14} />{t('Қалпына келтіру', 'Восстановить')}</button></div>)}
        </Card>
      )}
    </>
  );
}
