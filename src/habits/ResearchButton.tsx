import React from 'react';
import { Search } from 'lucide-react';
import * as store from '../lib/store';
import { DEFAULTS } from '../lib/types';
import { todayKZ } from '../lib/dates';

// Проблема не оптимизация жазбасынан зерттеу бастау; бұрын басталса, соны ашады
export function ResearchButton({ source, title, behavior }: { source: string; title: string; behavior: string }) {
  const found = store.useList('hstudy').find((s) => s.fields.source === source);
  return (
    <button type="button" className="btn self-start" onClick={() => {
      let id = found?.id;
      if (!id) { id = store.newId('hstudy'); store.put('hstudy', id, { ...DEFAULTS.hstudy, date: todayKZ(), title: title.trim() || 'Жаңа зерттеу', fields: { behavior, source } }); }
      location.hash = '/habits/research/' + id;
    }}><Search size={16} />{found ? 'Зерттеуді ашу' : 'Әдет ретінде зерттеу'}</button>
  );
}
