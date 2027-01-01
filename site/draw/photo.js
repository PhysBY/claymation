// A photo of a drawing on paper: it is laid on the table, read here in the page, and what was drawn gets up in clay.
// The photo is never sent anywhere, and it is forgotten with the page. A link has the clay that was made of it.
import { toOps } from './cutout.js';

const SMALL = 480, LARGE = 1100;                    // what it is read from, and what is shown of it
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), painted = () => new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 120); });

// A phone's photo lies on its side until somebody reads how it was held, and the browser does.
async function open(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* some browsers open more kinds of picture as an <img> */ }
  const img = new Image(), url = URL.createObjectURL(file); img.src = url; try { await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
const sized = (img, most, [x, y, w, h] = [0, 0, img.naturalWidth || img.width, img.naturalHeight || img.height]) => {
  const k = Math.min(1, most / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, w, h, 0, 0, c.width, c.height); return c;
};
// What it is read from is always as large, or a small picture would come out another way than a large one. Browsers do not
// shrink a picture alike, and some skip dots: so each dot here is the mean of nine.
const dots = (img) => {
  const N = 3, W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, k = SMALL / Math.max(W, H), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k)), c = document.createElement('canvas'); c.width = w * N; c.height = h * N;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); const from = g.getImageData(0, 0, c.width, c.height).data, out = new ImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let j = 0; j < 4; j++) { let sum = 0; for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) sum += from[((y * N + b) * c.width + x * N + a) * 4 + j]; out.data[(y * w + x) * 4 + j] = sum / (N * N); }
  return out;
};

// A quarter turn to the right, for whoever took the photo from the side.
const turned = (c) => { const d = document.createElement('canvas'); d.width = c.height; d.height = c.width; const g = d.getContext('2d'); g.translate(d.width, 0); g.rotate(Math.PI / 2); g.drawImage(c, 0, 0); return d; };
const turnedDots = ({ data, width: w, height: h }) => { const out = new ImageData(h, w), from = new Uint32Array(data.buffer), to = new Uint32Array(out.data.buffer); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) to[(h - 1 - y) + h * x] = from[x + w * y]; return out; };

// Looking at a photo takes half a second here and more on a phone, so a worker does it. Where there is none, the page does.
let reader = null;
const look = ({ data, width, height }, how) => new Promise((done, no) => {
  const here = () => { reader = null; import('./cutout.js').then((m) => done(m.read({ data, width, height }, how))).catch(no); };
  try { reader ??= new Worker(new URL('./reader.js', import.meta.url), { type: 'module' }); } catch { return here(); }
  reader.onmessage = ({ data: found }) => (found.failed ? no(new Error(found.failed)) : done(found)); reader.onerror = (e) => { e.preventDefault?.(); here(); }; reader.postMessage({ data, width, height, how });
});

// The print lives in a corner of the table, beside the clay that was made of it. Until the clay is up it is shown large in
// the middle, in the very place the clay will stand, so that the clay is there when the paper is pulled away. Like
// everything else here it moves on twos.
function printOn({ card, sheet, calm }) {
  let at = 'none';
  const show = (image) => { const k = Math.min(1, 720 / Math.max(image.width, image.height)); sheet.width = image.width * k; sheet.height = image.height * k; sheet.getContext('2d').drawImage(image, 0, 0, sheet.width, sheet.height); card.style.setProperty('--shape', image.width / image.height); };
  // What to do to the print in its corner so that it covers a box on the table, [left, top, right, bottom] in pixels.
  const paper = sheet.parentElement, over = ([a, b, c, d]) => `translate(${(a + c) / 2 - card.offsetLeft - paper.offsetLeft - paper.offsetWidth / 2}px, ${(b + d) / 2 - card.offsetTop - paper.offsetTop - paper.offsetHeight / 2}px) scale(${(c - a) / sheet.offsetWidth})`;
  const move = (to, ms, from = at) => { at = to; const run = paper.animate([{ transform: from }, { transform: to }], { duration: calm() ? 0 : ms, easing: `steps(${Math.max(1, Math.round(ms / 83))})`, fill: 'forwards' }); return Promise.race([run.finished.catch(() => {}), wait(ms + 400)]); };
  return {
    show, over, move, state(s) { card.dataset.state = s; card.hidden = s === 'gone'; },
    home: (ms = 580) => move('rotate(-3deg)', ms),
  };
}

// table: what this may do to the page. ways(how) says how the last one was read, 'figure' or 'whole', so that the page can
// offer the other.
export function photos(table) {
  let busy = false, last = null, first = 0, shown = null; const print = printOn(table);
  // Where the whole photo lies while it is looked at: as large as the table has room for.
  const middle = (image) => { const [W, H] = table.size(), tall = W < H, high = H * (tall ? 0.42 : 0.6), k = Math.min(W * (tall ? 0.74 : 0.5) / image.width, high / image.height), w = image.width * k, h = image.height * k, y = H * (tall ? 0.43 : 0.44); return [W / 2 - w / 2, y - h / 2, W / 2 + w / 2, y + h / 2]; };
  // anew: another photo, and not the same one in another way.
  async function raise(how, anew = false) {
    const { small, image, k } = last; print.show(image); const lies = middle(image); print.state('reading'); table.reading(true);
    const big = print.over(lies); if (anew) { print.move(big, 420, `${big} translateY(-18%) rotate(7deg) scale(1.16)`); setTimeout(() => table.thud(), table.calm() ? 0 : 330); } else print.move(big, 420);
    const from = performance.now(), found = await look(small, how); if (found.empty || !found.who.length) { table.note('No drawing found in that picture. Try it from right above, in good light.'); return false; }
    if (!table.calm()) await wait(Math.max(0, (anew ? 1250 : 500) - performance.now() + from));          // long enough to see what it is
    const { who, box: [x, y, w, h], rect: lay } = toOps(found, { ...table.clay, half: table.half(), first: first++ }), cut = document.createElement('canvas'); cut.width = Math.max(1, Math.round(w * k)); cut.height = Math.max(1, Math.round(h * k)); cut.getContext('2d').drawImage(image, x * k, y * k, w * k, h * k, 0, 0, cut.width, cut.height);
    const { dx, full } = await table.ready(lay, !anew, who.length), rect = [lay[0] + dx, lay[1], lay[2] + dx, lay[3]]; for (const { ops } of who) ops[0].stroke = ops[0].stroke.map(([a, b]) => [a + dx, b]); const whole = Boolean(found.who[0].whole), z = (lies[2] - lies[0]) / small.width;
    // The rest of the paper falls away, and what was drawn goes where it will stand.
    print.state('cut'); print.show(shown = cut); await print.move(print.over(table.place(rect)), 420, print.over([lies[0] + x * z, lies[1] + y * z, lies[0] + (x + w) * z, lies[1] + (y + h) * z]));
    await table.raise(who, cut); table.burst(table.place(rect), who.flatMap((g) => g.ops[0].paint.colors)); print.state('kept'); table.reading(false); print.home();          // the page is theirs again while the paper flies to its corner
    table.ways(whole ? 'whole' : 'figure', !(whole && how === 'auto' && found.facts && !found.solo)); last.how = how; table.note(full ? 'In clay, on a clean table. Undo brings the others back.' : whole ? 'Your picture, in clay. Poke it.' : who.length > 1 ? 'Your drawings, in clay. Poke one.' : 'Your drawing, in clay. Poke it.'); return true;
  }
  const asWas = () => { if (!shown || !table.holds()) return false; print.show(shown); print.state('kept'); print.home(0); return true; };
  const safely = async (run) => { if (busy) return; busy = true; table.busy(true); try { await run(); } catch (e) { console.error(e); print.state('gone'); table.note('That did not work. Try another photo.'); } finally { busy = false; table.busy(false); table.reading(false); } };
  return {
    take: (file) => file && safely(async () => {
      table.note('The photo stays on this device.'); await painted();
      const img = await open(file).catch(() => null); if (!img) return table.note('That picture did not open. Try a JPEG or a PNG.');
      const small = dots(img), image = sized(img, LARGE), was = last; last = { small, image, k: image.width / small.width }; if (!await raise('auto', true)) { last = was; if (!asWas()) print.state('gone'); table.back(); }
    }),
    again: (how) => last && safely(async () => { if (!await raise(how)) asWas(); }),
    turn: () => last && safely(async () => { const was = last; last = { ...was, small: turnedDots(was.small), image: turned(was.image) }; last.k = last.image.width / last.small.width; if (!await raise(was.how)) { last = was; asWas(); } }),
  };
}
