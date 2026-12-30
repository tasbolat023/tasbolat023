// Әдетті зерттеудің есептері: тек пайдаланушы жазған деректерден, ештеңе ойдан қосылмайды
import type { HStudy, HObs, HExp, HMark } from '../lib/types';

export const STAGES = ['Бақылау', 'Сыйақыны анықтау', 'Сигналды анықтау', 'Жаңа жоспар', 'Нәтижені бақылау'];
export const MOODS = ['Шаршау', 'Зерігу', 'Стресс', 'Мазасыздық', 'Қуаныш', 'Мұң', 'Тыныштық'];
export const HUNGER = ['Қатты аш', 'Сәл аш', 'Аш емес', 'Тоқ', 'Артық жедім'];
export const SIGNALS = [['time', 'Уақыт'], ['place', 'Орын'], ['mood', 'Көңіл күй'], ['people', 'Адамдар'], ['before', 'Алдыңғы әрекет']] as const;
export const FILTERS: [string, string][] = [['all', 'Барлығы'], ['active', 'Белсенді'], ['observe', 'Бақылауда'], ['experiment', 'Экспериментте'], ['change', 'Өзгертуде'], ['done', 'Аяқталған']];

export const passes = (s: HStudy, f: string) => f === 'all' || (f === 'done' ? s.status === 'done' : s.status !== 'done' && (f === 'active' || (f === 'observe' ? s.stage === 1 : f === 'experiment' ? s.stage === 2 : s.stage >= 4)));
export const bucket = (at: string) => { const h = Number(at.slice(11, 13)); return at.length < 13 ? '' : h >= 6 && h < 12 ? 'Таң (06–12)' : h >= 12 && h < 17 ? 'Күндіз (12–17)' : h >= 17 && h < 22 ? 'Кеш (17–22)' : 'Түн (22–06)'; };

// бірдей жазылған мәндер (бас/кіші әріп ескерілмейді) саналады
export function top(values: string[], n = 3): [string, number][] {
  const m = new Map<string, [string, number]>();
  for (const v of values.map((x) => x.trim().replace(/\s+/g, ' ').replace(/[.,!;]+$/, '')).filter(Boolean)) { const k = v.toLowerCase(); m.set(k, [m.get(k)?.[0] ?? v, (m.get(k)?.[1] ?? 0) + 1]); }
  return [...m.values()].sort((a, b) => b[1] - a[1]).slice(0, n);
}
export const signalValues = (obs: HObs[], k: string) => obs.map((o) => (k === 'time' ? bucket(o.at) : o.fields[k] ?? ''));

// қай кезеңде дерек бар
export function done(s: HStudy, obs: HObs[], exps: HExp[], marks: HMark[]) {
  return [obs.length > 0, exps.some((e) => (e.fields.result || e.fields.words || e.fields.still || '').trim()), !!s.fields.signal?.trim() || Object.entries(s.fields).some(([k, v]) => k.startsWith('h:') && v === 'yes'), !!s.fields.action?.trim(), marks.length > 0];
}
export const progress = (s: HStudy, flags: boolean[]) => (s.status === 'done' ? 100 : flags.filter(Boolean).length * 20);

// бір эксперименттен қорытынды жасалмайды
export function needs(exps: HExp[]) {
  return top(exps.map((e) => e.fields.need ?? ''), 20).map(([need]) => {
    const l = exps.filter((e) => (e.fields.need ?? '').trim().toLowerCase() === need.toLowerCase() && (e.fields.still === 'yes' || e.fields.still === 'no'));
    const gone = l.filter((e) => e.fields.still === 'no').length;
    return { need, total: l.length, gone, verdict: l.length < 2 ? 'дерек аз' : gone * 3 >= l.length * 2 ? 'болжам күшейіп тұр' : 'әзірге расталмады' };
  });
}
export const planText = (f: Record<string, string>) => `Сигнал: ${f.signal?.trim() || '…'} → Әрекет: ${f.action?.trim() || '…'} → Сыйақы: ${f.reward?.trim() || '…'}`;
// «сигнал болмады» күндері пайызға кірмейді
export const results = (marks: HMark[]) => {
  const used = marks.filter((m) => m.fields.outcome === 'new').length, back = marks.filter((m) => m.fields.outcome === 'old').length;
  return { used, back, pct: used + back ? Math.round((used / (used + back)) * 100) : null };
};
// кезең батырмаға емес, жиналған дерекке де қарап анықталады
export const stageOf = (s: HStudy, flags: boolean[]) => Math.max(s.stage, flags.lastIndexOf(true) + 1, 1);

// Алгоритмді жаңарту: қолмен өзгертілген өрістер сақталады (snap: соңғы рет біз жазған мәндер)
export function mergeAlg(current: Record<string, string>, snap: Record<string, string>, next: Record<string, string>) {
  const fields: Record<string, string> = { ...current }, kept: string[] = [];
  for (const [k, v] of Object.entries(next)) {
    const cur = current[k] ?? '';
    if (!cur.trim() || cur === v || cur === snap[k]) fields[k] = v; else kept.push(k);
  }
  return { fields, kept };
}
