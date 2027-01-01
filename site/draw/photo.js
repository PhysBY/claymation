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
  const g = c.getContext('2d', { willReadFrequently: most === SMALL }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, w, h, 0, 0, c.width, c.height); return c;
};

// Looking at a photo takes half a second here and more on a phone, so a worker does it. Where there is none, the page does.
let reader = null;
const look = ({ data, width, height }, how) => new Promise((done, no) => {
  const here = () => { reader = null; import('./cutout.js').then((m) => done(m.read({ data, width, height }, how))).catch(no); };
  try { reader ??= new Worker(new URL('./reader.js', import.meta.url), { type: 'module' }); } catch { return here(); }
  reader.onmessage = ({ data: found }) => (found.failed ? no(new Error(found.failed)) : done(found)); reader.onerror = (e) => { e.preventDefault?.(); here(); }; reader.postMessage({ data, width, height, how });
});

// table: what this may do to the page. lay(print) shows a print on the paper, { image, rect, alpha }, or none. ways(how)
// says how the last one was read, 'figure' or 'whole', so that the page can offer the other.
export function photos(table) {
  let busy = false, last = null, first = 0;
  async function raise(how) {
    const { small, image, k } = last, found = await look(small, how); if (found.empty || !found.who.length) { table.note('No drawing found in that picture. Try it from right above, in good light.'); return false; }
    const { who, box: [x, y, w, h], rect } = toOps(found, { ...table.clay, half: table.half(), first: first++ }), cut = document.createElement('canvas'); cut.width = Math.max(1, Math.round(w * k)); cut.height = Math.max(1, Math.round(h * k)); cut.getContext('2d').drawImage(image, x * k, y * k, w * k, h * k, 0, 0, cut.width, cut.height);
    const print = { image: cut, rect, alpha: 1 }, whole = Boolean(found.who[0].whole);
    await table.ready(rect); table.lay(print); if (!table.calm()) await wait(how === 'auto' ? 1300 : 500);
    table.raise(who, print); await wait(table.calm() ? 0 : 350); for (const a of table.calm() ? [] : [0.75, 0.5, 0.25]) { print.alpha = a; table.lay(print); await wait(125); }
    table.lay(null); table.ways(whole ? 'whole' : 'figure'); table.note(whole ? 'Your picture, in clay. Poke it.' : who.length > 1 ? 'Your drawings, in clay. Poke one.' : 'Your drawing, in clay. Poke it.'); return true;
  }
  const safely = async (run) => { if (busy) return; busy = true; try { await run(); } catch (e) { console.error(e); table.lay(null); table.note('That did not work. Try another photo.'); } finally { busy = false; } };
  return {
    take: (file) => file && safely(async () => {
      table.note('The photo stays on this device.'); await painted();
      const img = await open(file).catch(() => null); if (!img) return table.note('That picture did not open. Try a JPEG or a PNG.');
      const c = sized(img, SMALL), image = sized(img, LARGE), was = last; last = { small: c.getContext('2d').getImageData(0, 0, c.width, c.height), image, k: image.width / c.width }; if (!await raise('auto')) last = was;
    }),
    again: (how) => last && safely(() => raise(how)),
  };
}
