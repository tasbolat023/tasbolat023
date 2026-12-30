// Фиксация дня: ескі «Жалпы заметки» жазбалары батырмасыз, өзі көрінеді.
// Ештеңе көшірілмейді: пайдаланушы өзгерткенде ғана мәтін рефлексия жазбасына сақталады (fields.fix, бос болса да).
import { useMemo } from 'react';
import * as store from '../lib/store';
import { ENTRY_FIELDS, OLD_ENTRY_FIELDS, type Entry } from '../lib/types';

const textOf = (e: Entry) => [e.text, ...[...ENTRY_FIELDS, ...OLD_ENTRY_FIELDS].filter(([k]) => e.fields[k]?.trim()).map(([k, label]) => `${label} ${e.fields[k]}`)].map((x) => x?.trim()).filter(Boolean).join('\n');

export function useFixes() {
  const entries = store.useList('entry'), reflects = store.useList('reflect');
  return useMemo(() => {
    const out = new Map<string, string>();
    for (const e of [...entries].sort((a, b) => a.id.localeCompare(b.id))) {
      const text = textOf(e);
      if (text) out.set(e.date, out.has(e.date) ? `${out.get(e.date)}\n${text}` : text);
    }
    for (const r of reflects) if (r.fields.fix !== undefined) out.set(r.date, r.fields.fix);
    return out;
  }, [entries, reflects]);
}
