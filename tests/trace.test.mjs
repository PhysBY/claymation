// A photo of a drawing, read as lines: whatever the light, the table and the paper, what was drawn is found, and
// nothing is made up where there is no drawing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { trace, onTable, clayFor } from '../site/draw/trace.js';

// A photo made here: paper in some light, and strokes of a pen on it.
const W = 360, H = 480, PAPER = [246, 244, 238], BLACK = [30, 28, 32];
function photo(strokes, { light = () => 1, paper = PAPER, rules = false, table = 0, grain = 5 } = {}) {
  const data = new Uint8ClampedArray(W * H * 4), drawn = new Array(W * H); let n = 11; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const over = (points, r, is, color) => { const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]); for (let y = Math.floor(Math.min(...ys) - r); y <= Math.max(...ys) + r; y++) for (let x = Math.floor(Math.min(...xs) - r); x <= Math.max(...xs) + r; x++) if (is([x, y])) drawn[x + W * y] = color; };
  for (const { line, pen = 2, color = BLACK, fill } of strokes) if (fill) over(line, 0, (p) => inside(p, line), color); else for (let i = 1; i < line.length; i++) over([line[i - 1], line[i]], pen, (p) => near(p, line[i - 1], line[i]) < pen, color);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const off = x < table || y < table || x >= W - table || y >= H - table, c = off ? [92, 60, 40] : drawn[x + W * y] ?? (rules && y % 24 < 1 ? [205, 214, 228] : paper);
    for (let k = 0; k < 3; k++) data[(x + W * y) * 4 + k] = c[k] * light(x / W, y / H) + (rnd() - 0.5) * 2 * grain; data[(x + W * y) * 4 + 3] = 255;
  }
  return { data, width: W, height: H };
}
const near = ([x, y], [a, b], [c, d]) => { const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1))); return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)); };
const inside = ([x, y], line) => { let is = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const [a, b] = line[i], [c, d] = line[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) is = !is; } return is; };
const ring = (x, y, r, s = r, from = 0, to = 2) => Array.from({ length: 25 }, (_, i) => { const a = (from + (to - from) * i / 24) * Math.PI; return [x + Math.cos(a) * r, y + Math.sin(a) * s]; });

const face = [{ line: ring(180, 200, 80) }, { line: ring(155, 180, 5), pen: 3 }, { line: ring(205, 180, 5), pen: 3 }, { line: ring(180, 210, 36, 30, 0.15, 0.85) }, { line: [[150, 274], [146, 360]] }, { line: [[210, 274], [214, 360]] }];
const read = (p) => trace(p).who, of = (lines, f) => lines.filter(f).length;
function isFace(who, what) {
  assert.equal(who.length, 1, `${what}: one drawing`); const [{ lines }] = who, xs = lines[0].points.map((p) => p[0]), ys = lines[0].points.map((p) => p[1]);
  assert.ok(lines[0].closed, `${what}: the head holds clay`); assert.ok(Math.abs(Math.min(...xs) - 100) < 6 && Math.abs(Math.max(...xs) - 260) < 6 && Math.abs(Math.min(...ys) - 120) < 6, `${what}: as large as it was drawn`);
  assert.equal(of(lines, (l) => l.dot), 2, `${what}: two eyes`); assert.equal(of(lines, (l) => l.on && !l.closed), 1, `${what}: a mouth`); assert.equal(of(lines, (l) => !l.on && !l.closed), 2, `${what}: two legs`);
}

test('a face with legs is read the same on any paper in any light', () => {
  isFace(read(photo(face)), 'plain');
  isFace(read(photo(face, { light: (x, y) => 1 - 0.55 * x - 0.15 * y })), 'light from one side');
  isFace(read(photo(face, { light: (x, y) => 0.4 + 0.1 * y })), 'a dim room');
  isFace(read(photo(face, { light: (x, y) => 1 - 0.3 / (1 + Math.exp(-(x + y * 0.4 - 1) * 12)) })), 'the shadow of a hand');
  isFace(read(photo(face, { paper: [236, 208, 160] })), 'a yellow lamp');
  isFace(read(photo(face, { rules: true })), 'ruled paper');
  isFace(read(photo(face, { table: 26 })), 'a table round it');
});

test('a head that was not quite closed still holds clay', () => {
  const [{ lines }] = read(photo([{ line: ring(180, 200, 80, 80, 0.05, 1.95) }, ...face.slice(1)])); assert.ok(lines[0].closed); assert.equal(of(lines, (l) => l.dot), 2);
});

test('what was coloured in is that colour, and keeps the face drawn on it', () => {
  const green = [70, 165, 85], [{ lines }] = read(photo([{ line: ring(180, 200, 80), fill: true, color: green }, ...face])); assert.equal(lines[0].color, 'leaf'); assert.equal(of(lines, (l) => l.dot), 2);
  for (const l of lines.filter((m) => m.on)) assert.equal(l.color, 'liquorice');
});

test('two drawings on one sheet are two creatures, the larger first', () => {
  const who = read(photo([{ line: ring(120, 150, 70), color: [40, 90, 190] }, { line: ring(280, 380, 40), color: [205, 40, 40] }])); assert.deepEqual(who.map((g) => g.lines[0].color), ['sky', 'tomato']);
});

test('small rings for eyes are eyes', () => {
  const [{ lines }] = read(photo([face[0], { line: ring(150, 185, 13, 10) }, { line: ring(210, 185, 13, 11) }])); assert.equal(of(lines, (l) => l.dot && l.color === 'liquorice'), 2);
});

test('an empty sheet, a dark room and a plain wall have no drawing in them', () => {
  for (const [what, p] of [['a sheet', photo([])], ['ruled paper', photo([], { rules: true })], ['a table', photo([], { table: 30 })], ['a dark room', photo([], { light: () => 0.05 })], ['uneven light', photo([], { light: (x) => 1 - 0.6 * x })]]) { const who = read(p); assert.equal(who.length, 0, what); assert.deepEqual(onTable({ who }).all, [], what); }
});

test('on the table it stands on the ground, inside the page, in clays the page has', () => {
  const found = trace(photo(face)), { all: [lines], box, rect } = onTable(found, { half: 1.3 }), pts = lines.flatMap((l) => l.points), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  assert.ok(Math.min(...ys) >= 0 && Math.min(...ys) < 0.06 && Math.max(...ys) < 2.4 && Math.min(...xs) > -1.3 && Math.max(...xs) < 1.3); assert.ok(lines[0].closed && lines[0].color !== 'liquorice', 'a white shape gets a clay of its own');
  for (const l of lines) { assert.match(l.color, /^(tomato|mustard|leaf|sky|plum|pink|bone|liquorice)$/); assert.ok(l.width >= 0.5 && l.width <= 2); }
  assert.ok(Math.abs(box[2] / box[3] - (rect[2] - rect[0]) / Math.abs(rect[3] - rect[1])) < 0.01, 'the print is not stretched');
});

test('ink is the clay nearest to it, and paper is none', () => {
  for (const [c, name] of [[[1, 1, 1], null], [[0.95, 0.94, 0.95], null], [[0.1, 0.1, 0.12], 'liquorice'], [[0.5, 0.5, 0.5], 'liquorice'], [[0.9, 0.2, 0.15], 'tomato'], [[0.95, 0.8, 0.2], 'mustard'], [[0.25, 0.65, 0.3], 'leaf'], [[0.2, 0.45, 0.85], 'sky'], [[0.5, 0.25, 0.7], 'plum'], [[1, 0.65, 0.75], 'pink']]) assert.equal(clayFor(...c), name, String(c));
});
