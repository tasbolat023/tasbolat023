// Бөлім бойынша CSV және Markdown экспорты
import * as store from './store';
import { ALG_FIELDS, ENTRY_FIELDS, OLD_ENTRY_FIELDS, STAGES, STATUS, type DataMap, type Kind } from './types';
import { DEFAULT_SECTIONS } from './strategy';
import { csv } from './export';
import { KQ } from '../kaizen/model';
import { TYPES, SPHERES, STATUSES } from './constitution';

const list = <K extends Kind>(k: K) => store.allRecords().filter((r) => r.kind === k && !r.deleted).map((r) => ({ ...(r.data as DataMap[K]), id: r.id }));
export const SECTIONS = { notes: 'Заметки', kaizen: 'Kaizen', algorithms: 'Алгоритмдер', goals: 'Мақсаттар', habits: 'Қайталанатын әрекеттер', strategy: 'Стратегия', constitution: 'Жеке Конституция' } as const;
export type SectionKey = keyof typeof SECTIONS;

function table(key: SectionKey): { head: string[]; rows: unknown[][] } {
  if (key === 'notes') {
    const f = [...ENTRY_FIELDS, ...OLD_ENTRY_FIELDS];
    return { head: ['Күні', 'Түрі', 'Мәтін', ...f.map((x) => x[1])], rows: list('entry').sort((a, b) => a.date.localeCompare(b.date)).map((e) => [e.date, e.type, e.text, ...f.map(([k]) => e.fields[k])]) };
  }
  if (key === 'kaizen') {
    const f: [string, string, boolean?][] = [...KQ, ['summary', 'Қорытынды'], ['next', 'Келесі әрекеттер'], ...STAGES.flatMap((s) => s.fields)];
    return { head: ['Күні', 'Күйі', 'Минут', ...f.map((x) => x[1])], rows: list('session').sort((a, b) => a.date.localeCompare(b.date)).map((s) => [s.date, STATUS[s.status], s.minutes, ...f.map(([k]) => s.fields[k])]) };
  }
  if (key === 'algorithms') return { head: ['Атауы', 'Санаты', 'Күні', ...ALG_FIELDS.map((x) => x[1])], rows: list('algorithm').map((a) => [a.title, a.category, a.date, ...ALG_FIELDS.map(([k]) => a.fields[k])]) };
  if (key === 'goals') return { head: ['Деңгей', 'Атауы', 'Жыл', 'Тоқсан', 'Ай', 'Күйі', 'Мерзімі', 'Сипаттама', 'Неге маңызды', 'Нәтиже'], rows: list('goal').map((g) => [g.level, g.title, g.year, g.level === 'quarter' ? g.quarter : '', g.level === 'month' ? g.month : '', STATUS[g.status], g.deadline, g.description, g.why, g.result]) };
  if (key === 'constitution') return { head: ['Атауы', 'Түрі', 'Салалары', 'Күйі', 'Күні', 'Сипаттама', 'Мәселе', 'Қашан', 'Мақсаты', 'Мәтін', 'Қадамдар', 'Әрекеттер', 'Болмайды', 'Нәтиже', 'Қорытынды', 'Тегтер'], rows: list('material').map((m) => [m.title, TYPES.find((x) => x[0] === m.type)?.[1] ?? m.type,
    [...new Set([m.category, ...m.spheres])].map((id) => SPHERES.find((x) => x[0] === id)?.[1]).filter(Boolean).join(', '), STATUSES.find((x) => x[0] === m.status)?.[1] ?? m.status, m.createdAt, m.description, m.problem, m.when, m.goal, m.text, m.steps.map((s, i) => `${i + 1}. ${s}`).join('\n'), m.actions, m.forbidden, m.result, m.conclusion, m.tags.join(', ')]) };
  if (key === 'habits') { const h = new Map(list('habit').map((x) => [x.id, x.title])); return { head: ['Әрекет', 'Орындалған күн'], rows: list('check').filter((c) => h.has(c.habitId)).sort((a, b) => a.date.localeCompare(b.date)).map((c) => [h.get(c.habitId), c.date]) }; }
  const saved = new Map(list('strategy').map((s) => [s.id.slice(9), s]));
  return { head: ['Бөлім', 'Тармақ', 'Мәтін'], rows: DEFAULT_SECTIONS.flatMap((d) => (saved.get(d.id)?.items ?? []).filter((i) => i.text).map((i) => [saved.get(d.id)!.title || d.title, i.label, i.text])) };
}
export const sectionCSV = (key: SectionKey) => { const t = table(key); return csv([t.head, ...t.rows]); };
export function sectionMarkdown(key: SectionKey) {
  const t = table(key);
  const body = t.rows.map((r) => `## ${r[0]}${key === 'algorithms' || key === 'kaizen' || key === 'constitution' ? '' : ' · ' + r[1]}\n` + r.map((v, i) => (v !== '' && v != null ? `- **${t.head[i]}:** ${String(v).replace(/\n/g, '\n  ')}` : '')).filter(Boolean).join('\n'));
  return `# ${SECTIONS[key]}\n\n${body.join('\n\n') || 'Дерек жоқ.'}\n`;
}
