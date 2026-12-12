/* Dash's Number Quest: an adventure counting game (1 to 100) for little explorers.
   All art, music and sound are made in code. No asset files needed. */
(() => {
'use strict';

// ============================================================
// Canvas, safe areas, mobile setup
// ============================================================
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;
const SA = { t: 0, r: 0, b: 0, l: 0 };
const saProbe = document.createElement('div');
saProbe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
document.body.appendChild(saProbe);
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  const cs = getComputedStyle(saProbe);
  SA.t = parseFloat(cs.paddingTop) || 0; SA.r = parseFloat(cs.paddingRight) || 0;
  SA.b = parseFloat(cs.paddingBottom) || 0; SA.l = parseFloat(cs.paddingLeft) || 0;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();
// stop pinch-zoom, double-tap zoom and page bounce on tablets
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('dblclick', (e) => e.preventDefault());
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

const TAU = Math.PI * 2;
const OUT = '#3a2e4d';
const FONT = '"Fredoka", "Baloo 2", "Chalkboard SE", "Comic Sans MS", "Arial Rounded MT Bold", sans-serif';
const font = (size, weight = 700) => `${weight} ${Math.max(1, Math.round(size))}px ${FONT}`;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const easeOutElastic = (t) => t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1;
const smooth = (t) => t * t * (3 - 2 * t);
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---- Number words ----
const ONES = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const TENS = ['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
function numWord(n) {
  if (n === 100) return 'one hundred';
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10), o = n % 10;
  return TENS[t] + (o ? '-' + ONES[o] : '');
}
const spoken = (n) => numWord(n).replace('-', ' ');

// ---- Drawing primitives ----
function shape(c, fill, build, lw = 5, stroke = OUT) {
  c.beginPath(); build();
  if (lw > 0) { c.lineWidth = lw; c.strokeStyle = stroke; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
  c.fillStyle = fill; c.fill();
}
function blob(c, cs, fill, lw = 5) { shape(c, fill, () => { for (const [x, y, r] of cs) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } }, lw); }
function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, TAU); c.fillStyle = fill; c.fill(); }
function ellS(c, x, y, rx, ry, fill, lw = 5, rot = 0) { shape(c, fill, () => c.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, TAU), lw); }
function rrPath(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function rr(c, x, y, w, h, r, fill, lw = 5) { shape(c, fill, () => rrPath(c, x, y, w, h, r), lw); }
function rrF(c, x, y, w, h, r, fill) { c.beginPath(); rrPath(c, x, y, w, h, r); c.fillStyle = fill; c.fill(); }
function starPath(c, x, y, r, rot = 0, pts = 5, inner = 0.5) {
  for (let i = 0; i < pts * 2; i++) {
    const a = rot - Math.PI / 2 + i * Math.PI / pts, rad = i % 2 ? r * inner : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath();
}
function heartPath(c, x, y, s) {
  c.moveTo(x, y + s * 0.4);
  c.bezierCurveTo(x - s * 1.2, y - s * 0.3, x - s * 0.5, y - s * 1.1, x, y - s * 0.45);
  c.bezierCurveTo(x + s * 0.5, y - s * 1.1, x + s * 1.2, y - s * 0.3, x, y + s * 0.4);
  c.closePath();
}
function outlinedText(c, text, x, y, size, fill = '#fff', stroke = OUT, lw = 0.18, weight = 700) {
  c.font = font(size, weight); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineJoin = 'round';
  if (lw > 0) { c.lineWidth = Math.max(2, size * lw); c.strokeStyle = stroke; c.strokeText(text, x, y); }
  c.fillStyle = fill; c.fillText(text, x, y);
}
function fitText(c, text, maxW, size) { c.font = font(size); const w = c.measureText(text).width; return w > maxW ? size * maxW / w : size; }
function tokenColor(n) {
  const h = ((n - 1) % 10) * 36;
  return { h, main: `hsl(${h},88%,58%)`, light: `hsl(${h},100%,80%)`, dark: `hsl(${h},70%,36%)` };
}
const RAINBOW = ['#ff4f6d', '#ff9a3c', '#ffd23f', '#4fd36b', '#3fa9ff', '#9b6bff', '#ff7eb6'];

// ============================================================
// Audio: synth sound effects + a cheerful procedural tune
// ============================================================
const AU = { ctx: null, master: null, sfx: null, music: null, noise: null };
const Music = { on: true, step: 0, nextT: 0, key: 0, wave: 'triangle', tempo: 0.21 };
function initAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  if (AU.ctx) { if (AU.ctx.state !== 'running') AU.ctx.resume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    AU.ctx = new AC();
    AU.master = AU.ctx.createGain(); AU.master.gain.value = 0.9;
    const comp = AU.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    AU.master.connect(comp); comp.connect(AU.ctx.destination);
    AU.sfx = AU.ctx.createGain(); AU.sfx.gain.value = 0.75; AU.sfx.connect(AU.master);
    AU.music = AU.ctx.createGain(); AU.music.gain.value = 0.0; AU.music.connect(AU.master);
    const len = AU.ctx.sampleRate;
    AU.noise = AU.ctx.createBuffer(1, len, AU.ctx.sampleRate);
    const d = AU.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    Music.nextT = AU.ctx.currentTime + 0.15;
    // iOS needs a tiny sound inside the gesture to wake up audio
    const b = AU.ctx.createBuffer(1, 1, 22050), s = AU.ctx.createBufferSource(); s.buffer = b; s.connect(AU.ctx.destination); s.start(0);
  } catch (e) { AU.ctx = null; }
}
['touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, initAudio, { passive: true }));
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
function tone(freq, dur, o = {}) {
  const a = AU.ctx; if (!a) return;
  const t0 = o.at != null ? o.at : a.currentTime + (o.when || 0);
  const osc = a.createOscillator(), g = a.createGain();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * o.slide), t0 + dur);
  const v = o.vol != null ? o.vol : 0.4;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(v, t0 + (o.attack || 0.012));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(o.dest || AU.sfx);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
function noise(dur, o = {}) {
  const a = AU.ctx; if (!a) return;
  const t0 = o.at != null ? o.at : a.currentTime + (o.when || 0);
  const src = a.createBufferSource(); src.buffer = AU.noise;
  const f = a.createBiquadFilter(); f.type = o.filter || 'lowpass'; f.frequency.value = o.freq || 1200;
  const g = a.createGain(); const v = o.vol != null ? o.vol : 0.3;
  g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(o.dest || AU.sfx);
  src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
}
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const sfx = {
  collect(i) { const f = midi(72 + (SCALE[i - 1] || 0)); tone(f, 0.2, { type: 'triangle', vol: 0.35 }); tone(f * 1.5, 0.25, { vol: 0.22, when: 0.07 }); tone(f * 2, 0.4, { vol: 0.16, when: 0.14 }); noise(0.2, { filter: 'highpass', freq: 6000, vol: 0.1 }); },
  boing() { tone(340, 0.38, { vol: 0.4, slide: 0.45 }); tone(170, 0.3, { type: 'triangle', vol: 0.2, slide: 0.6 }); },
  jump() { tone(260, 0.2, { type: 'square', vol: 0.05, slide: 2.4 }); tone(400, 0.18, { vol: 0.16, slide: 2 }); },
  bounce() { tone(200, 0.45, { type: 'triangle', vol: 0.35, slide: 3.5 }); tone(400, 0.35, { vol: 0.15, slide: 3, when: 0.05 }); },
  land() { noise(0.12, { freq: 500, vol: 0.2 }); tone(110, 0.12, { vol: 0.15, slide: 0.6 }); },
  click() { tone(880, 0.08, { vol: 0.22 }); tone(1320, 0.08, { vol: 0.12, when: 0.04 }); },
  squeak() { tone(900, 0.12, { vol: 0.16, slide: 1.8 }); tone(1300, 0.12, { vol: 0.12, slide: 1.5, when: 0.1 }); },
  pop() { tone(520, 0.12, { vol: 0.35, slide: 2.6 }); noise(0.08, { filter: 'highpass', freq: 3000, vol: 0.15 }); },
  rustle() { noise(0.35, { filter: 'bandpass', freq: 2500, vol: 0.25 }); },
  crash() { noise(0.5, { filter: 'highpass', freq: 2500, vol: 0.35 }); [0, 0.05, 0.1, 0.16].forEach((w, i) => tone(1800 + i * 400, 0.3, { vol: 0.1, when: w })); },
  step() { noise(0.04, { freq: 900, vol: 0.05 }); },
  slide() { noise(0.25, { filter: 'bandpass', freq: 4000, vol: 0.06 }); },
  firework() { noise(0.6, { freq: 1800, vol: 0.16 }); tone(rand(500, 900), 0.4, { vol: 0.05, slide: 0.5 }); },
  sparkle() { [0, 4, 7, 11].forEach((s, i) => tone(midi(84 + s), 0.2, { vol: 0.12, when: i * 0.05 })); },
  fanfare() {
    const seq = [[60, 0], [64, 0.13], [67, 0.26], [72, 0.39], [67, 0.6], [72, 0.75]];
    for (const [m, w] of seq) { tone(midi(m + 12), 0.3, { type: 'triangle', vol: 0.3, when: w }); tone(midi(m), 0.3, { type: 'square', vol: 0.05, when: w }); }
    for (const m of [72, 76, 79, 84]) tone(midi(m), 1.2, { type: 'triangle', vol: 0.15, when: 0.95 });
  },
  unlock() { [0, 4, 7, 12, 16].forEach((s, i) => tone(midi(72 + s), 0.25, { type: 'triangle', vol: 0.25, when: i * 0.07 })); },
  whoosh() { noise(0.4, { filter: 'bandpass', freq: 1200, vol: 0.2 }); },
};

// Music: 8-bar loop that changes key, tempo and timbre per world
const CHORDS = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]];
const MEL = [
  [76, 0, 79, 0, 76, 74, 72, 0], [74, 0, 71, 0, 67, 0, 71, 74], [72, 0, 76, 0, 81, 0, 79, 76], [77, 0, 76, 0, 74, 0, 0, 0],
  [72, 72, 76, 0, 79, 0, 84, 0], [83, 0, 79, 0, 74, 0, 79, 0], [81, 0, 79, 0, 76, 0, 72, 0], [74, 0, 77, 76, 72, 0, 0, 0],
];
const MUSIC = [
  { key: 0, tempo: 0.21, wave: 'triangle' }, { key: 2, tempo: 0.2, wave: 'triangle' }, { key: -3, tempo: 0.2, wave: 'square' },
  { key: 5, tempo: 0.22, wave: 'sine' }, { key: 4, tempo: 0.18, wave: 'square' }, { key: -1, tempo: 0.21, wave: 'triangle' },
  { key: -5, tempo: 0.25, wave: 'sine' }, { key: -2, tempo: 0.19, wave: 'square' }, { key: 3, tempo: 0.27, wave: 'sine' }, { key: 7, tempo: 0.19, wave: 'triangle' },
];
function setMusic(i) { const m = MUSIC[i] || MUSIC[0]; Music.key = m.key; Music.tempo = m.tempo; Music.wave = m.wave; }
function scheduleStep(st, t) {
  const bar = Math.floor(st / 8) % 8, s = st % 8, ch = CHORDS[bar % 4], k = Music.key;
  const o = { dest: AU.music, at: t };
  if (s === 0 || s === 4 || s === 6) tone(midi(ch[0] - 12 + k), 0.35, { ...o, type: 'triangle', vol: 0.55 });
  tone(midi(ch[s % 3] + k + 12), 0.16, { ...o, type: 'sine', vol: 0.13 });
  const m = MEL[bar][s];
  if (m) tone(midi(m + k), Music.wave === 'sine' ? 0.5 : 0.3, { ...o, type: Music.wave, vol: Music.wave === 'square' ? 0.1 : 0.3 });
  if (s % 2 === 1) noise(0.04, { ...o, filter: 'highpass', freq: 7000, vol: 0.07 });
  if (s === 2 || s === 6) noise(0.08, { ...o, filter: 'bandpass', freq: 1800, vol: 0.06 });
}
setInterval(() => {
  const a = AU.ctx; if (!a || a.state !== 'running') return;
  const target = Music.on ? (Speech.active > 0 ? 0.06 : 0.16) : 0;
  AU.music.gain.setTargetAtTime(target, a.currentTime, 0.15);
  if (Music.nextT < a.currentTime) Music.nextT = a.currentTime + 0.05;
  while (Music.nextT < a.currentTime + 0.3) {
    if (Music.on) scheduleStep(Music.step, Music.nextT);
    Music.step++; Music.nextT += Music.tempo;
  }
}, 50);
document.addEventListener('visibilitychange', () => {
  if (!AU.ctx) return;
  if (document.hidden) { AU.ctx.suspend(); if (Speech.ok) speechSynthesis.cancel(); } else AU.ctx.resume();
});

// ============================================================
// Speech: the friendly voice that teaches the numbers
// ============================================================
const Speech = { ok: 'speechSynthesis' in window, voice: null, active: 0 };
function pickVoice() {
  if (!Speech.ok) return;
  const vs = speechSynthesis.getVoices(); if (!vs.length) return;
  const prefs = [/Ava \(Enhanced\)|Ava \(Premium\)/i, /Samantha/i, /Nicky/i, /Google US English/i, /Microsoft (Aria|Jenny|Ana|Emma).*Online/i, /Allison/i, /Karen/i, /Moira/i, /Microsoft Zira/i, /Google UK English Female/i];
  for (const p of prefs) { const v = vs.find(v => p.test(v.name) && /^en/i.test(v.lang)); if (v) { Speech.voice = v; return; } }
  Speech.voice = vs.find(v => /^en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
}
if (Speech.ok) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function say(text, o = {}) {
  return new Promise(res => {
    if (!Speech.ok) { setTimeout(res, 300 + text.length * 60); return; }
    const u = new SpeechSynthesisUtterance(text);
    if (Speech.voice) u.voice = Speech.voice;
    u.lang = (Speech.voice && Speech.voice.lang) || 'en-US';
    u.rate = o.rate || 0.95; u.pitch = o.pitch || 1.15; u.volume = 1;
    let done = false; Speech.active++;
    const fin = () => { if (!done) { done = true; Speech.active = Math.max(0, Speech.active - 1); res(); } };
    u.onend = fin; u.onerror = fin;
    setTimeout(fin, 1300 + text.length * 120);
    try {
      if (o.interrupt !== false && (speechSynthesis.speaking || speechSynthesis.pending)) { speechSynthesis.cancel(); setTimeout(() => speechSynthesis.speak(u), 40); }
      else speechSynthesis.speak(u);
    } catch (e) { fin(); }
  });
}
function stopTalking() { if (Speech.ok) speechSynthesis.cancel(); }

// ============================================================
// Save data
// ============================================================
const SAVE_KEY = 'dash-number-quest-v1';
let save = { unlocked: 1, done: [], best: 0, hat: -1 };
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.unlocked) save = Object.assign(save, s); } catch (e) {}
function store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
const doneCount = () => save.done.filter(Boolean).length;
const friendsList = () => { const f = []; for (let i = 0; i < 10; i++) if (save.done[i]) f.push(i); return f; };

// ============================================================
// Worlds: each one adds a brand new idea
// ============================================================
const WORLDS = [
  { name: 'Sunny Meadow',  g1: '#97de6c', g2: '#82cf5a', g3: '#adeb84', out: '#5aa845', bg: ['#8fe3ff', '#e2f8ff'], tall: ['tree', 'bush', 'mushroom', 'tree', 'bush'], flat: ['flower', 'flower', 'tuft'], border: 'tree', critter: 'butterfly', dust: '#c9a26b', amb: 'petal' },
  { name: 'Sandy Beach',   g1: '#f8df9f', g2: '#f0cf86', g3: '#fff0c4', out: '#4fc3e8', bg: ['#7fd6ff', '#fff3c9'], tall: ['palm', 'umbrella', 'sandcastle', 'palm'], flat: ['shell', 'starfish', 'pebble'], border: 'palm', critter: 'crab', dust: '#e8c47a', amb: 'none' },
  { name: 'Jungle Jumble', g1: '#5cba5f', g2: '#4aa651', g3: '#72c970', out: '#2f7a3a', bg: ['#5fcf8a', '#d6ffd8'], tall: ['jungletree', 'fern', 'bigflower', 'fern'], flat: ['tuft', 'flower', 'leaf'], border: 'jungletree', critter: 'parrot', dust: '#8a6b3f', amb: 'leaf' },
  { name: 'Snowy Peaks',   g1: '#f2f8ff', g2: '#dfeaf8', g3: '#ffffff', out: '#a9c6e6', bg: ['#a9d8ff', '#f0f8ff'], tall: ['pine', 'snowman', 'icecrystal', 'pine'], flat: ['snowflake', 'pebble'], border: 'pine', critter: 'penguin', dust: '#ffffff', amb: 'snow' },
  { name: 'Candy Land',    g1: '#ffcbe6', g2: '#ffb7db', g3: '#ffe2f1', out: '#f58cc4', bg: ['#ffb3e1', '#fff0fa'], tall: ['lollipop', 'cupcake', 'candycane', 'gumdrop'], flat: ['sprinkle', 'sprinkle', 'sprinkle'], border: 'candycane', critter: 'jelly', dust: '#ff9fd0', amb: 'sprinkle' },
  { name: 'Desert Dunes',  g1: '#f3c680', g2: '#e9b46a', g3: '#f9d89c', out: '#d39a4f', bg: ['#ffcf7a', '#fff1d1'], tall: ['cactus', 'rock', 'pyramid', 'cactus'], flat: ['pebble', 'tuft'], border: 'cactus', critter: 'lizard', dust: '#e0a95c', amb: 'sand' },
  { name: 'Under the Sea', g1: '#47acd9', g2: '#3c9bca', g3: '#5fbfe8', out: '#22709d', bg: ['#1f7fbf', '#7fd8ff'], tall: ['seaweed', 'coral', 'chest', 'seaweed', 'coral'], flat: ['shell', 'bubbles', 'starfish'], border: 'seaweed', critter: 'fish', helmet: true, dust: '#bfe9ff', amb: 'bubble' },
  { name: 'Volcano Valley', g1: '#7a647e', g2: '#6a546e', g3: '#8a748e', out: '#3d2f40', bg: ['#ff9a5a', '#ffd9a0'], tall: ['volcano', 'crystal', 'rock', 'crystal'], flat: ['lava', 'pebble'], border: 'rock', critter: 'ember', dust: '#a58aa8', amb: 'ember' },
  { name: 'Outer Space',   g1: '#2e2760', g2: '#262052', g3: '#3a3274', out: '#120e2e', bg: ['#120e3a', '#3b2a7a'], tall: ['planet', 'rocket', 'crystal', 'planet'], flat: ['crater', 'tinystar', 'tinystar'], border: 'crystal', critter: 'alien', helmet: true, dust: '#8b7fd6', amb: 'twinkle' },
  { name: 'Rainbow Castle', g1: '#d6f4ff', g2: '#c2ebfc', g3: '#ecfcff', out: '#a5d6f5', bg: ['#c3a6ff', '#ffe3f6'], tall: ['castle', 'cloud', 'rainbow', 'cloud', 'sparkstar'], flat: ['flower', 'tinystar'], border: 'cloud', critter: 'bunny', dust: '#ffffff', amb: 'sparkle' },
];
// How each number is hidden, world by world (index = order of the numbers)
const MODES = [
  ['g','g','g','g','g','g','g','g','g','g'],
  ['g','g','high','g','high','g','high','g','high','high'],
  ['g','bush','bush','g','bush','bush','g','bush','bush','bush'],
  ['ice','g','ice','ice','g','ice','g','ice','ice','g'],
  ['g','cloud','g','cloud','high','cloud','g','cloud','g','cloud'],
  ['roll','g','roll','roll','g','roll','g','roll','roll','g'],
  ['drift','drift','drift','drift','drift','drift','drift','drift','drift','drift'],
  ['g','crystal','crystal','g','crystal','g','crystal','crystal','g','crystal'],
  ['orbit','g','orbit','high','orbit','g','orbit','high','orbit','orbit'],
  ['g','high','gift','roll','cloud','g','gift','high','roll','cloud'],
];
const TIPS = [
  { text: 'Walk to the numbers in order!', icon: 'walk' },
  { text: 'Some numbers float up high. Jump to grab them!', icon: 'jump' },
  { text: 'Numbers are hiding in the bushes! Walk into them!', icon: 'bush' },
  { text: 'The ice is slippery! Wheee!', icon: 'ice' },
  { text: 'Bounce on the jelly to reach the clouds!', icon: 'pad' },
  { text: 'Some numbers ride tumbleweeds. Catch them!', icon: 'roll' },
  { text: 'Swim to the floating numbers!', icon: 'swim' },
  { text: 'Numbers are stuck in crystals! Jump next to a crystal to break it!', icon: 'crystal' },
  { text: 'Space has low gravity. Jump super high!', icon: 'space' },
  { text: 'Use everything you learned. Let\'s get to one hundred!', icon: 'star' },
];
const HATS = ['flower crown', 'cool sunglasses', 'explorer hat', 'cozy beanie', 'party hat', 'cowboy hat', 'pirate hat', 'fire helmet', 'space antennas', 'golden crown'];
const FRIENDS = ['Butterfly', 'Crab', 'Parrot', 'Penguin', 'Gummy', 'Lizard', 'Fish', 'Ember', 'Alien', 'Bunny'];
const BIG = { pyramid: 150, volcano: 160, castle: 170, rainbow: 150 };
// solid things Dash bumps into: [radius, height]
const COL = { tree: [18, 200], palm: [12, 200], pine: [16, 200], rock: [28, 40], cactus: [18, 100], snowman: [22, 120], sandcastle: [46, 90],
  pyramid: [120, 300], volcano: [130, 300], castle: [150, 400], crystal: [24, 80], chest: [30, 50], lollipop: [8, 150], candycane: [9, 120],
  gumdrop: [26, 50], cupcake: [24, 70], umbrella: [6, 120], jungletree: [16, 200], coral: [16, 90], mushroom: [12, 60], rocket: [18, 120], icecrystal: [24, 70] };

// ============================================================
// Decorations (tall things, drawn at their ground point)
// ============================================================
const D = {
  tree(c, v, t) {
    rr(c, -9, -48, 18, 50, 6, '#a0703f');
    const g = v < 0.5 ? '#4cb350' : '#3fa65a', sw = Math.sin(t * 1.3 + v * 9) * 1.5;
    blob(c, [[-26 + sw, -66, 27], [26 + sw, -66, 27], [sw, -94, 35], [sw, -70, 30]], g);
    ell(c, -12 + sw, -106, 13, 8, 'rgba(255,255,255,0.28)', -0.4);
    if (v > 0.55) for (const [x, y] of [[-20, -72], [14, -92], [24, -62], [-4, -82]]) blob(c, [[x + sw, y, 5.5]], '#ff5252', 3);
  },
  bush(c, v) {
    blob(c, [[-20, -18, 18], [20, -18, 18], [0, -30, 22]], v < 0.5 ? '#5cc65a' : '#48b46a');
    if (v > 0.4) for (const [x, y] of [[-14, -24], [8, -38], [20, -16]]) blob(c, [[x, y, 4.5]], v > 0.7 ? '#ff7eb6' : '#fff27a', 2.5);
  },
  mushroom(c, v) {
    rr(c, -8, -30, 16, 32, 6, '#fff3dc');
    shape(c, v < 0.5 ? '#ff5a5a' : '#b77bff', () => { c.moveTo(-30, -24); c.quadraticCurveTo(-32, -60, 0, -62); c.quadraticCurveTo(32, -60, 30, -24); c.closePath(); });
    for (const [x, y, r] of [[-13, -42, 5], [8, -50, 6], [17, -33, 4]]) ell(c, x, y, r, r, '#fff');
  },
  palm(c, v, t) {
    const sw = Math.sin(t * 1.2 + v * 6) * 3;
    shape(c, '#c98d4c', () => { c.moveTo(-9, 0); c.quadraticCurveTo(-4, -60, 4 + sw, -118); c.lineTo(16 + sw, -116); c.quadraticCurveTo(9, -60, 9, 0); c.closePath(); });
    c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = 2;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-6 + i * 2, -22 - i * 24); c.lineTo(8 + i * 2.5, -24 - i * 24); c.stroke(); }
    const cx = 10 + sw, cy = -120;
    for (const a of [3.5, 2.6, 0.55, -0.35, -1.25, -2.0]) shape(c, '#3dbb5a', () => c.ellipse(cx + Math.cos(a) * 34, cy + Math.sin(a) * 14 + 12, 40, 11, a, 0, TAU), 4);
    blob(c, [[cx - 6, cy + 8, 7], [cx + 6, cy + 10, 7]], '#8a5a2b', 3);
  },
  umbrella(c, v) {
    c.strokeStyle = OUT; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -80); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke();
    const cols = v < 0.5 ? ['#ff5a7a', '#fff'] : ['#3fa9ff', '#fff36b'];
    const dome = () => { c.moveTo(-52, -72); c.quadraticCurveTo(0, -136, 52, -72); c.closePath(); };
    shape(c, cols[0], dome);
    c.save(); c.beginPath(); dome(); c.clip(); c.fillStyle = cols[1];
    for (const i of [-1, 1]) { c.beginPath(); c.moveTo(0, -104); c.lineTo(i * 22 - 9, -60); c.lineTo(i * 22 + 9, -60); c.closePath(); c.fill(); }
    c.restore();
  },
  sandcastle(c) {
    const S = '#f1c26e';
    rr(c, -54, -64, 26, 64, 4, S); rr(c, 28, -64, 26, 64, 4, S); rr(c, -36, -42, 72, 42, 4, S); rr(c, -16, -82, 32, 50, 4, S);
    for (const x of [-54, -41, 28, 41]) rrF(c, x, -72, 13, 10, 2, S);
    rrF(c, -8, -24, 16, 24, 8, '#b9803a');
    c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -82); c.lineTo(0, -110); c.stroke();
    shape(c, '#ff4f6d', () => { c.moveTo(0, -110); c.lineTo(22, -103 + Math.sin(T * 6) * 2); c.lineTo(0, -96); c.closePath(); }, 3);
  },
  jungletree(c, v, t) {
    shape(c, '#8a5a34', () => { c.moveTo(-12, 0); c.quadraticCurveTo(-6, -80, -2, -140); c.lineTo(10, -140); c.quadraticCurveTo(8, -80, 12, 0); c.closePath(); });
    const sw = Math.sin(t + v * 5) * 2;
    for (const [a, l] of [[3.4, 54], [2.6, 50], [-0.3, 54], [0.5, 50], [-1.4, 44], [-2.2, 46]])
      shape(c, a > 1 && a < 3 ? '#2f9a46' : '#3fb05a', () => c.ellipse(4 + Math.cos(a) * l * 0.7 + sw, -146 + Math.sin(a) * 20 + 12, l, 15, a, 0, TAU), 4);
    c.strokeStyle = '#2f8a3e'; c.lineWidth = 4; c.beginPath(); c.moveTo(-30, -140); c.quadraticCurveTo(-36, -90, -28, -60); c.stroke();
  },
  fern(c, v) {
    const g = v < 0.5 ? '#3fae55' : '#56c45e';
    for (const a of [-2.6, -2.0, -1.57, -1.1, -0.5]) shape(c, g, () => c.ellipse(Math.cos(a) * 26, -8 + Math.sin(a) * 26, 30, 9, a, 0, TAU), 4);
  },
  bigflower(c, v, t) {
    c.strokeStyle = OUT; c.lineWidth = 8; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(6, -40, 0, -70); c.stroke();
    c.strokeStyle = '#3fae55'; c.lineWidth = 4; c.stroke();
    shape(c, '#4fc062', () => c.ellipse(14, -30, 16, 7, -0.5, 0, TAU), 3);
    const col = v < 0.33 ? '#ff5d8f' : v < 0.66 ? '#ff9a3c' : '#b06cff';
    c.save(); c.translate(0, -76); c.rotate(Math.sin(t * 2 + v * 9) * 0.1);
    blob(c, [0, 1, 2, 3, 4].map(i => [Math.cos(i * TAU / 5) * 16, Math.sin(i * TAU / 5) * 16, 13]), col, 4);
    blob(c, [[0, 0, 9]], '#ffe14d', 3);
    c.restore();
  },
  rock(c, v) {
    blob(c, [[-16, -14, 18], [14, -12, 15], [0, -22, 17]], v < 0.5 ? '#9aa0b5' : '#8a8fa6');
    ell(c, -6, -30, 7, 4, 'rgba(255,255,255,0.35)', -0.3);
  },
  pine(c) {
    rr(c, -7, -24, 14, 26, 4, '#8a5a34');
    for (const [y, w] of [[-22, 46], [-52, 38], [-80, 28]]) {
      shape(c, '#2f8f5a', () => { c.moveTo(-w, y); c.lineTo(0, y - 44); c.lineTo(w, y); c.closePath(); });
      shape(c, '#ffffff', () => { c.moveTo(-w * 0.45, y - 24); c.lineTo(0, y - 44); c.lineTo(w * 0.45, y - 24); c.lineTo(w * 0.2, y - 20); c.lineTo(0, y - 26); c.lineTo(-w * 0.2, y - 20); c.closePath(); }, 2);
    }
  },
  snowman(c, v, t) {
    blob(c, [[0, -22, 24], [0, -58, 18], [0, -86, 14]], '#ffffff');
    ell(c, -5, -90, 2.5, 3, OUT); ell(c, 5, -90, 2.5, 3, OUT);
    shape(c, '#ff8a1f', () => { c.moveTo(0, -86); c.lineTo(16, -83); c.lineTo(0, -80); c.closePath(); }, 2);
    for (const y of [-64, -54, -44]) ell(c, 0, y, 2.5, 2.5, OUT);
    rr(c, -16, -73, 32, 8, 4, v < 0.5 ? '#ff4f6d' : '#3fa9ff', 3);
    rr(c, -11, -118, 22, 22, 3, OUT, 2); rr(c, -17, -100, 34, 5, 2, OUT, 2);
    c.strokeStyle = '#8a5a34'; c.lineWidth = 3;
    const w = Math.sin(t * 3 + v * 7) * 5;
    c.beginPath(); c.moveTo(-16, -60); c.lineTo(-36, -74 + w); c.moveTo(16, -60); c.lineTo(36, -70 - w); c.stroke();
  },
  icecrystal(c) {
    const col = 'rgba(170,225,255,0.95)';
    for (const [x, h, w] of [[-14, 50, 12], [12, 40, 11], [0, 66, 14]])
      shape(c, col, () => { c.moveTo(x - w, 0); c.lineTo(x - w, -h); c.lineTo(x, -h - 14); c.lineTo(x + w, -h); c.lineTo(x + w, 0); c.closePath(); }, 4);
    ell(c, -2, -60, 3, 12, 'rgba(255,255,255,0.8)');
  },
  lollipop(c, v, t) {
    rr(c, -4, -90, 8, 92, 4, '#ffffff', 4);
    const col = ['#ff4f8b', '#7b5cff', '#2fc6ff', '#ffb52e'][Math.floor(v * 4)];
    blob(c, [[0, -100, 30]], col);
    c.save(); c.translate(0, -100); c.rotate(t * 0.8 + v * 6);
    c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath();
    for (let a = 0; a < 14; a += 0.2) { const r = a * 1.9; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.stroke(); c.restore();
  },
  cupcake(c, v) {
    shape(c, '#ffb03a', () => { c.moveTo(-26, -40); c.lineTo(26, -40); c.lineTo(18, 0); c.lineTo(-18, 0); c.closePath(); });
    c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = 2;
    for (const x of [-12, 0, 12]) { c.beginPath(); c.moveTo(x * 1.3, -38); c.lineTo(x, -2); c.stroke(); }
    blob(c, [[-16, -46, 14], [16, -46, 14], [0, -58, 18]], v < 0.5 ? '#ff9ad5' : '#a8e6ff');
    blob(c, [[0, -80, 8]], '#ff3355', 3);
    for (const [x, y, col] of [[-12, -52, '#7b5cff'], [8, -62, '#2fc6ff'], [14, -46, '#ffd400'], [-2, -48, '#3cdc7a']]) rrF(c, x, y, 6, 3, 1.5, col);
  },
  candycane(c) {
    const path = () => { c.moveTo(0, 0); c.lineTo(0, -88); c.arc(-16, -88, 16, 0, Math.PI, true); c.lineTo(-32, -78); };
    c.lineCap = 'round';
    c.strokeStyle = OUT; c.lineWidth = 18; c.beginPath(); path(); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); path(); c.stroke();
    c.strokeStyle = '#ff3355'; c.setLineDash([9, 9]); c.beginPath(); path(); c.stroke(); c.setLineDash([]);
  },
  gumdrop(c, v) {
    const col = ['#ff5d8f', '#3cdc7a', '#ffb52e', '#7b5cff', '#2fc6ff'][Math.floor(v * 5)];
    shape(c, col, () => { c.moveTo(-26, 0); c.quadraticCurveTo(-30, -50, 0, -52); c.quadraticCurveTo(30, -50, 26, 0); c.closePath(); });
    for (let i = 0; i < 9; i++) ell(c, -16 + (i * 37 % 32), -8 - (i * 23 % 38), 2, 2, 'rgba(255,255,255,0.8)');
    ell(c, -9, -36, 6, 9, 'rgba(255,255,255,0.4)', 0.4);
  },
  cactus(c, v) {
    const g = '#4fb35a';
    rr(c, -14, -86, 28, 88, 14, g);
    rr(c, -40, -60, 14, 34, 7, g); rr(c, -40, -36, 30, 14, 7, g);
    if (v > 0.4) { rr(c, 26, -72, 14, 30, 7, g); rr(c, 10, -50, 30, 14, 7, g); }
    rrF(c, -10, -82, 20, 78, 10, g);
    c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -78); c.lineTo(0, -6); c.stroke();
    if (v > 0.6) blob(c, [[0, -92, 8]], '#ff6fb1', 3);
  },
  pyramid(c) {
    shape(c, '#f0c06a', () => { c.moveTo(-150, 0); c.lineTo(0, -170); c.lineTo(150, 0); c.closePath(); });
    c.beginPath(); c.moveTo(0, -170); c.lineTo(150, 0); c.lineTo(20, 0); c.closePath(); c.fillStyle = 'rgba(160,100,30,0.25)'; c.fill();
    c.strokeStyle = 'rgba(120,80,30,0.25)'; c.lineWidth = 2;
    for (let i = 1; i < 6; i++) { const y = -i * 28, hw = 150 - i * 25; c.beginPath(); c.moveTo(-hw, y); c.lineTo(hw, y); c.stroke(); }
    rrF(c, -14, -34, 28, 34, 14, '#8a5a2b');
  },
  seaweed(c, v, t) {
    for (const [ox, h, ph] of [[-12, 90, 0], [4, 120, 1.5], [18, 80, 3]]) {
      const pts = []; for (let i = 0; i <= 8; i++) pts.push([ox + Math.sin(t * 2 + i * 0.7 + ph + v * 5) * i * 1.6, -i * h / 8]);
      c.lineCap = 'round';
      c.strokeStyle = OUT; c.lineWidth = 15; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
      c.strokeStyle = v < 0.5 ? '#3ccf7a' : '#2fb36d'; c.lineWidth = 10; c.stroke();
    }
  },
  coral(c, v) {
    const col = v < 0.33 ? '#ff6f91' : v < 0.66 ? '#ff9a4d' : '#c77dff';
    const br = [[0, 0, 0, -60], [0, -30, -26, -62], [0, -40, 24, -78], [-16, -50, -30, -84], [14, -62, 30, -96]];
    c.lineCap = 'round';
    c.strokeStyle = OUT; c.lineWidth = 17; c.beginPath(); for (const [a, b, x, y] of br) { c.moveTo(a, b); c.lineTo(x, y); } c.stroke();
    c.strokeStyle = col; c.lineWidth = 12; c.stroke();
    for (const [, , x, y] of br) blob(c, [[x, y, 8]], col, 3);
  },
  chest(c, v, t) {
    rr(c, -32, -36, 64, 36, 6, '#a0632f');
    shape(c, '#b9773d', () => { c.moveTo(-32, -36); c.quadraticCurveTo(0, -62, 32, -36); c.closePath(); });
    rrF(c, -34, -40, 68, 6, 2, '#ffcc33');
    rr(c, -6, -32, 12, 14, 3, '#ffcc33', 3);
    const s = (Math.sin(t * 3 + v * 9) + 1) / 2;
    c.globalAlpha = s; c.fillStyle = '#fff'; c.beginPath(); starPath(c, 22, -56, 7, 0, 4, 0.35); c.fill(); c.globalAlpha = 1;
  },
  volcano(c, v, t) {
    shape(c, '#6b4a4f', () => { c.moveTo(-160, 0); c.lineTo(-40, -150); c.lineTo(40, -150); c.lineTo(160, 0); c.closePath(); });
    shape(c, '#ff6a2b', () => { c.moveTo(-40, -150); c.quadraticCurveTo(0, -160, 40, -150); c.lineTo(30, -120); c.quadraticCurveTo(14, -100, 18, -70); c.quadraticCurveTo(4, -100, -10, -118); c.quadraticCurveTo(-28, -110, -40, -150); c.closePath(); }, 3);
    ell(c, 0, -150, 40, 8, '#ffd23f');
    for (let i = 0; i < 3; i++) {
      const p = ((t * 0.35 + i / 3) % 1);
      c.globalAlpha = 0.7 * (1 - p);
      blob(c, [[Math.sin(p * 6 + i) * 14, -170 - p * 120, 16 + p * 26]], '#cfc6d6', 0);
    }
    c.globalAlpha = 1;
  },
  crystal(c, v, t) {
    const col = v < 0.5 ? '#b57bff' : '#47d6ff';
    for (const [x, h, w, r] of [[-16, 44, 11, -0.3], [16, 38, 10, 0.3], [0, 64, 13, 0]]) {
      c.save(); c.translate(x, 0); c.rotate(r);
      shape(c, col, () => { c.moveTo(-w, 0); c.lineTo(-w, -h); c.lineTo(0, -h - 16); c.lineTo(w, -h); c.lineTo(w, 0); c.closePath(); }, 4);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.moveTo(-w + 3, -4); c.lineTo(-w + 3, -h); c.lineTo(-2, -h - 10); c.lineTo(-2, -4); c.closePath(); c.fill();
      c.restore();
    }
    const s = (Math.sin(t * 2.5 + v * 9) + 1) / 2;
    c.globalAlpha = s; c.fillStyle = '#fff'; c.beginPath(); starPath(c, 6, -70, 8, 0, 4, 0.3); c.fill(); c.globalAlpha = 1;
  },
  planet(c, v, t) {
    const y = -90 + Math.sin(t * 1.3 + v * 7) * 8;
    const col = v < 0.33 ? '#ff8a5b' : v < 0.66 ? '#5bd6ff' : '#ffd35b';
    c.save(); c.translate(0, y);
    c.strokeStyle = OUT; c.lineWidth = 9; c.beginPath(); c.ellipse(0, 0, 54, 14, -0.3, Math.PI, TAU); c.stroke();
    c.strokeStyle = '#fff3c4'; c.lineWidth = 5; c.stroke();
    blob(c, [[0, 0, 32]], col);
    ell(c, -10, -12, 10, 6, 'rgba(255,255,255,0.35)', -0.5);
    ell(c, 10, 8, 7, 4, 'rgba(0,0,0,0.12)');
    c.strokeStyle = OUT; c.lineWidth = 9; c.beginPath(); c.ellipse(0, 0, 54, 14, -0.3, 0, Math.PI); c.stroke();
    c.strokeStyle = '#fff3c4'; c.lineWidth = 5; c.stroke();
    c.restore();
  },
  rocket(c, v, t) {
    const f = 10 + Math.sin(t * 30) * 4;
    shape(c, '#ffb52e', () => { c.moveTo(-10, -18); c.lineTo(0, -18 + f); c.lineTo(10, -18); c.closePath(); }, 3);
    shape(c, '#ff4f6d', () => { c.moveTo(-14, -30); c.lineTo(-30, -14); c.lineTo(-14, -18); c.closePath(); }, 4);
    shape(c, '#ff4f6d', () => { c.moveTo(14, -30); c.lineTo(30, -14); c.lineTo(14, -18); c.closePath(); }, 4);
    shape(c, '#f4f4ff', () => { c.moveTo(-16, -20); c.lineTo(-16, -80); c.quadraticCurveTo(0, -120, 16, -80); c.lineTo(16, -20); c.closePath(); });
    blob(c, [[0, -70, 9]], '#5bd6ff', 4);
    shape(c, '#ff4f6d', () => { c.moveTo(-14, -94); c.quadraticCurveTo(0, -122, 14, -94); c.closePath(); }, 3);
  },
  castle(c, v, t) {
    const S = '#f3e9ff', R = '#ff7eb6';
    rr(c, -110, -110, 220, 110, 6, S);
    for (const x of [-130, 90]) { rr(c, x, -150, 40, 150, 6, S); shape(c, R, () => { c.moveTo(x - 6, -150); c.lineTo(x + 20, -200); c.lineTo(x + 46, -150); c.closePath(); }); }
    rr(c, -30, -190, 60, 100, 6, S);
    shape(c, '#9b7bff', () => { c.moveTo(-38, -190); c.lineTo(0, -250); c.lineTo(38, -190); c.closePath(); });
    c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -250); c.lineTo(0, -280); c.stroke();
    const wv = Math.sin(t * 5) * 4;
    shape(c, '#ffd23f', () => { c.moveTo(0, -280); c.quadraticCurveTo(14, -276 + wv, 26, -272); c.lineTo(0, -264); c.closePath(); }, 3);
    for (let x = -106; x < 104; x += 26) rrF(c, x, -122, 16, 14, 3, S);
    shape(c, '#b9803a', () => { c.moveTo(-24, 0); c.lineTo(-24, -40); c.arc(0, -40, 24, Math.PI, 0); c.lineTo(24, 0); c.closePath(); });
    for (const [x, y] of [[-110, -110], [110, -110], [0, -150], [-70, -60], [70, -60]]) blob(c, [[x, y, 9]], '#7fd3ff', 3);
  },
  rainbow(c) {
    const cols = ['#ff4f6d', '#ff9a3c', '#ffd23f', '#4fd36b', '#3fa9ff', '#9b6bff'];
    c.lineCap = 'butt';
    c.strokeStyle = OUT; c.lineWidth = 6 * 13 + 4; c.beginPath(); c.arc(0, -10, 110, Math.PI, TAU); c.stroke();
    cols.forEach((col, i) => { c.strokeStyle = col; c.lineWidth = 13; c.beginPath(); c.arc(0, -10, 142 - i * 13, Math.PI, TAU); c.stroke(); });
    blob(c, [[-130, -16, 22], [-104, -12, 18], [-150, -8, 16]], '#fff');
    blob(c, [[130, -16, 22], [104, -12, 18], [150, -8, 16]], '#fff');
  },
  cloud(c, v, t) {
    const y = -46 + Math.sin(t * 1.5 + v * 7) * 6;
    blob(c, [[-26, y, 22], [0, y - 12, 28], [26, y, 22], [0, y + 6, 22]], '#ffffff');
    ell(c, -8, y + 2, 3, 4, OUT); ell(c, 8, y + 2, 3, 4, OUT);
    c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.arc(0, y + 8, 5, 0.2, Math.PI - 0.2); c.stroke();
    ell(c, -17, y + 9, 5, 3, 'rgba(255,120,170,0.5)'); ell(c, 17, y + 9, 5, 3, 'rgba(255,120,170,0.5)');
  },
  sparkstar(c, v, t) {
    const y = -60 + Math.sin(t * 2 + v * 7) * 8;
    c.save(); c.translate(0, y); c.rotate(Math.sin(t * 1.5 + v) * 0.2);
    shape(c, '#ffd23f', () => starPath(c, 0, 0, 30, 0, 5, 0.5));
    ell(c, -6, -2, 2.5, 3.5, OUT); ell(c, 6, -2, 2.5, 3.5, OUT);
    c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.arc(0, 4, 4, 0.2, Math.PI - 0.2); c.stroke();
    c.restore();
  },
};

// Flat ground details
const F = {
  flower(c, v) {
    const col = ['#ff6f9f', '#ffffff', '#ffd23f', '#b47cff', '#ff8a3c'][Math.floor(v * 5)];
    for (let i = 0; i < 5; i++) ell(c, Math.cos(i * TAU / 5) * 6, Math.sin(i * TAU / 5) * 4.5, 5, 4, col);
    ell(c, 0, 0, 3.5, 3, '#ffb400');
  },
  tuft(c) {
    c.strokeStyle = 'rgba(30,90,40,0.45)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
    c.moveTo(-6, 0); c.lineTo(-9, -10); c.moveTo(0, 0); c.lineTo(0, -13); c.moveTo(6, 0); c.lineTo(9, -10); c.stroke();
  },
  leaf(c, v) { ell(c, 0, 0, 10, 4, 'rgba(30,110,50,0.5)', v * 6); },
  shell(c, v) {
    c.fillStyle = v < 0.5 ? '#ffb3c7' : '#fff1e0'; c.beginPath(); c.moveTo(0, 4); c.arc(0, 4, 11, Math.PI * 1.1, Math.PI * 1.9); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(160,90,90,0.5)'; c.lineWidth = 1.5; c.beginPath(); for (const a of [-2.3, -1.9, -1.57, -1.2, -0.8]) { c.moveTo(0, 4); c.lineTo(Math.cos(a) * 10, 4 + Math.sin(a) * 10); } c.stroke();
  },
  starfish(c, v) { c.fillStyle = v < 0.5 ? '#ff8a5b' : '#ffb03a'; c.beginPath(); starPath(c, 0, 0, 12, v * 3, 5, 0.45); c.fill(); },
  pebble(c, v) { ell(c, 0, 0, 6 + v * 4, 4 + v * 2, 'rgba(90,80,100,0.3)'); },
  snowflake(c, v) {
    c.strokeStyle = 'rgba(140,190,240,0.7)'; c.lineWidth = 2; c.beginPath();
    for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + v; c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); c.lineTo(-Math.cos(a) * 8, -Math.sin(a) * 8); }
    c.stroke();
  },
  sprinkle(c, v) { rrF(c, -5, -1.5, 10, 3.5, 1.7, ['#ff4f8b', '#7b5cff', '#2fc6ff', '#ffd400', '#3cdc7a', '#ffffff'][Math.floor(v * 6)]); },
  bubbles(c, v, t) {
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.4 + v + i / 3) % 1;
      c.globalAlpha = 1 - p; c.strokeStyle = '#e8fbff'; c.lineWidth = 2;
      c.beginPath(); c.arc(Math.sin(p * 8 + i) * 6, -p * 90, 3 + i * 1.5, 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
  },
  lava(c, v, t) {
    const p = 1 + Math.sin(t * 2 + v * 9) * 0.06;
    ell(c, 0, 0, 34 * p, 16 * p, '#4a2a2a'); ell(c, 0, 0, 28 * p, 12 * p, '#ff6a2b'); ell(c, -4, -2, 14, 5, '#ffd23f');
  },
  crater(c, v) { ell(c, 0, 0, 22 + v * 14, 10 + v * 6, 'rgba(10,6,30,0.45)'); ell(c, 0, -3, 18 + v * 12, 6 + v * 4, 'rgba(120,110,200,0.15)'); },
  tinystar(c, v, t) {
    const s = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + v * 20));
    c.globalAlpha = s; c.fillStyle = v < 0.5 ? '#ffffff' : '#ffe680';
    c.beginPath(); starPath(c, 0, 0, 5, 0, 4, 0.35); c.fill(); c.globalAlpha = 1;
  },
};

// ============================================================
// Critters: friendly locals (and Dash's parade of friends)
// ============================================================
function face(c, x, y, s = 1, happy = false) {
  ell(c, x - 5 * s, y, 2.6 * s, 3.4 * s, OUT); ell(c, x + 5 * s, y, 2.6 * s, 3.4 * s, OUT);
  ell(c, x - 4.2 * s, y - 1.2 * s, 1 * s, 1 * s, '#fff'); ell(c, x + 5.8 * s, y - 1.2 * s, 1 * s, 1 * s, '#fff');
  c.strokeStyle = OUT; c.lineWidth = 2 * s; c.beginPath(); c.arc(x, y + 3 * s, (happy ? 4 : 3) * s, 0.2, Math.PI - 0.2); c.stroke();
}
const CR = {
  butterfly(c, t, cr) {
    const y = -50 + Math.sin(t * 3) * 8, f = Math.abs(Math.sin(t * 14));
    const col = cr.v < 0.5 ? '#ff7eb6' : '#ffb52e';
    c.save(); c.translate(0, y);
    for (const sgn of [-1, 1]) { shape(c, col, () => c.ellipse(sgn * 10 * f, -6, 11 * f + 2, 9, sgn * 0.4, 0, TAU), 3); shape(c, col, () => c.ellipse(sgn * 7 * f, 6, 7 * f + 1.5, 6, -sgn * 0.4, 0, TAU), 3); }
    rrF(c, -2.5, -10, 5, 20, 2.5, OUT);
    c.strokeStyle = OUT; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -10); c.lineTo(-5, -18); c.moveTo(0, -10); c.lineTo(5, -18); c.stroke();
    c.restore();
  },
  crab(c, t, cr) {
    const w = cr.moving ? Math.sin(t * 18) * 3 : 0;
    c.strokeStyle = OUT; c.lineWidth = 3;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(s * 10, -10); c.lineTo(s * (20 + i * 3), -2 + (i % 2 ? w : -w)); c.stroke(); }
    for (const s of [-1, 1]) blob(c, [[s * 24, -24 + (cr.happy > 0 ? -6 : 0), 7]], '#ff5a4f', 3);
    ellS(c, 0, -14, 18, 12, '#ff6f5f', 4);
    for (const s of [-1, 1]) { c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(s * 5, -22); c.lineTo(s * 6, -32); c.stroke(); blob(c, [[s * 6, -34, 4]], '#fff', 2); ell(c, s * 6, -34, 1.8, 1.8, OUT); }
    c.beginPath(); c.arc(0, -12, 4, 0.2, Math.PI - 0.2); c.stroke();
  },
  parrot(c, t) {
    const y = -60 + Math.sin(t * 4) * 6, f = Math.sin(t * 16);
    c.save(); c.translate(0, y);
    shape(c, '#2fb4ff', () => c.ellipse(-10, 4, 14, 5, 0.5, 0, TAU), 3);
    ellS(c, 0, 0, 14, 11, '#ff4f4f', 4);
    shape(c, '#ffd23f', () => c.ellipse(-2, -4 - f * 8, 12, 5, -0.4 - f * 0.4, 0, TAU), 3);
    blob(c, [[11, -7, 7]], '#ff4f4f', 3);
    shape(c, '#ffe14d', () => { c.moveTo(16, -8); c.lineTo(24, -4); c.lineTo(16, -2); c.closePath(); }, 2);
    ell(c, 12, -9, 2, 2, OUT);
    c.restore();
  },
  penguin(c, t, cr) {
    c.save(); c.rotate(cr.moving ? Math.sin(t * 12) * 0.15 : 0);
    blob(c, [[-6, -2, 6], [6, -2, 6]], '#ff9f2e', 3);
    ellS(c, 0, -22, 16, 22, '#2d3a55', 4);
    ell(c, 2, -18, 11, 16, '#ffffff');
    face(c, 3, -30, 0.9, cr.happy > 0);
    shape(c, '#ff9f2e', () => { c.moveTo(1, -26); c.lineTo(9, -24); c.lineTo(1, -22); c.closePath(); }, 2);
    c.restore();
  },
  jelly(c, t, cr) {
    const sq = 1 + Math.sin(t * 8) * 0.08;
    const col = ['#ff5d8f', '#3cdc7a', '#ffb52e', '#7b5cff'][Math.floor(cr.v * 4)];
    c.save(); c.scale(1 / sq, sq);
    blob(c, [[-9, -34, 7], [9, -34, 7], [0, -18, 17]], col, 4);
    ell(c, -6, -24, 4, 6, 'rgba(255,255,255,0.45)', 0.3);
    face(c, 0, -20, 0.9, cr.happy > 0);
    c.restore();
  },
  lizard(c, t, cr) {
    const w = cr.moving ? Math.sin(t * 14) * 4 : 0;
    shape(c, '#7fd34f', () => { c.moveTo(-14, -8); c.quadraticCurveTo(-34, -4 + w, -42, -12 - w); c.quadraticCurveTo(-30, -2, -12, -2); c.closePath(); }, 4);
    c.strokeStyle = OUT; c.lineWidth = 4;
    for (const [x, s] of [[-8, 1], [8, -1]]) { c.beginPath(); c.moveTo(x, -6); c.lineTo(x + w * s, 2); c.stroke(); }
    ellS(c, 0, -10, 16, 8, '#8fe05a', 4);
    blob(c, [[16, -14, 9]], '#8fe05a', 4);
    ell(c, 18, -16, 2.5, 3, OUT);
    for (const x of [-8, -2, 4]) ell(c, x, -12, 2, 2, '#ffd23f');
  },
  fish(c, t, cr) {
    const y = -50 + Math.sin(t * 2.5) * 10, tw = Math.sin(t * 12) * 0.4;
    const col = ['#ffb52e', '#ff6f91', '#5bd6ff', '#b57bff'][Math.floor(cr.v * 4)];
    c.save(); c.translate(0, y);
    c.save(); c.translate(-14, 0); c.rotate(tw); shape(c, col, () => { c.moveTo(0, 0); c.lineTo(-14, -10); c.lineTo(-14, 10); c.closePath(); }, 3); c.restore();
    ellS(c, 0, 0, 18, 12, col, 4);
    c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-2, -9); c.lineTo(-2, 9); c.stroke();
    blob(c, [[9, -3, 4.5]], '#fff', 2); ell(c, 10, -3, 2.2, 2.2, OUT);
    c.restore();
  },
  ember(c, t, cr) {
    const fl = Math.sin(t * 14) * 3;
    shape(c, '#ffd23f', () => { c.moveTo(-10, -30); c.quadraticCurveTo(-6, -46 - fl, 0, -54 - fl); c.quadraticCurveTo(6, -46 + fl, 10, -30); c.closePath(); }, 3);
    blob(c, [[0, -18, 17]], '#ff6a2b', 4);
    face(c, 0, -20, 0.9, cr.happy > 0);
  },
  alien(c, t) {
    const sq = 1 + Math.sin(t * 6) * 0.06;
    c.save(); c.scale(1 / sq, sq);
    c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -34); c.lineTo(0, -48 + Math.sin(t * 5) * 2); c.stroke();
    blob(c, [[0, -50, 5]], '#ffd23f', 3);
    blob(c, [[0, -18, 18]], '#7cf07c', 4);
    blob(c, [[0, -22, 8]], '#ffffff', 3); ell(c, 1, -22, 4, 4, OUT); ell(c, 2.5, -23.5, 1.4, 1.4, '#fff');
    c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.arc(0, -11, 4, 0.2, Math.PI - 0.2); c.stroke();
    c.restore();
  },
  bunny(c, t, cr) {
    const e = Math.sin(t * 3) * 0.1;
    for (const s of [-1, 1]) { c.save(); c.translate(s * 6, -34); c.rotate(s * 0.15 + e * s); ellS(c, 0, -12, 5, 13, '#ffffff', 4); ell(c, 0, -12, 2.5, 9, '#ffb3cf'); c.restore(); }
    blob(c, [[0, -16, 16], [-14, -6, 6]], '#ffffff', 4);
    face(c, 3, -20, 0.85, cr.happy > 0);
    ell(c, 3, -15, 2, 1.5, '#ff7eb6');
  },
};
const FLYING = { butterfly: 1, parrot: 1, fish: 1 };

// ============================================================
// Dash the dinosaur explorer (our hero)
// ============================================================
function plate(c, x, y, rot, s, col = '#ffb92e') {
  c.save(); c.translate(x, y); c.rotate(rot);
  shape(c, col, () => { c.moveTo(-s * 0.75, s * 0.35); c.quadraticCurveTo(-s * 0.6, -s * 0.9, 0, -s * 1.15); c.quadraticCurveTo(s * 0.6, -s * 0.9, s * 0.75, s * 0.35); c.closePath(); }, 4);
  ell(c, -s * 0.15, -s * 0.35, s * 0.15, s * 0.35, 'rgba(255,255,255,0.45)', 0.2);
  c.restore();
}
function drawGlasses(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.moveTo(-18, -1); c.lineTo(22, -3); c.stroke();
  shape(c, '#ff4f9a', () => starPath(c, -12, 0, 13, 0, 5, 0.55), 4);
  shape(c, '#ff4f9a', () => starPath(c, 14, -2, 10, 0.1, 5, 0.55), 4);
  ell(c, -16, -4, 3, 4, 'rgba(255,255,255,0.7)', 0.4);
  c.restore();
}
function drawHat(c, id, t, sq) {
  switch (id) {
    case 0: // flower crown
      c.strokeStyle = OUT; c.lineWidth = 6; c.beginPath(); c.ellipse(0, 6, 26, 8, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      c.strokeStyle = '#4fc062'; c.lineWidth = 3; c.stroke();
      [[-0.95, '#ff6f9f'], [-0.65, '#ffd23f'], [-0.35, '#b47cff'], [-0.05, '#ff8a3c']].forEach(([f, col], i) => {
        const a = Math.PI * (1.5 + f * 0.5 + 0.25), x = Math.cos(a) * 24, y = 6 + Math.sin(a) * 9;
        blob(c, [0, 1, 2, 3, 4].map(k => [x + Math.cos(k * TAU / 5 + i) * 5, y + Math.sin(k * TAU / 5 + i) * 5, 4.5]), col, 3);
        ell(c, x, y, 3, 3, '#fff6b0');
      });
      break;
    case 1: drawGlasses(c, 0, 0, 1.4); break;
    case 2: // explorer hat
      ellS(c, 0, 4, 36, 9, '#d9b56b', 4);
      shape(c, '#e8c886', () => { c.moveTo(-23, 4); c.quadraticCurveTo(-24, -26, 0, -28); c.quadraticCurveTo(24, -26, 23, 4); c.closePath(); }, 4);
      rrF(c, -23, -6, 46, 8, 3, '#8a5a2b');
      ell(c, -8, -16, 6, 8, 'rgba(255,255,255,0.35)', -0.3);
      break;
    case 3: // beanie
      shape(c, '#3fa9ff', () => { c.moveTo(-26, 6); c.quadraticCurveTo(-28, -30, 0, -32); c.quadraticCurveTo(28, -30, 26, 6); c.closePath(); }, 4);
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 4; for (const y of [-18, -8]) { c.beginPath(); c.moveTo(-24, y); c.quadraticCurveTo(0, y - 6, 24, y); c.stroke(); }
      rr(c, -28, -2, 56, 11, 5, '#ffd23f', 4);
      blob(c, [[2 + Math.sin(t * 5) * 2 + sq * 3, -36 - sq * 3, 9]], '#ff4f6d', 4);
      break;
    case 4: // party hat
      shape(c, '#9b6bff', () => { c.moveTo(-16, 4); c.lineTo(4 - sq * 4, -44); c.lineTo(20, 4); c.closePath(); }, 4);
      c.save(); c.beginPath(); c.moveTo(-16, 4); c.lineTo(4 - sq * 4, -44); c.lineTo(20, 4); c.closePath(); c.clip();
      c.strokeStyle = '#ffd23f'; c.lineWidth = 6; for (const y of [-30, -14]) { c.beginPath(); c.moveTo(-20, y + 8); c.lineTo(24, y - 4); c.stroke(); }
      c.restore();
      blob(c, [[4 - sq * 4, -46, 7]], '#ff7eb6', 3);
      break;
    case 5: // cowboy
      shape(c, '#b9773d', () => { c.moveTo(-40, 0); c.quadraticCurveTo(-30, 12, 0, 8); c.quadraticCurveTo(30, 12, 40, 0); c.quadraticCurveTo(30, 4, 0, 2); c.quadraticCurveTo(-30, 4, -40, 0); c.closePath(); }, 4);
      shape(c, '#c98a4b', () => { c.moveTo(-20, 4); c.quadraticCurveTo(-22, -28, -8, -26); c.quadraticCurveTo(0, -20, 8, -26); c.quadraticCurveTo(22, -28, 20, 4); c.closePath(); }, 4);
      rrF(c, -20, -6, 40, 7, 3, '#5a3a1e');
      shape(c, '#ffd23f', () => starPath(c, 0, -3, 5, 0, 5, 0.5), 2);
      break;
    case 6: // pirate
      shape(c, '#2d2840', () => { c.moveTo(-34, 2); c.quadraticCurveTo(-30, -30, 0, -26); c.quadraticCurveTo(30, -30, 34, 2); c.quadraticCurveTo(0, -8, -34, 2); c.closePath(); }, 4);
      c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.beginPath(); c.moveTo(-30, -2); c.quadraticCurveTo(0, -12, 30, -2); c.stroke();
      blob(c, [[0, -16, 7]], '#ffffff', 2); ell(c, -2.5, -17, 1.6, 2, OUT); ell(c, 2.5, -17, 1.6, 2, OUT);
      break;
    case 7: // fire helmet
      shape(c, '#e8323c', () => { c.moveTo(-26, 4); c.quadraticCurveTo(-28, -30, 0, -32); c.quadraticCurveTo(28, -30, 26, 4); c.closePath(); }, 4);
      shape(c, '#c4232c', () => { c.moveTo(-30, 2); c.lineTo(36, 2); c.quadraticCurveTo(40, 10, 30, 10); c.lineTo(-30, 8); c.closePath(); }, 4);
      shape(c, '#ffd23f', () => { c.moveTo(-8, -10); c.lineTo(0, -24); c.lineTo(8, -10); c.lineTo(0, -4); c.closePath(); }, 3);
      ell(c, -10, -20, 5, 7, 'rgba(255,255,255,0.4)', -0.3);
      break;
    case 8: { // space antennas
      c.strokeStyle = OUT; c.lineWidth = 6; c.beginPath(); c.ellipse(0, 6, 25, 8, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      c.strokeStyle = '#c0c6d8'; c.lineWidth = 3; c.stroke();
      for (const s of [-1, 1]) {
        const tipX = s * 16 + Math.sin(t * 7 + s) * 3 - sq * 6 * s, tipY = -34 + sq * 10;
        c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(s * 10, 0);
        for (let i = 1; i <= 6; i++) { const f = i / 6; c.lineTo(lerp(s * 10, tipX, f) + (i % 2 ? 3 : -3), lerp(0, tipY, f)); }
        c.stroke();
        blob(c, [[tipX, tipY, 6]], s < 0 ? '#ff7eb6' : '#7cf07c', 3);
      }
      break;
    }
    case 9: // golden crown
      shape(c, '#ffd23f', () => { c.moveTo(-24, 6); c.lineTo(-26, -20); c.lineTo(-13, -8); c.lineTo(0, -28); c.lineTo(13, -8); c.lineTo(26, -20); c.lineTo(24, 6); c.closePath(); }, 4);
      blob(c, [[0, -4, 4]], '#ff4f6d', 2); blob(c, [[-13, 0, 3]], '#3fa9ff', 2); blob(c, [[13, 0, 3]], '#4fd36b', 2);
      if (Math.sin(t * 3) > 0.6) { c.fillStyle = '#fff'; c.beginPath(); starPath(c, 10, -20, 6, 0, 4, 0.3); c.fill(); }
      break;
  }
}
// Union outline: stroke every part thick, then fill them, so overlapping parts read as one smooth shape
function union(c, fill, build, lw = 5) {
  c.beginPath(); build();
  c.lineWidth = lw * 2; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  c.fillStyle = fill; c.fill();
}
function spike(c, x, y, rot, s, col) {
  c.save(); c.translate(x, y); c.rotate(rot);
  shape(c, col, () => { c.moveTo(-s * 0.8, s * 0.5); c.quadraticCurveTo(-s * 0.5, -s * 0.7, 0, -s * 1.1); c.quadraticCurveTo(s * 0.5, -s * 0.7, s * 0.8, s * 0.5); c.closePath(); }, 4);
  c.restore();
}
// o: face (-1..1), walk, moving, mood, look {x,y}, sq, lean, hat, scarf (0..1), helmet, wave
function drawDash(c, x, y, s, o = {}) {
  const t = T, walk = o.walk || 0, mv = o.moving ? 1 : 0, f = o.face == null ? 1 : o.face, sq = o.sq || 0, mood = o.mood || 'idle';
  c.save(); c.translate(x, y); c.rotate(o.lean || 0);
  c.scale(s * f * (1 + sq * 0.2), s * (1 - sq * 0.2));
  c.lineJoin = 'round'; c.lineCap = 'round';
  const LG = '#7be38a', MG = '#45c463', DG = '#2f9d4d', SP = '#ffc53d', CR = '#fff3cf';
  const bob = mv ? -Math.abs(Math.sin(walk)) * 4 : Math.sin(t * 2.6) * 1.2;
  const sw = Math.sin(walk) * mv;
  const nA = { x: sw * 8, y: -Math.max(0, Math.sin(walk)) * 7 * mv };
  const nB = { x: -sw * 8, y: -Math.max(0, -Math.sin(walk)) * 7 * mv };
  const hb = bob + (mood === 'happy' ? Math.sin(t * 12) * 1.2 : 0) + (mood === 'oops' ? Math.sin(t * 30) * 0.8 : 0);
  const tw = Math.sin(t * 3 + walk) * 4 + (mood === 'happy' ? Math.sin(t * 16) * 5 : 0);
  const HX = 12, HY = -80 + hb;
  // tail
  const tg = c.createLinearGradient(-60, 0, -10, 0); tg.addColorStop(0, MG); tg.addColorStop(1, LG);
  spike(c, -34, -36 + bob + tw * 0.3, -1.05, 6, SP);
  spike(c, -48, -28 + bob + tw * 0.6, -1.25, 4.5, SP);
  shape(c, tg, () => { c.moveTo(-10, -44 + bob); c.quadraticCurveTo(-40, -42 + bob, -62, -18 + tw + bob); c.quadraticCurveTo(-60, -12 + tw + bob, -54, -14 + tw * 0.8 + bob); c.quadraticCurveTo(-34, -18 + bob, -8, -16 + bob); c.closePath(); });
  // head spikes (behind the head)
  for (const [a, sz] of [[198, 8], [222, 10], [247, 11], [272, 9]]) {
    const r = a * Math.PI / 180;
    spike(c, HX + Math.cos(r) * 29, HY + Math.sin(r) * 25, r + Math.PI / 2, sz, SP);
  }
  // backpack
  rr(c, -34, -56 + bob, 20, 28, 8, '#c98545', 4.5);
  rr(c, -36, -58 + bob, 22, 11, 5, '#a8652f', 4);
  ell(c, -25, -47 + bob, 2.6, 2.6, '#ffd23f');
  // far leg and far arm
  rr(c, -8 + nB.x, -18 + nB.y, 14, 18, 7, DG, 4.5);
  ellS(c, -2 + nB.x, -3 + nB.y, 11, 5.5, DG, 4.5);
  // body
  const bg = c.createLinearGradient(-20, -58 + bob, 20, -8 + bob); bg.addColorStop(0, LG); bg.addColorStop(1, MG);
  ellS(c, 0, -32 + bob, 25, 24, bg, 5);
  ell(c, 8, -28 + bob, 14, 16, CR);
  c.strokeStyle = 'rgba(214,180,110,0.5)'; c.lineWidth = 2;
  for (const yy of [-30, -22]) { c.beginPath(); c.moveTo(1, yy + bob); c.quadraticCurveTo(8, yy + 3 + bob, 17, yy + bob); c.stroke(); }
  // near leg
  rr(c, 2 + nA.x, -18 + nA.y, 16, 19, 8, MG, 4.5);
  ellS(c, 11 + nA.x, -3 + nA.y, 12.5, 6, MG, 4.5);
  for (const tx of [15, 19.5]) ell(c, tx + nA.x, -2.5 + nA.y, 1.9, 1.6, CR);
  // scarf: band at the neck plus a tail flying back
  const sc = o.scarf || 0, fl = Math.sin(t * 11) * (1.5 + sc * 3);
  shape(c, '#ff5a5a', () => { c.moveTo(-8, -52 + bob); c.quadraticCurveTo(-22 - sc * 10, -56 + bob + fl, -30 - sc * 16, -48 + bob - fl - sc * 4); c.quadraticCurveTo(-22 - sc * 8, -44 + bob + fl * 0.5, -6, -45 + bob); c.closePath(); }, 4);
  shape(c, '#ff5a5a', () => { c.moveTo(2, -51 + bob); c.quadraticCurveTo(14, -48 + bob, 26, -53 + bob); c.quadraticCurveTo(22, -40 + bob, 15, -33 + bob); c.quadraticCurveTo(7, -40 + bob, 2, -51 + bob); c.closePath(); }, 4);
  for (const [dx, dy] of [[10, -46], [19, -47], [15, -40]]) ell(c, dx, dy + bob, 1.8, 1.8, '#fff');
  // head: round dome + snout, one smooth outline
  const hg = c.createRadialGradient(HX - 8, HY - 14, 4, HX + 6, HY + 4, 48);
  hg.addColorStop(0, '#a6f2ae'); hg.addColorStop(0.5, LG); hg.addColorStop(1, MG);
  union(c, hg, () => { c.ellipse(HX, HY, 31, 27, 0, 0, TAU); c.moveTo(HX + 46, HY + 8); c.ellipse(HX + 25, HY + 8, 21, 16, 0, 0, TAU); }, 2.5);
  ell(c, HX - 10, HY - 16, 11, 5.5, 'rgba(255,255,255,0.35)', -0.4);
  // eyes (look toward the next number)
  const lx = clamp((o.look ? o.look.x : 0.3) * Math.sign(f || 1), -1, 1) * 1.6, ly = clamp(o.look ? o.look.y : 0, -1, 1) * 1.6;
  const blink = mood === 'sleepy' || ((t % 3.7) > 3.58 && mood !== 'wow');
  const big = mood === 'wow' ? 1.15 : 1;
  const eyes = [[HX + 8, HY - 4, 8.2, 10], [HX + 27, HY - 5, 6.8, 8.8]];
  for (const [ex, ey, rx, ry] of eyes) {
    if (blink) { c.strokeStyle = OUT; c.lineWidth = 3.5; c.beginPath(); c.arc(ex, ey - 1, rx * 0.8, 0.3, Math.PI - 0.3); c.stroke(); continue; }
    const X = ex + lx, Y = ey + ly;
    const ig = c.createLinearGradient(X, Y - ry, X, Y + ry); ig.addColorStop(0, '#1d1430'); ig.addColorStop(1, '#4a3680');
    ell(c, X, Y, rx * big, ry * big, ig);
    ell(c, X + rx * 0.3, Y - ry * 0.38, rx * 0.42, rx * 0.42, '#fff');
    ell(c, X - rx * 0.3, Y + ry * 0.4, rx * 0.2, rx * 0.2, '#fff');
  }
  if (o.hat === 1 && !blink) drawGlasses(c, HX + 18, HY - 5, 1);
  if (mood === 'wow' || mood === 'oops') {
    c.strokeStyle = OUT; c.lineWidth = 3;
    for (const [ex, ey] of eyes) { c.beginPath(); c.moveTo(ex - 5, ey - 16 - (mood === 'wow' ? 3 : 0)); c.quadraticCurveTo(ex, ey - 19 - (mood === 'wow' ? 3 : -1), ex + 5, ey - 16 - (mood === 'wow' ? 3 : 2)); c.stroke(); }
  }
  // cheeks, nostrils, mouth
  ell(c, HX + 2, HY + 9, 6, 3.6, 'rgba(255,120,150,0.55)');
  ell(c, HX + 34, HY + 7, 4.5, 3, 'rgba(255,120,150,0.55)');
  ell(c, HX + 40, HY, 1.6, 1.3, OUT); ell(c, HX + 44.5, HY + 1, 1.5, 1.2, OUT);
  c.strokeStyle = OUT; c.lineWidth = 3;
  const mx = HX + 22, my = HY + 13;
  if (mood === 'happy') {
    shape(c, '#7a2445', () => { c.moveTo(mx - 9, my - 2); c.quadraticCurveTo(mx, my + 14, mx + 11, my - 2); c.quadraticCurveTo(mx + 1, my + 1, mx - 9, my - 2); c.closePath(); }, 2.5);
    ell(c, mx + 1, my + 5.5, 4.5, 2.6, '#ff7896');
  } else if (mood === 'wow') {
    ellS(c, mx + 1, my + 2, 4, 5, '#7a2445', 2.5);
  } else if (mood === 'oops') {
    c.beginPath(); c.moveTo(mx - 7, my + 1); for (let i = 1; i <= 4; i++) c.lineTo(mx - 7 + i * 4, my + 1 + (i % 2 ? -2 : 2)); c.stroke();
    shape(c, '#8fd8ff', () => { c.moveTo(HX - 18, HY - 18); c.quadraticCurveTo(HX - 23, HY - 8, HX - 18, HY - 6); c.quadraticCurveTo(HX - 13, HY - 8, HX - 18, HY - 18); }, 2);
  } else if (mood === 'sleepy') {
    ellS(c, mx + 1, my + 2, 3, 2.5, '#7a2445', 2.5);
    outlinedText(c, 'z', HX + 30 + Math.sin(t * 2) * 3, HY - 36 - (t * 8) % 12, 14, '#fff', OUT, 0.2);
  } else {
    c.beginPath(); c.moveTo(mx - 8, my - 1); c.quadraticCurveTo(mx + 1, my + 7, mx + 10, my - 1); c.stroke();
  }
  // near arm (waves when happy)
  const arm = o.wave ? -2.5 + Math.sin(t * 12) * 0.45 : -0.75 + sw * 0.35 + (mood === 'wow' ? -1.3 : 0);
  c.save(); c.translate(20, -38 + bob); c.rotate(arm);
  union(c, MG, () => { c.ellipse(0, 6, 5, 8, 0, 0, TAU); c.moveTo(5.5, 13); c.arc(0, 13, 5.5, 0, TAU); }, 2.2);
  c.restore();
  // hat / diving helmet
  if (o.hat != null && o.hat >= 0 && o.hat !== 1) { c.save(); c.translate(HX + 2, HY - 24); c.rotate(-0.1); drawHat(c, o.hat, t, sq); c.restore(); }
  if (o.helmet) {
    c.beginPath(); c.arc(HX + 8, HY + 4, 44, 0, TAU);
    c.fillStyle = 'rgba(200,240,255,0.16)'; c.fill();
    c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.stroke();
    c.beginPath(); c.arc(HX + 8, HY + 4, 36, -2.6, -1.9); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 4; c.stroke();
  }
  c.restore();
}

// ============================================================
// Number tokens (cached sprites for speed on tablets)
// ============================================================
const TOKEN_R = 42;
const tokenCache = new Map();
function tokenSprite(n, colorN) {
  const key = n + ':' + colorN;
  let cv = tokenCache.get(key);
  if (cv) return cv;
  const R = 96, P = 8;
  cv = document.createElement('canvas'); cv.width = cv.height = (R + P) * 2;
  const c = cv.getContext('2d'), x = R + P, y = R + P, r = R / 1.06;
  const col = tokenColor(colorN);
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, col.light); g.addColorStop(0.6, col.main); g.addColorStop(1, col.dark);
  c.beginPath(); c.arc(x, y, r * 1.06, 0, TAU); c.fillStyle = OUT; c.fill();
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#fff'; c.fill();
  c.beginPath(); c.arc(x, y, r * 0.88, 0, TAU); c.fillStyle = g; c.fill();
  ell(c, x - r * 0.35, y - r * 0.45, r * 0.26, r * 0.14, 'rgba(255,255,255,0.6)', -0.6);
  const s = String(n);
  const fs = s.length >= 3 ? r * 0.78 : s.length === 2 ? r * 0.98 : r * 1.15;
  outlinedText(c, s, x, y + fs * 0.05, fs, '#fff', col.dark, 0.17);
  tokenCache.set(key, cv);
  return cv;
}
function drawToken(c, x, y, r, n, o = {}) {
  const colorN = o.colorN || n;
  if (o.glow) {
    const h = tokenColor(colorN).h;
    c.save(); c.translate(x, y); c.rotate(T * 0.8);
    c.fillStyle = `hsla(${h},100%,85%,0.45)`;
    for (let i = 0; i < 10; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * 2.2, i * TAU / 10, i * TAU / 10 + 0.24); c.closePath(); c.fill(); }
    c.restore();
    c.beginPath(); c.arc(x, y, r * (1.3 + Math.sin(T * 6) * 0.08), 0, TAU);
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = r * 0.12; c.stroke();
  }
  const sp = tokenSprite(n, colorN), k = r / (96 / 1.06), half = sp.width / 2 * k;
  c.drawImage(sp, x - half, y - half, half * 2, half * 2);
  if (o.dim) { c.beginPath(); c.arc(x, y, r * 1.06, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.55)'; c.fill(); }
}
function drawBalloon(c, x, y, r, n, o = {}) {
  const col = tokenColor(n);
  c.strokeStyle = 'rgba(58,46,77,0.6)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(x, y + r * 1.2);
  for (let i = 1; i <= 8; i++) c.lineTo(x + Math.sin(T * 3 + i + n) * 5, y + r * 1.2 + i * r * 0.22);
  c.stroke();
  if (o.glow) { c.beginPath(); c.ellipse(x, y, r * 1.35, r * 1.55, 0, 0, TAU); c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 6; c.stroke(); }
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.5, r * 0.1, x, y, r * 1.2);
  g.addColorStop(0, col.light); g.addColorStop(0.6, col.main); g.addColorStop(1, col.dark);
  shape(c, col.main, () => { c.moveTo(x - 7, y + r * 1.25); c.lineTo(x, y + r * 1.12); c.lineTo(x + 7, y + r * 1.25); c.closePath(); }, 3);
  shape(c, g, () => c.ellipse(x, y, r, r * 1.18, 0, 0, TAU), 4);
  ell(c, x - r * 0.4, y - r * 0.5, r * 0.18, r * 0.32, 'rgba(255,255,255,0.6)', 0.4);
  outlinedText(c, String(n), x, y + 2, r * (n >= 100 ? 0.75 : 0.95), '#fff', col.dark, 0.17);
}

// ============================================================
// Particles + floating texts + ambient weather
// ============================================================
const parts = [], sparts = [], floats = [], amb = [];
function burst(arr, x, y, n, colors, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), sp = rand(o.min || 120, o.max || 420);
    arr.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0), life: rand(0.6, 1.1) * (o.life || 1), age: 0,
      size: rand(4, 9) * (o.size || 1), color: pick(colors), type: o.type || pick(['star', 'circle']), rot: rand(0, TAU), vr: rand(-6, 6),
      g: o.g != null ? o.g : 500, drag: o.drag != null ? o.drag : 1.5 });
  }
}
function updateParts(arr, dt) {
  for (let i = arr.length - 1; i >= 0; i--) {
    const p = arr[i]; p.age += dt;
    if (p.age >= p.life) { arr.splice(i, 1); continue; }
    const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; p.vy += p.g * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    if (p.type === 'ring') p.size += dt * 120;
  }
}
function drawParts(c, arr) {
  for (const p of arr) {
    const a = 1 - p.age / p.life;
    c.globalAlpha = Math.min(1, a * 1.6); c.fillStyle = p.color;
    if (p.type === 'star') { c.beginPath(); starPath(c, p.x, p.y, p.size, p.rot); c.fill(); }
    else if (p.type === 'confetti') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.sin(p.age * 8 + p.rot)); c.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9); c.restore(); }
    else if (p.type === 'heart') { c.beginPath(); heartPath(c, p.x, p.y, p.size); c.fill(); }
    else if (p.type === 'shard') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.beginPath(); c.moveTo(0, -p.size); c.lineTo(p.size * 0.6, p.size * 0.5); c.lineTo(-p.size * 0.6, p.size * 0.5); c.closePath(); c.fill(); c.restore(); }
    else if (p.type === 'leaf') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); ell(c, 0, 0, p.size, p.size * 0.45, p.color); c.restore(); }
    else if (p.type === 'ring') { c.globalAlpha = a; c.strokeStyle = p.color; c.lineWidth = 4; c.beginPath(); c.arc(p.x, p.y, p.size, 0, TAU); c.stroke(); }
    else { c.beginPath(); c.arc(p.x, p.y, Math.max(0.5, p.size * (0.4 + a * 0.6)), 0, TAU); c.fill(); }
  }
  c.globalAlpha = 1;
}
function updateAmbient(dt, kind) {
  const rate = { petal: 4, leaf: 5, snow: 22, sprinkle: 6, sand: 8, bubble: 7, ember: 9, twinkle: 6, sparkle: 8 }[kind] || 0;
  if (Math.random() < rate * dt && amb.length < 80) {
    const p = { x: rand(0, W), y: -10, vx: rand(-20, 20), vy: rand(30, 70), size: rand(3, 7), rot: rand(0, TAU), vr: rand(-2, 2), age: 0, life: 12, kind, ci: Math.floor(rand(0, 7)) };
    if (kind === 'bubble' || kind === 'ember') { p.y = H + 10; p.vy = -rand(30, 80); }
    if (kind === 'twinkle' || kind === 'sparkle') { p.y = rand(0, H); p.vy = rand(-8, 8); p.life = rand(1.5, 3); }
    if (kind === 'sand') { p.x = -10; p.y = rand(0, H); p.vx = rand(120, 220); p.vy = rand(-10, 10); p.size = rand(1.5, 3); p.life = 8; }
    if (kind === 'snow') p.size = rand(2, 5);
    amb.push(p);
  }
  for (let i = amb.length - 1; i >= 0; i--) {
    const p = amb[i]; p.age += dt;
    p.x += (p.vx + Math.sin(p.age * 2 + p.rot) * 15) * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    if (p.age > p.life || p.y > H + 20 || p.y < -30 || p.x > W + 20) amb.splice(i, 1);
  }
}
function drawAmbient(c) {
  for (const p of amb) {
    const fade = Math.min(1, p.age * 2, (p.life - p.age) * 2);
    c.globalAlpha = Math.max(0, fade) * 0.85;
    switch (p.kind) {
      case 'petal': c.save(); c.translate(p.x, p.y); c.rotate(p.rot); ell(c, 0, 0, p.size, p.size * 0.5, '#ffb3cf'); c.restore(); break;
      case 'leaf': c.save(); c.translate(p.x, p.y); c.rotate(p.rot); ell(c, 0, 0, p.size * 1.3, p.size * 0.5, '#3fae55'); c.restore(); break;
      case 'snow': ell(c, p.x, p.y, p.size, p.size, '#ffffff'); break;
      case 'sprinkle': c.save(); c.translate(p.x, p.y); c.rotate(p.rot); rrF(c, -p.size, -1.5, p.size * 2, 3, 1.5, RAINBOW[p.ci]); c.restore(); break;
      case 'sand': ell(c, p.x, p.y, p.size, p.size, 'rgba(255,240,200,0.9)'); break;
      case 'bubble': c.strokeStyle = 'rgba(230,250,255,0.9)'; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, p.size, 0, TAU); c.stroke(); break;
      case 'ember': ell(c, p.x, p.y, p.size * 0.6, p.size * 0.6, p.age % 0.4 < 0.2 ? '#ffd23f' : '#ff7a2b'); break;
      case 'twinkle': case 'sparkle': { const s = Math.sin(p.age / p.life * Math.PI); c.fillStyle = p.kind === 'twinkle' ? '#fff' : ['#fff', '#ffe680', '#ffc6f0'][p.ci % 3]; c.beginPath(); starPath(c, p.x, p.y, Math.max(0.1, p.size * s * 1.4), 0, 4, 0.3); c.fill(); break; }
    }
  }
  c.globalAlpha = 1;
}

// ============================================================
// Input: touch (multi-pointer), mouse, keyboard, gamepad
// ============================================================
const keys = {};
let buttons = [];
const pressAnim = {};
const pointers = new Map();
let movePointer = null;
let gpPrevA = false;

window.addEventListener('keydown', (e) => {
  const nav = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code);
  if (nav) e.preventDefault();
  if (e.repeat) return;
  initAudio();
  keys[e.code] = true;
  onKey(e.code);
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

function hitButton(px, py) {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (b.r ? Math.hypot(px - b.x, py - b.y) <= b.r * 1.15 : (px >= b.x - 6 && px <= b.x + b.w + 6 && py >= b.y - 6 && py <= b.y + b.h + 6)) return b;
  }
  return null;
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault(); initAudio();
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  const p = { x: e.clientX, y: e.clientY, btn: null, t: 0 };
  pointers.set(e.pointerId, p);
  const b = hitButton(e.clientX, e.clientY);
  if (b) { p.btn = b.id; pressAnim[b.id] = 1; if (!b.silent) sfx.click(); b.onTap(); return; }
  if (movePointer == null) { movePointer = e.pointerId; onBackgroundTap(e.clientX, e.clientY); }
});
canvas.addEventListener('pointermove', (e) => { const p = pointers.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; } });
function pointerEnd(e) { pointers.delete(e.pointerId); if (e.pointerId === movePointer) movePointer = null; }
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function pollGamepad() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const g of gps) {
    if (!g) continue;
    let x = g.axes[0] || 0, y = g.axes[1] || 0;
    if (Math.abs(x) < 0.2) x = 0; if (Math.abs(y) < 0.2) y = 0;
    const b = (i) => g.buttons[i] && g.buttons[i].pressed;
    if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = -1; if (b(13)) y = 1;
    const a = b(0);
    if (a && !gpPrevA) { initAudio(); onKey('Space'); }
    gpPrevA = a;
    return { x, y };
  }
  return null;
}
function goFullscreen() {
  const el = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement || window.navigator.standalone) return;
  try { const fn = el.requestFullscreen || el.webkitRequestFullscreen; if (fn) { const r = fn.call(el, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } } catch (e) {}
}

// ============================================================
// Game state
// ============================================================
let state = 'title', stateT = 0, T = 0;
let level = null;
const player = { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, face: 1, faceS: 1, walk: 0, moving: false, target: null, sq: 0, sqV: 0,
  mood: 'idle', moodT: 0, trail: [], idleT: 0, look: { x: 0.3, y: 0 }, knock: 0, onIce: false, slideT: 0, slideSgn: 1 };
const cam = { x: 0, y: 0, shake: 0, punch: 0 };
let zoom = 1;
let seq = 0;
let chartHi = 0;
const tileAnim = {};
let cele = null, fin = null, mapAnim = null, wardFlash = -2;

function setState(s) { state = s; stateT = 0; seq++; for (const k in keys) keys[k] = false; movePointer = null; amb.length = 0; }
const margins = () => ({ l: 14 + SA.l, r: 14 + SA.r, t: 12 + SA.t, b: 14 + SA.b });

// ---------- Level building ----------
function buildLevel(wi) {
  const th = WORLDS[wi], modes = MODES[wi];
  const L = { wi, th, w: 2400, h: 1700, tokens: [], decos: [], flats: [], critters: [], cols: [], pads: [], ice: [], boxes: [], planets: [],
    first: wi * 10 + 1, last: wi * 10 + 10, next: wi * 10 + 1, found: 0, time: 0, idle: 0, sayCool: 0, tipCool: 6, nearT: 0,
    complete: false, completeT: 0, slotPop: new Array(10).fill(0), flyers: [], hint: 0, jumpHint: 0 };
  const sx = L.w / 2, sy = L.h / 2;
  // number positions: a wandering trail around the world
  const pts = [];
  let cur = { x: sx, y: sy };
  for (let i = 0; i < 10; i++) {
    let p = null;
    for (let tries = 0; tries < 200 && !p; tries++) {
      const a = rand(0, TAU), d = rand(300, 520) + (tries > 120 ? -100 : 0);
      const q = { x: cur.x + Math.cos(a) * d, y: cur.y + Math.sin(a) * d };
      if (q.x < 240 || q.x > L.w - 240 || q.y < 300 || q.y > L.h - 200) continue;
      if (Math.hypot(q.x - sx, q.y - sy) < 230) continue;
      if (pts.some(o => Math.hypot(o.x - q.x, o.y - q.y) < (tries > 150 ? 200 : 270))) continue;
      p = q;
    }
    if (!p) p = { x: rand(260, L.w - 260), y: rand(320, L.h - 220) };
    pts.push(p); cur = p;
  }
  pts.forEach((p, i) => {
    const mode = modes[i];
    const tk = { n: L.first + i, mode, hx: p.x, hy: p.y, x: p.x, y: p.y, z: 0, got: false, wig: 0, cool: 0, ph: rand(0, TAU), appear: 0,
      ox: 0, oy: 0, vox: 0, voy: 0, hidden: false, box: null, vx: 0, vy: 0, gx: p.x, gy: p.y, roll: 0 };
    if (mode === 'high') tk.z = 100;
    if (mode === 'cloud') { tk.z = 235; L.pads.push({ x: p.x, y: p.y + 4, sq: 0 }); }
    if (mode === 'ice') L.ice.push({ x: p.x + rand(-40, 40), y: p.y + rand(-20, 30), rx: rand(190, 260), ry: rand(110, 150) });
    if (mode === 'orbit') { tk.ang = rand(0, TAU); tk.rad = 105; L.planets.push({ x: p.x, y: p.y, v: Math.random() }); }
    if (mode === 'bush' || mode === 'crystal' || mode === 'gift') {
      tk.hidden = true;
      tk.box = { kind: mode, x: p.x, y: p.y + 6, tk, open: false, shake: 0, v: Math.random() };
      L.boxes.push(tk.box);
    }
    L.tokens.push(tk);
  });
  if (wi === 3) for (let i = 0; i < 5; i++) L.ice.push({ x: rand(300, L.w - 300), y: rand(300, L.h - 200), rx: rand(150, 240), ry: rand(90, 140) });
  if (wi === 4 || wi === 9) for (let i = 0; i < 5; i++) { const x = rand(300, L.w - 300), y = rand(300, L.h - 200); if (Math.hypot(x - sx, y - sy) > 200) L.pads.push({ x, y, sq: 0 }); }
  // tall decorations (kept away from numbers and paths)
  const keepClear = (x, y, r) => {
    if (Math.hypot(x - sx, y - sy) < r + 130) return false;
    for (const t of L.tokens) { const extra = t.mode === 'orbit' ? 170 : t.mode === 'roll' ? 180 : 90; if (Math.hypot(t.hx - x, t.hy - y) < r + extra) return false; }
    for (const p of L.pads) if (Math.hypot(p.x - x, p.y - y) < r + 70) return false;
    for (const d of L.decos) if (Math.hypot(d.x - x, d.y - y) < Math.max(r, d.r) + 45) return false;
    return true;
  };
  let bigCount = 0, guard = 0;
  while (L.decos.length < 44 && guard++ < 5000) {
    const k = pick(th.tall), big = BIG[k];
    if (big && bigCount >= 3) continue;
    const r = big || 55, x = rand(120, L.w - 120), y = rand(160, L.h - 60);
    if (!keepClear(x, y, r)) continue;
    if (big) bigCount++;
    L.decos.push({ k, x, y, r, s: big ? 1 : rand(0.85, 1.2), v: Math.random(), flip: Math.random() < 0.5 ? -1 : 1 });
  }
  // border ring
  const B = th.border;
  for (let x = 0; x <= L.w; x += 120) {
    L.decos.push({ k: B, x: x + rand(-20, 20), y: rand(10, 40), r: 50, s: rand(0.9, 1.25), v: Math.random(), flip: 1, border: true });
    L.decos.push({ k: B, x: x + rand(-20, 20), y: L.h + rand(40, 80), r: 50, s: rand(0.9, 1.25), v: Math.random(), flip: 1, border: true });
  }
  for (let y = 100; y <= L.h; y += 120) {
    L.decos.push({ k: B, x: rand(-40, -10), y: y + rand(-20, 20), r: 50, s: rand(0.9, 1.25), v: Math.random(), flip: 1, border: true });
    L.decos.push({ k: B, x: L.w + rand(10, 40), y: y + rand(-20, 20), r: 50, s: rand(0.9, 1.25), v: Math.random(), flip: -1, border: true });
  }
  for (const d of L.decos) if (!d.border && COL[d.k]) L.cols.push({ x: d.x, y: d.y, r: COL[d.k][0] * d.s, h: COL[d.k][1] * d.s });
  for (let i = 0; i < 170; i++) L.flats.push({ k: pick(th.flat), x: rand(40, L.w - 40), y: rand(60, L.h - 20), s: rand(0.8, 1.4), v: Math.random() });
  const nCrit = Math.max(3, 7 - doneCount());
  for (let i = 0; i < nCrit; i++) {
    const x = rand(200, L.w - 200), y = rand(250, L.h - 150);
    L.critters.push({ k: th.critter, x, y, hx: x, hy: y, gx: x, gy: y, z: 0, vz: 0, spd: rand(40, 80), t: rand(0, 10), next: 0, cool: 0, happy: 0, v: Math.random(), face: 1, moving: false });
  }
  // the parade of friends from finished worlds
  L.friends = friendsList().filter(i => i !== wi).map((fi, k) => ({ k: WORLDS[fi].critter, x: sx - 30 * (k + 1), y: sy + 10, z: 0, vz: 0, t: rand(0, 5), v: Math.random(), face: 1, moving: false, happy: 0 }));
  L.ground = buildGround(L);
  return L;
}
function buildGround(L) {
  const th = L.th, sc = 0.5;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(L.w * sc); cv.height = Math.ceil(L.h * sc);
  const g = cv.getContext('2d'); g.scale(sc, sc);
  g.fillStyle = th.g1; g.beginPath(); rrPath(g, 0, 0, L.w, L.h, 120); g.fill();
  g.save(); g.beginPath(); rrPath(g, 0, 0, L.w, L.h, 120); g.clip();
  for (let i = 0; i < 90; i++) {
    g.globalAlpha = 0.55; g.fillStyle = i % 2 ? th.g2 : th.g3;
    g.beginPath(); g.ellipse(rand(0, L.w), rand(0, L.h), rand(60, 220), rand(40, 120), rand(0, TAU), 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  if (L.wi === 8) for (let i = 0; i < 400; i++) { g.fillStyle = Math.random() < 0.7 ? '#ffffff' : '#ffe680'; g.globalAlpha = rand(0.3, 1); g.beginPath(); g.arc(rand(0, L.w), rand(0, L.h), rand(1.5, 3.5), 0, TAU); g.fill(); }
  if (L.wi === 6) { g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 8; for (let i = 0; i < 60; i++) { const x = rand(0, L.w), y = rand(0, L.h); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 40, y - 14, x + 80, y); g.stroke(); } }
  g.globalAlpha = 1;
  for (const p of L.ice) {
    g.fillStyle = 'rgba(150,205,245,0.55)'; g.beginPath(); g.ellipse(p.x, p.y, p.rx + 10, p.ry + 8, 0, 0, TAU); g.fill();
    const ig = g.createLinearGradient(p.x - p.rx, p.y - p.ry, p.x + p.rx, p.y + p.ry); ig.addColorStop(0, '#d9f3ff'); ig.addColorStop(0.5, '#b4e2fb'); ig.addColorStop(1, '#cdeeff');
    g.fillStyle = ig; g.beginPath(); g.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 6;
    for (let k = 0; k < 3; k++) { const ox = rand(-p.rx * 0.5, p.rx * 0.3), oy = rand(-p.ry * 0.5, p.ry * 0.3); g.beginPath(); g.moveTo(p.x + ox, p.y + oy); g.lineTo(p.x + ox + 50, p.y + oy - 22); g.stroke(); }
  }
  g.lineWidth = 40; g.strokeStyle = 'rgba(0,0,0,0.08)'; g.beginPath(); rrPath(g, 0, 0, L.w, L.h, 120); g.stroke();
  g.restore();
  g.lineWidth = 10; g.strokeStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); rrPath(g, 5, 5, L.w - 10, L.h - 10, 116); g.stroke();
  return cv;
}
function physFor(wi) {
  const p = { accel: 12, air: 5, grav: 1900, jump: 680, speed: 370 };
  if (wi === 6) Object.assign(p, { accel: 3.4, air: 3.2, grav: 950, jump: 560, speed: 320 });
  if (wi === 8) Object.assign(p, { grav: 640, jump: 600, air: 3.5 });
  return p;
}

// ---------- Flow ----------
function startLevel(wi) {
  stopTalking();
  setState('play');
  level = buildLevel(wi);
  Object.assign(player, { x: level.w / 2, y: level.h / 2, vx: 0, vy: 0, z: 0, vz: 0, face: 1, faceS: 1, walk: 0, target: null, sq: 0, sqV: 0, mood: 'happy', moodT: 1.2, trail: [], idleT: 0, knock: 0 });
  cam.x = player.x; cam.y = player.y - 40; cam.shake = 0; cam.punch = 0;
  parts.length = 0; floats.length = 0;
  setMusic(wi);
  const my = seq;
  const a = level.first, b = level.last;
  (async () => {
    await wait(450); if (my !== seq) return;
    if (wi === 0) await say(`Welcome to ${WORLDS[wi].name}! Let's count from one to ten!`);
    else await say(`${WORLDS[wi].name}! Let's count from ${spoken(a)} to ${spoken(b)}!`);
    if (my !== seq) return;
    await say(TIPS[wi].text, { interrupt: false });
    if (my !== seq || level.found > 0) return;
    await say(`Find ${spoken(level.next)}!`, { interrupt: false });
  })();
}
function goMap(walkFrom) {
  stopTalking(); setState('map'); setMusic(0);
  mapAnim = walkFrom != null && walkFrom < 9 ? { from: walkFrom, to: walkFrom + 1, t: 0 } : null;
  const my = seq;
  if (mapAnim) setTimeout(() => { if (my === seq) say(`Next stop, ${WORLDS[mapAnim.to].name}!`); }, 300);
  else setTimeout(() => { if (my === seq) say('Tap an island to play!'); }, 300);
}
function currentIsland() { for (let i = 0; i < 10; i++) if (!save.done[i]) return Math.min(i, save.unlocked - 1); return 9; }
function goChart() { stopTalking(); setState('chart'); chartHi = 0; }
function goWardrobe() { stopTalking(); setState('wardrobe'); say(doneCount() ? 'Pick a hat for Dash!' : 'Finish an island to win hats for Dash!'); }
function setMood(m, t) { player.mood = m; player.moodT = t; }

function collect(tk) {
  const L = level, n = tk.n;
  tk.got = true; L.found++; L.idle = 0; L.hint = 0;
  sfx.collect(L.found);
  const col = tokenColor(n);
  const tx = tk.x + tk.ox, ty = tk.y + tk.oy - 52 - tk.z;
  burst(parts, tx, ty, 30, [col.main, col.light, '#fff', '#ffd23f'], { g: 300 });
  parts.push({ x: tx, y: ty, vx: 0, vy: 0, life: 0.5, age: 0, size: 44, color: '#fff', type: 'ring', rot: 0, vr: 0, g: 0, drag: 0 });
  floats.push({ x: tx, y: ty - 20, text: String(n), sub: numWord(n), age: 0, life: 1.8, col });
  const sp = worldToScreen(tx, ty);
  L.flyers.push({ n, x0: sp.x, y0: sp.y, t: 0, slot: n - L.first });
  cam.punch = 1; setMood('happy', 1.3);
  for (const f of L.friends) { f.vz = 300 + rand(0, 120); f.happy = 1.2; }
  save.best = Math.max(save.best, n); store();
  if (n === L.last) {
    L.complete = true; L.completeT = 0;
    say(`${spoken(n)}! You found them all!`);
    setTimeout(() => sfx.fanfare(), 350);
  } else {
    L.next = n + 1;
    say(`${spoken(n)}!`, { pitch: 1.2 });
  }
}
function bumpWrong(tk, d, dx, dy) {
  const L = level, P = player;
  tk.wig = 1; tk.cool = 1.2;
  const nx = dx / (d || 1), ny = dy / (d || 1);
  P.vx = nx * 480; P.vy = ny * 480; P.target = null; P.knock = 0.2;
  tk.vox -= nx * 260; tk.voy -= ny * 260;
  setMood('oops', 0.8);
  sfx.boing();
  burst(parts, tk.x + tk.ox, tk.y - 52 - tk.z, 8, ['#fff'], { min: 60, max: 160, g: 0, type: 'circle' });
  if (L.sayCool <= 0) { say(`That's ${spoken(tk.n)}. Find ${spoken(L.next)}!`); L.sayCool = 3.2; L.idle = 0; }
}
function jump() {
  if (state !== 'play' || level.complete) return;
  const P = player, ph = physFor(level.wi);
  if (P.z <= 0.01) { P.vz = ph.jump; P.sq = -0.9; sfx.jump(); burst(parts, P.x, P.y, 6, [level.th.dust], { min: 30, max: 90, g: -20, type: 'circle', life: 0.5 }); }
}
function revealBox(box) {
  if (box.open) return;
  box.open = true;
  const tk = box.tk; tk.hidden = false; tk.appear = 0; tk.cool = 0.8;
  const L = level;
  if (box.kind === 'crystal') { sfx.crash(); cam.shake = 10; burst(parts, box.x, box.y - 40, 26, ['#b57bff', '#d9b8ff', '#47d6ff', '#fff'], { type: 'shard', min: 150, max: 450, g: 900, size: 1.4 }); }
  else if (box.kind === 'bush') { sfx.rustle(); burst(parts, box.x, box.y - 30, 18, ['#3fae55', '#56c45e', '#2f9a46'], { type: 'leaf', min: 100, max: 300, g: 400, size: 1.4 }); }
  else { sfx.pop(); burst(parts, box.x, box.y - 40, 26, RAINBOW, { type: 'confetti', min: 120, max: 360, g: 500 }); }
  sfx.sparkle();
  if (tk.n !== L.next && L.sayCool <= 0) { say(`Oh! That's ${spoken(tk.n)}!`); L.sayCool = 2.5; }
}
function goCelebrate(wi) {
  const firstTime = !save.done[wi];
  save.done[wi] = true;
  save.unlocked = Math.max(save.unlocked, Math.min(10, wi + 2));
  if (firstTime) save.hat = wi;
  store();
  stopTalking();
  setState('celebrate');
  setMusic(wi);
  const slots = shuffle([...Array(10).keys()]);
  cele = { wi, phase: 'pop', next: 0, firstTime, rewardT: 0, wrongCool: 0, idle: 0,
    balloons: Array.from({ length: 10 }, (_, i) => ({ n: wi * 10 + i + 1, slot: slots[i], popped: false, rise: -rand(0, 0.6), wig: 0, ph: rand(0, TAU) })) };
  const my = seq;
  (async () => {
    await wait(300);
    await say('Hooray! Pop the balloons in order!');
    if (my === seq && cele.next === 0) await say(`Start with ${spoken(wi * 10 + 1)}!`, { interrupt: false });
  })();
}
function popBalloon(i) {
  const b = cele.balloons[i];
  if (!b || b.popped || cele.phase !== 'pop') return;
  const want = cele.wi * 10 + cele.next + 1;
  const pos = balloonPos(b);
  if (b.n === want) {
    b.popped = true; cele.next++; cele.idle = 0;
    sfx.pop(); sfx.collect(cele.next);
    burst(sparts, pos.x, pos.y, 24, [tokenColor(b.n).main, tokenColor(b.n).light, '#fff'], { g: 400, max: 380 });
    burst(sparts, pos.x, pos.y, 10, RAINBOW, { type: 'confetti', g: 300, max: 300 });
    say(spoken(b.n), { pitch: 1.2 });
    if (cele.next >= 10) {
      cele.phase = 'reward'; cele.rewardT = 0;
      const my = seq, wi = cele.wi;
      setTimeout(() => { if (my === seq) sfx.fanfare(); }, 500);
      (async () => {
        await wait(900); if (my !== seq) return;
        await say(`You counted to ${spoken(wi * 10 + 10)}!`);
        if (my !== seq) return;
        if (cele.firstTime) {
          await say(`You won a ${HATS[wi]}!`, { interrupt: false });
          if (my !== seq) return;
          await say(`${FRIENDS[wi]} wants to join your parade!`, { interrupt: false });
        } else await say('Great job!', { interrupt: false });
      })();
    }
  } else {
    b.wig = 1; sfx.boing();
    if (cele.wrongCool <= 0) { say(`That's ${spoken(b.n)}. Find ${spoken(want)}!`); cele.wrongCool = 2.5; }
  }
}
function nextAfterCelebrate() {
  const wi = cele.wi;
  if (wi >= 9) goFinale(); else goMap(wi);
}
function goFinale() {
  stopTalking(); setState('finale'); setMusic(9);
  fin = { hi: -1, done: false };
  const my = seq;
  (async () => {
    await wait(500);
    await say('You are a counting champion! Let\'s count by tens!');
    for (let i = 1; i <= 10; i++) {
      if (my !== seq) return;
      fin.hi = i; sfx.pop();
      await say(spoken(i * 10), { interrupt: false });
      await wait(100);
    }
    if (my !== seq) return;
    fin.done = true; fin.hi = -1; sfx.fanfare();
    await say('Amazing! Great job, champion!');
  })();
}
async function countSequence(nums, rate = 1.0) {
  stopTalking();
  const my = ++seq;
  for (const n of nums) {
    if (my !== seq) return;
    chartHi = n; tileAnim[n] = 1;
    await say(spoken(n), { interrupt: false, rate });
  }
  if (my === seq) chartHi = 0;
}

// ---------- Key + tap routing ----------
function onKey(code) {
  const confirm = code === 'Enter' || code === 'Space' || code === 'NumpadEnter';
  if (state === 'title' && (confirm || code.startsWith('Arrow'))) startGame();
  else if (state === 'map') { if (confirm && !mapAnim) startLevel(currentIsland()); else if (code === 'KeyC') goChart(); }
  else if (state === 'play') { if (code === 'Space') jump(); else if (code === 'Escape') goMap(); else if (code === 'KeyR') repeatHint(); }
  else if (state === 'celebrate') {
    if (confirm && cele.phase === 'reward' && cele.rewardT > 3) nextAfterCelebrate();
    else if (confirm && cele.phase === 'pop') popBalloon(cele.balloons.findIndex(b => b.n === cele.wi * 10 + cele.next + 1));
    else if (code === 'Escape') goMap();
  }
  else if (state === 'chart' || state === 'finale' || state === 'wardrobe') { if (code === 'Escape' || (confirm && state === 'finale' && fin.done)) goMap(); }
}
function onBackgroundTap(x, y) {
  if (state === 'title') startGame();
  else if (state === 'play') player.target = screenToWorld(x, y);
}
function startGame() {
  initAudio(); goFullscreen();
  sfx.unlock();
  setState('map'); mapAnim = null; setMusic(0);
  say(doneCount() ? "Hi! I'm Dash! Welcome back! Tap an island to play!" : "Hi! I'm Dash! Let's go on a counting adventure! Tap the island to start!");
}
function repeatHint() {
  if (!level || level.complete) return;
  say(`Find ${spoken(level.next)}!`);
  level.idle = 0; level.hint = 5;
}
function tip(text) { const L = level; if (L.tipCool > 0) return; L.tipCool = 9; say(text); }

// ---------- Camera ----------
function computeZoom() { zoom = clamp(Math.min(W, H) / 620, 0.6, 1.5); }
function screenToWorld(x, y) { return { x: (x - W / 2) / zoom + cam.x, y: (y - H / 2) / zoom + cam.y }; }
function worldToScreen(x, y) { return { x: (x - cam.x) * zoom + W / 2, y: (y - cam.y) * zoom + H / 2 }; }

// ============================================================
// Update
// ============================================================
function update(dt) {
  for (const k in pressAnim) pressAnim[k] = Math.max(0, pressAnim[k] - dt * 5);
  for (const k in tileAnim) tileAnim[k] = Math.max(0, tileAnim[k] - dt * 2.5);
  computeZoom();
  const gp = pollGamepad();
  updateParts(sparts, dt);
  if (state === 'play') { updatePlay(dt, gp); updateAmbient(dt, level.th.amb); }
  if (state === 'map') updateMap(dt);
  if (state === 'celebrate') updateCelebrate(dt);
  if (state === 'celebrate' || state === 'finale') {
    const big = state === 'finale' || (cele && cele.phase === 'reward');
    if (Math.random() < dt * (state === 'finale' ? 1.6 : big ? 1.2 : 0.25)) {
      const x = rand(W * 0.1, W * 0.9), y = rand(H * 0.1, H * 0.45);
      burst(sparts, x, y, 40, [pick(RAINBOW), pick(RAINBOW), '#fff'], { min: 80, max: 340, g: 140, drag: 1.2, life: 1.4, type: 'circle' });
      sfx.firework();
    }
    if (Math.random() < dt * (big ? 30 : 8)) sparts.push({ x: rand(0, W), y: -10, vx: rand(-30, 30), vy: rand(60, 160), life: 6, age: 0, size: rand(4, 8), color: pick(RAINBOW), type: 'confetti', rot: rand(0, TAU), vr: rand(-4, 4), g: 20, drag: 0.2 });
  }
}

function inIce(L, x, y) { for (const p of L.ice) { const dx = (x - p.x) / p.rx, dy = (y - p.y) / p.ry; if (dx * dx + dy * dy < 1) return true; } return false; }

function updatePlay(dt, gp) {
  const L = level, P = player, ph = physFor(L.wi);
  L.time += dt; L.sayCool -= dt; L.tipCool -= dt; L.jumpHint = Math.max(0, L.jumpHint - dt);
  if (!L.complete) L.idle += dt;
  if (L.hint > 0) L.hint -= dt;
  // ---- input ----
  let ix = 0, iy = 0;
  if (keys.ArrowLeft || keys.KeyA) ix -= 1;
  if (keys.ArrowRight || keys.KeyD) ix += 1;
  if (keys.ArrowUp || keys.KeyW) iy -= 1;
  if (keys.ArrowDown || keys.KeyS) iy += 1;
  if (gp) { ix += gp.x; iy += gp.y; }
  if (ix || iy) P.target = null;
  if (movePointer != null) { const p = pointers.get(movePointer); if (p) P.target = screenToWorld(p.x, p.y + 30); }
  let dx = 0, dy = 0;
  if (ix || iy) { const m = Math.hypot(ix, iy); dx = ix / Math.max(1, m); dy = iy / Math.max(1, m); }
  else if (P.target) {
    const tx = P.target.x - P.x, ty = P.target.y - P.y, d = Math.hypot(tx, ty);
    if (d > 14) { const s = Math.min(1, d / 70); dx = tx / d * s; dy = ty / d * s; }
    else if (movePointer == null) P.target = null;
  }
  if (L.complete) { dx = dy = 0; P.target = null; }
  // ---- steer around trees and rocks instead of getting stuck on them ----
  P.slideT -= dt;
  const dl = Math.hypot(dx, dy);
  if (dl > 0.1 && P.z < 60) {
    for (const c of L.cols) {
      if (P.z > c.h) continue;
      const ox = P.x - c.x, oy = P.y - c.y, d = Math.hypot(ox, oy), minD = c.r + 20;
      if (d > minD + 26 || d < 0.001) continue;
      const ux = ox / d, uy = oy / d, into = -(dx * ux + dy * uy) / dl;
      if (into <= 0.15) continue;
      const tx = -uy, ty = ux, along = (dx * tx + dy * ty) / dl;
      if (P.slideT <= 0 || Math.abs(along) > 0.5) P.slideSgn = along >= 0 ? 1 : -1;
      P.slideT = 0.4;
      dx = tx * P.slideSgn * dl; dy = ty * P.slideSgn * dl;
      break;
    }
  }
  // ---- momentum physics ----
  P.onIce = L.wi === 3 && P.z <= 0 && inIce(L, P.x, P.y);
  P.knock = Math.max(0, P.knock - dt);
  if (P.knock <= 0) {
    const kk = P.z > 0 ? ph.air : P.onIce ? 1.3 : ph.accel;
    const k = 1 - Math.exp(-kk * dt);
    const spd = ph.speed * (P.onIce ? 1.15 : 1);
    P.vx += (dx * spd - P.vx) * k; P.vy += (dy * spd - P.vy) * k;
  }
  if (L.wi === 6) { P.vx += Math.sin(T * 0.7) * 8 * dt; P.vy += Math.cos(T * 0.5) * 6 * dt; }
  let nx = P.x + P.vx * dt, ny = P.y + P.vy * dt;
  // ---- collisions: slide around trees, rocks, etc. ----
  for (const c of L.cols) {
    if (P.z > c.h) continue;
    const ddx = nx - c.x, ddy = ny - c.y, d = Math.hypot(ddx, ddy), minD = c.r + 20;
    if (d < minD && d > 0.001) {
      const ux = ddx / d, uy = ddy / d;
      nx = c.x + ux * minD; ny = c.y + uy * minD;
      const vn = P.vx * ux + P.vy * uy;
      if (vn < 0) { P.vx -= vn * ux; P.vy -= vn * uy; }
    }
  }
  P.x = clamp(nx, 60, L.w - 60); P.y = clamp(ny, 110, L.h - 30);
  const sp = Math.hypot(P.vx, P.vy);
  P.moving = sp > 40;
  if (P.moving) {
    const prev = P.walk; P.walk += dt * sp * (P.onIce ? 0.015 : 0.045);
    if (Math.floor(prev / Math.PI) !== Math.floor(P.walk / Math.PI) && P.z <= 0 && !P.onIce) {
      burst(parts, P.x - P.face * 10, P.y, 3, [L.th.dust], { min: 20, max: 60, g: -40, type: 'circle', life: 0.6, size: 0.9 });
      sfx.step();
    }
    if (P.onIce && Math.random() < dt * 20) burst(parts, P.x, P.y, 1, ['#ffffff', '#d9f3ff'], { min: 10, max: 40, g: -20, type: 'star', life: 0.5, size: 0.6 });
    if (P.onIce && Math.random() < dt * 2) sfx.slide();
  }
  if (Math.abs(P.vx) > 30) P.face = P.vx > 0 ? 1 : -1;
  P.faceS += (P.face - P.faceS) * (1 - Math.exp(-16 * dt));
  if (L.wi === 6 && Math.random() < dt * 3) burst(parts, P.x + P.face * 20, P.y - 80 - P.z, 1, ['#e8fbff'], { type: 'ring', min: 10, max: 30, g: -120, life: 1.4, size: 0.7, drag: 0.5 });
  // ---- vertical: jump, bounce pads ----
  if (P.z > 0 || P.vz > 0) {
    P.vz -= ph.grav * dt; P.z += P.vz * dt;
    if (P.z <= 0) {
      const impact = -P.vz;
      P.z = 0; P.vz = 0; P.sq = clamp(impact / 900, 0.3, 1);
      sfx.land(); burst(parts, P.x, P.y, 10, [L.th.dust, '#fff'], { min: 60, max: 160, g: -30, type: 'circle', life: 0.5 });
      if (impact > 900) cam.shake = 6;
      for (const b of L.boxes) if (b.kind === 'crystal' && !b.open && Math.hypot(b.x - P.x, b.y - P.y) < 130) revealBox(b);
    }
  }
  for (const pad of L.pads) {
    pad.sq = Math.max(0, pad.sq - dt * 3);
    if (P.z <= 2 && P.vz <= 0 && Math.hypot(pad.x - P.x, pad.y - P.y) < 46) {
      P.vz = 1120; P.z = 1; P.sq = -1; pad.sq = 1; sfx.bounce(); setMood('wow', 1.2);
      burst(parts, pad.x, pad.y - 10, 14, ['#ff9ad5', '#fff', '#ffd23f'], { min: 80, max: 220, g: 300 });
    }
  }
  // squash & stretch spring
  P.sqV += (-260 * P.sq - 14 * P.sqV) * dt; P.sq += P.sqV * dt;
  // mood + idle
  P.moodT -= dt; if (P.moodT <= 0) P.mood = 'idle';
  if (P.z > 120) P.mood = 'wow';
  P.idleT = P.moving || P.z > 0 ? 0 : P.idleT + dt;
  if (P.idleT > 14 && P.mood === 'idle') P.mood = 'sleepy';
  // trail for the friends parade
  const last = P.trail[P.trail.length - 1];
  if (!last || Math.hypot(last.x - P.x, last.y - P.y) > 6) { P.trail.push({ x: P.x, y: P.y }); if (P.trail.length > 300) P.trail.shift(); }
  // ---- tokens ----
  const target = L.tokens.find(t => t.n === L.next && !t.got);
  if (target) {
    const lx = target.x + target.ox - P.x, ly = (target.y - 52 - target.z) - (P.y - 75 - P.z), ll = Math.hypot(lx, ly) || 1;
    P.look.x += (lx / ll - P.look.x) * 0.1; P.look.y += (ly / ll * 0.8 - P.look.y) * 0.1;
  }
  for (const tk of L.tokens) {
    tk.appear = Math.min(1, tk.appear + dt * 2.2);
    if (tk.got) continue;
    tk.wig = Math.max(0, tk.wig - dt * 2.5); tk.cool = Math.max(0, tk.cool - dt);
    tk.vox += (-90 * tk.ox - 7 * tk.vox) * dt; tk.voy += (-90 * tk.oy - 7 * tk.voy) * dt;
    tk.ox += tk.vox * dt; tk.oy += tk.voy * dt;
    if (tk.mode === 'roll') {
      const near = Math.hypot(tk.x - P.x, tk.y - P.y) < 170;
      if (Math.hypot(tk.gx - tk.x, tk.gy - tk.y) < 10 || Math.random() < dt * 0.3) { tk.gx = clamp(tk.hx + rand(-230, 230), 200, L.w - 200); tk.gy = clamp(tk.hy + rand(-180, 180), 250, L.h - 150); }
      const ddx = tk.gx - tk.x, ddy = tk.gy - tk.y, d = Math.hypot(ddx, ddy) || 1, s = near ? 35 : 85;
      tk.vx += (ddx / d * s - tk.vx) * dt * 2; tk.vy += (ddy / d * s - tk.vy) * dt * 2;
      tk.x += tk.vx * dt; tk.y += tk.vy * dt; tk.roll += tk.vx * dt / 22;
    } else if (tk.mode === 'orbit') {
      tk.ang += dt * 0.7; tk.x = tk.hx + Math.cos(tk.ang) * tk.rad; tk.y = tk.hy + Math.sin(tk.ang) * tk.rad * 0.55 + 10; tk.z = 20;
    } else if (tk.mode === 'drift') {
      tk.x = tk.hx + Math.sin(T * 0.45 + tk.ph) * 70; tk.y = tk.hy + Math.cos(T * 0.35 + tk.ph) * 45; tk.z = 15 + Math.sin(T * 1.2 + tk.ph) * 15;
    }
    if (tk.hidden) continue;
    const ddx = P.x - (tk.x + tk.ox), ddy = (P.y - 40 - P.z) - (tk.y + tk.oy - 52 - tk.z);
    const horiz = Math.hypot(P.x - (tk.x + tk.ox), P.y - (tk.y + tk.oy));
    const vert = Math.abs((40 + P.z) - (52 + tk.z));
    if (horiz < TOKEN_R + 34 && vert < TOKEN_R + 34 && !L.complete) {
      if (tk.n === L.next) collect(tk);
      else if (tk.cool <= 0) bumpWrong(tk, Math.hypot(ddx, ddy), ddx, ddy);
    }
  }
  // bushes and gifts open when Dash walks in
  for (const b of L.boxes) {
    b.shake = Math.max(0, b.shake - dt * 2);
    if (b.open) continue;
    const d = Math.hypot(b.x - P.x, b.y - P.y);
    if ((b.kind === 'bush' || b.kind === 'gift') && d < 62 && P.z < 60) revealBox(b);
    if (b.tk.n === L.next && Math.random() < dt * 1.2) b.shake = 1;
  }
  // helpful tips when Dash is near a tricky number
  if (target && !L.complete) {
    const d = Math.hypot(target.x - P.x, target.y - P.y);
    const tricky = (target.mode === 'high' && P.z < 20) || target.mode === 'cloud' || (target.hidden && target.box.kind === 'crystal');
    if (tricky && d < 160) L.nearT += dt; else L.nearT = 0;
    if (L.nearT > 1.6) {
      L.jumpHint = 3;
      if (target.mode === 'high') tip('Jump to grab it! Tap the jump button!');
      else if (target.mode === 'cloud') tip('Walk onto the bouncy jelly under the cloud!');
      else tip('Jump next to the crystal to break it!');
    }
  }
  if (L.idle > 10 && !L.complete) { say(`Find ${spoken(L.next)}!`); L.idle = 0; L.hint = 7; }
  // ---- critters ----
  for (const cr of L.critters) {
    cr.t += dt; cr.cool -= dt; cr.happy -= dt;
    if (cr.t > cr.next || Math.hypot(cr.gx - cr.x, cr.gy - cr.y) < 8) {
      cr.gx = clamp(cr.hx + rand(-260, 260), 120, L.w - 120); cr.gy = clamp(cr.hy + rand(-200, 200), 160, L.h - 80);
      cr.next = cr.t + rand(2, 5);
    }
    const tx = cr.gx - cr.x, ty = cr.gy - cr.y, d = Math.hypot(tx, ty);
    cr.moving = d > 8;
    if (cr.moving) { cr.x += tx / d * cr.spd * dt; cr.y += ty / d * cr.spd * dt; if (Math.abs(tx) > 4) cr.face = tx > 0 ? 1 : -1; }
    if (cr.z > 0 || cr.vz > 0) { cr.vz -= 1400 * dt; cr.z += cr.vz * dt; if (cr.z < 0) { cr.z = 0; cr.vz = 0; } }
    if (Math.hypot(cr.x - P.x, cr.y - P.y) < 70 && cr.cool <= 0) {
      cr.vz = 420; cr.cool = 2.5; cr.happy = 1.5; sfx.squeak();
      burst(parts, cr.x, cr.y - 40, 6, ['#ff5d8f', '#ff7eb6'], { type: 'heart', min: 40, max: 120, g: -80, size: 1.1 });
    }
  }
  // ---- friends parade ----
  L.friends.forEach((f, i) => {
    f.t += dt; f.happy -= dt;
    const idx = P.trail.length - 1 - (i + 1) * 9;
    const tp = P.trail[Math.max(0, idx)] || { x: P.x, y: P.y };
    const ddx = tp.x - f.x, ddy = tp.y - f.y;
    f.moving = Math.hypot(ddx, ddy) > 3;
    f.x += ddx * Math.min(1, dt * 8); f.y += ddy * Math.min(1, dt * 8);
    if (Math.abs(ddx) > 1) f.face = ddx > 0 ? 1 : -1;
    if (f.z > 0 || f.vz > 0) { f.vz -= 1400 * dt; f.z += f.vz * dt; if (f.z < 0) { f.z = 0; f.vz = 0; } }
    else if (f.moving && !FLYING[f.k]) f.z = Math.abs(Math.sin(f.t * 10)) * 6;
  });
  for (let i = L.flyers.length - 1; i >= 0; i--) {
    const f = L.flyers[i]; f.t += dt / 0.75;
    if (f.t >= 1) { L.slotPop[f.slot] = 1; L.flyers.splice(i, 1); sfx.pop(); }
  }
  for (let i = 0; i < 10; i++) L.slotPop[i] = Math.max(0, L.slotPop[i] - dt * 2);
  updateParts(parts, dt);
  for (let i = floats.length - 1; i >= 0; i--) { floats[i].age += dt; if (floats[i].age > floats[i].life) floats.splice(i, 1); }
  // ---- camera with look-ahead ----
  const k = 1 - Math.exp(-5 * dt);
  const ax = P.x + P.vx * 0.35, ay = P.y - 50 - P.z * 0.35 + P.vy * 0.3;
  cam.x += (ax - cam.x) * k; cam.y += (ay - cam.y) * k;
  const vw = W / zoom, vh = H / zoom, M = 140;
  if (vw >= L.w + M * 2) cam.x = L.w / 2; else cam.x = clamp(cam.x, vw / 2 - M, L.w - vw / 2 + M);
  if (vh >= L.h + M * 2) cam.y = L.h / 2; else cam.y = clamp(cam.y, vh / 2 - M - 80, L.h - vh / 2 + M);
  cam.shake = Math.max(0, cam.shake - dt * 30); cam.punch = Math.max(0, cam.punch - dt * 3);
  if (L.complete) { L.completeT += dt; if (L.completeT > 2.2) goCelebrate(L.wi); }
}

function updateMap(dt) {
  for (const [, p] of pointers) {
    if (p.btn && p.btn.startsWith('isl')) {
      const i = +p.btn.slice(3);
      if (i >= save.unlocked) {
        p.t += dt;
        if (p.t > 3) { save.unlocked = i + 1; store(); sfx.unlock(); say('Unlocked!'); p.btn = null; }
      }
    }
  }
  if (mapAnim) {
    mapAnim.t += dt;
    if (mapAnim.t > 3.4) { const to = mapAnim.to; mapAnim = null; startLevel(to); }
  }
}

function balloonPos(b) {
  const land = W > H * 1.1;
  const cols = land ? 5 : 3, rows = land ? 2 : 4;
  const col = b.slot % cols, row = Math.floor(b.slot / cols);
  const top = H * (land ? 0.32 : 0.24), bottom = H * (land ? 0.8 : 0.86);
  const x = W * (0.12 + 0.76 * (col + 0.5) / cols) + (row % 2 ? W * 0.03 : -W * 0.02);
  const y0 = top + (bottom - top) * (row + 0.5) / rows;
  const rise = clamp(b.rise, 0, 1);
  return { x: x + Math.sin(T * 1.5 + b.ph) * 8 + Math.sin(b.wig * 30) * b.wig * 12, y: lerp(H + 120, y0, smooth(rise)) + Math.sin(T * 2 + b.ph) * 6 };
}
function updateCelebrate(dt) {
  if (!cele) return;
  cele.wrongCool -= dt;
  for (const b of cele.balloons) { b.rise += dt * 0.8; b.wig = Math.max(0, b.wig - dt * 2.5); }
  if (cele.phase === 'pop') {
    cele.idle += dt;
    if (cele.idle > 8) { cele.idle = 0; say(`Pop ${spoken(cele.wi * 10 + cele.next + 1)}!`); }
  } else cele.rewardT += dt;
}

// ============================================================
// Draw: UI pieces
// ============================================================
function icon(c, name, s) {
  c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineWidth = s * 0.17; c.lineCap = 'round'; c.lineJoin = 'round';
  switch (name) {
    case 'home':
      c.beginPath(); c.moveTo(-s * 0.62, -s * 0.02); c.lineTo(0, -s * 0.6); c.lineTo(s * 0.62, -s * 0.02); c.stroke();
      c.beginPath(); rrPath(c, -s * 0.42, -s * 0.12, s * 0.84, s * 0.62, s * 0.08); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); rrPath(c, -s * 0.12, s * 0.12, s * 0.24, s * 0.38, s * 0.06); c.fill(); break;
    case 'music': case 'musicOff':
      c.beginPath(); c.ellipse(-s * 0.28, s * 0.32, s * 0.2, s * 0.16, -0.3, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(s * 0.3, s * 0.2, s * 0.2, s * 0.16, -0.3, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(-s * 0.1, s * 0.3); c.lineTo(-s * 0.1, -s * 0.45); c.lineTo(s * 0.48, -s * 0.58); c.lineTo(s * 0.48, s * 0.18); c.stroke();
      if (name === 'musicOff') { c.strokeStyle = '#ff4f6d'; c.lineWidth = s * 0.2; c.beginPath(); c.moveTo(-s * 0.6, -s * 0.6); c.lineTo(s * 0.6, s * 0.6); c.stroke(); }
      break;
    case 'speaker':
      c.beginPath(); c.moveTo(-s * 0.55, -s * 0.2); c.lineTo(-s * 0.25, -s * 0.2); c.lineTo(s * 0.08, -s * 0.5); c.lineTo(s * 0.08, s * 0.5); c.lineTo(-s * 0.25, s * 0.2); c.lineTo(-s * 0.55, s * 0.2); c.closePath(); c.fill();
      c.lineWidth = s * 0.13; c.beginPath(); c.arc(s * 0.1, 0, s * 0.3, -0.8, 0.8); c.stroke(); c.beginPath(); c.arc(s * 0.1, 0, s * 0.55, -0.8, 0.8); c.stroke(); break;
    case 'play': c.beginPath(); c.moveTo(-s * 0.32, -s * 0.5); c.lineTo(s * 0.52, 0); c.lineTo(-s * 0.32, s * 0.5); c.closePath(); c.fill(); break;
    case 'back': c.lineWidth = s * 0.22; c.beginPath(); c.moveTo(s * 0.15, -s * 0.45); c.lineTo(-s * 0.3, 0); c.lineTo(s * 0.15, s * 0.45); c.stroke(); break;
    case 'grid': for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { c.beginPath(); rrPath(c, -s * 0.55 + i * s * 0.39, -s * 0.55 + j * s * 0.39, s * 0.3, s * 0.3, s * 0.06); c.fill(); } break;
    case 'redo': c.lineWidth = s * 0.18; c.beginPath(); c.arc(0, 0, s * 0.42, -0.3, Math.PI * 1.45); c.stroke(); c.beginPath(); c.moveTo(s * 0.5, -s * 0.55); c.lineTo(s * 0.5, -s * 0.05); c.lineTo(s * 0.02, -s * 0.12); c.closePath(); c.fill(); break;
    case 'jump': c.lineWidth = s * 0.24; c.beginPath(); c.moveTo(-s * 0.45, s * 0.15); c.lineTo(0, -s * 0.35); c.lineTo(s * 0.45, s * 0.15); c.stroke(); c.beginPath(); c.moveTo(-s * 0.45, s * 0.55); c.lineTo(0, s * 0.08); c.lineTo(s * 0.45, s * 0.55); c.globalAlpha = 0.5; c.stroke(); c.globalAlpha = 1; break;
    case 'star': c.beginPath(); starPath(c, 0, 0, s * 0.6, 0, 5, 0.5); c.fill(); break;
    case 'hat':
      c.beginPath(); c.ellipse(0, s * 0.35, s * 0.62, s * 0.16, 0, 0, TAU); c.fill();
      c.beginPath(); rrPath(c, -s * 0.36, -s * 0.5, s * 0.72, s * 0.85, s * 0.12); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-s * 0.36, s * 0.05, s * 0.72, s * 0.14); break;
    case 'lock':
      c.lineWidth = s * 0.16; c.beginPath(); c.arc(0, -s * 0.15, s * 0.28, Math.PI, 0); c.lineTo(s * 0.28, 0); c.moveTo(-s * 0.28, 0); c.lineTo(-s * 0.28, -s * 0.15); c.stroke();
      c.beginPath(); rrPath(c, -s * 0.42, -s * 0.05, s * 0.84, s * 0.6, s * 0.1); c.fill(); break;
  }
}
function roundBtn(id, x, y, r, color, iconName, onTap, o = {}) {
  const sc = 1 - (pressAnim[id] || 0) * 0.15 + (o.pulse ? Math.sin(T * 6) * 0.08 : 0);
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  if (o.pulse) { const k = T * 1.5 % 1; ctx.beginPath(); ctx.arc(0, 0, r * (1.25 + k * 0.4), 0, TAU); ctx.strokeStyle = `rgba(255,255,255,${0.7 - k * 0.7})`; ctx.lineWidth = 5; ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, r * 0.12, r, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = OUT; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, TAU); ctx.fillStyle = color; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -r * 0.06, r * 0.82, Math.PI * 1.1, Math.PI * 1.9); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = r * 0.1; ctx.lineCap = 'round'; ctx.stroke();
  icon(ctx, iconName, r * 0.62);
  ctx.restore();
  buttons.push({ id, x, y, r, onTap, silent: o.silent });
}
function pillBtn(id, cx, cy, w, h, color, label, iconName, onTap, o = {}) {
  const sc = 1 - (pressAnim[id] || 0) * 0.12 + (o.pulse ? Math.sin(T * 5) * 0.04 : 0);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
  rrF(ctx, -w / 2, -h / 2 + h * 0.1, w, h, h / 2, 'rgba(0,0,0,0.22)');
  rrF(ctx, -w / 2, -h / 2, w, h, h / 2, OUT);
  rrF(ctx, -w / 2 + 3, -h / 2 + 3, w - 6, h - 6, h / 2 - 3, color);
  rrF(ctx, -w / 2 + h * 0.3, -h / 2 + h * 0.14, w - h * 0.6, h * 0.16, h * 0.08, 'rgba(255,255,255,0.35)');
  let tx = 0;
  if (iconName) { ctx.save(); ctx.translate(label ? -w / 2 + h * 0.55 : 0, 0); icon(ctx, iconName, h * 0.42); ctx.restore(); tx = h * 0.25; }
  if (label) outlinedText(ctx, label, tx, h * 0.03, fitText(ctx, label, w - h * 1.3, h * 0.42), '#fff', 'rgba(0,0,0,0.35)', 0.14);
  ctx.restore();
  buttons.push({ id, x: cx - w / 2, y: cy - h / 2, w, h, onTap, silent: o.silent });
}
function skyBg(c1, c2) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function driftClouds(alpha = 0.8) {
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 6; i++) {
    const s = 0.6 + (i % 3) * 0.3, x = ((T * (12 + i * 5) + i * 300) % (W + 300)) - 150, y = 40 + (i * 97) % (H * 0.35);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    for (const [cx, cy, r] of [[-30, 0, 24], [0, -12, 30], [30, 0, 24], [0, 6, 24]]) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
function drawFriendsRow(cx, y, scale, maxW) {
  const fr = friendsList(); if (!fr.length) return;
  const gap = Math.min(46 * scale, maxW / fr.length);
  fr.forEach((fi, i) => {
    const x = cx + (i - (fr.length - 1) / 2) * gap;
    const hop = Math.abs(Math.sin(T * 4 + i * 0.7)) * 8 * scale;
    ell(ctx, x, y, 16 * scale, 5 * scale, 'rgba(0,0,0,0.15)');
    ctx.save(); ctx.translate(x, y - hop); ctx.scale(scale, scale);
    CR[WORLDS[fi].critter](ctx, T + i, { v: 0.3, happy: 1, moving: true });
    ctx.restore();
  });
}
const dashLook = () => ({ x: Math.sin(T * 0.7) * 0.6, y: Math.sin(T * 0.5) * 0.3 });

// ============================================================
// Draw: screens
// ============================================================
function drawTitle() {
  const u = Math.min(W, H), m = margins();
  skyBg('#6fcbff', '#dff6ff');
  // sun
  const sx = W * 0.12 + m.l, sy = H * 0.12 + m.t;
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(T * 0.15);
  ctx.fillStyle = 'rgba(255,240,150,0.45)';
  for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, u * 0.2, i * TAU / 12, i * TAU / 12 + 0.22); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ell(ctx, sx, sy, u * 0.07, u * 0.07, '#ffe46b');
  driftClouds(0.85);
  // layout
  const portrait = H > W * 1.1;
  const ts = portrait ? Math.min(W / 6.2, 84) : Math.min(W / 11, u * 0.11, 92);
  const lines = portrait ? ["Dash's", 'Number Quest'] : ["Dash's Number Quest"];
  const titleTop = m.t + ts * 0.65;
  const bh = Math.min(96, u * 0.15), bw = Math.min(W * 0.6, 340);
  const btnY = H - m.b - bh * 0.7;
  const groundY = btnY - bh * 1.05;
  // hills
  ctx.fillStyle = '#86d65e'; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 16) ctx.lineTo(x, groundY - u * 0.05 + Math.sin(x / W * 5 + 1) * u * 0.035);
  ctx.lineTo(W, H); ctx.fill();
  ctx.fillStyle = '#a2e573'; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 16) { const k = (x - W / 2) / (W / 2); ctx.lineTo(x, groundY - u * 0.015 + k * k * u * 0.06); }
  ctx.lineTo(W, H); ctx.fill();
  for (let i = 0; i < 14; i++) { const x = ((i * 0.137 + 0.05) % 1) * W, k = (x - W / 2) / (W / 2), y = groundY + k * k * u * 0.06 + u * 0.02 + (i % 3) * u * 0.025; if (Math.abs(x - W / 2) > u * 0.12) { ctx.save(); ctx.translate(x, y); ctx.scale(u / 500, u / 500); F.flower(ctx, (i * 0.31) % 1); ctx.restore(); } }
  // title
  lines.forEach((line, li) => {
    const sz = fitText(ctx, line, W - m.l - m.r - 20, ts);
    ctx.font = font(sz);
    let x = W / 2 - ctx.measureText(line).width / 2;
    const y = titleTop + li * sz * 1.02;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]; ctx.font = font(sz); const cw = ctx.measureText(ch).width;
      outlinedText(ctx, ch, x + cw / 2, y + Math.sin(T * 3 + i * 0.5 + li) * sz * 0.05, sz, RAINBOW[(i + li * 3) % RAINBOW.length], OUT, 0.2);
      x += cw;
    }
  });
  const subY = titleTop + (lines.length - 1) * ts * 1.02 + ts * 0.95;
  const ss = Math.max(18, ts * 0.36), sub = 'Count from 1 to 100!';
  ctx.font = font(ss); const sw = ctx.measureText(sub).width + ss * 1.6;
  rrF(ctx, W / 2 - sw / 2, subY - ss * 0.8 + 4, sw, ss * 1.6, ss * 0.8, 'rgba(0,0,0,0.15)');
  rrF(ctx, W / 2 - sw / 2, subY - ss * 0.8, sw, ss * 1.6, ss * 0.8, '#fff');
  outlinedText(ctx, sub, W / 2, subY + 1, ss, OUT, '', 0);
  // rainbow arc of numbers over Dash
  const tr = clamp(u * 0.045, 20, 40);
  const top = subY + ss + tr * 1.4;
  const ry = Math.max(40, groundY - top), rx = Math.min(W * 0.42, ry * 1.6 + tr * 2);
  // Dash
  const s = Math.max(0.4, Math.min((ry - tr * 2.4) / 122, rx / 72));
  const glow = ctx.createRadialGradient(W / 2, groundY - 60 * s, 10, W / 2, groundY - 60 * s, 110 * s);
  glow.addColorStop(0, 'rgba(255,255,255,0.6)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(W / 2 - 120 * s, groundY - 180 * s, 240 * s, 200 * s);
  for (let i = 1; i <= 10; i++) {
    const a = Math.PI * (1.1 + 0.8 * (i - 1) / 9);
    const x = W / 2 + Math.cos(a) * rx, y = groundY + Math.sin(a) * ry + Math.sin(T * 2.5 + i * 0.8) * tr * 0.15;
    const pa = pressAnim['tt' + i] || 0;
    drawToken(ctx, x, y, tr * (1 + pa * 0.4), i);
    buttons.push({ id: 'tt' + i, x, y, r: tr, silent: true, onTap: () => { initAudio(); sfx.collect(i); say(spoken(i)); burst(sparts, x, y, 12, [tokenColor(i).main, '#fff'], { g: 200, max: 220 }); } });
  }
  // friends walk beside Dash
  const fr = friendsList(), fs = s * 0.7;
  fr.forEach((fi, k) => {
    const side = k % 2 ? 1 : -1, n = Math.floor(k / 2);
    const x = W / 2 + side * (70 * s + 40 * fs + n * 46 * fs), y = groundY + 4 * s;
    if (Math.abs(x - W / 2) > W * 0.48) return;
    const hop = Math.abs(Math.sin(T * 4 + k * 0.9)) * 7 * fs;
    ell(ctx, x, y, 16 * fs, 5 * fs, 'rgba(0,0,0,0.13)');
    ctx.save(); ctx.translate(x, y - hop); ctx.scale(-side * fs, fs); CR[WORLDS[fi].critter](ctx, T + k, { v: 0.3, happy: 1, moving: true }); ctx.restore();
  });
  const ph = (T * 2.6) % Math.PI, hop = Math.sin(ph) * 14 * s;
  const squ = ph < 0.22 || ph > Math.PI - 0.22 ? 0.3 : -0.1;
  ell(ctx, W / 2, groundY, 40 * s * (1 - hop / (60 * s)), 9 * s, 'rgba(0,0,0,0.16)');
  drawDash(ctx, W / 2 - 6 * s, groundY - hop, s, { mood: 'happy', wave: true, hat: save.hat, look: { x: 0.2, y: -0.8 }, sq: squ });
  drawParts(ctx, sparts);
  pillBtn('play', W / 2, btnY, bw, bh, '#3cc35a', 'PLAY', 'play', startGame, { pulse: true });
}

function mapNodes() {
  const land = W > H * 1.05;
  const cols = land ? 5 : 2, rows = land ? 2 : 5;
  const m = margins();
  const top = H * 0.15 + m.t, bottom = H - Math.max(80, H * 0.1) - m.b;
  const cw = (W - m.l - m.r) / cols, ch = (bottom - top) / rows;
  const r = Math.min(cw * 0.34, ch * 0.36, 100);
  const nodes = [];
  for (let i = 0; i < 10; i++) {
    const row = Math.floor(i / cols); let col = i % cols; if (row % 2) col = cols - 1 - col;
    nodes.push({ x: m.l + cw * (col + 0.5), y: top + ch * (row + 0.5) + (land ? ((col % 2) ? -ch * 0.06 : ch * 0.06) : 0) });
  }
  return { nodes, r };
}
function drawMap() {
  skyBg('#7fd3ff', '#3fb7e8');
  for (let i = 0; i < 40; i++) {
    const x = (i * 173 + T * 10) % W, y = H * 0.15 + (i * 97) % (H * 0.85);
    ctx.globalAlpha = 0.25 + 0.25 * Math.sin(T * 2 + i); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.quadraticCurveTo(x, y - 5, x + 10, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  driftClouds(0.6);
  const u = Math.min(W, H), m = margins();
  const br = clamp(u * 0.065, 28, 44);
  outlinedText(ctx, "Dash's Number Quest", W / 2, m.t + br, fitText(ctx, "Dash's Number Quest", W - (br * 2 + m.l + m.r) * 2 - 20, 54), '#ffd23f', OUT, 0.2);
  const { nodes, r } = mapNodes();
  ctx.lineCap = 'round'; ctx.lineWidth = 9;
  for (let i = 0; i < 9; i++) {
    const a = nodes[i], b = nodes[i + 1];
    ctx.setLineDash([2, 16]); ctx.strokeStyle = save.done[i] ? '#ffd23f' : 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.setLineDash([]);
  const cur = mapAnim ? mapAnim.from : currentIsland();
  nodes.forEach((n, i) => {
    const th = WORLDS[i];
    let locked = i >= save.unlocked;
    if (mapAnim && i === mapAnim.to && mapAnim.t < 2.2) locked = true;
    const done = !!save.done[i];
    const isCur = !mapAnim && i === cur;
    const pa = pressAnim['isl' + i] || 0;
    const bob = Math.sin(T * 1.5 + i) * 3;
    ctx.save(); ctx.translate(n.x, n.y + bob); ctx.scale(1 - pa * 0.1, 1 - pa * 0.1);
    if (isCur) { const k = 1.15 + Math.sin(T * 5) * 0.06; ctx.beginPath(); ctx.ellipse(0, r * 0.1, r * k, r * 0.75 * k, 0, 0, TAU); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 6; ctx.stroke(); }
    ell(ctx, 0, r * 0.3, r * 1.02, r * 0.5, 'rgba(255,255,255,0.35)');
    ellS(ctx, 0, r * 0.16, r * 0.95, r * 0.55, th.out, 4);
    ellS(ctx, 0, 0, r * 0.95, r * 0.55, th.g1, 4);
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.95, r * 0.55, 0, 0, TAU); ctx.clip();
    ell(ctx, -r * 0.3, -r * 0.1, r * 0.4, r * 0.2, th.g3); ctx.restore();
    const dk = th.tall[0], ds = r / (BIG[dk] ? 260 : 130);
    ctx.save(); ctx.translate(-r * 0.32, r * 0.1); ctx.scale(ds, ds); D[dk](ctx, 0.3, T); ctx.restore();
    if (done && !(isCur && !mapAnim)) { ctx.save(); ctx.translate(r * 0.42, r * 0.12); ctx.scale(r / 110, r / 110); CR[th.critter](ctx, T + i, { v: 0.3, happy: 1, moving: false }); ctx.restore(); }
    else if (!locked && !isCur && !(mapAnim && i === mapAnim.from)) drawToken(ctx, r * 0.38, -r * 0.08, r * 0.24, i * 10 + 1);
    if (locked) {
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.98, r * 0.58, 0, 0, TAU); ctx.fillStyle = 'rgba(60,60,90,0.45)'; ctx.fill();
      const hold = [...pointers.values()].find(p => p.btn === 'isl' + i);
      if (hold && hold.t > 0.3) { ctx.beginPath(); ctx.arc(0, 0, r * 0.4, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, hold.t / 3)); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 8; ctx.stroke(); }
      const shake = mapAnim && i === mapAnim.to && mapAnim.t > 1.4 ? Math.sin(T * 40) * 4 : 0;
      ctx.save(); ctx.translate(shake, -r * 0.05); icon(ctx, 'lock', r * 0.5); ctx.restore();
    }
    const lw = r * 1.15, lh = Math.max(26, r * 0.36);
    rrF(ctx, -lw / 2, r * 0.6, lw, lh, lh / 2, OUT);
    rrF(ctx, -lw / 2 + 3, r * 0.6 + 3, lw - 6, lh - 6, lh / 2 - 3, locked ? '#9a9ab5' : '#ffffff');
    outlinedText(ctx, `${i * 10 + 1} - ${i * 10 + 10}`, 0, r * 0.6 + lh / 2 + 1, lh * 0.6, locked ? '#e9e9f5' : OUT, '', 0);
    if (done) { ctx.save(); ctx.translate(r * 0.75, -r * 0.42); ctx.rotate(Math.sin(T * 2 + i) * 0.15); shape(ctx, '#ffd23f', () => starPath(ctx, 0, 0, r * 0.24, 0, 5, 0.5), 4); ctx.restore(); }
    ctx.restore();
    if (!mapAnim) buttons.push({ id: 'isl' + i, x: n.x, y: n.y, r: r * 0.95, silent: locked, onTap: () => {
      if (locked) { sfx.boing(); say('This island is locked! Finish the one before it first.'); }
      else startLevel(i);
    } });
  });
  if (mapAnim && mapAnim.t > 2.2 && !mapAnim.burst) {
    mapAnim.burst = true; const n = nodes[mapAnim.to];
    burst(sparts, n.x, n.y, 40, RAINBOW, { type: 'confetti', min: 150, max: 450, g: 500 }); sfx.unlock();
  }
  let dpos, walking = false, faceD = -1;
  if (mapAnim) {
    const a = nodes[mapAnim.from], b = nodes[mapAnim.to];
    const t = clamp((mapAnim.t - 0.5) / 1.6, 0, 1), e = smooth(t);
    dpos = { x: lerp(a.x + r * 0.35, b.x + r * 0.35, e), y: lerp(a.y, b.y, e) + r * 0.15 - Math.abs(Math.sin(t * Math.PI * 4)) * r * 0.25 };
    walking = t > 0 && t < 1; faceD = b.x >= a.x ? 1 : -1;
  } else { const n = nodes[cur]; dpos = { x: n.x + r * 0.35, y: n.y + r * 0.15 + Math.sin(T * 1.5 + cur) * 3 - Math.abs(Math.sin(T * 4)) * 8 }; }
  drawDash(ctx, dpos.x, dpos.y, r / 105, { face: faceD, mood: 'happy', hat: save.hat, walk: T * 10, moving: walking, look: dashLook() });
  drawParts(ctx, sparts);
  roundBtn('music', W - m.r - br, m.t + br, br, '#9b6bff', Music.on ? 'music' : 'musicOff', () => { Music.on = !Music.on; });
  roundBtn('chart', W - m.r - br * 1.15, H - m.b - br * 1.15, br * 1.15, '#ff9a3c', 'grid', goChart);
  roundBtn('ward', m.l + br * 1.15, H - m.b - br * 1.15, br * 1.15, '#ff5d8f', 'hat', goWardrobe, { pulse: doneCount() > 0 && stateT < 6 });
  roundBtn('title', m.l + br, m.t + br, br, '#3fa9ff', 'back', () => { stopTalking(); setState('title'); });
}

function drawBox(c, b) {
  const tk = b.tk, sh = Math.sin(T * 40) * b.shake * 3;
  c.save(); c.translate(b.x + sh, b.y);
  if (b.kind === 'bush') {
    const s = b.open ? 0.8 : 1;
    c.scale(s, s);
    blob(c, [[-34, -22, 24], [34, -22, 24], [0, -40, 32], [-14, -14, 22], [16, -14, 22]], b.open ? '#4aa651' : '#3fae55');
    for (const [x, y] of [[-24, -36], [12, -52], [28, -26], [-6, -24]]) ell(c, x, y, 8, 4, 'rgba(255,255,255,0.2)', -0.5);
    if (!b.open && tk.n === level.next) { c.globalAlpha = 0.6 + Math.sin(T * 6) * 0.4; c.fillStyle = '#fff6b0'; c.beginPath(); starPath(c, 20 + Math.sin(T * 3) * 10, -60, 8, T, 4, 0.35); c.fill(); c.globalAlpha = 1; }
  } else if (b.kind === 'crystal') {
    const glow = 0.5 + Math.sin(T * 3 + b.v * 5) * 0.2;
    c.globalAlpha = glow * 0.5; ell(c, 0, -50, 60, 60, '#d9b8ff'); c.globalAlpha = 1;
    for (const [x, h, w, r] of [[-24, 60, 16, -0.25], [24, 54, 15, 0.25], [0, 92, 22, 0]]) {
      c.save(); c.translate(x, 0); c.rotate(r);
      shape(c, 'rgba(190,140,255,0.85)', () => { c.moveTo(-w, 0); c.lineTo(-w, -h); c.lineTo(0, -h - 22); c.lineTo(w, -h); c.lineTo(w, 0); c.closePath(); }, 4);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.moveTo(-w + 4, -4); c.lineTo(-w + 4, -h); c.lineTo(-3, -h - 14); c.lineTo(-3, -4); c.closePath(); c.fill();
      c.restore();
    }
    c.globalAlpha = 0.6; drawToken(c, 0, -52, 24, tk.n); c.globalAlpha = 1;
  } else {
    const col = ['#ff5d8f', '#3fa9ff', '#4fd36b', '#ffb52e'][Math.floor(b.v * 4)];
    if (b.open) {
      rr(c, -30, -40, 60, 40, 6, col);
      ell(c, 0, -40, 26, 6, 'rgba(0,0,0,0.2)');
    } else {
      const hop = tk.n === level.next ? Math.abs(Math.sin(T * 4)) * 6 : 0;
      c.translate(0, -hop);
      rr(c, -30, -44, 60, 44, 6, col);
      rrF(c, -6, -44, 12, 44, 2, '#ffd23f');
      rr(c, -34, -56, 68, 16, 5, col, 4);
      rrF(c, -6, -56, 12, 16, 2, '#ffd23f');
      blob(c, [[-10, -62, 8], [10, -62, 8]], '#ffd23f', 3);
      outlinedText(c, '?', 0, -22, 26, '#fff', OUT, 0.2);
    }
  }
  c.restore();
}
function drawPad(c, p) {
  const sq = p.sq, candy = level.wi === 4;
  c.save(); c.translate(p.x, p.y); c.scale(1 + sq * 0.25, 1 - sq * 0.35);
  ellS(c, 0, 0, 48, 18, candy ? '#e05aa0' : '#bcd9ff', 4);
  ellS(c, 0, -6, 44, 15, candy ? '#ff8ccc' : '#ffffff', 4);
  ell(c, -14, -10, 14, 4, 'rgba(255,255,255,0.6)', -0.1);
  c.restore();
  if (sq < 0.1) {
    const hy = Math.abs(Math.sin(T * 4)) * 6;
    c.globalAlpha = 0.5 + Math.sin(T * 5) * 0.3;
    c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(p.x - 8, p.y - 24 - hy); c.lineTo(p.x, p.y - 34 - hy); c.lineTo(p.x + 8, p.y - 24 - hy); c.stroke();
    c.globalAlpha = 1;
  }
}
function drawCarrier(c, tk) {
  const x = tk.x + tk.ox, y = tk.y + tk.oy;
  if (tk.mode === 'roll') {
    c.save(); c.translate(x, y - 22); c.rotate(tk.roll);
    if (level.wi === 5) {
      blob(c, [[0, 0, 22]], '#c9995a', 4);
      c.strokeStyle = '#8a6033'; c.lineWidth = 3;
      for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(0, 0, 8 + i * 3, i, i + 2.5); c.stroke(); }
    } else {
      blob(c, [[0, 0, 22]], '#fff', 4);
      RAINBOW.slice(0, 6).forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 20, i * TAU / 6, (i + 1) * TAU / 6); c.closePath(); c.fill(); });
      ell(c, -6, -8, 6, 4, 'rgba(255,255,255,0.6)', -0.5);
    }
    c.restore();
  } else if (tk.mode === 'high') {
    c.strokeStyle = 'rgba(58,46,77,0.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 52 - tk.z + TOKEN_R); c.quadraticCurveTo(x + Math.sin(T * 2 + tk.ph) * 10, y - 30, x, y - 4); c.stroke();
    blob(c, [[x, y - 2, 6]], '#8a5a2b', 3);
  } else if (tk.mode === 'cloud') {
    const cy = y - 52 - tk.z + 40;
    blob(c, [[x - 34, cy, 22], [x, cy - 8, 28], [x + 34, cy, 22], [x, cy + 8, 22]], level.wi === 4 ? '#fff0fa' : '#ffffff');
  }
}

function drawPlay() {
  const L = level, th = L.th, P = player;
  ctx.fillStyle = th.out; ctx.fillRect(0, 0, W, H);
  ctx.save();
  const z = zoom * (1 + cam.punch * 0.035);
  ctx.translate(W / 2 + rand(-1, 1) * cam.shake, H / 2 + rand(-1, 1) * cam.shake); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y);
  ctx.drawImage(L.ground, 0, 0, L.w, L.h);
  const vx0 = cam.x - W / 2 / z - 200, vx1 = cam.x + W / 2 / z + 200, vy0 = cam.y - H / 2 / z - 100, vy1 = cam.y + H / 2 / z + 320;
  const inView = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;
  for (const f of L.flats) if (inView(f.x, f.y)) { ctx.save(); ctx.translate(f.x, f.y); ctx.scale(f.s, f.s); F[f.k](ctx, f.v, T); ctx.restore(); }
  if (L.wi === 3) for (const p of L.ice) if (inView(p.x, p.y)) { const s = (T * 0.6 + p.x) % 3; if (s < 1) { ctx.globalAlpha = Math.sin(s * Math.PI); ctx.fillStyle = '#fff'; ctx.beginPath(); starPath(ctx, p.x - p.rx * 0.4 + s * p.rx * 0.8, p.y - p.ry * 0.3, 10, 0, 4, 0.3); ctx.fill(); ctx.globalAlpha = 1; } }
  for (const pad of L.pads) if (inView(pad.x, pad.y)) drawPad(ctx, pad);
  if (P.target && movePointer != null) {
    const t = P.target; ctx.globalAlpha = 0.7;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(t.x, t.y, 22 + Math.sin(T * 8) * 3, 9, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const target = L.tokens.find(t => t.n === L.next && !t.got);
  if (target && (L.hint > 0 || (L.wi === 0 && L.found < 3)) && !L.complete) {
    const dx = target.x - P.x, dy = target.y - P.y, d = Math.hypot(dx, dy);
    const n = Math.floor(d / 46);
    for (let i = 1; i < n; i++) {
      const f = (i * 46 + (T * 90) % 46) / d; if (f > 1) continue;
      ctx.globalAlpha = 0.85 * Math.sin(f * Math.PI);
      ctx.fillStyle = '#fff'; ctx.beginPath(); starPath(ctx, P.x + dx * f, P.y + dy * f - 6, 9, T * 2 + i, 5, 0.5); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  for (const d of L.decos) if (inView(d.x, d.y)) ell(ctx, d.x, d.y, d.r * 0.75 * d.s, d.r * 0.22 * d.s, 'rgba(0,0,0,0.13)');
  for (const tk of L.tokens) if (!tk.got && !tk.hidden) { const s = 1 / (1 + tk.z / 150); ell(ctx, tk.x + tk.ox, tk.y + tk.oy, 30 * s, 9 * s, 'rgba(0,0,0,0.14)'); }
  for (const cr of L.critters) ell(ctx, cr.x, cr.y, 18, 6, 'rgba(0,0,0,0.14)');
  for (const f of L.friends) ell(ctx, f.x, f.y, 16, 5, 'rgba(0,0,0,0.14)');
  const ps = 1 / (1 + P.z / 200);
  ell(ctx, P.x, P.y, 32 * ps, 10 * ps, 'rgba(0,0,0,0.2)');
  const list = [];
  for (const d of L.decos) if (inView(d.x, d.y)) list.push(d);
  for (const cr of L.critters) if (inView(cr.x, cr.y)) list.push(cr);
  for (const f of L.friends) list.push(f);
  for (const b of L.boxes) if (inView(b.x, b.y)) list.push(b);
  for (const tk of L.tokens) if (!tk.got && !tk.hidden && (tk.mode === 'roll' || tk.mode === 'high' || tk.mode === 'cloud') && inView(tk.x, tk.y)) list.push({ carrier: tk, y: tk.y + tk.oy });
  for (const pl of L.planets) if (inView(pl.x, pl.y)) list.push({ planet: pl, y: pl.y });
  list.push(P);
  list.sort((a, b) => a.y - b.y);
  for (const o of list) {
    if (o === P) {
      const lean = clamp(P.vx / 370, -1, 1) * 0.1;
      drawDash(ctx, P.x, P.y - P.z, 1.15, { face: P.faceS, walk: P.walk, moving: P.moving && P.z <= 0 && !P.onIce, mood: L.complete ? 'happy' : P.mood, helmet: th.helmet,
        wave: L.complete || P.onIce, look: P.look, sq: P.sq, lean, hat: save.hat, scarf: clamp(Math.hypot(P.vx, P.vy) / 370, 0, 1) });
    } else if (o.carrier) drawCarrier(ctx, o.carrier);
    else if (o.planet) { ctx.save(); ctx.translate(o.planet.x, o.planet.y + 30); D.planet(ctx, o.planet.v, T); ctx.restore(); }
    else if (o.kind) drawBox(ctx, o);
    else if (o.k in CR) {
      ctx.save(); ctx.translate(o.x, o.y - o.z); ctx.scale(o.face, 1); CR[o.k](ctx, T + o.v * 10, o); ctx.restore();
    } else {
      const hides = !o.border && P.y < o.y && P.y > o.y - (BIG[o.k] ? 260 : 150) * o.s && Math.abs(P.x - o.x) < o.r * o.s * 1.1;
      if (hides) ctx.globalAlpha = 0.45;
      ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.s * o.flip, o.s); D[o.k](ctx, o.v, T); ctx.restore();
      ctx.globalAlpha = 1;
    }
  }
  for (const tk of L.tokens) {
    if (tk.got || tk.hidden) continue;
    const isNext = tk.n === L.next;
    const wig = Math.sin(tk.wig * 30) * tk.wig * 10;
    const sc = easeOutBack(tk.appear) * (isNext ? 1.12 + Math.sin(T * 5) * 0.05 : 1);
    drawToken(ctx, tk.x + tk.ox + wig, tk.y + tk.oy - 52 - tk.z + Math.sin(T * 2 + tk.ph) * 6, TOKEN_R * sc, tk.n, { glow: isNext && !L.complete });
  }
  drawParts(ctx, parts);
  for (const f of floats) {
    const p = f.age / f.life, s = easeOutElastic(Math.min(1, p * 2.5));
    ctx.globalAlpha = p > 0.75 ? (1 - p) / 0.25 : 1;
    outlinedText(ctx, f.text, f.x, f.y - p * 80, Math.max(1, 70 * s), f.col.light, OUT, 0.16);
    outlinedText(ctx, f.sub, f.x, f.y - p * 80 + 52 * s, Math.max(1, 32 * s), '#fff', OUT, 0.2);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  drawAmbient(ctx);
  drawHUD();
}

function drawTipIcon(c, kind, s) {
  c.save(); c.scale(s, s);
  switch (kind) {
    case 'jump': icon(c, 'jump', 26); break;
    case 'bush': blob(c, [[-14, 6, 14], [14, 6, 14], [0, -6, 18]], '#3fae55', 3); outlinedText(c, '?', 0, 0, 20, '#fff', OUT, 0.2); break;
    case 'ice': ell(c, 0, 6, 28, 12, '#bfe8ff'); c.fillStyle = '#fff'; c.beginPath(); starPath(c, 8, -4, 9, 0, 4, 0.3); c.fill(); break;
    case 'pad': ellS(c, 0, 10, 26, 10, '#ff8ccc', 3); c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.moveTo(-10, -4); c.lineTo(0, -16); c.lineTo(10, -4); c.stroke(); break;
    case 'roll': blob(c, [[0, 0, 18]], '#c9995a', 3); c.strokeStyle = '#8a6033'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 9, 0, 4); c.stroke(); break;
    case 'swim': for (const [x, y, r] of [[-10, 6, 7], [6, -6, 10], [14, 12, 5]]) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); } break;
    case 'crystal': shape(c, '#b57bff', () => { c.moveTo(-12, 16); c.lineTo(-12, -8); c.lineTo(0, -22); c.lineTo(12, -8); c.lineTo(12, 16); c.closePath(); }, 3); break;
    case 'space': blob(c, [[0, 0, 14]], '#ff8a5b', 3); c.strokeStyle = '#fff3c4'; c.lineWidth = 4; c.beginPath(); c.ellipse(0, 0, 26, 7, -0.3, 0, TAU); c.stroke(); break;
    case 'star': shape(c, '#ffd23f', () => starPath(c, 0, 0, 22, 0, 5, 0.5), 3); break;
    default: drawToken(c, 0, 0, 20, 1);
  }
  c.restore();
}
function drawHUD() {
  const L = level, u = Math.min(W, H), m = margins();
  const br = clamp(u * 0.065, 28, 44);
  roundBtn('home', m.l + br, m.t + br, br, '#3fa9ff', 'home', () => goMap());
  roundBtn('music', W - m.r - br, m.t + br, br, '#9b6bff', Music.on ? 'music' : 'musicOff', () => { Music.on = !Music.on; });
  // "Find N" bubble
  const ph = br * 2.25;
  const word = L.complete ? 'You did it!' : numWord(L.next);
  const maxPw = W - (br * 2 + m.l + m.r) * 2 - 16;
  const pw = Math.min(maxPw, ph * 4.6);
  const px = W / 2 - pw / 2, py = m.t;
  const pp = (pressAnim.find || 0);
  ctx.save(); ctx.translate(W / 2, py + ph / 2); ctx.scale(1 - pp * 0.08, 1 - pp * 0.08); ctx.translate(-W / 2, -(py + ph / 2));
  rrF(ctx, px, py + 5, pw, ph, ph / 2, 'rgba(0,0,0,0.2)');
  rrF(ctx, px, py, pw, ph, ph / 2, OUT);
  rrF(ctx, px + 3, py + 3, pw - 6, ph - 6, ph / 2 - 3, '#fffdf5');
  if (L.complete) { ctx.save(); ctx.translate(px + ph / 2, py + ph / 2); shape(ctx, '#ffd23f', () => starPath(ctx, 0, 0, ph * 0.36, T, 5, 0.5), 4); ctx.restore(); }
  else drawToken(ctx, px + ph / 2, py + ph / 2, ph * 0.38 * (1 + Math.sin(T * 5) * 0.04), L.next);
  const textW = pw - ph * 1.85;
  outlinedText(ctx, word, px + ph * 0.95 + textW / 2, py + ph * 0.52, fitText(ctx, word, textW, ph * 0.36), tokenColor(L.complete ? 1 : L.next).dark, '', 0);
  ctx.save(); ctx.translate(px + pw - ph * 0.45, py + ph / 2); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 0, ph * 0.3, 0, TAU); ctx.fill(); icon(ctx, 'speaker', ph * 0.24); ctx.restore();
  ctx.restore();
  buttons.push({ id: 'find', x: px, y: py, w: pw, h: ph, onTap: repeatHint, silent: true });
  // number line of this world
  const sr = Math.min(25, (W - m.l - m.r) / 10 / 2.5), gap = sr * 2.45;
  const sy = py + ph + sr + 12;
  const sx0 = W / 2 - gap * 4.5;
  for (let i = 0; i < 10; i++) {
    const n = L.first + i, x = sx0 + gap * i;
    const got = L.tokens[i] && L.tokens[i].got && !L.flyers.some(f => f.slot === i);
    const pop = L.slotPop[i];
    if (got) drawToken(ctx, x, sy, sr * (1 + pop * 0.5), n);
    else {
      ctx.beginPath(); ctx.arc(x, sy, sr, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = n === L.next ? '#fff' : 'rgba(58,46,77,0.35)'; ctx.setLineDash(n === L.next ? [] : [4, 4]); ctx.stroke(); ctx.setLineDash([]);
      outlinedText(ctx, String(n), x, sy + 1, sr * (String(n).length > 2 ? 0.75 : 0.95), 'rgba(58,46,77,0.5)', '', 0);
      if (n === L.next && !L.complete) { ctx.beginPath(); ctx.arc(x, sy, sr * (1.2 + Math.sin(T * 6) * 0.1), 0, TAU); ctx.strokeStyle = tokenColor(n).main; ctx.lineWidth = 3; ctx.stroke(); }
    }
  }
  for (const f of L.flyers) {
    const t = Math.min(1, f.t), e = smooth(t);
    const x = lerp(f.x0, sx0 + gap * f.slot, e), y = lerp(f.y0, sy, e) - Math.sin(t * Math.PI) * 120;
    drawToken(ctx, x, y, lerp(TOKEN_R * zoom, sr, e) * (1 + Math.sin(t * Math.PI) * 0.4), f.n);
  }
  // off-screen arrow to the next number
  const target = L.tokens.find(t => t.n === L.next && !t.got);
  if (target && !L.complete) {
    const s = worldToScreen(target.x + target.ox, target.y - 52 - (target.hidden ? 0 : target.z));
    const inset = 60 + Math.max(m.l, m.r) - 14, topInset = sy + sr + 40, botInset = H - m.b - 60;
    if (s.x < inset || s.x > W - inset || s.y < topInset || s.y > botInset) {
      const cx = W / 2, cy = (topInset + botInset) / 2;
      const dx = s.x - cx, dy = s.y - cy;
      const kx = dx ? ((dx > 0 ? W - inset : inset) - cx) / dx : Infinity;
      const ky = dy ? ((dy > 0 ? botInset : topInset) - cy) / dy : Infinity;
      const k = Math.min(kx, ky);
      const ax = cx + dx * k, ay = cy + dy * k, ang = Math.atan2(dy, dx);
      const pulse = 1 + Math.sin(T * 8) * 0.1;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang); ctx.translate(Math.sin(T * 8) * 5, 0); ctx.scale(pulse, pulse);
      shape(ctx, tokenColor(L.next).main, () => { ctx.moveTo(48, 0); ctx.lineTo(18, -26); ctx.lineTo(18, 26); ctx.closePath(); }, 5, '#fff');
      ctx.restore();
      drawToken(ctx, ax - Math.cos(ang) * 10, ay - Math.sin(ang) * 10, 28, L.next);
    }
  }
  // jump button (big, thumb friendly)
  const jr = br * 1.5;
  roundBtn('jump', W - m.r - jr, H - m.b - jr, jr, '#ff9a3c', 'jump', jump, { silent: true, pulse: L.jumpHint > 0 });
  // world intro banner + new-idea card
  if (L.time < 5.5) {
    const a = L.time < 0.4 ? L.time / 0.4 : L.time > 4.8 ? (5.5 - L.time) / 0.7 : 1;
    const s = easeOutBack(Math.min(1, L.time / 0.5));
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.save(); ctx.translate(W / 2, H * 0.4); ctx.scale(s, s);
    const tsz = Math.min(W / 10, 66);
    outlinedText(ctx, L.th.name, 0, 0, tsz, '#ffd23f', OUT, 0.2);
    outlinedText(ctx, `Count ${L.first} to ${L.last}!`, 0, tsz * 0.92, tsz * 0.52, '#fff', OUT, 0.2);
    if (L.time > 0.9) {
      const cs = easeOutBack(Math.min(1, (L.time - 0.9) / 0.4));
      const tipText = TIPS[L.wi].text;
      const cw = Math.min(W * 0.86, 580), chh = Math.min(84, u * 0.13);
      ctx.save(); ctx.translate(0, tsz * 2.1); ctx.scale(cs, cs);
      rrF(ctx, -cw / 2, -chh / 2 + 5, cw, chh, 20, 'rgba(0,0,0,0.2)');
      rrF(ctx, -cw / 2, -chh / 2, cw, chh, 20, OUT);
      rrF(ctx, -cw / 2 + 3, -chh / 2 + 3, cw - 6, chh - 6, 18, L.wi === 0 ? '#3cc35a' : '#ff7e3c');
      if (L.wi > 0) { rrF(ctx, -cw / 2 - 10, -chh / 2 - 14, 64, 28, 14, '#ffd23f'); outlinedText(ctx, 'NEW!', -cw / 2 + 22, -chh / 2, 18, OUT, '', 0); }
      ctx.save(); ctx.translate(-cw / 2 + chh * 0.62, 0); drawTipIcon(ctx, TIPS[L.wi].icon, chh / 70); ctx.restore();
      const tw = cw - chh * 1.5;
      outlinedText(ctx, tipText, -cw / 2 + chh * 1.2 + tw / 2, 2, fitText(ctx, tipText, tw, chh * 0.32), '#fff', 'rgba(0,0,0,0.3)', 0.12);
      ctx.restore();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }
  if (L.wi === 0 && L.time > 5 && L.time < 12 && L.found === 0) {
    const a = clamp(Math.min(L.time - 5, 12 - L.time), 0, 1);
    ctx.globalAlpha = a;
    outlinedText(ctx, 'Touch the screen where Dash should walk!', W / 2, H - m.b - 34, Math.min(W / 24, 28), '#fff', OUT, 0.2);
    ctx.globalAlpha = 1;
  }
}

function drawCelebrate() {
  const th = WORLDS[cele.wi];
  skyBg(th.bg[0], th.bg[1]);
  driftClouds(0.4);
  const u = Math.min(W, H), m = margins();
  ctx.save(); ctx.translate(W / 2, H * 0.5); ctx.rotate(T * 0.2);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, Math.max(W, H), i * TAU / 14, i * TAU / 14 + 0.18); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  const tsz = Math.min(W / 9, 76);
  const br = clamp(u * 0.065, 28, 44);
  if (cele.phase === 'pop') {
    outlinedText(ctx, 'Pop them in order!', W / 2, m.t + br, fitText(ctx, 'Pop them in order!', W - br * 5, tsz * 0.75), '#ffd23f', OUT, 0.2);
    const sr = Math.min(20, (W - 40) / 10 / 2.6), gap = sr * 2.5, sy = m.t + br * 2 + sr + 4;
    for (let i = 0; i < 10; i++) {
      const n = cele.wi * 10 + i + 1, x = W / 2 + (i - 4.5) * gap;
      if (i < cele.next) drawToken(ctx, x, sy, sr, n);
      else { ctx.beginPath(); ctx.arc(x, sy, sr, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill(); outlinedText(ctx, String(n), x, sy + 1, sr * 0.8, 'rgba(58,46,77,0.45)', '', 0); }
    }
    const r = Math.min(W / (W > H * 1.1 ? 14 : 9), H / 11, 62);
    const want = cele.wi * 10 + cele.next + 1;
    cele.balloons.forEach((b, i) => {
      if (b.popped) return;
      const p = balloonPos(b);
      const isNext = b.n === want;
      drawBalloon(ctx, p.x, p.y, r * (isNext ? 1.08 + Math.sin(T * 6) * 0.04 : 1), b.n, { glow: isNext && b.rise > 1 });
      buttons.push({ id: 'bal' + i, x: p.x, y: p.y, r: r * 1.25, silent: true, onTap: () => popBalloon(i) });
    });
    drawDash(ctx, m.l + u * 0.1, H - m.b - 6 - Math.abs(Math.sin(T * 4)) * 10, u / 560, { mood: 'happy', wave: true, hat: save.hat, look: { x: 0.6, y: -0.6 } });
  } else {
    const t = cele.rewardT, wi = cele.wi;
    outlinedText(ctx, 'Hooray!', W / 2, m.t + tsz * 0.7 + Math.sin(T * 4) * 5, tsz * (1 + Math.sin(T * 6) * 0.03), '#ffd23f', OUT, 0.2);
    outlinedText(ctx, `You counted to ${wi * 10 + 10}!`, W / 2, m.t + tsz * 1.45, tsz * 0.48, '#fff', OUT, 0.22);
    const land = W > H;
    const dy = H * (land ? 0.68 : 0.6);
    const ds = u / (land ? 330 : 260);
    const hop = Math.abs(Math.sin(T * 5)) * u * 0.035;
    ell(ctx, W / 2, dy, u * 0.13, u * 0.025, 'rgba(0,0,0,0.15)');
    const showHat = !cele.firstTime || t > 1.4;
    drawDash(ctx, W / 2, dy - hop, ds, { face: Math.sin(T * 2) > 0 ? 1 : -1, mood: 'happy', wave: true, walk: T * 8, moving: true, hat: showHat ? save.hat : -1, look: { x: 0.4, y: -0.5 } });
    if (cele.firstTime && t > 0.6 && t < 1.4) {
      const k = (t - 0.6) / 0.8;
      ctx.save(); ctx.translate(W / 2 + 14 * ds, lerp(-80, dy - hop - 104 * ds, smooth(k))); ctx.rotate((1 - k) * 6); ctx.scale(ds, ds);
      drawHat(ctx, wi, T, 0); ctx.restore();
    }
    if (cele.firstTime && t > 1.4 && !cele.hatBurst) { cele.hatBurst = true; burst(sparts, W / 2, dy - 110 * ds, 30, ['#ffd23f', '#fff', '#ff7eb6'], { g: 200 }); sfx.sparkle(); }
    if (cele.firstTime && t > 1.6) {
      ctx.globalAlpha = Math.min(1, (t - 1.6) * 3);
      const label = `New: ${HATS[wi]}!`;
      outlinedText(ctx, label, W / 2, dy - 135 * ds - 24, fitText(ctx, label, W * 0.8, tsz * 0.45), '#fff', '#ff5d8f', 0.22);
      ctx.globalAlpha = 1;
    }
    if (cele.firstTime && t > 3) {
      const k = Math.min(1, (t - 3) / 1);
      const fx = lerp(W + 60, W / 2 + u * 0.28, smooth(k)), fy = dy - Math.abs(Math.sin(T * 6)) * 14;
      ctx.save(); ctx.translate(fx, fy); ctx.scale(-ds * 1.3, ds * 1.3); CR[th.critter](ctx, T, { v: 0.3, happy: 1, moving: k < 1 }); ctx.restore();
      if (k >= 1) {
        if (!cele.friendBurst) { cele.friendBurst = true; burst(sparts, fx, fy - 40, 12, ['#ff5d8f', '#ff7eb6'], { type: 'heart', g: -60, min: 60, max: 160, size: 1.6 }); sfx.squeak(); }
        outlinedText(ctx, `${FRIENDS[wi]} joined!`, fx, fy + 30, Math.min(30, W / 22), '#fff', OUT, 0.2);
      }
    }
    if (t > (cele.firstTime ? 4.5 : 2)) {
      const bh = Math.min(84, u * 0.14);
      const y = H - m.b - bh / 2 - 6;
      const last = wi >= 9;
      pillBtn('next', W / 2 + bh * 0.9, y, Math.min(W * 0.46, 300), bh, '#3cc35a', last ? 'WOW!' : 'NEXT', last ? 'star' : 'play', nextAfterCelebrate, { pulse: true });
      roundBtn('again', W / 2 - Math.min(W * 0.23, 150) - bh * 0.35, y, bh * 0.5, '#ff9a3c', 'redo', () => startLevel(wi));
    }
  }
  drawParts(ctx, sparts);
  roundBtn('home', m.l + br, m.t + br, br, '#3fa9ff', 'home', () => goMap());
}

function drawChartGrid(x0, y0, size, onTap, hiFn) {
  const gap = size * 0.08;
  for (let n = 1; n <= 100; n++) {
    const i = (n - 1) % 10, j = Math.floor((n - 1) / 10);
    const x = x0 + i * size, y = y0 + j * size;
    const reached = n <= save.best;
    const col = tokenColor(n);
    const hi = hiFn(n);
    const a = tileAnim[n] || 0;
    const s = 1 + a * 0.3 + (hi ? 0.15 : 0);
    ctx.save(); ctx.translate(x + size / 2, y + size / 2); ctx.scale(s, s);
    const w = size - gap;
    rrF(ctx, -w / 2, -w / 2, w, w, w * 0.22, OUT);
    rrF(ctx, -w / 2 + 2, -w / 2 + 2, w - 4, w - 4, w * 0.2, hi ? '#ffd23f' : reached ? col.main : '#ece8f7');
    if (reached && !hi) rrF(ctx, -w / 2 + 5, -w / 2 + 4, w - 10, w * 0.22, w * 0.1, 'rgba(255,255,255,0.35)');
    outlinedText(ctx, String(n), 0, w * 0.04, w * (n === 100 ? 0.4 : 0.5), reached || hi ? '#fff' : '#b5aecb', reached || hi ? col.dark : '', reached || hi ? 0.16 : 0);
    ctx.restore();
    if (onTap) buttons.push({ id: 't' + n, x, y, w: size, h: size, silent: true, onTap: () => onTap(n) });
  }
}
function drawChart() {
  skyBg('#ffe9a8', '#ffc7e3');
  const u = Math.min(W, H), m = margins();
  const br = clamp(u * 0.065, 28, 44);
  outlinedText(ctx, 'My Number Chart', W / 2, m.t + br, fitText(ctx, 'My Number Chart', W - br * 5, Math.min(W / 14, 48)), '#fff', OUT, 0.2);
  const bh = Math.min(64, u * 0.1);
  const top = m.t + br * 2 + 12, bottom = H - bh - m.b - 16;
  const size = Math.min((W - m.l - m.r) / 10, (bottom - top) / 10);
  const x0 = W / 2 - size * 5, y0 = top + (bottom - top - size * 10) / 2;
  drawChartGrid(x0, y0, size, (n) => { seq++; chartHi = 0; tileAnim[n] = 1; sfx.pop(); say(spoken(n)); }, (n) => n === chartHi);
  roundBtn('back', m.l + br, m.t + br, br, '#3fa9ff', 'back', () => goMap());
  const y = H - m.b - bh / 2;
  const bw = Math.min(W * 0.42, 260);
  pillBtn('c1', W / 2 - bw / 2 - 8, y, bw, bh, '#3cc35a', '1, 2, 3...', null, () => { const top = Math.max(10, save.best); countSequence(Array.from({ length: top }, (_, i) => i + 1), 1.1); });
  pillBtn('c10', W / 2 + bw / 2 + 8, y, bw, bh, '#9b6bff', '10, 20, 30...', null, () => countSequence([10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 0.9));
}

function drawWardrobe() {
  skyBg('#ffd1ea', '#c9e8ff');
  const u = Math.min(W, H), m = margins();
  const br = clamp(u * 0.065, 28, 44);
  outlinedText(ctx, "Dash's Hats", W / 2, m.t + br, fitText(ctx, "Dash's Hats", W - br * 5, Math.min(W / 12, 52)), '#fff', OUT, 0.2);
  roundBtn('back', m.l + br, m.t + br, br, '#3fa9ff', 'back', () => goMap());
  const land = W > H;
  const dx = land ? W * 0.28 : W / 2, dy = land ? H * 0.78 : H * 0.5;
  const ds = u / (land ? 250 : 300);
  const spin = Math.max(0, 1 - (T - wardFlash) * 2);
  ctx.save(); ctx.translate(dx, dy);
  ell(ctx, 0, 0, u * 0.14, u * 0.03, 'rgba(0,0,0,0.15)');
  drawDash(ctx, 0, -Math.abs(Math.sin(T * 3)) * 8 - spin * 40, ds, { face: spin > 0 ? Math.cos(spin * TAU * 2) : 1, mood: spin > 0 ? 'wow' : 'happy', hat: save.hat, look: dashLook() });
  ctx.restore();
  const cols = land ? 3 : 4, rows = land ? 4 : 3;
  const gx0 = land ? W * 0.52 : m.l + 10, gx1 = W - m.r - 10;
  const gy0 = land ? m.t + br * 2 + 16 : H * 0.56, gy1 = H - m.b - 10;
  const cw = (gx1 - gx0) / cols, chh = (gy1 - gy0) / rows, cs = Math.min(cw, chh) * 0.86;
  for (let i = -1; i < 10; i++) {
    const k = i + 1, col = k % cols, row = Math.floor(k / cols);
    const x = gx0 + cw * (col + 0.5), y = gy0 + chh * (row + 0.5);
    const have = i < 0 || save.done[i];
    const sel = save.hat === i;
    const pa = pressAnim['hat' + i] || 0;
    ctx.save(); ctx.translate(x, y); ctx.scale(1 - pa * 0.1, 1 - pa * 0.1);
    rrF(ctx, -cs / 2, -cs / 2 + 4, cs, cs, cs * 0.2, 'rgba(0,0,0,0.15)');
    rrF(ctx, -cs / 2, -cs / 2, cs, cs, cs * 0.2, sel ? '#ffd23f' : OUT);
    rrF(ctx, -cs / 2 + 4, -cs / 2 + 4, cs - 8, cs - 8, cs * 0.17, have ? '#ffffff' : '#ddd8ea');
    if (i < 0) outlinedText(ctx, 'none', 0, 0, cs * 0.22, '#9a92b5', '', 0);
    else if (have) { ctx.save(); ctx.scale(cs / 90, cs / 90); ctx.translate(0, i === 1 ? 0 : 14); drawHat(ctx, i, T, 0); ctx.restore(); }
    else { icon(ctx, 'lock', cs * 0.3); outlinedText(ctx, `${i * 10 + 1}-${i * 10 + 10}`, 0, cs * 0.32, cs * 0.16, '#9a92b5', '', 0); }
    ctx.restore();
    buttons.push({ id: 'hat' + i, x: x - cs / 2, y: y - cs / 2, w: cs, h: cs, silent: true, onTap: () => {
      if (!have) { sfx.boing(); say(`Finish island ${i + 1} to win this hat!`); return; }
      save.hat = i; store(); wardFlash = T; sfx.whoosh(); sfx.sparkle();
      burst(sparts, dx, dy - 100 * ds, 20, RAINBOW, { g: 300 });
      say(i < 0 ? 'No hat!' : `${HATS[i]}! Looking good!`);
    } });
  }
  drawParts(ctx, sparts);
}

function drawFinale() {
  skyBg('#5b3bd6', '#ff7eb6');
  ctx.save(); ctx.translate(W / 2, H * 0.4); ctx.rotate(T * 0.25);
  for (let i = 0; i < 16; i++) { ctx.fillStyle = i % 2 ? 'rgba(255,230,120,0.18)' : 'rgba(255,255,255,0.1)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, Math.max(W, H), i * TAU / 16, (i + 1) * TAU / 16); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  const u = Math.min(W, H), m = margins();
  const tsz = Math.min(W / 9, 72);
  outlinedText(ctx, 'COUNTING CHAMPION!', W / 2, m.t + tsz * 0.7, fitText(ctx, 'COUNTING CHAMPION!', W * 0.92, tsz) * (1 + Math.sin(T * 5) * 0.03), '#ffd23f', OUT, 0.2);
  const s = u / 420;
  ctx.save(); ctx.translate(W / 2 - u * 0.17, H * 0.42 + Math.sin(T * 2) * 6); ctx.scale(s, s);
  rr(ctx, -50, 40, 100, 24, 8, '#a0632f'); rr(ctx, -16, 10, 32, 34, 6, '#ffc21f');
  shape(ctx, '#ffd23f', () => { ctx.moveTo(-60, -90); ctx.lineTo(60, -90); ctx.quadraticCurveTo(60, 14, 0, 16); ctx.quadraticCurveTo(-60, 14, -60, -90); ctx.closePath(); });
  ctx.lineWidth = 12; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.arc(-62, -50, 24, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(62, -50, 24, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
  ctx.lineWidth = 6; ctx.strokeStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(-62, -50, 24, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(62, -50, 24, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
  outlinedText(ctx, '100', 0, -46, 44, '#fff', '#c98a00', 0.16);
  ell(ctx, -30, -64, 8, 18, 'rgba(255,255,255,0.5)', 0.2);
  ctx.restore();
  drawDash(ctx, W / 2 + u * 0.2, H * 0.58 - Math.abs(Math.sin(T * 5)) * u * 0.03, Math.min(u / 300, (H * 0.58 - m.t - tsz * 1.3) / 175), { face: -1, mood: 'happy', wave: true, hat: save.hat, look: { x: -0.5, y: -0.3 } });
  drawFriendsRow(W / 2, H * 0.64, u / 600, W * 0.9);
  const r = Math.min(W / 24, 34);
  for (let i = 1; i <= 10; i++) {
    const x = W / 2 + (i - 5.5) * r * 2.3, y = H * 0.77;
    const hi = fin.hi === i;
    drawToken(ctx, x, y - (hi ? 14 : 0), r * (hi ? 1.35 : 1), i * 10, { glow: hi, dim: !fin.done && fin.hi < i, colorN: i });
  }
  drawParts(ctx, sparts);
  const bh = Math.min(70, u * 0.12);
  if (fin.done) {
    pillBtn('fchart', W / 2 - Math.min(W * 0.22, 150), H - m.b - bh / 2, Math.min(W * 0.42, 260), bh, '#ff9a3c', 'Chart', 'grid', goChart);
    pillBtn('fmap', W / 2 + Math.min(W * 0.22, 150), H - m.b - bh / 2, Math.min(W * 0.42, 260), bh, '#3fa9ff', 'Map', 'home', () => goMap(), { pulse: true });
  }
}

// ============================================================
// Main loop
// ============================================================
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
  T += dt; stateT += dt;
  try {
    update(dt);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buttons = [];
    if (state === 'title') drawTitle();
    else if (state === 'map') drawMap();
    else if (state === 'play') drawPlay();
    else if (state === 'celebrate') drawCelebrate();
    else if (state === 'chart') drawChart();
    else if (state === 'wardrobe') drawWardrobe();
    else if (state === 'finale') drawFinale();
  } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
const go = () => requestAnimationFrame(frame);
if (document.fonts && document.fonts.load) Promise.race([document.fonts.load(font(40)), wait(1500)]).then(go, go);
else go();

// app icon renderer (used to make the home-screen icons) + test hooks
function renderIcon(size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, size); g.addColorStop(0, '#8fe3ff'); g.addColorStop(1, '#3fb7e8');
  c.fillStyle = g; c.fillRect(0, 0, size, size);
  c.fillStyle = '#97de6c'; c.beginPath(); c.ellipse(size / 2, size * 0.95, size * 0.75, size * 0.22, 0, 0, TAU); c.fill();
  drawDash(c, size * 0.38, size * 0.92, size / 140, { mood: 'happy', look: { x: 0.6, y: -0.6 } });
  const sp = tokenSprite(1, 1), ts = size * 0.26;
  c.drawImage(sp, size * 0.72, size * 0.03, ts, ts);
  return cv.toDataURL('image/png');
}
window.__dash = { get state() { return state; }, get level() { return level; }, get cele() { return cele; }, startLevel, goCelebrate, goFinale, drawDash, setT: (v) => { T = v; }, goChart, goMap, goWardrobe, popBalloon, jump, player, save, store, renderIcon };
})();
