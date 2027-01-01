// A photo of a drawing, cut out as one figure: its outline, and what was drawn and coloured inside it as patches of
// clay. Light on paper is never even, so everything is measured against the paper round it. It all happens in the page.
import { distance, spread, edge } from './mend.js';

const { min, max, abs, hypot, round, floor, ceil, sqrt, PI } = Math;
const PATCH = { bare: 0xfcf6ea };     // the clay of what was left empty

const not = (s) => s.map((v) => (v ? 0 : 1));
const grow = (s, r, w, h) => Uint8Array.from(distance(s, w, h), (v) => (v <= r ? 1 : 0)), shrink = (s, r, w, h) => Uint8Array.from(distance(not(s), w, h), (v) => (v > r ? 1 : 0));
const close = (s, r, w, h) => shrink(grow(s, r, w, h), r, w, h);
function parts(set, w) {
  const left = Uint8Array.from(set), out = [];
  for (let s = 0; s < left.length; s++) if (left[s]) { const all = [s]; left[s] = 0; for (let i = 0; i < all.length; i++) { const q = all[i], x = q % w; for (let dy = -w; dy <= w; dy += w) for (let dx = -1; dx <= 1; dx++) { const n = q + dy + dx; if (n >= 0 && n < left.length && left[n] && abs((n % w) - x) < 2) { left[n] = 0; all.push(n); } } } out.push(all); }
  return out;
}
const boxOf = (list, w) => { let a = Infinity, b = Infinity, c = -1, d = -1; for (const q of list) { const x = q % w, y = floor(q / w); a = min(a, x); c = max(c, x); b = min(b, y); d = max(d, y); } return [a, b, c, d]; };
const sheet = (list, n) => { const s = new Uint8Array(n); for (const q of list) s[q] = 1; return s; };
// Everything a line goes round, and the line.
const filled = (s, w, h) => { const n = s.length, free = not(s), out = new Uint8Array(n), todo = []; const see = (q) => { if (free[q] && !out[q]) { out[q] = 1; todo.push(q); } }; for (let x = 0; x < w; x++) { see(x); see(n - 1 - x); } for (let y = 0; y < h; y++) { see(y * w); see(y * w + w - 1); } while (todo.length) { const q = todo.pop(), x = q % w; if (x) see(q - 1); if (x < w - 1) see(q + 1); if (q >= w) see(q - w); if (q < n - w) see(q + w); } return not(out); };
// Sums over squares of any size in no time.
function sums(a, w, h) { const t = new Float64Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r += a[x + w * y]; t[x + 1 + (w + 1) * (y + 1)] = t[x + 1 + (w + 1) * y] + r; } } return (x, y, r) => { const a0 = max(0, x - r), b0 = max(0, y - r), a1 = min(w, x + r + 1), b1 = min(h, y + r + 1), W = w + 1; return (t[a1 + W * b1] - t[a0 + W * b1] - t[a1 + W * b0] + t[a0 + W * b0]) / ((a1 - a0) * (b1 - b0)); }; }

// What the paper looks like at every place: the bright part of each small square, evened out with its neighbours where
// a square is all crayon.
const TILE = 12;
function paperOf(px, w, h) {
  const nx = ceil(w / TILE), ny = ceil(h / TILE), tiles = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const seen = []; for (let y = j * TILE; y < min(h, (j + 1) * TILE); y += 2) for (let x = i * TILE; x < min(w, (i + 1) * TILE); x += 2) { const q = (x + w * y) * 3; seen.push([px[q] + px[q + 1] + px[q + 2], q]); }
    seen.sort((a, b) => b[0] - a[0]); const some = seen.slice(floor(seen.length * 0.08), max(1, floor(seen.length * 0.5)) + 1), c = [0, 0, 0]; for (const [, q] of some) for (let k = 0; k < 3; k++) c[k] += px[q + k] / some.length;
    const mid = seen[floor(seen.length * 0.5)][0] / 3; tiles.push({ c, l: (c[0] + c[1] + c[2]) / 3, even: mid / ((c[0] + c[1] + c[2]) / 3 || 1) });
  }
  const mids = (l) => l.sort((a, b) => a - b)[l.length >> 1], bright = [...tiles].sort((a, b) => b.l - a.l), top = bright[floor(bright.length * 0.1)].l; if (top < 24) return null;
  // The commonest tint among the tiles that are even and not dark is the paper's: paper can be green.
  const calm = tiles.filter((t) => t.l > top * 0.35 && t.even > 0.9), tint = [0, 1, 2].map((k) => mids((calm.length > 8 ? calm : bright.slice(0, ceil(bright.length / 3))).map((t) => t.c[k] / (t.l || 1))));
  const like = (t) => t.l > top * 0.22 && t.c.every((v, k) => abs(v / (t.l || 1) - tint[k]) < 0.075);
  // A shadow is paper too: smooth, and of the same tint.
const dim = (t) => t.l > top * 0.2 && t.even > 0.95 && t.c.every((v, k) => abs(v / (t.l || 1) - tint[k]) < 0.05);
  const lying = new Uint8Array(tiles.length), lot = Uint8Array.from(tiles, (t) => (dim(t) ? 1 : 0));
  for (const t0 of lot.keys()) {
    if (lot[t0] !== 1) continue; const p = [t0]; lot[t0] = 2; for (let n = 0; n < p.length; n++) { const q = p[n], i = q % nx; for (const u of [i ? q - 1 : -1, i < nx - 1 ? q + 1 : -1, q - nx, q + nx]) if (lot[u] === 1 && abs(tiles[u].l / tiles[q].l - 1) < 0.14) { lot[u] = 2; p.push(u); } }
    if (p.length > tiles.length * 0.06) for (const q of p) lying[q] = 1;      // but a small smooth grey patch was drawn: a trunk, a hat
  }
  // So is whatever lies smooth and plain all the way in from the picture's edge: paper in another light, or a table.
  const plain = new Uint8Array(tiles.length), todo = []; const see = (i, j, by) => { const q = i + nx * j, t = tiles[q]; if (i < 0 || j < 0 || i >= nx || j >= ny || plain[q] || t.even < 0.955 || t.l < top * 0.16 || t.c.some((v, k) => abs(v / (t.l || 1) - tint[k]) > 0.4) || (by && (abs(t.l / by.l - 1) > 0.09 || t.c.some((v, k) => abs(v / t.l - by.c[k] / by.l) > 0.03)))) return; plain[q] = 1; todo.push([i, j, t]); };
  for (let i = 0; i < nx; i++) { see(i, 0); see(i, ny - 1); } for (let j = 0; j < ny; j++) { see(0, j); see(nx - 1, j); } while (todo.length) { const [i, j, t] = todo.pop(); see(i - 1, j, t); see(i + 1, j, t); see(i, j - 1, t); see(i, j + 1, t); }
  let known = tiles.map((t, q) => { if (plain[q]) return t.c; if (!like(t)) return null; if (lying[q]) return t.c; const i = q % nx, j = floor(q / nx), by = []; for (let b = max(0, j - 2); b <= min(ny - 1, j + 2); b++) for (let a = max(0, i - 2); a <= min(nx - 1, i + 2); a++) if (like(tiles[a + nx * b])) by.push(tiles[a + nx * b].l); by.sort((a, b) => b - a); return t.l > by[floor(by.length * 0.25)] * 0.86 ? t.c : null; });
  if (!known.some(Boolean)) return null; const share = known.reduce((c, k) => c + (k ? 1 : 0), 0) / known.length;
  for (let pass = 0; pass < nx + ny && known.some((c) => !c); pass++) known = known.map((c, q) => {
    if (c) return c; const i = q % nx, j = floor(q / nx), by = [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < nx && b < ny).map(([a, b]) => known[a + nx * b]).filter(Boolean);
    return by.length ? [0, 1, 2].map((k) => by.reduce((s, c2) => s + c2[k], 0) / by.length) : null;
  });
  return Object.assign((x, y, k) => { const u = min(nx - 1, max(0, (x - TILE / 2) / TILE)), v = min(ny - 1, max(0, (y - TILE / 2) / TILE)), i = floor(u), j = floor(v), a = u - i, b = v - j, at = (p, q) => known[min(nx - 1, p) + nx * min(ny - 1, q)][k]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }, { share });
}

// { width, height, data } as a canvas gives them, about 480 places along its longer side.
// Returns { who: [figure, ...] }, the biggest first. A figure is { box, outline: [[x, y], ...], w, h, x, y, labels, colors,
// eyes: [{ x, y, r }] }: labels is a sheet of w by h that starts at (x, y) and says for every place which of colors it is.
export function cutout({ data, width: w, height: h }, { most = 4, page } = {}) {
  const n = w * h, size = max(w, h), px = new Float32Array(n * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) { let s = 0, c = 0; for (let b = max(0, y - 1); b <= min(h - 1, y + 1); b++) for (let a = max(0, x - 1); a <= min(w - 1, x + 1); a++) { const m = (a === x ? 2 : 1) * (b === y ? 2 : 1); s += data[(a + w * b) * 4 + k] * m; c += m; } px[(x + w * y) * 3 + k] = s / c; }
  const paper = paperOf(px, w, h); if (!paper) return { who: [], empty: true };
  const dark = new Float32Array(n), chroma = new Float32Array(n), grey = new Float32Array(n), raw = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = x + w * y; raw[q] = (px[q * 3] + px[q * 3 + 1] + px[q * 3 + 2]) / 3; for (let k = 0; k < 3; k++) px[q * 3 + k] = min(1.15, px[q * 3 + k] / max(8, paper(x, y, k))); const [r, g, b] = [px[q * 3], px[q * 3 + 1], px[q * 3 + 2]]; dark[q] = 1 - min(1, r, g, b); chroma[q] = max(r, g, b) - min(r, g, b); grey[q] = (r + g + b) / 3; }
  // A line is darker than what is on both sides of it, whatever shadow lies over them.
  const lined = blackHat(raw, 6, w, h), lineInk = new Uint8Array(n), fillInk = new Uint8Array(n); for (let q = 0; q < n; q++) lined[q] /= max(20, raw[q] + lined[q]);
  const calm = Float32Array.from(lined).sort(), grain = calm[floor(n * 0.6)], t1 = min(0.16, max(0.06, grain * 2.6 + 0.018)), t0 = t1 * 0.62, cc = Float32Array.from(chroma).sort(), t2 = min(0.2, max(0.1, cc[floor(n * 0.5)] * 2 + 0.05));
  const local = sums(grey, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = x + w * y; lineInk[q] = lined[q] > t1 ? 1 : 0; const here = paper(x, y, 1), jump = max(abs(paper(x + 9, y, 1) - paper(x - 9, y, 1)), abs(paper(x, y + 9, 1) - paper(x, y - 9, 1))) / max(20, here);
    fillInk[q] = (chroma[q] > t2 || grey[q] < 0.5 || (grey[q] < 0.72 && local(x, y, 3) < 0.72)) && !(jump > 0.5 || (jump > 0.22 && chroma[q] < t2 * 1.8)) ? 1 : 0; }   // where the light itself jumps, only a real colour counts
  // Whatever is broad and runs off the picture is the table, a shadow or a thumb.
  const ink = Uint8Array.from(lineInk, (v, q) => v | fillInk[q]), away = new Uint8Array(n), rim = (q, k) => q % w < k || q % w > w - 1 - k || q < w * k || q >= n - w * k;
  // A photo taken close: a hand or a foot touches its edge, but the outline goes round a good part of the picture.
  const goesRound = (p) => { const [a, b, c, d] = boxOf(p, w); if (c - a < w * 0.35 || d - b < h * 0.35) return false; const all = filled(grow(sheet(p, n), size * 0.01, w, h), w, h); let held = 0; for (let q = 0; q < n; q++) held += all[q]; return held > n * 0.16; };
  // And so does a line in colour: it is nowhere much wider than a pen, and it goes a long way.
  const drawn = (p) => { const [a, b, c, d] = boxOf(p, w); if (c - a < w * 0.3 || d - b < h * 0.3 || p.reduce((m, q) => m + chroma[q], 0) < p.length * t2 * 1.3) return false; const at = sheet(p, n), core = shrink(at, size * 0.022, w, h).reduce((m, v) => m + v, 0); return core < p.length * (p.reduce((m, q) => m + chroma[q], 0) > p.length * 0.2 ? 0.3 : 0.12); };
  // The table's own colour is not the pen's.
  const tintOf = (c) => [0, 1, 2].map((k) => c.reduce((m, q) => m + px[q * 3 + k] - grey[q], 0) / (c.length || 1)), alike = (a, b) => a.reduce((m, v, k) => m + v * b[k], 0) / (hypot(...a) * hypot(...b) || 1), drab = (c, p) => { const near = grow(sheet(c, n), size * 0.05, w, h), rest = p.filter((q) => !near[q]); return rest.length > p.length * 0.3 && alike(tintOf(c), tintOf(rest)) < 0.3; };
  const leans = (pen) => (q) => { const [a, b, c] = [px[q * 3] - grey[q], px[q * 3 + 1] - grey[q], px[q * 3 + 2] - grey[q]]; return (a * pen[0] + b * pen[1] + c * pen[2]) / (hypot(a, b, c) * hypot(...pen) || 1); };
  const onePen = (p, most = 0.9) => { const of = leans(tintOf(p)); let c = 0; for (const q of p) if (of(q) > 0.5) c++; return c > p.length * most; };
  const broad = shrink(ink, 3.5, w, h); for (const p of parts(broad, w)) if (p.some((q) => rim(q, 6)) ) { const [a, b, c, d] = boxOf(p, w), rims = p.filter((q) => rim(q, 6)).length; if (rims > size * 0.06 && (rims > p.length * 0.035 || rims > size * 0.5)) {
      // A hand that reaches the table at the picture's edge is not the table: only what is thicker than any line goes.
      const wide = max(8, size * 0.02); let only = null;
      if (goesRound(p) || drawn(p)) { const core = parts(shrink(sheet(p, n), wide, w, h), w).filter((c) => c.some((q) => rim(q, wide + 5)) && (c.some((q) => !rim(q, wide * 1.4)) || c.length > p.length * 0.1 || drab(c, p))).flat(); if (!core.length) continue; only = grow(sheet(core, n), wide + 2, w, h); const wood = tintOf(core), pen = tintOf(p.filter((q) => !only[q])); if (alike(wood, pen) < 0.3) for (const q of p) { const t = tintOf([q]); if (alike(t, wood) > 0.6 && alike(t, pen) < 0.3) only[q] = 1; } }
      for (const q of p) if (!only || only[q]) away[q] = 1; } }
  const off = new Set(); for (let q = 0; q < n; q++) if (away[q] && chroma[q] > t2 * 1.3) off.add(q);
  if (away.includes(1)) { const a = grow(away, 7, w, h); for (let q = 0; q < n; q++) if (a[q]) ink[q] = lineInk[q] = 0; }
  // When all of it was drawn with one pen, whatever lies along the picture's edge in quite another colour is the table.
  const well = [...ink.keys()].filter((q) => ink[q] && chroma[q] > t2 * 1.3), inner = well.filter((q) => !rim(q, floor(size * 0.1))); if (inner.length > size * 3) {
    const leaning = leans(tintOf(inner)); if (onePen(inner)) { const other = new Uint8Array(n); for (let q = 0; q < n; q++) if (chroma[q] > t2 * 0.7 && leaning(q) < 0.2) other[q] = 1;
      for (const p of parts(close(other, 2, w, h), w)) if (p.length > size && p.filter((q) => rim(q, 4)).length > size * 0.08) { const a = grow(sheet(p, n), 3, w, h); for (let q = 0; q < n; q++) if (a[q] && !(chroma[q] > t2 && leaning(q) > 0.6)) { ink[q] = lineInk[q] = fillInk[q] = 0; away[q] = 1; } } }
  }
  const rules = ruled(lined, t0, w, h); if (rules) { const full = distance(shrink(fillInk, 3.5, w, h), w, h); for (let q = 0; q < n; q++) if (rules[q] && full[q] > 4) ink[q] = 0; else rules[q] = 0; }
  // A line is as wide as where it is at least half as dark as its middle.
  const peak = most3(lined, 3, w, h); for (let q = 0; q < n; q++) if (ink[q] && !fillInk[q] && lined[q] < peak[q] * 0.45) ink[q] = 0;
  // A pencil fades along its line: what is faint counts where it goes on from what is not.
  const soft = Uint8Array.from(lined, (v, q) => (ink[q] || (v > t0 && v > peak[q] * 0.5 && !away[q] && !rules?.[q]) ? 1 : 0)); for (const p of parts(soft, w)) { let sure = 0; for (const q of p) sure += ink[q]; if (sure > 5 && sure > p.length * 0.12) for (const q of p) ink[q] = 1; }
  // Specks are grain. What touches the edge of the picture is another page or the table's edge, unless it is most of the drawing.
  const least = max(8, size * 0.02); let bits = parts(grow(ink, 1.1, w, h), w).map((p) => ({ p: p.filter((q) => ink[q]), box: boxOf(p, w) })).filter(({ p, box: [a, b, c, d] }) => p.length > least && max(c - a, d - b) > size * 0.012);
  const strong = (p) => p.reduce((s, q) => s + max(lined[q], chroma[q], 1 - grey[q]), 0) / p.length, total = bits.reduce((s, b) => s + b.p.length, 0);
  bits = bits.filter(({ p }) => { const e = p.filter((q) => rim(q, 3)).length; return !e || drawn(p) || p.length > total * 0.45 || e < size * 0.05 || (e < max(size * 0.3, p.length * 0.02) && goesRound(p)); }); if (!bits.length) return { who: [], empty: ink.reduce((c, v) => c + v, 0) < n * 0.006 };
  const best = max(...bits.map(({ p }) => strong(p) * sqrt(p.length))); bits = bits.filter(({ p }) => strong(p) * sqrt(p.length) > best * 0.07);
  // Figures: bits that nearly touch, or lie inside one another.
  const clean = new Uint8Array(n); for (const { p } of bits) for (const q of p) clean[q] = 1;
  const near = filled(grow(clean, size * 0.014, w, h), w, h); let groups = parts(near, w).map((p) => { const ps = p.filter((q) => clean[q]); return { p: ps, all: p.length, box: boxOf(ps, w), edgy: ps.some((q) => rim(q, 3)) }; }).filter((g) => g.p.length > least);
  const tall = (g) => hypot(g.box[2] - g.box[0], g.box[3] - g.box[1]), worth = (g) => tall(g) * sqrt(g.all) * mid(g) * (g.edgy ? (g.p.filter((q) => rim(q, 3)).length > size * 0.12 ? 0.2 : 0.6) : 1); groups.sort((a, b) => worth(b) - worth(a));
  function mid(g) { const x = (g.box[0] + g.box[2]) / 2 / w - 0.5, y = (g.box[1] + g.box[3]) / 2 / h - 0.5; return 1.2 - min(1, hypot(x, y) * 1.3); }
  // A loose hand or hat goes with the figure it is next to.
  const main = []; let other = 0; for (const g of groups) {
    const home = main.find((m) => { const [a, b, c, d] = m.box, [x0, y0, x1, y1] = g.box, far = hypot(max(0, a - x1, x0 - c), max(0, b - y1, y0 - d)); return tall(g) < tall(m) * 0.75 && far < tall(m) * 0.07; });
    if (!home && main.length && g.edgy) { other = max(other, g.p.length); continue; }
    if (home) { home.p.push(...g.p); home.box = boxOf(home.p, w); home.all += g.all; } else main.push(g);
  }
  const all = ink.reduce((c, v) => c + v, 0) || 1, one = main[0], facts = { kept: one.p.length / all, kept4: main.slice(0, 4).reduce((c, g) => c + g.p.length, 0) / all, groups: groups.filter((g) => g.p.length > total * 0.02).length, rim: one.p.filter((q) => rim(q, 3)).length / size, wide: (one.box[2] - one.box[0]) / w, high: (one.box[3] - one.box[1]) / h, share: paper.share, away: away.reduce((c, v) => c + v, 0) / n, ink: all / n, off: off.size / n, other: other / one.p.length, mine: main.reduce((c, g) => c + g.p.length, 0) / n };
  facts.line = facts.rim > 0.02 && facts.ink < 0.28 && drawn(one.p) && onePen(one.p.filter((q) => chroma[q] > t2), 0.75); if (page?.(facts)) return { facts, page: true, who: [] }; const first = tall(main[0]); return { facts, who: main.filter((g) => tall(g) > first * 0.3 && g.all > main[0].all * 0.08).slice(0, most).map((g) => figure(g, { px, grey, chroma, lined, fillInk, w, h })).filter(Boolean) };
}

// The seven clays that suit a picture best, and which of them goes where. tone is red, green and blue for every place, with
// paper at 1. Hue counts for more than light, and a little of a strong colour is worth a clay. Where bare is given it says
// which places were left empty; 0 is the paper.
function clays(tone, W, H, plain, bare) {
  const N = W * H, feel = new Float32Array(N * 3), on = []; for (let i = 0, q = 0; i < N; i++, q += 3) { const [r, g, b] = [tone[q], tone[q + 1], tone[q + 2]]; feel[q] = (r + g + b) / 3 * 0.8; feel[q + 1] = (r - g) * 1.25; feel[q + 2] = ((r + g) / 2 - b) * 1.1; if (!bare?.[i]) on.push(i); }
  const far = (q, c) => (feel[q] - c[0]) ** 2 + (feel[q + 1] - c[1]) ** 2 + (feel[q + 2] - c[2]) ** 2, hearts = [plain ? [0.8, 0, 0] : [0.4, 0, 0]], labels = new Uint8Array(N); if (!on.length) return { labels, palette: [PATCH.bare] };
  const near = new Float32Array(N).fill(Infinity), some = on.filter((_, i) => i % 3 === 0); while (hearts.length < 8) { const c = hearts.at(-1); for (const i of some) near[i] = min(near[i], far(i * 3, c)); some.sort((a, b) => near[b] - near[a]); const q = some[floor(some.length * 0.008)] * 3; if (near[q / 3] < 0.004) break; hearts.push([feel[q], feel[q + 1], feel[q + 2]]); }
  const first = bare && hearts.length > 1 ? 1 : 0; for (let pass = 0; pass < 9; pass++) { const sum = hearts.map(() => [0, 0, 0, 0]); for (const i of on) { let b = first, d = Infinity; for (let c = first; c < hearts.length; c++) { const e = far(i * 3, hearts[c]); if (e < d) { d = e; b = c; } } labels[i] = b; const s = sum[b]; s[0] += feel[i * 3]; s[1] += feel[i * 3 + 1]; s[2] += feel[i * 3 + 2]; s[3]++; } hearts.forEach((c, i) => { if (sum[i][3] && !(plain && i === 0)) for (let j = 0; j < 3; j++) c[j] = sum[i][j] / sum[i][3]; }); }
  // Two clays that nobody could tell apart are one: a felt pen that went over its own line twice is no second colour.
  if (bare) for (let a = first; a < hearts.length; a++) for (let b = first; b < a; b++) { const [l, u, v] = [0, 1, 2].map((k) => hearts[a][k] - hearts[b][k]); if (hypot(l * 0.75, u, v) > 0.13) continue; for (const i of on) if (labels[i] === a) labels[i] = b; break; }
  // A lone place is grain.
  for (let pass = 0; pass < 2; pass++) { const was = Uint8Array.from(labels), count = new Uint8Array(8); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const q = x + W * y; if (bare?.[q]) continue; count.fill(0); for (let v = -W; v <= W; v += W) for (let u = -1; u <= 1; u++) count[was[q + u + v]]++; if (count[was[q]] < 3) { let t = bare ? 1 : 0; for (let c = t + 1; c < 8; c++) if (count[c] > count[t]) t = c; if (count[t]) labels[q] = t; } } }
  // A clay is the colour of the darker half of its places: the edge of a line is mixed with paper.
  const faint = on.map((i) => min(tone[i * 3], tone[i * 3 + 1], tone[i * 3 + 2])).sort((a, b) => a - b), deeper = plain ? min(2, max(1, 0.72 / max(0.05, 1 - faint[floor(faint.length * (bare ? 0.12 : 0.02))]))) : 1;      // a faint pencil is pressed harder
  const palette = hearts.map((_, c) => { const all = []; if (!(plain && c === 0)) for (const i of on) if (labels[i] === c) all.push(i); if (!all.length) return PATCH.bare; const light = (i) => tone[i * 3] + tone[i * 3 + 1] + tone[i * 3 + 2]; all.sort((a, b) => light(a) - light(b)); const use = all.slice(0, ceil(all.length * 0.55)), v = [0, 1, 2].map((k) => 1 - (1 - use.reduce((t, i) => t + tone[i * 3 + k], 0) / use.length) * deeper), mid = (v[0] + v[1] + v[2]) / 3; return v.reduce((a, b) => (a << 8) | round(255 * min(0.96, max(0.13, mid * (plain ? 0.93 : 1) + (b - mid) * 1.45))), 0); });
  return { labels, palette };
}

// The whole page as one slab of clay with everything on it laid in colour, for a picture of many things: a house, a sun
// and the family. Nothing has to be told apart, so nothing of it is ever lost.
export function picture({ data, width: w, height: h }, { across = 300 } = {}) {
  const n = w * h, px = new Float32Array(n * 3); for (let q = 0; q < n; q++) for (let k = 0; k < 3; k++) px[q * 3 + k] = data[q * 4 + k];
  const paper = paperOf(px, w, h), plain = paper?.share > 0.3, top = [0, 1, 2].map((k) => { const l = []; for (let q = k; q < px.length; q += 21) l.push(px[q]); return max(60, l.sort((a, b) => a - b)[floor(l.length * 0.96)]); }), white = max(...top);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) { const q = (x + w * y) * 3 + k; px[q] = min(1.1, px[q] / (plain ? max(16, paper(x, y, k)) : (top[k] + white) / 2)); }
  // Only as much of the page as was drawn on, and a margin.
  let box = [0, 0, w - 1, h - 1]; if (plain) { const xs = [], ys = []; for (let y = 2; y < h - 2; y += 2) for (let x = 2; x < w - 2; x += 2) { const q = (x + w * y) * 3, hi = max(px[q], px[q + 1], px[q + 2]), lo = min(px[q], px[q + 1], px[q + 2]); if (lo < 0.72 || hi - lo > 0.2) { xs.push(x); ys.push(y); } } if (xs.length > 40) { xs.sort((a, b) => a - b); ys.sort((a, b) => a - b); const m = max(w, h) * 0.035, at = (l, f) => l[floor((l.length - 1) * f)]; box = [max(0, at(xs, 0.004) - m), max(0, at(ys, 0.004) - m), min(w - 1, at(xs, 0.996) + m), min(h - 1, at(ys, 0.996) + m)].map(round); } }
  const [x0, y0, x1, y1] = box, k = max(1, max(x1 - x0, y1 - y0) / across), W = max(8, floor((x1 - x0) / k)), H = max(8, floor((y1 - y0) / k)), N = W * H, tone = new Float32Array(N * 3);
  // A thin line stays when the picture gets smaller: of each little square the strongest place counts most.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let all = 0; const q = (x + W * y) * 3; for (let v = floor(y0 + y * k); v <= min(h - 1, y0 + (y + 1) * k); v++) for (let u = floor(x0 + x * k); u <= min(w - 1, x0 + (x + 1) * k); u++) { const p = (u + w * v) * 3, lo = min(px[p], px[p + 1], px[p + 2]), m = 0.04 + max(0, 1 - lo) ** 2; for (let c = 0; c < 3; c++) tone[q + c] += px[p + c] * m; all += m; } for (let c = 0; c < 3; c++) tone[q + c] /= all; }
  if (plain) { const bare = new Uint8Array(N); for (let q = 0; q < N; q++) { const [a, b, c] = [tone[q * 3], tone[q * 3 + 1], tone[q * 3 + 2]]; bare[q] = min(a, b, c) > 0.84 && max(a, b, c) - min(a, b, c) < 0.1 ? 1 : 0; } crayon(tone, bare, new Uint8Array(N).fill(1), W, H, max(W, H) * 0.8); }
  const { labels, palette } = clays(tone, W, H, plain);
  if (plain) { const empty = palette.map((c) => max(c >> 16, (c >> 8) & 255, c & 255) - min(c >> 16, (c >> 8) & 255, c & 255) < 14 && lightOf(c) > 0.8); for (let q = 0; q < N; q++) if (empty[labels[q]]) labels[q] = 0; }        // the grain of paper is not worth a clay
  // The corners are round, as of a slab rolled out by hand.
  const r = min(W, H) * 0.09, outline = []; for (const [cx, cy, a] of [[W - r, r, -PI / 2], [W - r, H - r, 0], [r, H - r, PI / 2], [r, r, PI]]) for (let i = 0; i <= 6; i++) outline.push([cx + Math.cos(a + i / 12 * PI) * r, cy + Math.sin(a + i / 12 * PI) * r]);
  const line = []; outline.forEach((p, i) => { const q = outline[(i + 1) % outline.length], m = max(1, ceil(hypot(q[0] - p[0], q[1] - p[1]) / 6)); for (let j = 0; j < m; j++) line.push([p[0] + (q[0] - p[0]) * j / m, p[1] + (q[1] - p[1]) * j / m]); }); line.push(line[0]);
  return { who: [{ box, x: x0, y: y0, scale: k, w: W, h: H, labels, palette, painted: true, outline: line, eyes: [], mask: new Uint8Array(N).fill(1), whole: true }] };
}

// How much darker a place is than the brightest way round it: closing minus the picture.
function blackHat(a, r, w, h) {
  const run = (src, len, step, lines, pick) => { const out = new Float32Array(src.length); for (let l = 0; l < lines; l++) { const at = step === 1 ? l * w : l; for (let i = 0; i < len; i++) { let m = src[at + i * step]; for (let k = max(0, i - r); k <= min(len - 1, i + r); k++) m = pick(m, src[at + k * step]); out[at + i * step] = m; } } return out; };
  const both = (src, pick) => run(run(src, w, 1, h, pick), h, w, w, pick), up = both(a, (p, q) => (p > q ? p : q)), back = both(up, (p, q) => (p < q ? p : q)); return back.map((v, q) => max(0, v - a[q]));
}

const most3 = (a, r, w, h) => { const one = (src, len, lines, at) => { const out = new Float32Array(src.length); for (let l = 0; l < lines; l++) for (let i = 0; i < len; i++) { let m = 0; for (let k = max(0, i - r); k <= min(len - 1, i + r); k++) m = max(m, src[at(k, l)]); out[at(i, l)] = m; } return out; }; return one(one(a, w, h, (i, l) => i + w * l), h, w, (i, l) => l + w * i); };
// Lines printed on the paper: long, straight, thin, level or upright, and several of them. A photo taken from one side
// fans them out, so each may lean its own way. Returns the places they are at, or null.
function ruled(dark, limit, w, h) {
  const faint = Uint8Array.from(dark, (v) => (v > limit ? 1 : 0)); let out = null;
  for (const [n, m, step, over] of [[h, w, 1, w], [w, h, w, 1]]) {
    const mark = new Uint8Array(w * h), need = m * 0.24, rows = new Float32Array(ceil(n / 6) + 1);
    for (let lean = -0.24; lean <= 0.2401; lean += 0.02) for (let j0 = -ceil(m * 0.24); j0 < n + m * 0.24; j0++) {
      let from = -1, last = -9, got = 0; const close = (end) => { if (from >= 0 && last - from > need && got > (last - from) * 0.72) { for (let i = from; i <= last; i++) { const j = round(j0 + i * lean); for (let k = -1; k <= 1; k++) if (j + k >= 0 && j + k < n) mark[i * step + (j + k) * over] = 1; } const c = round(j0 + (from + last) / 2 * lean); if (c >= 0 && c < n) rows[floor(c / 6)] = max(rows[floor(c / 6)], last - from); } from = -1; got = 0; };
      for (let i = 0; i < m; i++) { const j = round(j0 + i * lean); if (j < 1 || j >= n - 1) { close(); continue; } const q = i * step + j * over; if (faint[q] || faint[q - over] || faint[q + over]) { if (from < 0) from = i; last = i; got++; } else if (from >= 0 && i - last > 7) close(); }
      close();
    }
    let many = 0; for (let r = 0; r < rows.length; r++) if (rows[r] > m * 0.42 && rows[r] >= (rows[r - 1] ?? 0) && rows[r] > (rows[r + 1] ?? 0)) many++; if (many < 4) continue;
    // Where a line of the drawing crosses, the ink is thicker than the printed line, or darker.
    const shades = []; for (let q = 0; q < mark.length; q += 3) if (mark[q] && faint[q]) shades.push(dark[q]); shades.sort((a, b) => a - b); const top = shades[floor(shades.length * 0.55)] * 1.7 + 0.04; out ??= new Uint8Array(w * h);
    for (let q = 0; q < mark.length; q++) if (mark[q] && dark[q] < top) {
      const half = max(limit, dark[q] * 0.5); let t = 1; for (let k = 1; k < 7 && dark[q + k * over] > half; k++) t++; for (let k = 1; k < 7 && dark[q - k * over] > half; k++) t++; if (t > 6) continue;
      out[q] = 1; for (const s of [-over, over]) for (let k = 1, was = dark[q]; k < 5; k++) { const p = q + s * k; if (!(dark[p] <= was + 0.004)) break; was = dark[p]; out[p] = 1; }
    }
  }
  return out;
}

// One figure on a sheet of its own, 260 places along its longer side at most.
function figure(g, { px, grey, chroma, lined, fillInk, w }) {
  const [bx, by, cx, cy] = g.box, big = max(cx - bx, cy - by), pad = ceil(big * 0.09) + 4, W = cx - bx + 1 + pad * 2, H = cy - by + 1 + pad * 2, N = W * H, ink = new Uint8Array(N), from = new Int32Array(N).fill(-1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = x + bx - pad, v = y + by - pad; if (u >= 0 && v >= 0 && u < w && v < grey.length / w) from[x + W * y] = u + w * v; }
  for (const q of g.p) ink[(q % w) - bx + pad + W * (floor(q / w) - by + pad)] = 1; if (big < 12) return null;
  const limb = max(2.2, big * 0.02), far = distance(ink, W, H);
  // What the lines close off. Nobody closes a line quite: try a little gap first, and a wider one only if it holds much more.
  let solid = null, held = 0; for (const r of [0.8, 0.012 * big, 0.025 * big, 0.05 * big, 0.085 * big]) {
    // Only what is closed off is clay, not the corner between two legs that a wide gap would fill as well.
    const fat = Uint8Array.from(far, (v) => (v <= r ? 1 : 0)), full = filled(fat, W, H), holes = Uint8Array.from(full, (v, q) => (v && !fat[q] ? 1 : 0)), reach = distance(holes, W, H), out = Uint8Array.from(full, (v, q) => (ink[q] || solid?.[q] || (v && reach[q] <= r + 1) ? 1 : 0)); let count = 0; for (let q = 0; q < N; q++) count += out[q];
    if (!solid || count > held * (r < 0.02 * big ? 1.08 : 1.3) + big * big * 0.01) { solid = out; held = count; }
  }
  // Every line gets as thick as a roll of clay can stand.
  const stout = grow(shrink(solid, limb * 0.85, W, H), limb * 0.85 + 1.2, W, H), slim = distance(Uint8Array.from(solid, (v, q) => (v && !stout[q] ? 1 : 0)), W, H), body = Uint8Array.from(solid, (v, q) => (v || slim[q] <= limb * 0.75 ? 1 : 0)), smooth = close(body, limb * 0.6, W, H); let lumps = parts(smooth, W).sort((a, b) => b.length - a.length); if (!lumps.length) return null;
  // Loose pieces are joined to the nearest clay by a short roll; crumbs are dropped.
  const whole = sheet(lumps[0], N); for (const p of lumps.slice(1)) {
    if (p.length < lumps[0].length * 0.004 + 6) continue; let a = -1, b = -1, d = Infinity; const rim = p.filter((q) => !smooth[q - 1] || !smooth[q + 1] || !smooth[q - W] || !smooth[q + W]).filter((_, i) => i % 2 === 0), to = []; for (let q = W; q < N - W; q++) if (whole[q] && (!whole[q - 1] || !whole[q + 1] || !whole[q - W] || !whole[q + W])) to.push(q);
    for (const q of rim) for (const t of to) { const l = hypot((q % W) - (t % W), floor(q / W) - floor(t / W)); if (l < d) { d = l; a = q; b = t; } }
    if (d > big * 0.16) continue; for (const q of p) whole[q] = 1; for (let i = 0; i <= d; i++) { const x = (a % W) + ((b % W) - (a % W)) * i / d, y = floor(a / W) + (floor(b / W) - floor(a / W)) * i / d; for (let v = -ceil(limb); v <= limb; v++) for (let u = -ceil(limb); u <= limb; u++) if (hypot(u, v) <= limb) whole[round(x + u) + W * round(y + v)] = 1; }
  }
  const mask = filled(whole, W, H);
  // Which clay is where: what was inked, and the white between the strokes of a crayon, which was meant to be coloured.
  const deep0 = Float32Array.from(from, (i) => (i < 0 ? 0 : 1 - min(1, px[i * 3], px[i * 3 + 1], px[i * 3 + 2]))), hue0 = Float32Array.from(from, (i) => (i < 0 ? 0 : chroma[i])), crest = most3(deep0, max(2, round(big * 0.01)), W, H), blush = most3(hue0, max(2, round(big * 0.01)), W, H);      // the blurred edge of a line is paper from where it is less than half as dark
  const between = close(ink, 1.1, W, H), tone = new Float32Array(N * 3).fill(1), bare = new Uint8Array(N).fill(1); let inside = 0, inked = 0, coloured = 0, hue = 0, glow = 0;
  for (let q = 0; q < N; q++) { if (from[q] >= 0) for (let k = 0; k < 3; k++) tone[q * 3 + k] = px[from[q] * 3 + k]; if (mask[q]) { inside++; if (between[q] && from[q] >= 0 && (deep0[q] > crest[q] * 0.45 || hue0[q] > max(0.06, blush[q] * 0.8))) { bare[q] = 0; inked++; glow += (tone[q * 3] + tone[q * 3 + 1] + tone[q * 3 + 2]) / 3; hue += max(tone[q * 3], tone[q * 3 + 1], tone[q * 3 + 2]) - min(tone[q * 3], tone[q * 3 + 1], tone[q * 3 + 2]); } } }
  const pen0 = not(bare), broad0 = close(ink, 1.6, W, H).map((v, q) => (v && mask[q] ? 1 : 0)); crayon(tone, bare, mask, W, H, big); shut(tone, bare, mask, close(Uint8Array.from(from, (i) => (i >= 0 && (1 - grey[i] > 0.5 || (lined[i] > 0.24 && chroma[i] < 0.16)) ? 1 : 0)), 2, W, H), W, H, big);
  const { labels, palette } = clays(tone, W, H, true, bare), deep = distance(bare, W, H); for (let q = 0; q < N; q++) if (mask[q] && deep[q] > 3.2) coloured++;
  for (let q = 0; q < N; q++) { const c = palette[labels[q]]; if (labels[q] && lightOf(c) > 0.88 && vivid(c) < 40) labels[q] = 0; }
  // Lines thinner than clay can be are laid a little thicker.
  const ringsOf = (r) => { const l = []; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) l.push([u * u + v * v, u + W * v]); return l.sort((a, b) => a[0] - b[0]).map((o) => o[1]); };      // the nearest first
  const nextTo = ringsOf(2), thin = max(0.9, big * 0.0045), fat = distance(shrink(not(bare), thin * 1.1, W, H), W, H).map((v) => v - thin * 1.1), pens = distance(not(bare), W, H), laid = Uint8Array.from(labels); for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const q = x + W * y; if (labels[q] || !mask[q] || pens[q] > thin || fat[q] <= thin + 1) continue; for (const o of nextTo) if (labels[q + o]) { laid[q] = labels[q + o]; break; } }
  // The clay reaches a little past the last line, and that rim has the line's colour all the way out, or there would be a white hem round it.
  const side = distance(not(mask), W, H), hem = ceil(limb * 1.2) + 2, further = ringsOf(hem); for (let y = hem; y < H - hem; y++) for (let x = hem; x < W - hem; x++) { const q = x + W * y; if (laid[q] || side[q] > hem || pens[q] > hem) continue; for (const o of further) if (labels[q + o]) { if (side[q + o] > side[q]) laid[q] = labels[q + o]; break; } }
  let broad = 0, dense = 0, near = 0; const meat = shrink(mask, limb * 1.3, W, H); for (let q = 0; q < N; q++) if (meat[q]) { broad++; if (!bare[q]) dense++; if (pens[q] < big * 0.035) near++; }
  // One pale crayon run to and fro all over a shape leaves much white between its strokes, and was meant to colour it all the same.
  const ties = new Float32Array(8); for (const l of labels) ties[l]++; ties[0] = 0; const pen = palette[ties.indexOf(max(...ties))];
  const scribbled = glow > inked * 0.84 && broad > inside * 0.55 && near > broad * 0.85 && hue > inked * 0.05;
  const painted = coloured > inside * 0.035 || (broad > inside * 0.2 && dense > broad * 0.55) || scribbled;
  if (scribbled) { const way = (c) => { const v = rgb(c), l = (v[0] + v[1] + v[2]) / 3; return v.map((u) => u - l); }, a = way(pen), same = palette.reduce((n, c, l) => { const b = way(c); return n + (l && a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > 0 ? ties[l] : 0); }, 0); if (same > 0.85 * ties.reduce((n, v) => n + v, 0) && dense < broad * 0.6) { const strong = palette.reduce((m, c, l) => (l && ties[l] > ties[palette.indexOf(pen)] * 0.1 && vivid(c) > vivid(m) ? c : m), pen); palette.fill(strong); } }
  const line = outline(mask, W), dots = Uint8Array.from(laid, (l) => (l && lightOf(palette[l]) < 0.34 ? 1 : 0)), look = (by, spots = dots) => eyesIn({ ink: by, dots: spots, mask, W, H, big }); let eyes = look(broad0); if (!eyes.length) eyes = look(pen0); if (!eyes.length && painted) { const spots = Uint8Array.from(deep0, (v, q) => (v > 0.72 && mask[q] ? 1 : 0)); eyes = look(spots, spots); if (eyes.some((e) => e.r < big * 0.022)) eyes = []; }
  return { box: [bx, by, cx, cy], x: bx - pad, y: by - pad, w: W, h: H, labels: laid, palette, painted, pen, outline: line, eyes, mask, share: inked / inside };
}
// A crayon leaves specks of paper and presses harder here than there. Clay does neither: what was coloured in becomes one
// even patch of its own mean colour, and only the lines drawn over it stay as they are.
function crayon(tone, bare, mask, W, H, big) {
  const N = W * H, R = max(2, round(big * 0.014)), sat = new Float32Array(N), on = new Float32Array(N), light = new Float32Array(N); for (let q = 0; q < N; q++) { const [r, g, b] = [tone[q * 3], tone[q * 3 + 1], tone[q * 3 + 2]]; sat[q] = max(r, g, b) - min(r, g, b); on[q] = bare[q] ? 0 : 1; light[q] = (r + g + b) / 3; }
  // White that is as wide as a line and clean is a tooth or the white of an eye, not a speck the crayon missed.
  const clean = Uint8Array.from(bare, (v, q) => (v && light[q] > 0.9 && sat[q] < 0.075 ? 1 : 0)), gap = max(1.6, big * 0.0052), white = grow(shrink(clean, gap, W, H), gap + 0.5, W, H), press = sums(light.map((v, q) => (on[q] ? 1 - v : 0)), W, H);
  const hue = sums(sat, W, H), cover = sums(on, W, H), firm = (x, y) => press(x, y, R * 2) > 0.3 * cover(x, y, R * 2); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = x + W * y; if (mask[q] && bare[q] && !(white[q] && firm(x, y)) && cover(x, y, R) > 0.36 && cover(x, y, R * 3) > 0.5 && hue(x, y, R) > 0.085) bare[q] = 0; }
  const broad = grow(shrink(not(bare), R * 0.9, W, H), R * 0.9 + 0.5, W, H), part = Float32Array.from(broad, (v, q) => (v && !bare[q] ? 1 : 0)), share = sums(part, W, H), mean = sums(light.map((v, q) => v * part[q]), W, H), flat = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = x + W * y; if (!part[q]) continue; const m = mean(x, y, R * 2) / share(x, y, R * 2); if (light[q] > m - 0.15 && light[q] > m * 0.74) flat[q] = 0.12 + max(0, 1 - light[q]); }
  const much = sums(flat, W, H), sum = [0, 1, 2].map((k) => sums(Float32Array.from(flat, (v, q) => v * tone[q * 3 + k]), W, H)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = x + W * y; if (!flat[q]) continue; const m = much(x, y, R * 2); for (let k = 0; k < 3; k++) tone[q * 3 + k] = sum[k](x, y, R * 2) / m; }
}
// What a dark line closes off and was mostly coloured in was meant to be coloured all over: the white left in it gets the
// colour next to it. The white of an eye or a tummy has a line of its own round it, and stays.
function shut(tone, bare, mask, wall, W, H, big) {
  const N = W * H, open = Uint8Array.from(mask, (v, q) => (v && !wall[q] ? 1 : 0)), seen = new Uint8Array(N), fat = big * 0.022, wide = grow(shrink(not(bare), fat, W, H), fat + 0.5, W, H);      // a pen line is no colouring in
  const shade = (at) => [0, 1, 2].map((k) => at.reduce((c, q) => c + tone[q * 3 + k], 0) / (at.length || 1)), pen = shade([...wall.keys()].filter((q) => wall[q] && mask[q] && !bare[q]));
  for (let at = 0; at < N; at++) {
    if (!open[at] || seen[at]) continue; const part = [at]; seen[at] = 1; let left = 0, full = 0; for (let i = 0; i < part.length; i++) { const q = part[i]; if (bare[q]) left++; else if (wide[q]) full++; for (const u of [q - 1, q + 1, q - W, q + W]) if (open[u] && !seen[u]) { seen[u] = 1; part.push(u); } }
    if (!left || full < part.length * 0.45 || part.length < big) continue; const near = new Int32Array(N).fill(-1); const strong = (q) => max(tone[q * 3], tone[q * 3 + 1], tone[q * 3 + 2]) - min(tone[q * 3], tone[q * 3 + 1], tone[q * 3 + 2]), inked = part.filter((q) => !bare[q]), half = inked.map(strong).sort((a, b) => a - b)[inked.length >> 1] * 0.75; if (half < 0.05 || hypot(...shade(inked.filter((q) => strong(q) >= half)).map((v, k) => v - pen[k])) < 0.3) continue;      // the line itself, not a filling
    let front = inked.filter((q) => strong(q) >= half); for (const q of front) near[q] = q; const white = new Set(part.filter((q) => near[q] < 0 && (bare[q] || strong(q) < min(half, 0.13))));
    for (let d = 0; front.length && d < big * 0.09; d++) { const next = []; for (const q of front) for (const u of [q - 1, q + 1, q - W, q + W]) if (white.has(u) && near[u] < 0) { near[u] = near[q]; next.push(u); } front = next; }
    let far = 0; for (const q of white) if (near[q] < 0) far++; if (far > white.size * 0.05) continue;      // that much white was left on purpose
    for (const q of white) if (near[q] >= 0) { bare[q] = 0; for (let k = 0; k < 3; k++) tone[q * 3 + k] = tone[near[q] * 3 + k]; }
  }
}
function outline(mask, w) { let line = edge(mask, w).map((q) => [q % w, floor(q / w)]); for (let n = 0; n < 4; n++) line = line.map((p, i) => [0, 1].map((k) => p[k] / 2 + (line.at(i - 1)[k] + line[(i + 1) % line.length][k]) / 4)); line = line.filter((_, i) => i % 2 === 0); line.push(line[0]); return line; }

// Two alike, side by side, up in the head: eyes. Dots, rings, rings with a dot, or the white a pair of glasses leaves.
const lightOf = (c) => ((c >> 16) + ((c >> 8) & 255) + (c & 255)) / 765;
function eyesIn({ ink, dots, mask, W, H, big }) {
  const N = W * H, deep = distance(not(mask), W, H), all = [], add = (p, ring) => { const [a, b, c, d] = boxOf(p, W), sw = c - a + 1, sh = d - b + 1; if (max(sw, sh) > big * 0.13 || max(sw, sh) < big * 0.008 || sw > sh * 2.6 || sh > sw * 2.8) return; const x = (a + c) / 2, y = (b + d) / 2, q = round(x) + W * round(y); if (!mask[q] || deep[q] < max(sw, sh) * 0.5) return; all.push({ x, y, r: max(sw, sh) / 2, fat: p.length / (sw * sh), ring }); };
  for (const p of parts(ink, W)) { const [a, b, c, d] = boxOf(p, W); add(p, false); if (max(c - a, d - b) > big * 0.13) continue; }
  if (!all.length) for (const p of parts(dots, W)) add(p, false);        // on a face that was coloured in
  const white = Uint8Array.from(ink, (v, q) => (!v && mask[q] ? 1 : 0)); for (const p of parts(white, W)) { const [a, b, c, d] = boxOf(p, W); if (p.length > 5 && max(c - a, d - b) > big * 0.034 && p.length > (c - a + 1) * (d - b + 1) * 0.5) add(p, true); }
  let ys = Infinity, ye = 0, xs = Infinity, xe = 0; for (let q = 0; q < N; q++) if (mask[q]) { const x = q % W, y = floor(q / W); ys = min(ys, y); ye = max(ye, y); xs = min(xs, x); xe = max(xe, x); }
  const span = (y) => { let a = -1, b = -1; for (let x = 0; x < W; x++) if (mask[x + W * round(y)]) { if (a < 0) a = x; b = x; } return [a, b]; };
  let best = null; for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) {
    const [p, q] = all[i].x < all[k].x ? [all[i], all[k]] : [all[k], all[i]], r = (p.r + q.r) / 2, gap = q.x - p.x, lean = abs(p.y - q.y), y = (p.y + q.y) / 2, x = (p.x + q.x) / 2, up = (y - ys) / (ye - ys);
    if (gap < r * 1.7 || gap > max(r * 9, big * 0.1) || gap > big * 0.38 || lean > gap * 0.35 || max(p.r, q.r) > min(p.r, q.r) * 1.9 || up > 0.46) continue;
    const walls = (s) => { let d = 0; while (d < W && mask[round(x + s * d) + W * round(y)]) d++; return d; }, l = walls(-1), m = walls(1), off = abs(l - m) / (l + m); if (l + m < (xe - xs) * 0.3 && abs(x - (xs + xe) / 2) > (xe - xs) * 0.3) continue;       // two holes in a hand
    const others = all.filter((o) => o !== p && o !== q && abs(o.y - y) < r * 1.2 && o.r < r * 1.8 && o.r > r * 0.5 && abs(o.x - x) > gap * 0.3 && abs(o.x - x) < gap * 2.5).length;
    const score = 1.2 - off * 1.1 - up * 1.1 - abs(Math.log(p.r / q.r)) * 0.5 - lean / gap * 0.8 - others * 0.3 + min(0.35, r / big * 7) - (gap / (l + m) > 0.75 ? 0.4 : 0) + (p.ring && q.ring ? 0.12 : 0) + (p.ring !== q.ring ? -0.3 : 0);
    if (score > 0.42 && (!best || score > best.score)) best = { score, pair: [p, q] };
  }
  if (!best) return []; const found = best.pair.map(({ x, y, r }) => ({ x, y, r }));
  // What was found may be the white or the pupil of a bigger eye: then the whole eye is the eye, if that goes for both.
  const rings = parts(dots, W).map((p) => boxOf(p, W)).filter(([a, b, c, d]) => max(c - a, d - b) < big * 0.26 && c - a < (d - b) * 2 && d - b < (c - a) * 2.2);
  const wider = found.map((e) => { const o = rings.filter(([a, b, c, d]) => e.x > a && e.x < c && e.y > b - 1 && e.y < d + 1 && max(c - a, d - b) / 2 > e.r * 1.15).sort((p, q) => q[2] - q[0] - p[2] + p[0])[0]; return o && { x: (o[0] + o[2]) / 2, y: (o[1] + o[3]) / 2, r: max(o[2] - o[0], o[3] - o[1]) / 2 }; });
  return wider[0] && wider[1] && max(wider[0].r, wider[1].r) < min(wider[0].r, wider[1].r) * 1.5 && wider[1].x - wider[0].x > (wider[0].r + wider[1].r) * 0.8 ? wider : found;
}

// Figures as creatures that stand on the table, as they lay on the paper: { who: [{ seed, ops: [{ stroke, color, paint }] }],
// box, rect }. box is the part of the photo they were on, [x, y, w, h], and rect where that lies on the table, [x0, y0, x1, y1].
// pack is the kit's packPaint, line makes an outline simpler, colors are the page's clays: the nearest is the creature's
// own. A drawing nobody coloured in gets one of them, so that it is not all white.
const COATS = ['tomato', 'sky', 'mustard', 'leaf', 'pink', 'plum'], rgb = (c) => [c >> 16, (c >> 8) & 255, c & 255], vivid = (c) => max(...rgb(c)) - min(...rgb(c)), lively = (c) => vivid(c) > 38;
export function toOps({ who }, { pack, colors, line = (p) => p, half = 1.3, first = 0 }) {
  if (!who.length) return { who: [] }; const x0 = min(...who.map((g) => g.box[0])), y0 = min(...who.map((g) => g.box[1])), x1 = max(...who.map((g) => g.box[2])), y1 = max(...who.map((g) => g.box[3]));
  const k = min((who.length > 1 ? 2.3 : 1.95) / (y1 - y0 || 1), half * 1.85 / (x1 - x0 || 1)), at = (x, y) => [(x - (x0 + x1) / 2) * k, (y1 - y) * k + 0.02];
  const named = (c) => { const v = rgb(c); return Object.keys(colors).reduce((a, n) => { const d = rgb(colors[n]).reduce((s, w, i) => s + (w - v[i]) ** 2, 0); return d < a[1] ? [n, d] : a; }, ['bone', Infinity])[0]; };
  return { box: [x0, y0, x1 - x0, y1 - y0], rect: [...at(x0, y1), ...at(x1, y0)], who: who.map((g, i) => {
    const clay = [...g.palette], scale = g.scale ?? 1; let coat = named(g.pen ?? clay[0]); if (!g.painted) { coat = lively(g.pen) ? coat : COATS[(first + i) % COATS.length]; clay[0] = lively(g.pen) ? tint(g.pen, 0.55) : tint(colors[coat], 0.22); for (let l = 1; l < clay.length; l++) if (max(...rgb(clay[l])) - min(...rgb(clay[l])) < 30) clay[l] = colors.liquorice; }
    const stroke = line(g.outline.map(([x, y]) => at((x + 0.5) * scale + g.x, (y + 0.5) * scale + g.y))), xs = stroke.map((p) => p[0]), foot = [(min(...xs) + max(...xs)) / 2, min(...stroke.map((p) => p[1]))], from = (x, y) => { const p = at(x, y); return [p[0] - foot[0], p[1] - foot[1]]; };
    const [a, d] = from(g.x, g.y), [c, b] = from(g.x + g.w * scale, g.y + g.h * scale);
    return { seed: (first * 31 + i * 7 + 3) % 250 + 1, ops: [{ stroke, color: coat, paint: { size: [g.w, g.h], rect: [a, b, c, d], colors: clay, sheet: pack(g.labels, g.w), eyes: g.eyes.map((e) => [...from(e.x + g.x + 0.5, e.y + g.y + 0.5), e.r * k]) } }] };
  }) };
}
const tint = (c, k) => rgb(c).reduce((s, v) => (s << 8) | round(v * (1 - k) + 255 * k), 0);

// What to make of a photo. Somebody drawn alone gets up alone. A page full of things, or one where nobody can be told
// from the rest, comes as it is: the whole picture. The page offers the other way as well.
export function read(photo, how = 'auto') {
  if (how === 'whole') return picture(photo);
  const page = (f) => ((f.rim > 0.02 || f.groups > 1) && !(f.line && f.kept > 0.85) && f.wide > 0.75 && f.high > 0.65 && f.ink > 0.2 && (f.wide * photo.width > f.high * photo.height * 0.95 || f.rim > 0.3)) || f.rim > (f.line && f.kept > 0.85 ? 1.5 : 0.5) || f.share < 0.4 || (f.kept4 < 0.5 && f.ink > 0.07) || f.other > 0.5 || (f.off > 0.04 && f.mine < f.off * 0.6) || (f.groups > 4 && f.ink > 0.12);
  const found = cutout(photo, { page: how === 'figure' ? null : page }); if (found.page) return Object.assign(picture(photo), { facts: found.facts, solo: found.facts.kept4 > 0.6 && !(found.facts.rim > 0.5 && found.facts.ink > 0.2) });
  return found.who.length || found.empty ? found : picture(photo);
}
