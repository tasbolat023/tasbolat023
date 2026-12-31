let ready = false;
export const updateReady = () => ready;
// Жаңа service worker іске қосылса, келесі жүктеуде жаңа нұсқа ашылады
export function watchUpdates() {
  const sw = navigator.serviceWorker, had = !!sw.controller;
  sw.addEventListener('controllerchange', () => { if (!had) return; ready = true; window.dispatchEvent(new Event('tos:update')); });
  window.addEventListener('load', () => {
    sw.register('./sw.js').then((reg) => {
      const check = () => { if (document.visibilityState === 'visible' && navigator.onLine) reg?.update?.().catch(() => {}); };
      document.addEventListener('visibilitychange', check);
      setInterval(check, 30 * 60000);
    }).catch(() => {});
  });
}
