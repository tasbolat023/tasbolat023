import { useEffect, useState } from 'react';
import { updateReady } from '../lib/update';

// жаңа нұсқа жүктеліп болғанда шығады; басқанда ғана ауысады (жазып отырғанда бет өзі жаңармайды)
export default function UpdateBar() {
  const [on, set] = useState(updateReady);
  useEffect(() => { const f = () => set(true); window.addEventListener('tos:update', f); return () => window.removeEventListener('tos:update', f); }, []);
  if (!on) return null;
  return <div role="status" data-update className="flex items-center justify-between gap-2 rounded-xl bg-accent-soft p-3 text-sm font-semibold"><span>Жаңа нұсқа дайын</span><button className="btn primary shrink-0" onClick={() => location.reload()}>Жаңарту</button></div>;
}
