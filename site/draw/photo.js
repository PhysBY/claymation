// A photo of a drawing on paper: it is laid on the table, read here in the page, and what was drawn gets up in clay.
// The photo is never sent anywhere, and no link has it: it is forgotten with the page.
import { trace, onTable } from './trace.js';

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

// table: what this may do to the page. lay(print) shows a print on the paper, { image, rect, alpha }, or none.
export function photos(table) {
  let busy = false;
  async function take(file) {
    if (busy || !file) return; busy = true;
    try {
      table.note('The photo stays on this device.'); await painted();
      const img = await open(file).catch(() => null); if (!img) return table.note('That picture did not open. Try a JPEG or a PNG.');
      const small = sized(img, SMALL), found = trace(small.getContext('2d').getImageData(0, 0, small.width, small.height)), { all, box, rect } = onTable(found, { half: table.half() });
      if (!all.length) return table.note('No drawing found in that picture. Try it from right above, in good light.');
      const k = (img.naturalWidth || img.width) / small.width, print = { image: sized(img, LARGE, box.map((v) => v * k)), rect, alpha: 1 };
      await table.ready(rect); table.lay(print); if (!table.calm()) await wait(1300);
      table.raise(all, print); await wait(table.calm() ? 0 : 350); for (const a of table.calm() ? [] : [0.75, 0.5, 0.25]) { print.alpha = a; table.lay(print); await wait(125); }
      table.lay(null); table.note(all.length > 1 ? 'Your drawings, in clay. Poke one.' : 'Your drawing, in clay. Poke it.');
    } catch (e) { console.error(e); table.lay(null); table.note('That did not work. Try another photo.'); } finally { busy = false; }
  }
  return { take };
}
