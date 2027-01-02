import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import Lock from './components/Lock';
import Crash from './components/Crash';
import { initStore } from './lib/store';
import { watchUpdates } from './lib/update';
import { startSync } from './lib/sync';
import { parseBackup, snapJSON } from './lib/backup';
import { startBackups } from './lib/protect';
import { movePairs } from './self/pairmodel';
import { renameZero } from './lib/sweet';
import { todayKZ } from './lib/dates';
import * as store from './lib/store';
import './index.css';

const VERSION = '25.4';
// Жаңа нұсқа алғаш ашылғанда, ештеңе өзгертпей тұрып толық көшірме жасалады
async function beforeUpdate() {
  try {
    if (localStorage.getItem('tos:ver') === VERSION) return;
    const count = store.allRecords().filter((r) => !r.deleted).length;
    if (count) await store.saveSnapshot({ name: `${todayKZ()} жаңарту алдында`, json: snapJSON(), count }, true);
    localStorage.setItem('tos:ver', VERSION);
  } catch {}
}
const root = createRoot(document.getElementById('root')!);
initStore().then(
  async () => {
    await beforeUpdate();
    // Жеке нұсқаға салынған бастапқы тізім: бар немесе өшірілген жазбаларға тиіспейді
    try { const seed = document.getElementById('seed'); if (seed) store.writeRaw(parseBackup(seed.textContent!).filter((r) => !store.rawRecord(r.id)).map((r) => ({ ...r, dirty: true }))); } catch {}
    try { renameZero(); } catch {}
    try { movePairs(); } catch {}
    startSync(); root.render(<Lock><Crash><App /></Crash></Lock>); startBackups(); },
  () => root.render(<p style={{ padding: 24 }}>Дерекқор ашылмады. Жеке (private) режимнен шығып, бетті жаңартыңыз.</p>),
);
if ('serviceWorker' in navigator && import.meta.env.PROD) watchUpdates();
