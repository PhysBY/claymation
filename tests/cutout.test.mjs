// A photo of a drawing, cut out: whatever the light, the table and the paper, who was drawn is found whole, in the
// colours of the pen, and a sheet with nothing on it has nobody. Nothing here needs a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cutout, picture, read, toOps } from '../site/draw/cutout.js';
import { packPaint, unpackPaint, doodle } from '../skills/claymation/assets/lib/claydoodle.js';
import { COLORS } from '../skills/claymation/assets/scenes/doodle.js';

// A photo made here: paper in some light, and strokes of a pen on it.
const PAPER = [233, 230, 222], W = 360, H = 480;
function photo(strokes, { light = () => 1, paper = PAPER, rules = false, table = 0, grain = 5 } = {}) {
  const px = new Float32Array(W * H * 3); let n = 11; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const off = x < table || y < table || x >= W - table || y >= H - table; for (let k = 0; k < 3; k++) px[(x + W * y) * 3 + k] = off ? [96, 66, 44][k] : rules && y % 24 < 2 ? [176, 192, 214][k] : paper[k]; }
  const dab = (x, y, r, c) => { for (let b = Math.floor(y - r); b <= y + r; b++) for (let a = Math.floor(x - r); a <= x + r; a++) if (a >= 0 && b >= 0 && a < W && b < H && Math.hypot(a - x, b - y) <= r) for (let k = 0; k < 3; k++) px[(a + W * b) * 3 + k] = c[k]; };
  for (const { line, color = [40, 38, 46], r = 2.2, fill } of strokes) {
    if (fill) for (let y = 0; y < H; y++) { const xs = []; line.forEach(([ax, ay], i) => { const [bx, by] = line[(i + 1) % line.length]; if (ay > y !== by > y) xs.push(ax + (y - ay) * (bx - ax) / (by - ay)); }); xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil(xs[i]); x <= xs[i + 1]; x++) for (let k = 0; k < 3; k++) px[(x + W * y) * 3 + k] = color[k]; }
    line.forEach(([bx, by], i) => { if (!i) return; const [ax, ay] = line[i - 1], m = Math.ceil(Math.hypot(bx - ax, by - ay)); for (let j = 0; j <= m; j++) dab(ax + (bx - ax) * j / m, ay + (by - ay) * j / m, r, color); });
  }
  const data = new Uint8ClampedArray(W * H * 4); for (let q = 0; q < W * H; q++) { const l = light((q % W) / W, Math.floor(q / W) / H); for (let k = 0; k < 3; k++) data[q * 4 + k] = px[q * 3 + k] * l + rnd() * grain; data[q * 4 + 3] = 255; }
  return { data, width: W, height: H };
}
const ring = (x, y, rx, ry = rx, a = 0, b = 2) => Array.from({ length: 60 }, (_, i) => { const t = (a + (b - a) * i / 59) * Math.PI; return [x + Math.cos(t) * rx, y + Math.sin(t) * ry]; });
const face = [{ line: ring(180, 200, 80) }, { line: ring(150, 185, 5), r: 3 }, { line: ring(210, 185, 5), r: 3 }, { line: ring(180, 205, 40, 34, 0.2, 0.8) }], legs = [{ line: [[150, 275], [140, 380]] }, { line: [[210, 275], [222, 380]] }];
const isWhole = (p, what) => {
  const { who } = read(p); assert.equal(who.length, 1, `${what}: one figure`); const [g] = who, [x0, y0, x1, y1] = g.box;
  assert.ok(!g.whole, `${what}: cut out`); assert.ok(Math.abs(x0 - 98) < 10 && Math.abs(x1 - 262) < 10 && Math.abs(y0 - 118) < 10 && Math.abs(y1 - 382) < 10, `${what}: head to foot, ${g.box}`);
  assert.equal(g.mask[(180 - g.x) + g.w * (240 - g.y)], 1, `${what}: the head is solid`); assert.equal(g.mask[(180 - g.x) + g.w * (350 - g.y)], 0, `${what}: no clay between the legs`); assert.equal(g.eyes.length, 2, `${what}: eyes`); return g;
};

test('a figure is found whole in any light, on ruled paper and with a table round it', () => {
  const all = [...face, ...legs]; isWhole(photo(all), 'plain');
  isWhole(photo(all, { light: (x, y) => 1 - 0.55 * x - 0.15 * y }), 'light from one side'); isWhole(photo(all, { light: (x, y) => 0.4 + 0.1 * y }), 'a dim room');
  isWhole(photo(all, { light: (x, y) => 1 - 0.3 / (1 + Math.exp(-(x + y * 0.4 - 1) * 12)) }), 'the shadow of a hand'); isWhole(photo(all, { paper: [236, 208, 160] }), 'a yellow lamp');
  isWhole(photo(all, { rules: true }), 'ruled paper'); isWhole(photo(all, { table: 26 }), 'a table round it');
});

test('what was coloured in keeps its colours, and what was not gets a clay of its own', () => {
  const green = [70, 165, 85], g = isWhole(photo([{ line: ring(180, 200, 80), fill: true, color: green }, ...face, ...legs]), 'green'); assert.ok(g.painted);
  const at = g.palette[g.labels[(180 - g.x) + g.w * (160 - g.y)]], [r, gr, b] = [at >> 16, (at >> 8) & 255, at & 255]; assert.ok(gr > r + 40 && gr > b + 40, `green clay, ${at.toString(16)}`);
  const { who: [one] } = toOps(read(photo([...face, ...legs])), { pack: packPaint, colors: COLORS }), { color, paint } = one.ops[0]; assert.ok(color in COLORS); assert.notEqual(color, 'bone'); assert.equal(paint.eyes.length, 2);
});

test('a page full of things comes as the whole picture, and either way can be asked for', () => {
  const sky = { line: [[0, 20], [359, 20], [359, 90], [0, 90], [0, 20]], fill: true, color: [90, 160, 230] }, grass = { line: [[0, 400], [359, 400], [359, 470], [0, 470], [0, 400]], fill: true, color: [80, 170, 70] }, wall = { line: [[60, 200], [300, 200], [300, 402], [60, 402], [60, 200]], fill: true, color: [220, 80, 60] }, pole = { line: [[180, 85], [180, 205]], r: 6 };
  const p = photo([sky, grass, wall, pole]), found = read(p); assert.ok(found.who[0].whole); assert.ok(!read(p, 'figure').who[0].whole); assert.ok(read(photo(face), 'whole').who[0].whole);
  assert.equal(picture(p).who[0].labels.length, found.who[0].w * found.who[0].h);
});

test('a sheet with nothing on it has nobody', () => {
  for (const [what, p] of [['a sheet', photo([])], ['ruled paper', photo([], { rules: true })], ['a dark room', photo([], { light: () => 0.05 })], ['uneven light', photo([], { light: (x) => 1 - 0.6 * x })]]) { const f = read(p); assert.ok(f.empty && !f.who.length, what); assert.ok(cutout(p).empty); }
});

test('on the table it stands where it was drawn, fits, and its sheet goes round unchanged', () => {
  const found = read(photo([...face, ...legs])), { who, box, rect } = toOps(found, { pack: packPaint, colors: COLORS, half: 1.3 }), { stroke, paint } = who[0].ops[0], xs = stroke.map((p) => p[0]), ys = stroke.map((p) => p[1]);
  assert.ok(Math.min(...ys) > -0.1 && Math.max(...ys) < 2.1 && Math.max(...xs.map(Math.abs)) < 1.3); assert.ok(Math.abs(box[2] / box[3] - (rect[2] - rect[0]) / (rect[3] - rect[1])) < 0.01, 'the print has the shape of its place');
  assert.deepEqual(unpackPaint(paint.sheet, ...paint.size), Uint8Array.from(found.who[0].labels)); assert.ok(paint.sheet.length < 4000, 'small enough for a link');
  const d = doodle([], { seed: 1 }); d.add({ points: stroke, color: COLORS.sky, paint }); assert.equal(d.eyes.length, 2); assert.ok(d.pieces[0].mesh.material.map); assert.ok(d.height > 1.5); d.dispose();
});

test('a limb as thin as a pencil line stays one piece and does not fill its box', () => {
  const y = [...Array.from({ length: 40 }, (_, i) => [-0.02 + i * 0.001, 2 - i * 0.05]), ...Array.from({ length: 40 }, (_, i) => [0.05 - 0 * i, 0.02 + i * 0.05])], d = doodle([], { seed: 2, eyes: false }), w = 4, h = 8;
  const p = d.add({ points: [...y, y[0]], color: COLORS.sky, paint: { size: [w, h], rect: [-0.1, 0, 0.1, 2], colors: [COLORS.sky], sheet: packPaint(new Uint8Array(w * h), w), eyes: [] } }); const [x0, , , x1] = p.bounds; assert.ok(p.surface(0, 1) > 0); assert.ok(!(p.surface(x0 + 0.001, 1) > 0) && !(p.surface(x1 - 0.001, 1) > 0)); d.dispose();
});

test('a photo taken so close that a hand and the table reach its edge still has the whole figure', () => {
  const pen = { color: [40, 90, 190], r: 6 }, p = photo([{ line: ring(180, 210, 105), ...pen }, { line: ring(140, 180, 9), ...pen }, { line: ring(220, 180, 9), ...pen }, { line: ring(180, 220, 55, 45, 0.15, 0.85), ...pen }, { line: [[284, 220], [359, 170]], ...pen }, { line: [[76, 220], [6, 190]], ...pen }, { line: [[150, 312], [145, 440]], ...pen }, { line: [[210, 312], [215, 440]], ...pen }, { line: [[0, 200], [22, 479], [0, 479], [0, 200]], fill: true, color: [150, 84, 60], r: 1 }]);
  const { who: [g] } = read(p, 'figure'), [x0, y0, x1, y1] = g.box; assert.ok(x0 < 80 && x1 > 280 && y0 < 112 && y1 > 430, `all of it, ${g.box}`);
});

test('a pale crayon run to and fro colours the shape, and a strong line drawn all over a body does not', () => {
  const heart = ring(180, 240, 110, 100), zigzag = Array.from({ length: 27 }, (_, i) => { const x = 78 + i * 8, half = Math.sqrt(Math.max(0, 1 - ((x - 180) / 110) ** 2)) * 96; return [x, 240 + (i % 2 ? half : -half)]; });
  const drawn = (color, r) => read(photo([{ line: heart, color, r }, { line: zigzag, color, r }]), 'figure').who[0], of = (g) => new Set(Array.from(g.mask, (v, q) => (v ? g.palette[g.labels[q]] : null)).filter((c) => c != null));
  const pale = drawn([238, 150, 168], 1.8); assert.ok(pale.painted); assert.equal(of(pale).size, 1, 'one clay, the colour of the crayon');
  const strong = drawn([40, 80, 170], 1.8); assert.ok(of(strong).size > 1, 'the lines are still to be seen');
});

test('a hand drawn up to where the table shows keeps its figure, and the table is left behind', () => {
  const p = photo([...face, ...legs, { line: [[100, 200], [10, 240]] }].map((s) => ({ ...s, color: [40, 84, 168], r: 5 })));
  for (let y = 130; y < H; y++) for (let x = 0; x < (y - 130) * 0.12; x++) [150, 84, 58].forEach((v, k) => { p.data[(x + W * y) * 4 + k] = v; });
  const { who } = read(p); assert.equal(who.length, 1); const [g] = who; assert.ok(!g.whole, 'cut out'); assert.ok(g.box[0] < 20, `the whole arm, ${g.box}`);
  const at = (g.x < 0 ? 0 : g.x), low = [...Array(20).keys()].filter((x) => g.mask[(x + at - g.x) + g.w * Math.min(g.h - 1, 400 - g.y)]).length; assert.equal(low, 0, 'no table');
  for (const c of g.palette) assert.ok(!((c >> 16) > (c & 255) + 40), `no clay the colour of the table, ${c.toString(16)}`);
});

test('a dark outline coloured in is coloured all over, and white left on purpose stays white', () => {
  const body = ring(180, 200, 80), blue = [90, 150, 225], dark = [34, 32, 40], hatch = Array.from({ length: 24 }, (_, i) => [100 + i * 7, i % 2 ? 125 : 275]);
  const inside = hatch.map(([x, y]) => { const r = Math.sqrt(Math.max(0, 74 ** 2 - (x - 180) ** 2)); return [x, y < 200 ? 200 - r : 200 + r]; }).filter(([x]) => Math.abs(x - 180) < 72);
  const { who: [g] } = read(photo([{ line: inside, color: blue, r: 3 }, { line: ring(180, 225, 30, 18), fill: true, color: [233, 230, 222] }, { line: ring(180, 225, 30, 18), color: dark, r: 3 }, { line: body, color: dark, r: 4 }, ...legs.map((l) => ({ ...l, color: dark, r: 4 }))]));
  const clay = (x, y) => { const c = g.palette[g.labels[(x - g.x) + g.w * (y - g.y)]]; return [c >> 16, (c >> 8) & 255, c & 255]; }, isBlue = ([r, , b]) => b > r + 50;
  let n = 0, hit = 0; for (let y = 140; y < 195; y += 3) for (let x = 130; x < 230; x += 3) { n++; hit += isBlue(clay(x, y)); } assert.ok(hit > n * 0.95, `coloured all over, ${hit} of ${n}`);
  const mouth = clay(180, 225); assert.ok(Math.min(...mouth) > 200, `the mouth is white, ${mouth}`);
});
