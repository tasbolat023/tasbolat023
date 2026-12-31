// Эйзенхауэр матрицасы: реті осы тізімнің реті. Пайдаланушы өзі белгілейді.
export const PRIORITY: [string, string, string][] = [
  ['do', 'Шұғыл және маңызды', 'Бірден істеу'], ['plan', 'Маңызды, шұғыл емес', 'Жоспарлау'],
  ['delegate', 'Шұғыл, маңызды емес', 'Біреуге тапсыру'], ['drop', 'Шұғыл да, маңызды да емес', 'Алып тастау'],
];
export const rank = (v?: string) => { const i = PRIORITY.findIndex((x) => x[0] === v); return i < 0 ? PRIORITY.length : i; };
const TONE: Record<string, string> = { do: 'bg-bad text-white', plan: 'bg-accent text-white', delegate: 'bg-soft', drop: 'bg-soft text-mute' };
const name = (v: string) => (v === 'do' ? '❗ ' : '') + PRIORITY[rank(v)][1];

export const PriorityBadge = ({ value }: { value?: string }) => (rank(value) < PRIORITY.length
  ? <span className={`self-start rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[value!]}`}>{name(value!)}</span> : null);

export const PriorityPick = ({ value = '', onChange }: { value?: string; onChange: (v: string) => void }) => (
  <>
    <h3 className="font-semibold">Маңыздылығы</h3>
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Маңыздылығы">
      {PRIORITY.map(([v, l, act]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(value === v ? '' : v)}
          className={`flex min-h-[64px] flex-col justify-center rounded-xl border p-2 text-left text-sm ${value === v ? `${TONE[v]} border-transparent ring-2 ring-accent` : 'border-line bg-soft'}`}>
          <b>{name(v)}</b><span className="text-xs opacity-80">{act}</span>
        </button>
      ))}
    </div>
  </>
);

export const PrioritySelect = ({ value = '', label, onChange }: { value?: string; label: string; onChange: (v: string) => void }) => (
  <select aria-label={'Маңыздылығы: ' + label} className={`min-h-[32px] max-w-full self-start rounded-full border border-line px-2 py-1 text-xs font-semibold ${value ? TONE[value] : 'bg-soft text-mute'}`} value={value} onChange={(e) => onChange(e.target.value)}>
    <option value="">Маңыздылығы…</option>{PRIORITY.map(([v]) => <option key={v} value={v}>{name(v)}</option>)}
  </select>
);
