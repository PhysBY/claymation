// The drawing as a film, made in the page: every frame of the loop is posed and drawn once, in its own stage, so
// nothing depends on how fast the machine is. WebCodecs and a small MP4 muxer where the browser has H.264;
// otherwise the browser records the canvas in real time.
import * as THREE from 'three';
import { createStage } from '../lib/claystage.js';

const FPS = 24;
const breathe = () => new Promise((r) => setTimeout(r, 0));

// A stage of its own on a canvas of its own: it plays the scene, takes its picture and shoots it.
export async function studio(scene, { width, height, label, safe }) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', label);
  const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(width, height, false);
  const stage = await createStage(scene, { renderer, width, height });
  let timer = 0; const still = () => {
    stage.pose(stage.meta.still); for (const c of stage.live.cast ?? []) if (c.d.group.visible) { c.life.freeze({ look: [0, 0], sway: 0 }); c.life.step(); }   // nobody blinks
    stage.redraw();
  };
  const pause = () => { clearInterval(timer); timer = 0; };
  return {
    canvas, stage, still, pause,
    // A picture that is still being made when the next is due is waited for, and rested after: on a slow machine the loop drops
    // pictures, and the buttons beside it go on answering.
    play() {
      pause(); const gl = renderer.getContext(), n = Math.round(stage.meta.seconds * stage.meta.fps), step = 1000 / stage.meta.fps; let f = 0, busy = null, from = 0, rest = 0;
      timer = setInterval(() => {
        f++; const now = performance.now(); if (document.hidden) return;
        if (busy) { const s = gl.clientWaitSync(busy, 0, 0); if (s === gl.TIMEOUT_EXPIRED) return; gl.deleteSync(busy); busy = null; if (now - from > step * 2.5) rest = now + (now - from); }
        if (now < rest) return; from = now; stage.shoot((f % n) / stage.meta.fps); busy = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) ?? null; gl.flush();
      }, step);
    },
    picture: () => { still(); return new Promise((r, no) => canvas.toBlob((b) => (b ? r(b) : no(new Error('The picture did not come out. Try again.'))), 'image/png')); },
    film: (photo, onProgress) => film(canvas, stage, onProgress, safe, photo),
    done() { pause(); stage.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}

// What the film sounds like: a thup wherever a foot comes down, as [seconds, how hard].
async function soundtrack(steps, seconds) {
  const rate = 48000, c = new OfflineAudioContext(1, Math.ceil(rate * seconds), rate); let n = 7; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (const [t, hard] of steps) {
    const len = 0.16, out = c.createGain(), buf = c.createBuffer(1, rate * len, rate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.5 * hard, t + 0.006); out.gain.exponentialRampToValueAtTime(0.0008, t + len); out.connect(c.destination);
    const noise = c.createBufferSource(), low = c.createBiquadFilter(), tone = c.createOscillator(); noise.buffer = buf; low.type = 'lowpass'; low.frequency.setValueAtTime(900, t); low.frequency.exponentialRampToValueAtTime(140, t + len);
    noise.connect(low).connect(out); noise.start(t); const hz = 130 + rnd() * 50; tone.frequency.setValueAtTime(hz, t); tone.frequency.exponentialRampToValueAtTime(hz * 0.45, t + len); tone.connect(out); tone.start(t); tone.stop(t + len);
  }
  return c.startRendering();
}
async function addSound(muxer, steps, seconds, config) {
  const sound = (await soundtrack(steps, seconds)).getChannelData(0), enc = new AudioEncoder({ output: (chunk, m) => muxer.addAudioChunk(chunk, m), error() {} }); enc.configure(config);
  for (let i = 0; i < sound.length; i += 4800) { const data = sound.slice(i, i + 4800), a = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfChannels: 1, numberOfFrames: data.length, timestamp: Math.round(i / 0.048), data }); enc.encode(a); a.close(); }
  await enc.flush(); enc.close();
}

// Where it came from, small in a corner, and only while the loop plays for the last time.
function credit(pen, width, height, safe) {
  if (safe) { pen.save(); pen.translate(safe.left, safe.top); credit(pen, safe.size, safe.size); return pen.restore(); }      // where no button of an app covers it
  const k = width / 1080; pen.font = `700 ${26 * k}px Archivo, sans-serif`; pen.textAlign = 'right'; pen.fillStyle = '#2b2422b0'; const t = 'fournarin.github.io/claymation', w = pen.measureText(t).width;
  pen.beginPath(); pen.roundRect(width - w - 56 * k, height - 70 * k, w + 32 * k, 46 * k, 8 * k); pen.fill(); pen.fillStyle = '#fbf5ea'; pen.fillText(t, width - 40 * k, height - 38 * k);
}

// The drawing as it was on paper, before the clay: a print that lies there a moment and is then pulled away, on twos.
const LEAD = 20, PULL = 6;                          // poses, at 12 a second
function printOn(pen, photo, width, height, i, hold) {
  const go = Math.max(0, i - (LEAD - PULL) * hold + 1) / (PULL * hold), k = Math.min(width * 0.84 / photo.width, height * 0.8 / photo.height), w = photo.width * k, h = photo.height * k, rim = Math.min(w, h) * 0.035;
  pen.save(); if (go <= 0) { pen.fillStyle = '#f3ecdf'; pen.fillRect(0, 0, width, height); } pen.translate(width / 2, height / 2 - go ** 2 * height * 1.1); pen.rotate(-0.025 - go * 0.12);
  pen.shadowColor = '#2b242277'; pen.shadowBlur = width * 0.03; pen.shadowOffsetY = width * 0.01; pen.fillStyle = '#fffdf8'; pen.fillRect(-w / 2 - rim, -h / 2 - rim, w + rim * 2, h + rim * 2); pen.shadowColor = 'transparent'; pen.drawImage(photo, -w / 2, -h / 2, w, h); pen.restore();
}

// Short loops are shot more than once, so that nobody is handed a three second film.
async function film(shown, stage, onProgress, safe, photo) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), { width, height } = shown; canvas.width = width; canvas.height = height;
  const LAPS = Math.max(1, Math.round(8 / stage.meta.seconds));
  const poses = Math.round(stage.meta.seconds * stage.meta.fps), hold = FPS / stage.meta.fps, lead = photo ? Math.round(LEAD * stage.meta.fps / 12) : 0, total = lead + LAPS * poses, seconds = total / stage.meta.fps, steps = [], up = [];
  const world = (o) => { let y = 0; for (; o; o = o.parent) y += o.position.y * (o.parent?.scale.y ?? 1); return y; };
  const shootAt = (i) => {
    if (i < lead) { if (!i) stage.shoot(0); pen.drawImage(shown, 0, 0); return printOn(pen, photo, width, height, i, lead / LEAD); }
    stage.shoot(((i - lead) % poses) / stage.meta.fps); pen.drawImage(shown, 0, 0); if (i >= total - 24) credit(pen, width, height, safe);
    (stage.live.cast ?? []).forEach((c, k) => { const y = c.d.group.visible ? world(c.d.group) : 0, was = up[k] ?? [y, y]; if (y < was[1] - 0.06 && y <= was[0] + 0.03) { steps.push([i / stage.meta.fps, Math.min(1, 0.45 + (was[1] - y))]); up[k] = [y, y]; } else up[k] = [Math.min(was[0], y), Math.max(was[1], y)]; });
  };
  await document.fonts?.load('900 100px Archivo').catch(() => {});
    const config = { codec: 'avc1.640028', width, height, bitrate: 3.6e6 * height / width, framerate: FPS };
    const able = typeof VideoEncoder === 'function' && (await VideoEncoder.isConfigSupported(config).catch(() => null))?.supported;
    if (able) {
      const { Muxer, ArrayBufferTarget } = await import('./vendor/mp4-muxer.js');
      const voice = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 1, bitrate: 96000 }, heard = typeof AudioEncoder === 'function' && (await AudioEncoder.isConfigSupported(voice).catch(() => null))?.supported;
      const muxer = new Muxer({ ...(heard && { audio: { codec: 'aac', numberOfChannels: 1, sampleRate: 48000 } }), target: new ArrayBufferTarget(), video: { codec: 'avc', width, height, frameRate: FPS }, fastStart: 'in-memory' });
      let failed = null;
      const enc = new VideoEncoder({ output: (chunk, m) => muxer.addVideoChunk(chunk, m), error: (e) => { failed = e; } });
      enc.configure(config);
      try {
      for (let i = 0, n = 0; i < total; i++) {
        if (failed) throw failed;
        shootAt(i);
        for (let h = 0; h < hold; h++, n++) {
          const frame = new VideoFrame(canvas, { timestamp: Math.round((n * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
          enc.encode(frame, { keyFrame: n % 48 === 0 }); frame.close();
        }
        onProgress((i + 1) / total);
        await breathe();
        while (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 10));
      }
      await enc.flush(); if (failed) throw failed;
      } finally { if (enc.state !== 'closed') enc.close(); }
      if (heard) await addSound(muxer, steps, seconds, voice);
      muxer.finalize();
      return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), ext: 'mp4', sound: Boolean(heard) };
    }
    const type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported(t));
    if (!type) throw new Error('This browser cannot record video. Save a picture instead.');
    const rec = new MediaRecorder(canvas.captureStream(FPS), { mimeType: type, videoBitsPerSecond: 9e6 }), parts = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    const ended = new Promise((r) => { rec.onstop = r; });
    shootAt(0); rec.start();
    const t0 = performance.now();
    try {
    for (let i = 0; i < total; i++) {
      shootAt(i); onProgress((i + 1) / total);
      await new Promise((r) => setTimeout(r, Math.max(0, t0 + (i + 1) * 1000 / stage.meta.fps - performance.now())));
    }
    } finally { rec.stop(); }
    await ended;
    return { blob: new Blob(parts, { type: type.split(';')[0] }), ext: type.includes('mp4') ? 'mp4' : 'webm' };
}
