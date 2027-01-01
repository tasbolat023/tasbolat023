import React, { useEffect, useState, useSyncExternalStore } from 'react';
import * as sync from '../lib/sync';
import * as store from '../lib/store';
import { clashes } from '../lib/versions';

export default function SyncChip({ go }: { go: (p: string) => void }) {
  store.useVersion();
  const s = useSyncExternalStore(sync.subscribeSync, sync.syncState);
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => { const f = () => setOnline(navigator.onLine); addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f); }; }, []);
  if (!s.configured) return null;
  const waiting = sync.pendingCount();
  const [text, color] = !online ? ['Интернет жоқ', 'var(--warn)'] : !s.email ? ['Кірмегенсіз', 'var(--warn)'] : s.error || s.blockedOwner ? ['Синхрондау қатесі', 'var(--bad)'] : s.busy || waiting ? ['Синхрондалуда…', 'var(--accent)'] : ['Синхрондалды', 'var(--ok)'];
  const clash = clashes();
  return (<>
    {clash > 0 && <button data-clash className="row justify-between gap-3 bg-soft text-left text-sm" onClick={() => go('settings')}><span>Бір жазба екі құрылғыда әртүрлі өзгерген. Бұрынғысы сақталды.</span><span className="shrink-0 font-semibold text-accent">Қарау →</span></button>}
    <button data-sync className="flex items-center gap-1.5 self-end text-xs font-semibold text-mute" onClick={() => go('settings')}>
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />{text}{waiting && !s.busy ? ` · кезекте ${waiting}` : ''}
    </button>
  </>);
}
