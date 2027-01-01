const v = (n) => `var(--${n})`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: { colors: { card: v('card'), line: v('line'), soft: v('soft'), mute: v('mute'), accent: v('accent'), 'accent-soft': v('accent-soft'), ok: v('ok'), 'ok-soft': v('ok-soft'), bad: v('bad'), warn: v('warn') } } },
};
