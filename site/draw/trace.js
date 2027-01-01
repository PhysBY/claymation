// A photo of a drawing, read as the lines somebody would have drawn on the page. Light on paper is never even, so the
// paper is found first and everything is measured against it; then the ink, whose ink belongs together, and for each
// drawing its body, its arms and legs, and what is drawn on it. It all happens in the page: the photo goes nowhere.
import { distance, spread, edge, lengthOf } from './mend.js';

const { min, max, abs, hypot, round, floor, ceil, PI } = Math;
const TILE = 16, MOST = 5, LINES = 26;

// What colour the paper is at every place: the bright part of each little square. A square that is all crayon or all
// table says nothing about the paper, so it takes the word of the squares around it.
function paperOf(px, w, h) {
  const nx = ceil(w / TILE), ny = ceil(h / TILE), tiles = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const seen = []; for (let y = j * TILE; y < min(h, (j + 1) * TILE); y += 2) for (let x = i * TILE; x < min(w, (i + 1) * TILE); x += 2) { const q = (x + w * y) * 3; seen.push([px[q] + px[q + 1] + px[q + 2], q]); }
    seen.sort((a, b) => b[0] - a[0]); const some = seen.slice(floor(seen.length * 0.05), max(1, floor(seen.length * 0.4)) + 1), c = [0, 0, 0]; for (const [, q] of some) for (let k = 0; k < 3; k++) c[k] += px[q + k] / some.length;
    tiles.push({ c, l: (c[0] + c[1] + c[2]) / 3 });
  }
  const bright = [...tiles].sort((a, b) => b.l - a.l).slice(0, ceil(tiles.length * 0.4)), tint = [0, 1, 2].map((k) => bright.map((t) => t.c[k] / (t.l || 1)).sort((a, b) => a - b)[bright.length >> 1]);
  const top = bright[floor(bright.length * 0.1)].l, plain = (t) => t.l > top * 0.38 && t.c.every((v, k) => abs(v / (t.l || 1) - tint[k]) < 0.085);
  if (top < 30) return null;                        // a picture of the dark
  let known = tiles.map((t, q) => { if (!plain(t)) return null; const i = q % nx, j = floor(q / nx); let near = 0; for (let b = max(0, j - 2); b <= min(ny - 1, j + 2); b++) for (let a = max(0, i - 2); a <= min(nx - 1, i + 2); a++) if (plain(tiles[a + nx * b])) near = max(near, tiles[a + nx * b].l); return t.l > near * 0.8 ? t.c : null; });
  for (let pass = 0; pass < nx + ny && known.some((c) => !c); pass++) known = known.map((c, q) => {
    if (c) return c; const i = q % nx, j = floor(q / nx), by = [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < nx && b < ny).map(([a, b]) => known[a + nx * b]).filter(Boolean);
    return by.length ? [0, 1, 2].map((k) => by.reduce((s, c2) => s + c2[k], 0) / by.length) : null;
  });
  return (x, y, k) => { const u = min(nx - 1, max(0, (x - TILE / 2) / TILE)), v = min(ny - 1, max(0, (y - TILE / 2) / TILE)), i = floor(u), j = floor(v), a = u - i, b = v - j, at = (p, q) => known[min(nx - 1, p) + nx * min(ny - 1, q)]?.[k] ?? 255; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
}

// The clay nearest to a colour of ink, as it would be on white paper. Nothing for the paper itself.
export function clayFor(r, g, b) {
  const hi = max(r, g, b), lo = min(r, g, b), c = hi - lo; if (1 - lo < 0.13) return null;
  if (c < 0.07 || hi < 0.3 || (hi < 0.72 && c < 0.2 * hi)) return 'liquorice';
  const hue = ((hi === r ? (g - b) / c : hi === g ? 2 + (b - r) / c : 4 + (r - g) / c) * 60 + 360) % 360;
  if (hue < 24 || hue >= 338) return hi > 0.84 && lo > 0.5 ? 'pink' : 'tomato';
  if (hue < 68) return 'mustard'; if (hue < 170) return 'leaf'; if (hue < 252) return 'sky'; if (hue < 300) return 'plum';
  return hi > 0.7 ? 'pink' : 'plum';
}

const parts = (set, nx) => { const left = Uint8Array.from(set), out = []; for (let q = 0; q < left.length; q++) if (left[q]) { const p = flood(q, left, nx); out.push(p); } return out; };
// One piece of a set, corners included, taken out of it. A list of places is much smaller than a sheet for each.
function flood(from, left, nx) {
  const all = [from]; left[from] = 0;
  for (let i = 0; i < all.length; i++) { const q = all[i], x = q % nx; for (let dy = -nx; dy <= nx; dy += nx) for (let dx = -1; dx <= 1; dx++) { const n = q + dy + dx; if (n >= 0 && n < left.length && left[n] && abs((n % nx) - x) < 2) { left[n] = 0; all.push(n); } } }
  return all;
}
const sheet = (list, n) => { const s = new Uint8Array(n); for (const q of list) s[q] = 1; return s; };
const not = (s) => s.map((v) => (v ? 0 : 1));
const grow = (s, r, nx, ny) => distance(s, nx, ny).map((v) => (v <= r ? 1 : 0)), shrink = (s, r, nx, ny) => distance(not(s), nx, ny).map((v) => (v > r ? 1 : 0));
const into = (floats) => Uint8Array.from(floats);

// Down to a line one place wide (Zhang and Suen), which is where the pen went.
function thin(set, nx) {
  const s = Uint8Array.from(set); let some = []; for (let q = 0; q < s.length; q++) if (s[q]) some.push(q);
  for (let again = true; again;) {
    again = false;
    for (const turn of [0, 1]) {
      const go = []; for (const q of some) {
        if (!s[q]) continue; const a = s[q - nx], b = s[q - nx + 1], c = s[q + 1], d = s[q + nx + 1], e = s[q + nx], f = s[q + nx - 1], g = s[q - 1], h = s[q - nx - 1], n = a + b + c + d + e + f + g + h;
        if (n < 2 || n > 6) continue; const flips = (!a && b) + (!b && c) + (!c && d) + (!d && e) + (!e && f) + (!f && g) + (!g && h) + (!h && a); if (flips !== 1) continue;
        if (turn ? (a && c && g) || (a && e && g) : (a && c && e) || (c && e && g)) continue; go.push(q);
      }
      for (const q of go) s[q] = 0; if (go.length) again = true;
    }
    some = some.filter((q) => s[q]);
  }
  return s;
}
// The line one place wide as pen strokes: from end to end, straight on where lines cross.
function strokes(bones, nx, least) {
  const left = Uint8Array.from(bones), ways = [-nx, 1, nx, -1, -nx + 1, nx + 1, nx - 1, -nx - 1], next = (q, s) => ways.map((d) => q + d).filter((n) => s[n]), out = [];
  const walk = (q) => {
    const line = [q]; left[q] = 0;
    for (;;) { const at = line.at(-1), go = next(at, left); if (!go.length) break; const back = line[max(0, line.length - 7)], dx = (at % nx) - (back % nx), dy = floor(at / nx) - floor(back / nx);
      const best = go.reduce((a, n) => { const s = ((n % nx) - (at % nx)) * dx + (floor(n / nx) - floor(at / nx)) * dy; return s > a[1] ? [n, s] : a; }, [go[0], -Infinity])[0]; for (const n of go) if (n !== best && line.length > 1 && next(n, left).length < 2) left[n] = 0; left[best] = 0; line.push(best); }
    return line;
  };
  const all = []; for (let q = 0; q < bones.length; q++) if (bones[q]) all.push(q);
  for (const q of [...all.filter((n) => next(n, bones).length === 1), ...all]) if (left[q]) { let line = walk(q); const more = next(q, left).length ? walk(next(q, left)[0]) : []; line = [...more.reverse(), ...line]; if (line.length >= least) out.push(line); }
  return out;
}
const soft = (line, closed, passes) => { for (let n = 0; n < passes; n++) line = line.map((p, i) => (!closed && (!i || i === line.length - 1) ? p : [0, 1].map((k) => p[k] / 2 + (line.at(i - 1)[k] + line[(i + 1) % line.length][k]) / 4))); return line; };
// Round the outside of one piece, as a line that closes.
function outline(set, nx, passes = 5) { let line = edge(set, nx).map((q) => [q % nx, floor(q / nx)]); line = soft(line, true, passes); if (line.length > 40) line = line.filter((_, i) => i % 2 === 0); line.push(line[0]); return line; }
const boxOf = (list, nx) => { let a = Infinity, b = Infinity, c = -1, d = -1; for (const q of list) { const x = q % nx, y = floor(q / nx); a = min(a, x); c = max(c, x); b = min(b, y); d = max(d, y); } return [a, b, c, d]; };

// Feint lines or squares printed on the paper: long, straight and lighter than any pen. Returns how dark they are.
function ruled(ink, dark, w, h) {
  const worst = []; for (const [n, m, at] of [[h, w, (i, j) => i + w * j], [w, h, (j, i) => j + w * i]]) {
    let most = []; for (let tilt = -0.2; tilt <= 0.2; tilt += 0.01) {
      const hits = new Uint16Array(n * 2), from = round(n / 2); for (let j = 0; j < n; j++) for (let i = 0; i < m; i += 2) { const q = at(i, j); if (ink[q]) hits[round(j + (i - m / 2) * tilt) + from]++; }
      const rows = []; for (let r = 1; r < hits.length - 1; r++) { const v = hits[r] + max(hits[r - 1], hits[r + 1]); if (v > m * 0.5 * 0.36 && hits[r] >= hits[r - 1] && hits[r] > hits[r + 1]) rows.push(r - from); }
      if (rows.length > most.length) most = rows.map((r) => [r, tilt]);
    }
    if (most.length < 5) continue; const shades = []; for (const [r, tilt] of most) for (let i = 0; i < m; i += 2) { const j = round(r - (i - m / 2) * tilt); if (j >= 0 && j < n) { const q = at(i, j); if (ink[q]) shades.push(dark[q]); } }
    shades.sort((a, b) => a - b); worst.push(shades[floor(shades.length * 0.8)]);
  }
  return max(0, ...worst);
}

// { width, height, data } as a canvas gives them, about 480 places along its longer side. Returns the drawings, biggest
// first: { lines: [{ points, color, closed, width }], box }, the body first, points in places with y down, and the pen's
// width. color is null for a shape that was left white: it can be any clay.
export function trace({ data, width: w, height: h }) {
  const n = w * h, size = max(w, h), px = new Float32Array(n * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) { let s = 0, c = 0; for (let b = max(0, y - 1); b <= min(h - 1, y + 1); b++) for (let a = max(0, x - 1); a <= min(w - 1, x + 1); a++) { const m = (a === x ? 2 : 1) * (b === y ? 2 : 1); s += data[(a + w * b) * 4 + k] * m; c += m; } px[(x + w * y) * 3 + k] = s / c; }
  const paper = paperOf(px, w, h); if (!paper) return { who: [], pen: 0 }; const dark = new Float32Array(n), ink = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = x + w * y; let lo = 1; for (let k = 0; k < 3; k++) { const v = min(1, px[q * 3 + k] / max(8, paper(x, y, k))); px[q * 3 + k] = v; lo = min(lo, v); } dark[q] = 1 - lo; }
  // How dark is ink? Darker than the grain of the paper, and than lines that are printed on it.
  const calm = Float32Array.from(dark).sort(), grain = calm[floor(n * 0.5)]; let least = min(0.2, max(0.1, grain * 3 + 0.03));
  const inked = () => { for (let q = 0; q < n; q++) ink[q] = dark[q] > least && !table[q] ? 1 : 0; };
  // Whatever is broad and runs off the picture is the table, a shadow or a thumb.
  const table = new Uint8Array(n); inked(); const broad = into(shrink(ink, 4, w, h)), lines = Uint8Array.from(ink);
  for (const p of parts(broad, w)) if (p.some((q) => q % w < 7 || q % w > w - 8 || q < w * 7 || q >= n - w * 7)) for (const q of p) table[q] = 1;
  if (table.includes(1)) { table.set(into(grow(table, 7, w, h))); inked(); } const thickest = into(grow(broad, 5, w, h)); for (let q = 0; q < n; q++) lines[q] = ink[q] && !thickest[q] ? 1 : 0;
  const feint = ruled(lines, dark, w, h); if (feint && feint < 0.45) { least = feint + 0.05; inked(); }
  const clean = new Uint8Array(n); let blobs = parts(ink, w).filter((p) => p.length > 5 && !p.some((q) => q % w < 2 || q % w > w - 3 || q < w * 2 || q >= n - w * 2)); if (!blobs.length) return { who: [], pen: 0 };
  blobs = blobs.filter((p) => { let most = 0; for (const q of p) most = max(most, dark[q]); return most > least * 1.25; }); for (const p of blobs) for (const q of p) clean[q] = 1;
  const deep = distance(not(clean), w, h), bones = thin(clean, w), half = []; for (let q = 0; q < n; q++) if (bones[q] && !thickest[q]) half.push(deep[q]);
  half.sort((a, b) => a - b); const pen = half.length > 20 ? max(1.6, half[floor(half.length * 0.4)] * 2) : 4, stout = half.length > 20 ? max(pen, half[floor(half.length * 0.8)] * 2) : pen;      // what is coloured in says nothing about the pen

  // Lines that nearly meet are one drawing, and so is what lies inside another.
  const near = into(grow(clean, max(pen, size * 0.011), w, h)); let groups = parts(near, w).map((p) => ({ area: p.filter((q) => clean[q]), box: null })).filter((g) => g.area.length > 12);
  for (const g of groups) { g.box = boxOf(g.area, w); const c = {}; for (const q of g.area) { const k = clayFor(px[q * 3], px[q * 3 + 1], px[q * 3 + 2]); if (k) c[k] = (c[k] ?? 0) + 1; } g.hue = Object.keys(c).sort((p, q) => c[q] - c[p])[0]; }
  groups.sort((a, b) => (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]) - (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]));
  for (let i = 0; i < groups.length; i++) for (let k = groups.length - 1; k > i; k--) {
    const [a, b, c, d] = groups[i].box, [x0, y0, x1, y1] = groups[k].box, big = max(c - a, d - b), far = hypot(max(0, a - x1, x0 - c), max(0, b - y1, y0 - d)), small = max(x1 - x0, y1 - y0);
    if ((x0 >= a && x1 <= c && y0 >= b && y1 <= d) || (groups[i].hue === groups[k].hue && ((small < big * 0.5 && far < big * 0.07) || (small < big * 0.3 && far < big * 0.4)))) { groups[i].area.push(...groups[k].area); groups[i].box = [min(a, x0), min(b, y0), max(c, x1), max(d, y1)]; groups.splice(k, 1); k = groups.length; }
  }
  const sizeOf = ({ box: [a, b, c, d] }) => max(c - a, d - b), biggest = max(0, ...groups.map(sizeOf));
  groups = groups.filter((g) => sizeOf(g) > max(size * 0.045, biggest * 0.12)).slice(0, MOST);
  return { who: groups.map((g) => read(g, px, w, pen, stout)).filter((g) => g.lines.length), pen };
}

function read({ area, box: [bx, by, cx, cy] }, px, w, pen, stout) {
  const pad = ceil(pen * 2 + 0.1 * max(cx - bx, cy - by)) + 3, nx = cx - bx + 1 + pad * 2, ny = cy - by + 1 + pad * 2, n = nx * ny, big = max(cx - bx, cy - by), ink = new Uint8Array(n), hue = new Array(n).fill(null);
  const here = (q) => (q % w) - bx + pad + nx * (floor(q / w) - by + pad), place = (line) => line.map(([x, y]) => [x + bx - pad, y + by - pad]); for (const q of area) { const k = here(q); ink[k] = 1; hue[k] = clayFor(px[q * 3], px[q * 3 + 1], px[q * 3 + 2]); }
  const tone = (q, k) => px[((q % nx) + bx - pad + w * (floor(q / nx) + by - pad)) * 3 + k];
  const vote = (list) => { const c = {}; for (const q of list) if (hue[q]) c[hue[q]] = (c[hue[q]] ?? 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]); };
  const thick = pen * 0.5 + 1.2, far = distance(ink, nx, ny);
  // What the lines close off. Nobody closes a line quite, so small gaps are closed first and wider ones only if nothing else holds clay.
  let clay = null, rooms = [];
  for (const r of [0.6, 0.02 * big, 0.045 * big, 0.08 * big]) {
    const outside = spread(0, far.map((v) => (v > r ? 1 : 0)), nx), full = into(distance(outside, nx, ny).map((v) => (v > r ? 1 : 0))), core = into(shrink(full, thick, nx, ny)), got = parts(core, nx).filter((p) => p.length > max(20, 0.006 * big * big)), sum = got.reduce((s, p) => s + p.length, 0), had = rooms.reduce((s, p) => s + p.length, 0);
    if (sum > max(had * 1.7, 0.03 * big * big)) { rooms = got; clay = full; continue; } if (!had) continue;
    const old = sheet(rooms.flat(), n); for (const p of got) if (p.length > had * 0.08 && !p.some((q) => old[q])) {
      const room = into(grow(sheet(p, n), thick + 1, nx, ny)); let round = 0, drawn = 0; for (let q = nx; q < n - nx; q++) if (room[q] && !(room[q - 1] && room[q + 1] && room[q - nx] && room[q + nx])) { round++; drawn += far[q] < thick + 1; }
      if (drawn < round * 0.8) continue; rooms.push(p); for (let q = 0; q < n; q++) if (room[q] && full[q]) clay[q] = 1; }        // a head that was left open
  }
  const bodies = [], used = new Uint8Array(n);
  for (const p of rooms.sort((a, b) => b.length - a.length).slice(0, 9)) {
    const whole = into(grow(sheet(p, n), thick + 1, nx, ny)); let count = 0; for (let q = 0; q < n; q++) { whole[q] = whole[q] && clay[q] && !used[q] ? 1 : 0; count += whole[q]; } if (count < 30) continue;
    for (let q = 0; q < n; q++) used[q] |= whole[q]; bodies.push({ whole, count });
  }
  const lines = [], marks = [];
  for (const b of bodies) {
    const first = marks.length;
    const deep = distance(not(b.whole), nx, ny), inner = [], rim = []; for (let q = 0; q < n; q++) if (b.whole[q]) (deep[q] > pen * 1.15 + 1 ? inner : rim).push(q);
    const inked = inner.filter((q) => ink[q]), colors = vote(inked), edgeInk = vote(rim.filter((q) => ink[q]));
    const tint = colors.find(([c, k]) => c !== 'liquorice' && k > inner.length * 0.34)?.[0], filled = tint ?? (inked.length > inner.length * 0.62 ? colors[0]?.[0] : null);
    b.line = { points: place(outline(b.whole, nx)), color: filled ?? (edgeInk[0]?.[0] === 'liquorice' ? null : edgeInk[0]?.[0] ?? null), closed: true, width: 1, ink: edgeInk[0]?.[0], room: b.count }; b.filled = Boolean(filled);
    // What is drawn on it: in a shape that is coloured in, whatever has another colour, and otherwise any ink.
    const on = new Uint8Array(n), same = inked.filter((q) => hue[q] === filled), mean = [0, 1, 2].map((k) => same.reduce((s, q) => s + tone(q, k), 0) / (same.length || 1)), light = mean[0] + mean[1] + mean[2];
    for (const q of inner) { if (!ink[q] || !hue[q]) continue; if (!filled) { on[q] = 1; continue; } const c = [0, 1, 2].map((k) => tone(q, k)), off = hypot(...c.map((v, k) => v - mean[k])); on[q] = hue[q] !== filled && off > 0.3 && (c[0] + c[1] + c[2] < light - 0.1 || max(...c) - min(...c) > 0.4) ? 1 : 0; }
    if (filled) { const more = into(shrink(into(grow(on, 1, nx, ny)), 1, nx, ny)); on.set(more); }
    for (const p of parts(on, nx)) {
      if (p.length < max(4, pen * pen * 0.3)) continue; const set = sheet(p, n), [a, b0, c, d] = boxOf(p, nx), span = max(c - a, d - b0) + 1, color = vote(p)[0]?.[0]; if (!color || span < pen * 0.6) continue;
      const depths = p.map((q) => deep[q]).sort((u, v) => u - v); if (depths[p.length >> 1] < stout * 1.35 + 1) continue;                       // that is the outline itself, where it was pressed on harder
      const outside = spread(0, not(set), nx); let hole = 0; for (let y = b0; y <= d; y++) for (let x = a; x <= c; x++) { const q = x + nx * y; if (!outside[q] && !set[q]) hole++; }
      const bone = thin(set, nx), run = strokes(bone, nx, max(3, pen)), long = run.reduce((s, l) => s + l.length, 0), wide = p.length / max(1, long);
      if (hole > p.length * 0.3 && hole > pen * pen) marks.push({ on: true, points: place(outline(into(not(outside)), nx, 3)), color, closed: true, width: 1, room: p.length + hole, ring: true });
      else if (span < wide * 2.6 || long < 4) marks.push({ on: true, points: place(outline(set, nx, 2)), color, closed: true, width: 1, room: p.length, dot: true });
      else for (const l of run) marks.push({ on: true, points: place(soft(l.map((q) => [q % nx, floor(q / nx)]), false, 4)), color, closed: false, wide, room: l.length });
    }
    eyed(marks.slice(first), b.line.points);
  }
  // What sticks out is a line: an arm, a leg, a whisker.
  const taken = into(grow(used, 1.2, nx, ny)), rest = new Uint8Array(n); for (let q = 0; q < n; q++) rest[q] = ink[q] && !taken[q] ? 1 : 0;
  const loose = []; for (const l of strokes(thin(rest, nx), nx, max(4, pen * 1.6, big * (bodies.length ? 0.045 : 0.02)))) {
    const pts = soft(l.map((q) => [q % nx, floor(q / nx)]), false, 4); let wide = 0; for (const q of l) { let r = 1; while (r < pen * 3 && ink[q + r] && ink[q - r]) r++; let s = 1; while (s < pen * 3 && ink[q + s * nx] && ink[q - s * nx]) s++; wide += min(r, s) * 2 / l.length; }
    if (bodies.length) for (const end of [0, 1]) { const at = end ? pts.at(-1) : pts[0], best = reachIn(at, used, nx, pen * 2 + 4); if (best) end ? pts.push(best) : pts.unshift(best); }
    loose.push({ points: place(pts), color: vote(l)[0]?.[0] ?? null, closed: false, wide, room: l.length });
  }
  // The body comes first: the highest of the big shapes, because that is the head.
  const most = max(0, ...bodies.map((b) => b.count)), top = (b) => min(...b.line.points.map((p) => p[1])), heads = bodies.filter((b) => b.count > most * 0.35), lead = heads.length ? heads.reduce((a, b) => (top(b) < top(a) - big * 0.04 ? b : a)) : null;
  if (lead) lines.push(lead.line, ...bodies.filter((b) => b !== lead).map((b) => b.line)); loose.sort((a, b) => b.room - a.room); marks.sort((a, b) => b.room - a.room);
  lines.push(...loose.slice(0, lead ? 10 : 14), ...marks); return { lines: lines.slice(0, LINES), box: [bx, by, cx, cy] };
}
// Two small things side by side in the upper part are eyes, whether they were dots, rings or short strokes: round them
// off, and the clay will look out of them. Three in a row are buttons or stripes.
function eyed(marks, body) {
  const span = (pts) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return [min(...xs), min(...ys), max(...xs), max(...ys)]; }, [x0, y0, x1, y1] = span(body), wide = x1 - x0;
  const small = marks.map((m) => { const [a, b, c, d] = span(m.points); return { m, x: (a + c) / 2, y: (b + d) / 2, s: max(c - a, d - b) }; }).filter((q) => q.s < wide * 0.3 && q.y < y0 + (y1 - y0) * 0.58), level = (p, q) => abs(p.y - q.y) < max(wide * 0.07, min(p.s, q.s) * 0.5);
  const pairs = small.flatMap((p, i) => small.slice(i + 1).map((q) => [p, q])).filter(([p, q]) => level(p, q) && max(p.s, q.s) < 2.4 * min(p.s, q.s) + wide * 0.02 && abs(p.x - q.x) > max(p.s, q.s) * 1.05 && abs(p.x - q.x) < wide * 0.65 && !small.some((o) => o !== p && o !== q && level(o, p) && max(o.s, p.s) < 2 * min(o.s, p.s)));
  const odd = ([p, q]) => abs(Math.log((p.s + 1) / (q.s + 1))) + 2 * abs((p.x + q.x - x0 - x1) / 2 / wide) + 0.5 * (p.y - y0) / (y1 - y0);       // the most alike, in the middle and high up
  if (pairs.length) for (const { m, x, y, s } of pairs.sort((p, q) => odd(p) - odd(q))[0]) { const r = max(1.5, min(s * 0.5, wide * 0.075)); Object.assign(m, { closed: true, dot: true, color: 'liquorice', width: 1, points: Array.from({ length: 13 }, (_, i) => [x + Math.cos(i * PI / 6) * r, y + Math.sin(i * PI / 6) * r]) }); }
}
function reachIn([x, y], set, nx, far) { let best = null, d = far; const r = ceil(far); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = round(x) + i + nx * (round(y) + j), l = hypot(i, j); if (l < d && set[q]) { d = l; best = [round(x) + i * 1.5, round(y) + j * 1.5]; } } return best; }

// Where all that stands on the table: as it lay on the paper, its lowest foot on the ground, as large as there is room
// for. all is what the page calls lines, with the body of each first: [[{ points, color, closed, width }], ...]. box is
// the part of the photo they are on, [x, y, w, h], and rect where that lies on the table, [x0, y0, x1, y1].
const CLAYS = ['tomato', 'sky', 'mustard', 'leaf', 'pink', 'plum'];
export function onTable({ who }, { half = 1.3, first = 0 } = {}) {
  if (!who.length) return { all: [] }; const all = who.map((g) => g.lines.flatMap((l) => l.points)), xs = all.flat().map((p) => p[0]), ys = all.flat().map((p) => p[1]), x0 = min(...xs), x1 = max(...xs), y1 = max(...ys), tall = who.length > 1 ? 2.3 : 1.75;
  const k = min(tall / (y1 - min(...ys) || 1), half * 1.8 / (x1 - x0 || 1)), at = ([x, y]) => [(x - (x0 + x1) / 2) * k, (y1 - y) * k + 0.02], worn = new Set(who.flatMap((g) => g.lines.map((l) => l.color)));
  let turn = first; const free = () => { for (let i = 0; i < CLAYS.length; i++) { const c = CLAYS[turn++ % CLAYS.length]; if (!worn.has(c)) return c; } return CLAYS[turn++ % CLAYS.length]; };
  const margin = 0.07 * max(x1 - x0, y1 - min(...ys)), box = [x0 - margin, min(...ys) - margin, x1 - x0 + margin * 2, y1 - min(...ys) + margin * 2], [a, d] = at([box[0], box[1]]), [c, b] = at([box[0] + box[2], box[1] + box[3]]);
  return { box, rect: [a, b, c, d], all: who.map(({ lines }) => {
    const lead = lines[0].color ?? null, clay = lead && !(lead === 'liquorice' && !lines[0].closed) ? lead : free();
    return lines.map((l, i) => {
      let points = l.points.map(at), color = i && !l.closed && !l.on && (l.color ?? 'liquorice') === 'liquorice' && lead !== clay ? clay : l.color ?? clay; if (!i) color = clay; else if (l.on && color === clay) color = clay === 'liquorice' ? 'bone' : 'liquorice';
      if (l.closed && l.dot) { const c = [0, 1].map((n) => points.reduce((s, p) => s + p[n], 0) / points.length), r = points.reduce((s, p) => s + hypot(p[0] - c[0], p[1] - c[1]), 0) / points.length; if (r < 0.034) points = Array.from({ length: 13 }, (_, n) => [c[0] + Math.cos(n * PI / 6) * 0.036, c[1] + Math.sin(n * PI / 6) * 0.036]); }
      return { points, color, closed: l.closed, width: l.closed ? 1 : round(min(2, max(l.on ? 0.5 : 0.8, (l.wide ?? 4) * k / 0.07)) * 10) / 10 };
    });
  }) };
}
