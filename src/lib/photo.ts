export const SAFE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
// фото кішірейтіліп сақталады: қосымша баяуламайды, көшірме файлы да шағын болады
export async function shrink(f: File, side = 900, quality = 0.72): Promise<string> {
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL('image/jpeg', quality); if (!SAFE.test(out)) throw new Error('image'); return out;
  } finally { URL.revokeObjectURL(url); }
}
