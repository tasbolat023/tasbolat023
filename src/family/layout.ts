// Ағаштың орналасуы: таза есеп, экранға тәуелсіз
import { ME, isAncestor, type Graph } from './model';
export const W = 172, H = 66;
export interface N { id: string; x: number; y: number; hidden: number; can: boolean }
export interface E { d: string; soft?: boolean }
export interface Layout { nodes: N[]; edges: E[]; x0: number; y0: number; x1: number; y1: number }
const box = (nodes: N[], edges: E[]): Layout => ({ nodes, edges, x0: Math.min(...nodes.map((n) => n.x - W / 2)), x1: Math.max(...nodes.map((n) => n.x + W / 2)), y0: Math.min(...nodes.map((n) => n.y - H / 2)), y1: Math.max(...nodes.map((n) => n.y + H / 2)) });

// Алғаш ашқанда алыс туыстардың балалары жиналып тұрады: көрінетіні — тік желі, ата-әженің бауырлары, өз отбасым
export const folded = (g: Graph) => new Set(g.list.filter((p) => /^[fm]+s/.test(g.rel.get(p.id)!.steps) && g.kids(p.id).length > 0).map((p) => p.id));
// іздеген адам көрінуі үшін оны жауып тұрған тармақтар ғана ашылады
export function reveal(g: Graph, closed: Set<string>, id: string): Set<string> {
  const has = (c: Set<string>) => treeLayout(g, c).nodes.some((n) => n.id === id); if (has(closed)) return closed;
  const near = [id, ...g.spouses(id).map((s) => s.id)], over = (c: string) => [c, ...g.spouses(c).map((s) => s.id)].some((x) => near.some((n) => isAncestor(g, x, n)));
  const next = new Set([...closed].filter((c) => !over(c))); return has(next) ? next : new Set();
}

// Отбасылық ағаш: ұрпақ сайын бір қатар. Ата-бабалар ортада жоғары қарай, бауырлары мен олардың балалары екі шетте.
export function treeLayout(g: Graph, closed: Set<string>): Layout {
  const GX = 22, RY = H + 74, CW = W + GX, nodes: N[] = [], edges: E[] = [], seen = new Set<string>(), at = new Map<string, { x: number; y: number }>();
  const add = (id: string, x: number, gen: number, hidden: number, can: boolean) => { const y = gen * RY; at.set(id, { x, y }); nodes.push({ id, x, y, hidden, can }); };
  interface B { w: number; put: (x: number) => number }
  const all = (id: string): number => { const s = new Set<string>(), go = (k: string) => g.kids(k).forEach((c) => { if (!s.has(c.id)) { s.add(c.id); go(c.id); } }); go(id); return s.size; };
  // ұрпағы төмен таралатын топ: адам, жұбайлары, астында балалары. put топтың сол жақ шетінен қойып, адамның ортасын қайтарады
  const down = (id: string, gen: number): B => {
    seen.add(id); const mates = g.spouses(id).filter((s) => !seen.has(s.id)).map((s) => s.id); mates.forEach((s) => seen.add(s));
    const own = [...new Map([id, ...mates].flatMap((x) => g.kids(x)).map((k) => [k.id, k])).values()].filter((k) => !seen.has(k.id)), shut = closed.has(id), ks = shut ? [] : own.map((k) => (seen.has(k.id) ? null : down(k.id, gen + 1))).filter(Boolean) as B[];
    if (shut) own.forEach((k) => hide(k.id));
    const unit = [id, ...mates], uw = unit.length * CW, kw = ks.reduce((n, k) => n + k.w, 0), w = Math.max(uw, kw);
    return { w, put: (x) => { let cx = x + (w - kw) / 2; for (const k of ks) { k.put(cx); cx += k.w; } const ux = x + (w - uw) / 2; unit.forEach((u, i) => add(u, ux + CW * i + CW / 2, gen, u === id && shut ? all(id) : 0, u === id && own.length > 0)); return ux + CW / 2; } };
  };
  const hide = (id: string) => { if (seen.has(id)) return; seen.add(id); g.spouses(id).forEach((s) => seen.add(s.id)); g.kids(id).forEach((k) => hide(k.id)); };
  // ата-бабалардың орны алдымен белгіленеді
  const parents = (id: string) => { const p = g.byId.get(id)!; return [p.father, p.mother].filter((x) => x && g.byId.has(x)); }, line = new Set<string>();
  // ортақ ата-баба не қате тұйық байланыс болса да, әркім бір рет қана тұрады
  const above = new Map<string, string[]>(), mark = (id: string) => { const l = parents(id).filter((x) => x !== ME && !line.has(x)); l.forEach((x) => { line.add(x); seen.add(x); }); above.set(id, l); l.forEach(mark); }; mark(ME); const ups = (id: string) => above.get(id) ?? [];
  // арғы ата-ананың басқа жұбайы (баланың ата-анасы деп жазылмаған) өз жұбайының қасында тұрады, екінші жаққа кетпейді
  const beside = new Map<string, string[]>(); for (const id of line) { const l = g.spouses(id).map((x) => x.id).filter((x) => x !== ME && !seen.has(x)); l.forEach((x) => seen.add(x)); beside.set(id, l); }
  const open = (id: string) => id === ME || !closed.has(id), width = (id: string): number => Math.max(CW * (1 + (beside.get(id)?.length ?? 0)), open(id) ? ups(id).reduce((n, p) => n + width(p), 0) : 0);
  const blocks = (ids: string[], gen: number) => ids.filter((x) => !seen.has(x)).map((x) => (seen.has(x) ? null : down(x, gen))).filter(Boolean) as B[];
  const sib = g.sibs(ME), core = down(ME, 0), meAge = g.byId.get(ME)!, before = sib.filter((s) => s.born && meAge.born ? s.born < meAge.born : s.than?.id === ME && s.than.older).map((s) => s.id), L0 = blocks(before, 0), R0 = blocks(sib.map((s) => s.id), 0);
  let x = 0; const mids: number[] = []; for (const b of L0) { mids.push(b.put(x)); x += b.w; } const mx = core.put(x); mids.push(mx); x += core.w; for (const b of R0) { mids.push(b.put(x)); x += b.w; }
  let lo = 0, hi = x; const mid = (Math.min(...mids) + Math.max(...mids)) / 2;
  const queue: [string, number, number][] = []; // ата-баба, ұрпағы, жағы
  const up = (id: string, left: number, gen: number, dir: number, out: number) => {
    const w = width(id), ps = open(id) ? ups(id) : [], extra = g.sibs(id).length + parents(id).length;
    const near = beside.get(id) ?? [], unit = out < 0 ? [...near, id] : [id, ...near], ux = left + (w - unit.length * CW) / 2; unit.forEach((u, i) => add(u, ux + CW * i + CW / 2, gen, u === id && !open(id) ? extra : 0, u === id && extra > 0)); lo = Math.min(lo, left); hi = Math.max(hi, left + w); if (open(id)) queue.push([id, gen, dir]);
    let l = left + (w - ps.reduce((n, p) => n + width(p), 0)) / 2; for (const p of ps) { up(p, l, gen - 1, dir, p === g.byId.get(id)!.father ? -1 : 1); l += width(p); }
  };
  const ps = ups(ME), total = ps.reduce((n, p) => n + width(p), 0); let l = mid - total / 2; for (const p of ps) { const w = width(p); const d = p === g.byId.get(ME)!.father ? -1 : 1; up(p, l, -1, d, d); l += w; }
  for (const id of line) if (!at.has(id)) g.sibs(id).forEach((s) => hide(s.id)); else if (!open(id)) g.sibs(id).forEach((s) => hide(s.id));
  // бауырлар: жақын ұрпақ ішке, алысы сыртқа
  queue.sort((a, b) => b[1] - a[1]).forEach(([id, gen, dir]) => blocks(g.sibs(id).map((s) => s.id), gen).forEach((b) => { if (dir < 0) { lo -= b.w + GX; b.put(lo); } else { hi += GX; b.put(hi); hi += b.w; } }));
  // қалған байланысты адамдар (жұбайлардың туыстары): бөлек топ, әке жағынікі сол шетте, басқасы оң шетте
  for (const p of g.list) { const r = g.rel.get(p.id)!; if (seen.has(p.id) || r.side === 'other') continue; let top = p.id, gen = r.gen; for (let i = 0; i < 60; i++) { const n = parents(top).find((q) => !seen.has(q)); if (!n) break; top = n; gen--; } const b = down(top, gen); if (r.side === 'father') { lo -= b.w + GX * 2; b.put(lo); } else { hi += GX * 2; b.put(hi); hi += b.w; } }
  // байланыс сызықтары
  const fam = new Map<string, number>();
  for (const n of nodes) {
    const pp = parents(n.id).map((q) => at.get(q)).filter(Boolean) as { x: number; y: number }[]; if (!pp.length) continue;
    const key = parents(n.id).join('|'); if (!fam.has(key)) fam.set(key, fam.size); const same = pp.length === 2 && pp[0].y === pp[1].y, near = same && Math.abs(pp[0].x - pp[1].x) < CW * 1.5, px = pp.reduce((s, q) => s + q.x, 0) / pp.length, bus = n.y - H / 2 - 16 - (fam.get(key)! % 5) * 9;
    if (same || pp.length === 1) { if (same) edges.push({ d: `M${pp[0].x} ${pp[0].y}H${pp[1].x}` }); edges.push({ d: `M${px} ${pp[0].y + (pp.length === 1 || !near ? (pp.length === 1 ? H / 2 : 0) : 0)}V${bus}H${n.x}V${n.y - H / 2}` }); }
    else pp.forEach((q) => edges.push({ d: `M${q.x} ${q.y + H / 2}V${bus}H${n.x}V${n.y - H / 2}`, soft: true }));
  }
  const done = new Set<string>(); for (const n of nodes) for (const s of g.spouses(n.id)) { const b = at.get(s.id), k = [n.id, s.id].sort().join('|'); if (!b || done.has(k)) continue; done.add(k); edges.push(b.y === n.y ? { d: `M${n.x} ${n.y}H${b.x}` } : { d: `M${n.x} ${n.y}L${b.x} ${b.y}`, soft: true }); }
  return box(nodes, [...new Map(edges.map((e) => [e.d, e])).values()]);
}
