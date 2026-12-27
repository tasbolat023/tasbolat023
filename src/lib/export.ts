import { todayKZ } from './dates';

// Claude ішіндегі сынақ нұсқасында файл "downloads" арқылы сақталады
export async function saveFile(name: string, data: string, type = 'text/plain'): Promise<string> {
  const claude = (window as any).claude;
  if (claude) {
    try {
      const d = await claude.use('downloads');
      if (!d) return 'Бұл жерде файл сақталмайды.';
      await d.save({ filename: name, data });
      return 'Файл сақталды.';
    } catch { return 'Файл сақталмады.'; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: type + ';charset=utf-8' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return 'Файл жүктелуге берілді.';
}
// Excel формула ретінде орындамауы үшін =,+,-,@ алдына апостроф қойылады
const cell = (v: unknown) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
export const csv = (rows: unknown[][]) => '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
export const fileName = (section: string, ext: string) => `tasbolat-${section}-${todayKZ()}.${ext}`;
