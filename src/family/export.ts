// Шежірені сурет (PNG) не PDF қылып беру. Сыртқы кітапханасыз, дерек ешқайда жіберілмейді
import { H, W, type Layout } from './layout';
import { lifeSpan, nameOf, type Graph } from './model';

async function paint(g: Graph, l: Layout, title: string, faces: Map<string, string>): Promise<HTMLCanvasElement> {
  const pad = 50, top = 90, w = l.x1 - l.x0 + pad * 2, h = l.y1 - l.y0 + pad * 2 + top, k = Math.min(2, 7000 / Math.max(w, h), Math.sqrt(14e6 / (w * h))), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d')!, font = (s: number, b = 400) => `${b} ${s}px -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif`;
  x.scale(k, k); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#1f2a3a'; x.font = font(28, 700); x.fillText(title, pad, 58); x.translate(pad - l.x0, pad + top - l.y0);
  x.strokeStyle = '#98a3b3'; x.lineWidth = 2; for (const e of l.edges) { x.setLineDash(e.soft ? [5, 5] : []); x.stroke(new Path2D(e.d)); } x.setLineDash([]);
  const cut = (t: string, max: number) => { if (x.measureText(t).width <= max) return t; while (t.length > 1 && x.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; };
  for (const n of l.nodes) {
    const p = g.byId.get(n.id)!, a = n.x - W / 2, b = n.y - H / 2, src = faces.get(n.id); let left = a + 12;
    x.beginPath(); x.roundRect(a, b, W, H, 12); x.fillStyle = '#fff'; x.fill(); x.strokeStyle = p.sex === 'f' ? '#d977a8' : p.sex === 'm' ? '#5b8def' : '#b9c1cd'; x.stroke();
    if (src) { const img = new Image(); img.src = src; try { await img.decode(); const s = Math.min(img.naturalWidth, img.naturalHeight); x.save(); x.beginPath(); x.arc(a + 30, n.y, 21, 0, 7); x.clip(); x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, a + 9, n.y - 21, 42, 42); x.restore(); left = a + 60; } catch { /* фотосыз салынады */ } }
    const max = a + W - 10 - left, span = lifeSpan(p); x.fillStyle = '#1f2a3a'; x.font = font(14, 700); x.fillText(cut(nameOf(g, n.id), max), left, n.y - (span ? 9 : 2)); x.fillStyle = '#5f6b7e'; x.font = font(12); if (g.rel.get(n.id)!.label !== nameOf(g, n.id)) x.fillText(cut(g.rel.get(n.id)!.label, max), left, n.y + (span ? 8 : 16)); if (span) x.fillText(cut(span, max), left, n.y + 24);
  }
  return c;
}
// бір беттік PDF: ішінде JPEG сурет
export function pdfOf(jpeg: Uint8Array, w: number, h: number): Blob {
  const k = 1190 / Math.max(w, h), pw = Math.round(w * k), ph = Math.round(h * k), enc = new TextEncoder(), parts: Uint8Array[] = [], at: number[] = []; let size = 0;
  const put = (b: string | Uint8Array) => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); size += u.length; }, obj = (n: number, body: string) => { at[n] = size; put(`${n} 0 obj\n${body}\nendobj\n`); }, draw = `q ${pw} 0 0 ${ph} 0 0 cm /I Do Q`;
  put('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>'); obj(3, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pw} ${ph}]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>`); obj(4, `<</Length ${draw.length}>>stream\n${draw}\nendstream`);
  at[5] = size; put(`5 0 obj\n<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>stream\n`); put(jpeg); put('\nendstream\nendobj\n');
  const xref = size; put(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((n) => String(at[n]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}
const blobOf = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('canvas'))), type, q));
// iPhone-да «Бөлісу» терезесі, басқа жерде жүктеу
export async function give(name: string, blob: Blob): Promise<string> {
  const file = new File([blob], name, { type: blob.type });
  if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file] }); return 'Файл берілді.'; } catch (e: any) { if (e?.name === 'AbortError') return 'Терезе жабылды, файл сақталмады.'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); return 'Файл жүктелді.';
}
export async function exportTree(kind: 'png' | 'pdf', g: Graph, l: Layout, title: string, faces: Map<string, string>) {
  const c = await paint(g, l, title, faces); if (kind === 'png') return give('shezhire.png', await blobOf(c, 'image/png'));
  const j = await blobOf(c, 'image/jpeg', 0.9); return give('shezhire.pdf', pdfOf(new Uint8Array(await j.arrayBuffer()), c.width, c.height));
}
