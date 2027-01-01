// The two buttons at the top of the README, in the letters and colours of the front page. GitHub takes the CSS out of a
// README, so a button has to be a picture.
//   CHROME=/path/to/chrome node scripts/buttons.mjs          writes gallery/button-*.webp
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clay-buttons-'));
const font = fs.readFileSync(path.join(root, 'site/draw/fonts/archivo.woff2')).toString('base64');
const CAMERA = '<path d="M4 9h5l2-3h6l2 3h5v13H4z"/><circle cx="14" cy="15" r="4"/>', PROMPT = '<path d="M5 8l6 6-6 6M14 21h9"/>';
const BUTTONS = {
  'button-draw': { say: 'Bring a drawing to life', icon: CAMERA, ink: '#fff8ee', clay: '#c93a25', edge: '#8f2415', wide: 322 },
  'button-agent-light': { say: 'Give it to your agent', icon: PROMPT, ink: '#fff8ee', clay: '#2b2422', edge: '#0d0a09', wide: 300 },
  'button-agent-dark': { say: 'Give it to your agent', icon: PROMPT, ink: '#2b2422', clay: '#f3e6d2', edge: '#b9a78d', wide: 300 },
};
try {
  for (const [name, { say, icon, ink, clay, edge, wide }] of Object.entries(BUTTONS)) {
    const page = path.join(dir, `${name}.html`), png = path.join(dir, `${name}.png`);
    fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>@font-face { font-family: Archivo; src: url(data:font/woff2;base64,${font}); font-weight: 100 900; font-stretch: 62% 125%; }
body { margin: 0; } div { box-sizing: border-box; width: ${wide}px; height: 60px; display: flex; align-items: center; justify-content: center; gap: 12px; border-radius: 15px; background: ${clay}; border-bottom: 5px solid ${edge}; color: ${ink}; font: 750 21px Archivo; }
svg { width: 30px; fill: none; stroke: currentColor; stroke-width: 2.3; stroke-linejoin: round; stroke-linecap: round; }</style><div><svg viewBox="0 0 28 28">${icon}</svg>${say}</div>`);
    execFileSync(process.env.CHROME || 'google-chrome', ['--headless', '--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=2', '--default-background-color=00000000', '--virtual-time-budget=2000', `--window-size=${wide},60`, `--screenshot=${png}`, `file://${page}`], { stdio: 'ignore' });
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-c:v', 'libwebp', '-lossless', '1', path.join(root, 'gallery', `${name}.webp`)]);
  }
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
