/* Dash's Number Quest: an adventure counting game (1 to 100) for little explorers.
   Everything (art, music, sound) is drawn and synthesized in code. No assets needed. */
(() => {
'use strict';

// ============================================================
// Canvas + helpers
// ============================================================
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
}
window.addEventListener('resize', resize);
resize();

const TAU = Math.PI * 2;
const OUT = '#3a2e4d';
const FONT = '"Fredoka", "Baloo 2", "Chalkboard SE", "Comic Sans MS", "Arial Rounded MT Bold", sans-serif';
const font = (size, weight = 700) => `${weight} ${Math.round(size)}px ${FONT}`;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const easeOutElastic = (t) => t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1;
const wait = (ms) => new Promise(r => setTimeout(r, ms));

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
  c.lineWidth = lw; c.strokeStyle = stroke; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
  c.fillStyle = fill; c.fill();
}
function blob(c, cs, fill, lw = 5) {
  shape(c, fill, () => { for (const [x, y, r] of cs) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } }, lw);
}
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
  c.lineJoin = 'round'; c.lineWidth = Math.max(2, size * lw); c.strokeStyle = stroke;
  c.strokeText(text, x, y); c.fillStyle = fill; c.fillText(text, x, y);
}
function tokenColor(n) {
  const h = ((n - 1) % 10) * 36;
  return { h, main: `hsl(${h},88%,58%)`, light: `hsl(${h},100%,80%)`, dark: `hsl(${h},70%,36%)` };
}

// ============================================================
// Audio: synth sound effects + a cheerful procedural tune
// ============================================================
const AU = { ctx: null, master: null, sfx: null, music: null, noise: null };
const Music = { on: true, step: 0, nextT: 0, key: 0, started: false };
function initAudio() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    AU.ctx = new AC();
    AU.master = AU.ctx.createGain(); AU.master.gain.value = 0.9; AU.master.connect(AU.ctx.destination);
    AU.sfx = AU.ctx.createGain(); AU.sfx.gain.value = 0.7; AU.sfx.connect(AU.master);
    AU.music = AU.ctx.createGain(); AU.music.gain.value = 0.0; AU.music.connect(AU.master);
    const len = AU.ctx.sampleRate;
    AU.noise = AU.ctx.createBuffer(1, len, AU.ctx.sampleRate);
    const d = AU.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    Music.nextT = AU.ctx.currentTime + 0.15;
  } catch (e) { AU.ctx = null; }
}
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
  collect(i) { const f = midi(72 + (SCALE[i - 1] || 0)); tone(f, 0.2, { type: 'triangle', vol: 0.35 }); tone(f * 1.5, 0.25, { vol: 0.22, when: 0.07 }); tone(f * 2, 0.35, { vol: 0.16, when: 0.14 }); noise(0.15, { filter: 'highpass', freq: 6000, vol: 0.08 }); },
  boing() { tone(340, 0.38, { type: 'sine', vol: 0.4, slide: 0.45 }); tone(170, 0.3, { type: 'triangle', vol: 0.2, slide: 0.6 }); },
  jump() { tone(280, 0.22, { type: 'square', vol: 0.06, slide: 2.4 }); tone(420, 0.18, { type: 'sine', vol: 0.15, slide: 2 }); },
  land() { noise(0.12, { freq: 500, vol: 0.18 }); },
  click() { tone(880, 0.08, { vol: 0.22 }); tone(1320, 0.08, { vol: 0.12, when: 0.04 }); },
  squeak() { tone(900, 0.12, { vol: 0.18, slide: 1.8 }); tone(1300, 0.12, { vol: 0.14, slide: 1.5, when: 0.1 }); },
  pop() { tone(500, 0.1, { vol: 0.3, slide: 2.5 }); },
  step() { noise(0.05, { freq: 900, vol: 0.05 }); },
  firework() { noise(0.6, { freq: 1800, vol: 0.18 }); tone(rand(500, 900), 0.4, { vol: 0.05, slide: 0.5 }); },
  fanfare() {
    const seq = [[60, 0], [64, 0.13], [67, 0.26], [72, 0.39], [67, 0.6], [72, 0.75]];
    for (const [m, w] of seq) { tone(midi(m + 12), 0.3, { type: 'triangle', vol: 0.3, when: w }); tone(midi(m), 0.3, { type: 'square', vol: 0.05, when: w }); }
    for (const m of [72, 76, 79, 84]) tone(midi(m), 1.2, { type: 'triangle', vol: 0.15, when: 0.95 });
  },
  unlock() { [0, 4, 7, 12, 16].forEach((s, i) => tone(midi(72 + s), 0.25, { type: 'triangle', vol: 0.25, when: i * 0.07 })); },
};

// Music: 8-bar loop, C major, bouncy
const CHORDS = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]];
const MEL = [
  [76, 0, 79, 0, 76, 74, 72, 0], [74, 0, 71, 0, 67, 0, 71, 74], [72, 0, 76, 0, 81, 0, 79, 76], [77, 0, 76, 0, 74, 0, 0, 0],
  [72, 72, 76, 0, 79, 0, 84, 0], [83, 0, 79, 0, 74, 0, 79, 0], [81, 0, 79, 0, 76, 0, 72, 0], [74, 0, 77, 76, 72, 0, 0, 0],
];
const KEYS = [0, 2, -3, 5, 4, -1, -5, -2, 3, 7];
function scheduleStep(st, t) {
  const bar = Math.floor(st / 8) % 8, s = st % 8, ch = CHORDS[bar % 4], k = Music.key;
  const o = { dest: AU.music, at: t };
  if (s === 0 || s === 4 || s === 6) tone(midi(ch[0] - 12 + k), 0.35, { ...o, type: 'triangle', vol: 0.55 });
  tone(midi(ch[s % 3] + k + 12), 0.16, { ...o, type: 'sine', vol: 0.14 });
  const m = MEL[bar][s];
  if (m) tone(midi(m + k), 0.3, { ...o, type: 'triangle', vol: 0.32 });
  if (s % 2 === 1) noise(0.04, { ...o, filter: 'highpass', freq: 7000, vol: 0.08 });
}
setInterval(() => {
  const a = AU.ctx; if (!a || a.state !== 'running') return;
  const target = Music.on ? (Speech.active > 0 ? 0.07 : 0.17) : 0;
  AU.music.gain.setTargetAtTime(target, a.currentTime, 0.15);
  if (Music.nextT < a.currentTime) Music.nextT = a.currentTime + 0.05;
  while (Music.nextT < a.currentTime + 0.3) {
    if (Music.on) scheduleStep(Music.step, Music.nextT);
    Music.step++; Music.nextT += 0.21;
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
  const prefs = [/Samantha/i, /Google US English/i, /Microsoft (Aria|Jenny|Ana|Emma).*Online/i, /Karen/i, /Moira/i, /Microsoft Zira/i, /Google UK English Female/i];
  for (const p of prefs) { const v = vs.find(v => p.test(v.name) && /^en/i.test(v.lang)); if (v) { Speech.voice = v; return; } }
  Speech.voice = vs.find(v => /^en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
}
if (Speech.ok) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function say(text, o = {}) {
  return new Promise(res => {
    if (!Speech.ok) { setTimeout(res, 300 + text.length * 60); return; }
    if (o.interrupt !== false) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (Speech.voice) u.voice = Speech.voice;
    u.lang = (Speech.voice && Speech.voice.lang) || 'en-US';
    u.rate = o.rate || 0.92; u.pitch = o.pitch || 1.15; u.volume = 1;
    let done = false; Speech.active++;
    const fin = () => { if (!done) { done = true; Speech.active = Math.max(0, Speech.active - 1); res(); } };
    u.onend = fin; u.onerror = fin;
    setTimeout(fin, 1200 + text.length * 120);
    try { speechSynthesis.speak(u); } catch (e) { fin(); }
  });
}
function stopTalking() { if (Speech.ok) speechSynthesis.cancel(); }

// ============================================================
// Save data
// ============================================================
const SAVE_KEY = 'dash-number-quest-v1';
let save = { unlocked: 1, done: [], best: 0 };
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.unlocked) save = Object.assign(save, s); } catch (e) {}
function store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

// ============================================================
// Worlds
// ============================================================
const WORLDS = [
  { name: 'Sunny Meadow',  g1: '#97de6c', g2: '#82cf5a', g3: '#adeb84', out: '#5aa845', bg: ['#8fe3ff', '#e2f8ff'], tall: ['tree', 'bush', 'mushroom', 'tree', 'bush'], flat: ['flower', 'flower', 'tuft'], border: 'tree', critter: 'butterfly', dust: '#c9a26b' },
  { name: 'Sandy Beach',   g1: '#f8df9f', g2: '#f0cf86', g3: '#fff0c4', out: '#4fc3e8', bg: ['#7fd6ff', '#fff3c9'], tall: ['palm', 'umbrella', 'sandcastle', 'palm'], flat: ['shell', 'starfish', 'pebble'], border: 'palm', critter: 'crab', dust: '#e8c47a' },
  { name: 'Jungle Jumble', g1: '#5cba5f', g2: '#4aa651', g3: '#72c970', out: '#2f7a3a', bg: ['#5fcf8a', '#d6ffd8'], tall: ['jungletree', 'fern', 'bigflower', 'fern'], flat: ['tuft', 'flower', 'leaf'], border: 'jungletree', critter: 'parrot', dust: '#8a6b3f' },
  { name: 'Snowy Peaks',   g1: '#f2f8ff', g2: '#dfeaf8', g3: '#ffffff', out: '#a9c6e6', bg: ['#a9d8ff', '#f0f8ff'], tall: ['pine', 'snowman', 'icecrystal', 'pine'], flat: ['snowflake', 'pebble'], border: 'pine', critter: 'penguin', dust: '#ffffff' },
  { name: 'Candy Land',    g1: '#ffcbe6', g2: '#ffb7db', g3: '#ffe2f1', out: '#f58cc4', bg: ['#ffb3e1', '#fff0fa'], tall: ['lollipop', 'cupcake', 'candycane', 'gumdrop'], flat: ['sprinkle', 'sprinkle', 'sprinkle'], border: 'candycane', critter: 'jelly', dust: '#ff9fd0' },
  { name: 'Desert Dunes',  g1: '#f3c680', g2: '#e9b46a', g3: '#f9d89c', out: '#d39a4f', bg: ['#ffcf7a', '#fff1d1'], tall: ['cactus', 'rock', 'pyramid', 'cactus'], flat: ['pebble', 'tuft'], border: 'cactus', critter: 'lizard', dust: '#e0a95c' },
  { name: 'Under the Sea', g1: '#47acd9', g2: '#3c9bca', g3: '#5fbfe8', out: '#22709d', bg: ['#1f7fbf', '#7fd8ff'], tall: ['seaweed', 'coral', 'chest', 'seaweed', 'coral'], flat: ['shell', 'bubbles', 'starfish'], border: 'seaweed', critter: 'fish', helmet: true, dust: '#bfe9ff' },
  { name: 'Volcano Valley', g1: '#7a647e', g2: '#6a546e', g3: '#8a748e', out: '#3d2f40', bg: ['#ff9a5a', '#ffd9a0'], tall: ['volcano', 'crystal', 'rock', 'crystal'], flat: ['lava', 'pebble'], border: 'rock', critter: 'ember', dust: '#a58aa8' },
  { name: 'Outer Space',   g1: '#2e2760', g2: '#262052', g3: '#3a3274', out: '#120e2e', bg: ['#120e3a', '#3b2a7a'], tall: ['planet', 'rocket', 'crystal', 'planet'], flat: ['crater', 'tinystar', 'tinystar'], border: 'crystal', critter: 'alien', helmet: true, dust: '#8b7fd6' },
  { name: 'Rainbow Castle', g1: '#d6f4ff', g2: '#c2ebfc', g3: '#ecfcff', out: '#a5d6f5', bg: ['#c3a6ff', '#ffe3f6'], tall: ['castle', 'cloud', 'rainbow', 'cloud', 'sparkstar'], flat: ['flower', 'tinystar'], border: 'cloud', critter: 'bunny', dust: '#ffffff' },
];
const BIG = { pyramid: 150, volcano: 160, castle: 170, rainbow: 150 };

// ============================================================
// Decorations (tall things, drawn at their ground point)
// ============================================================
const D = {
  tree(c, v) {
    rr(c, -9, -48, 18, 50, 6, '#a0703f');
    const g = v < 0.5 ? '#4cb350' : '#3fa65a';
    blob(c, [[-26, -66, 27], [26, -66, 27], [0, -94, 35], [0, -70, 30]], g);
    ell(c, -12, -106, 13, 8, 'rgba(255,255,255,0.28)', -0.4);
    if (v > 0.55) for (const [x, y] of [[-20, -72], [14, -92], [24, -62], [-4, -82]]) blob(c, [[x, y, 5.5]], '#ff5252', 3);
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
    shape(c, '#ff4f6d', () => { c.moveTo(0, -110); c.lineTo(22, -103); c.lineTo(0, -96); c.closePath(); }, 3);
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
    const r = Math.sin(t * 2 + v * 9) * 0.1;
    c.save(); c.translate(0, -76); c.rotate(r);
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
  icecrystal(c, v) {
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
      const pts = []; for (let i = 0; i <= 8; i++) { const y = -i * h / 8; pts.push([ox + Math.sin(t * 2 + i * 0.7 + ph + v * 5) * i * 1.6, y]); }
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
  tuft(c, v) {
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
// Critters: friendly locals who giggle when Dash says hi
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
    for (const sgn of [-1, 1]) { c.save(); c.scale(1, 1); shape(c, col, () => { c.ellipse(sgn * 10 * f, -6, 11 * f + 2, 9, sgn * 0.4, 0, TAU); }, 3); shape(c, col, () => c.ellipse(sgn * 7 * f, 6, 7 * f + 1.5, 6, -sgn * 0.4, 0, TAU), 3); c.restore(); }
    rr(c, -2.5, -10, 5, 20, 2.5, OUT, 0);
    c.strokeStyle = OUT; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -10); c.lineTo(-5, -18); c.moveTo(0, -10); c.lineTo(5, -18); c.stroke();
    c.restore();
  },
  crab(c, t, cr) {
    const w = cr.moving ? Math.sin(t * 18) * 3 : 0;
    c.strokeStyle = OUT; c.lineWidth = 3;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(s * 10, -10); c.lineTo(s * (20 + i * 3), -2 + (i % 2 ? w : -w)); c.stroke(); }
    for (const s of [-1, 1]) blob(c, [[s * 24, -24 + (cr.happy > 0 ? -6 : 0), 7]], '#ff5a4f', 3);
    ellS(c, 0, -14, 18, 12, '#ff6f5f', 4);
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 5, -22); c.lineTo(s * 6, -32); c.stroke(); blob(c, [[s * 6, -34, 4]], '#fff', 2); ell(c, s * 6, -34, 1.8, 1.8, OUT); }
    c.beginPath(); c.arc(0, -12, 4, 0.2, Math.PI - 0.2); c.stroke();
  },
  parrot(c, t, cr) {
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
    const r = cr.moving ? Math.sin(t * 12) * 0.15 : 0;
    c.save(); c.rotate(r);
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
  alien(c, t, cr) {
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
// Dash the dinosaur (our hero)
// ============================================================
function drawDash(c, x, y, s, faceDir, o = {}) {
  const t = T, walk = o.walk || 0, mv = o.moving ? 1 : 0;
  c.save(); c.translate(x, y); c.scale(s * faceDir, s);
  c.lineJoin = 'round'; c.lineCap = 'round';
  const bob = mv ? -Math.abs(Math.sin(walk)) * 5 : Math.sin(t * 3) * 1.5;
  const lf = Math.sin(walk) * 8 * mv;
  const G = '#5ccf5c', GD = '#45b04a', BEL = '#dcf8b4', SP = '#ff9f2e';
  const tw = Math.sin(t * 4 + walk) * 4;
  // tail
  shape(c, G, () => { c.moveTo(-14, -34 + bob); c.quadraticCurveTo(-42, -28 + bob, -54, -12 + tw + bob); c.quadraticCurveTo(-34, -12 + bob, -10, -14 + bob); c.closePath(); });
  // back leg
  rr(c, -16 - lf * 0.5, -20, 14, 20, 6, GD); ell(c, -8 - lf * 0.5, -2, 10, 5, GD);
  // spikes
  for (const [sx, sy, r] of [[-22, -40, -0.9], [-12, -50, -0.5], [0, -55, -0.1]]) {
    c.save(); c.translate(sx, sy + bob); c.rotate(r);
    shape(c, SP, () => { c.moveTo(-7, 4); c.lineTo(0, -10); c.lineTo(7, 4); c.closePath(); }, 4);
    c.restore();
  }
  // body
  ellS(c, 0, -32 + bob, 25, 23, G);
  ell(c, 7, -27 + bob, 14, 15, BEL);
  // front leg
  rr(c, 2 + lf * 0.5, -20, 14, 20, 6, G); ell(c, 11 + lf * 0.5, -2, 10, 5, G);
  // arm
  const wave = o.wave ? Math.sin(t * 12) * 0.5 - 1.2 : 0.3 + Math.sin(walk) * 0.3 * mv;
  c.save(); c.translate(14, -34 + bob); c.rotate(wave);
  rr(c, -4, -2, 8, 16, 4, G, 4); c.restore();
  // head
  const hb = bob + (o.happy ? Math.sin(t * 10) * 2 : 0);
  for (const [sx, sy, r] of [[4, -76, -0.3], [14, -82, 0.1]]) {
    c.save(); c.translate(sx, sy + hb); c.rotate(r);
    shape(c, SP, () => { c.moveTo(-6, 4); c.lineTo(0, -9); c.lineTo(6, 4); c.closePath(); }, 4);
    c.restore();
  }
  shape(c, G, () => { c.ellipse(14, -62 + hb, 21, 20, 0, 0, TAU); c.moveTo(45, -55 + hb); c.ellipse(31, -55 + hb, 15, 12, 0, 0, TAU); });
  // eye
  const blink = (t % 4) > 3.85 || o.blink;
  if (blink) { c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.arc(20, -66 + hb, 6, 0.2, Math.PI - 0.2); c.stroke(); }
  else {
    ellS(c, 20, -67 + hb, 8, 9, '#fff', 3);
    ell(c, 23, -66 + hb, 4.8, 5.6, OUT);
    ell(c, 24.5, -68 + hb, 1.8, 1.8, '#fff');
  }
  // nostril + smile + cheek
  ell(c, 39, -59 + hb, 1.6, 1.6, OUT);
  c.strokeStyle = OUT; c.lineWidth = 3;
  if (o.happy) { shape(c, '#ff6f8f', () => { c.moveTo(24, -52 + hb); c.quadraticCurveTo(33, -40 + hb, 42, -52 + hb); c.closePath(); }, 3); }
  else { c.beginPath(); c.moveTo(26, -51 + hb); c.quadraticCurveTo(33, -46 + hb, 40, -51 + hb); c.stroke(); }
  ell(c, 12, -55 + hb, 5, 3, 'rgba(255,110,140,0.55)');
  // scarf
  const fl = Math.sin(t * 9) * 3 * (mv + 0.3);
  shape(c, '#ff4f4f', () => { c.moveTo(-2, -44 + bob); c.lineTo(-22 - fl, -46 + bob + fl * 0.5); c.lineTo(-20 - fl, -36 + bob); c.closePath(); }, 4);
  rr(c, -4, -50 + bob, 28, 10, 5, '#ff4f4f', 4);
  ell(c, 4, -45 + bob, 3, 3, '#fff');
  // helmet for water / space worlds
  if (o.helmet) {
    c.beginPath(); c.arc(17, -62 + hb, 33, 0, TAU);
    c.fillStyle = 'rgba(200,240,255,0.18)'; c.fill();
    c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.stroke();
    c.beginPath(); c.arc(17, -62 + hb, 26, -2.6, -1.9); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 4; c.stroke();
  }
  c.restore();
}

// ============================================================
// Number tokens (the big shiny bubbles to collect)
// ============================================================
const TOKEN_R = 40;
function drawToken(c, x, y, r, n, o = {}) {
  const col = tokenColor(o.colorN || n);
  if (o.glow) {
    c.save(); c.translate(x, y); c.rotate(T * 0.8);
    c.fillStyle = `hsla(${col.h},100%,85%,0.45)`;
    for (let i = 0; i < 10; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * 2.2, i * TAU / 10, i * TAU / 10 + 0.24); c.closePath(); c.fill(); }
    c.restore();
    c.beginPath(); c.arc(x, y, r * (1.3 + Math.sin(T * 6) * 0.08), 0, TAU);
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = r * 0.12; c.stroke();
  }
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, col.light); g.addColorStop(0.6, col.main); g.addColorStop(1, col.dark);
  c.beginPath(); c.arc(x, y, r * 1.06, 0, TAU); c.fillStyle = OUT; c.fill();
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#fff'; c.fill();
  c.beginPath(); c.arc(x, y, r * 0.88, 0, TAU); c.fillStyle = g; c.fill();
  ell(c, x - r * 0.35, y - r * 0.45, r * 0.26, r * 0.14, 'rgba(255,255,255,0.6)', -0.6);
  const s = String(n);
  const fs = s.length >= 3 ? r * 0.78 : s.length === 2 ? r * 0.98 : r * 1.15;
  outlinedText(c, s, x, y + fs * 0.05, fs, '#fff', col.dark, 0.17);
  if (o.dim) { c.beginPath(); c.arc(x, y, r * 1.06, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.55)'; c.fill(); }
}

// ============================================================
// Particles + floating texts
// ============================================================
const parts = [], sparts = [], floats = [];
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
  }
}
function drawParts(c, arr) {
  for (const p of arr) {
    const a = 1 - p.age / p.life;
    c.globalAlpha = Math.min(1, a * 1.6); c.fillStyle = p.color;
    if (p.type === 'star') { c.beginPath(); starPath(c, p.x, p.y, p.size, p.rot); c.fill(); }
    else if (p.type === 'confetti') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.sin(p.age * 8 + p.rot)); c.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9); c.restore(); }
    else if (p.type === 'heart') { c.beginPath(); heartPath(c, p.x, p.y, p.size); c.fill(); }
    else { c.beginPath(); c.arc(p.x, p.y, Math.max(0.5, p.size * (0.4 + a * 0.6)), 0, TAU); c.fill(); }
  }
  c.globalAlpha = 1;
}
const RAINBOW = ['#ff4f6d', '#ff9a3c', '#ffd23f', '#4fd36b', '#3fa9ff', '#9b6bff', '#ff7eb6'];

// ============================================================
// Input: keyboard, mouse/touch (multi-pointer), gamepad
// ============================================================
const keys = {};
let buttons = [];
const pressAnim = {};
const pointers = new Map();
let movePointer = null;
let gpPrevA = false;

window.addEventListener('keydown', (e) => {
  if (e.repeat) { if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); return; }
  initAudio();
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  onKey(e.code);
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

function hitButton(px, py) {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (b.r ? Math.hypot(px - b.x, py - b.y) <= b.r * 1.08 : (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h)) return b;
  }
  return null;
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault(); initAudio(); canvas.focus();
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  const p = { x: e.clientX, y: e.clientY, btn: null, t: 0 };
  pointers.set(e.pointerId, p);
  const b = hitButton(e.clientX, e.clientY);
  if (b) { p.btn = b.id; pressAnim[b.id] = 1; if (!b.silent) sfx.click(); b.onTap(); return; }
  if (movePointer == null) { movePointer = e.pointerId; onBackgroundTap(e.clientX, e.clientY); }
});
canvas.addEventListener('pointermove', (e) => { const p = pointers.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; } });
function pointerEnd(e) {
  pointers.delete(e.pointerId);
  if (e.pointerId === movePointer) movePointer = null;
}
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

// ============================================================
// Game state
// ============================================================
let state = 'title', stateT = 0, T = 0;
let level = null;
const player = { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, face: 1, walk: 0, moving: false, target: null, stepAcc: 0 };
const cam = { x: 0, y: 0 };
let zoom = 1;
let seq = 0;           // cancels running voice sequences when the screen changes
let mapVisit = 0;
let chartHi = 0;
const tileAnim = {};
let cele = null;
let fin = null;

function setState(s) { state = s; stateT = 0; seq++; for (const k in keys) keys[k] = false; movePointer = null; }

// ---------- Level building ----------
function buildLevel(wi) {
  const th = WORLDS[wi];
  const L = { wi, th, w: 2400, h: 1700, tokens: [], decos: [], flats: [], critters: [], first: wi * 10 + 1, last: wi * 10 + 10,
    next: wi * 10 + 1, found: 0, time: 0, idle: 0, sayCool: 0, complete: false, completeT: 0, slotPop: new Array(10).fill(0), flyers: [] };
  const sx = L.w / 2, sy = L.h / 2;
  // token positions: spread out, none too close to the start
  const pts = [];
  let guard = 0;
  while (pts.length < 10 && guard++ < 5000) {
    const p = { x: rand(200, L.w - 200), y: rand(230, L.h - 160) };
    if (Math.hypot(p.x - sx, p.y - sy) < 260) continue;
    if (pts.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 300 - guard * 0.03)) continue;
    pts.push(p);
  }
  // order them as a wandering path: usually the nearest, sometimes the 2nd nearest
  let cur = { x: sx, y: sy };
  const pool = pts.slice();
  for (let i = 0; i < 10; i++) {
    pool.sort((a, b) => Math.hypot(a.x - cur.x, a.y - cur.y) - Math.hypot(b.x - cur.x, b.y - cur.y));
    const idx = pool.length > 1 && Math.random() < 0.35 ? 1 : 0;
    const p = pool.splice(idx, 1)[0];
    L.tokens.push({ n: L.first + i, x: p.x, y: p.y, got: false, wig: 0, cool: 0, ph: rand(0, TAU), appear: 0 });
    cur = p;
  }
  // tall decorations
  const free = (x, y, r) => Math.hypot(x - sx, y - sy) > r + 110 && !L.tokens.some(t => Math.hypot(t.x - x, t.y - y) < r + 80) && !L.decos.some(d => Math.hypot(d.x - x, d.y - y) < Math.max(r, d.r) + 40);
  let bigCount = 0;
  guard = 0;
  while (L.decos.length < 46 && guard++ < 4000) {
    const k = pick(th.tall), big = BIG[k];
    if (big && bigCount >= 3) continue;
    const r = big || 55, x = rand(120, L.w - 120), y = rand(150, L.h - 60);
    if (!free(x, y, r)) continue;
    if (big) bigCount++;
    L.decos.push({ k, x, y, r, s: big ? 1 : rand(0.85, 1.2), v: Math.random(), flip: Math.random() < 0.5 ? -1 : 1 });
  }
  // border ring
  const B = th.border, stepB = 120;
  for (let x = 0; x <= L.w; x += stepB) {
    L.decos.push({ k: B, x: x + rand(-20, 20), y: rand(10, 40), r: 50, s: rand(0.9, 1.25), v: Math.random(), flip: 1, border: true });
    L.decos.push({ k: B, x: x + rand(-20, 20), y: L.h + rand(40, 80), r: 50, s: rand(0.9, 1.25), v: Math.random(), flip: 1, border: true });
  }
  for (let y = 100; y <= L.h; y += stepB) {
    L.decos.push({ k: B, x: rand(-40, -10), y: y + rand(-20, 20), r: 50, s: rand(0.9, 1.25), v: Math.random(), flip: 1, border: true });
    L.decos.push({ k: B, x: L.w + rand(10, 40), y: y + rand(-20, 20), r: 50, s: rand(0.9, 1.25), v: Math.random(), flip: -1, border: true });
  }
  // flat details
  for (let i = 0; i < 170; i++) L.flats.push({ k: pick(th.flat), x: rand(40, L.w - 40), y: rand(60, L.h - 20), s: rand(0.8, 1.4), v: Math.random() });
  // critters
  for (let i = 0; i < 7; i++) {
    const x = rand(200, L.w - 200), y = rand(250, L.h - 150);
    L.critters.push({ k: th.critter, x, y, hx: x, hy: y, gx: x, gy: y, z: 0, vz: 0, spd: rand(40, 80), t: rand(0, 10), next: 0, cool: 0, happy: 0, v: Math.random(), face: 1, moving: false });
  }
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
  if (L.wi === 1) { g.fillStyle = 'rgba(79,195,232,0.0)'; }
  g.globalAlpha = 1;
  // soft inner edge
  g.lineWidth = 40; g.strokeStyle = 'rgba(0,0,0,0.08)'; g.beginPath(); rrPath(g, 0, 0, L.w, L.h, 120); g.stroke();
  g.restore();
  g.lineWidth = 10; g.strokeStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); rrPath(g, 5, 5, L.w - 10, L.h - 10, 116); g.stroke();
  return cv;
}

// ---------- Flow ----------
function startLevel(wi) {
  stopTalking();
  setState('play');
  level = buildLevel(wi);
  Object.assign(player, { x: level.w / 2, y: level.h / 2, vx: 0, vy: 0, z: 0, vz: 0, face: 1, walk: 0, target: null });
  cam.x = player.x; cam.y = player.y;
  parts.length = 0; floats.length = 0;
  Music.key = KEYS[wi];
  const my = seq;
  const a = level.first, b = level.last;
  (async () => {
    await wait(400); if (my !== seq) return;
    if (wi === 0) await say(`Welcome to ${WORLDS[wi].name}! Let's count from one to ten! Find number one!`);
    else await say(`${WORLDS[wi].name}! Let's count from ${spoken(a)} to ${spoken(b)}! Find ${spoken(a)}!`);
  })();
}
function goMap() {
  stopTalking(); setState('map'); Music.key = 0;
  mapVisit++;
  const my = seq;
  const cur = currentIsland();
  setTimeout(() => {
    if (my !== seq) return;
    if (mapVisit === 1) say(save.done.length ? 'Welcome back! Tap an island to play!' : 'Tap the island to start your adventure!');
  }, 300);
  void cur;
}
function currentIsland() { for (let i = 0; i < 10; i++) if (!save.done[i]) return Math.min(i, save.unlocked - 1); return 9; }
function goChart() { stopTalking(); setState('chart'); chartHi = 0; }

function collect(tk) {
  const L = level, n = tk.n;
  tk.got = true; L.found++; L.idle = 0;
  sfx.collect(L.found);
  const col = tokenColor(n);
  burst(parts, tk.x, tk.y - 50, 26, [col.main, col.light, '#fff', '#ffd23f'], { g: 300 });
  floats.push({ x: tk.x, y: tk.y - 70, text: String(n), sub: numWord(n), age: 0, life: 1.8, col });
  const sp = worldToScreen(tk.x, tk.y - 50);
  L.flyers.push({ n, x0: sp.x, y0: sp.y, t: 0, slot: n - L.first });
  save.best = Math.max(save.best, n); store();
  if (n === L.last) {
    L.complete = true; L.completeT = 0;
    say(`${spoken(n)}!`);
    setTimeout(() => sfx.fanfare(), 350);
  } else {
    L.next = n + 1;
    say(`${spoken(n)}!`, { pitch: 1.2 });
  }
}
function bumpWrong(tk, d) {
  const L = level, P = player;
  tk.wig = 1; tk.cool = 1.2;
  const nx = (P.x - tk.x) / (d || 1), ny = (P.y - 35 - (tk.y - 50)) / (d || 1);
  P.vx = nx * 520; P.vy = ny * 520; P.target = null; P.knock = 0.18;
  sfx.boing();
  burst(parts, tk.x, tk.y - 50, 8, ['#fff'], { min: 60, max: 160, g: 0, type: 'circle' });
  if (L.sayCool <= 0) { say(`That's ${spoken(tk.n)}. Find ${spoken(L.next)}!`); L.sayCool = 3.2; L.idle = 0; }
}
function jump() {
  if (state !== 'play') return;
  const P = player;
  if (P.z <= 0.01) { P.vz = 560; sfx.jump(); }
}
function goCelebrate(wi) {
  save.done[wi] = true;
  save.unlocked = Math.max(save.unlocked, Math.min(10, wi + 2));
  store();
  stopTalking();
  setState('celebrate');
  cele = { wi, idx: -1, done: false, hi: -1 };
  const my = seq;
  (async () => {
    await say('Hooray! You found them all! Now let\'s count together!');
    for (let i = 0; i < 10; i++) {
      if (my !== seq) return;
      cele.idx = i; cele.hi = i; sfx.pop();
      const b = cele.bub && cele.bub[i]; if (b) burst(sparts, b.x, b.y, 12, RAINBOW, { g: 200, max: 300 });
      await say(spoken(wi * 10 + i + 1), { interrupt: false, rate: 0.88 });
      await wait(120);
    }
    if (my !== seq) return;
    cele.hi = -1; cele.done = true; sfx.fanfare();
    if (wi === 9) await say('One hundred! You did it! You counted all the way to one hundred!');
    else await say(`Great counting! You counted to ${spoken(wi * 10 + 10)}!`);
  })();
}
function nextAfterCelebrate() {
  const wi = cele.wi;
  if (wi >= 9) goFinale(); else startLevel(wi + 1);
}
function goFinale() {
  stopTalking(); setState('finale');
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
  else if (state === 'map') {
    if (confirm) startLevel(currentIsland());
    else if (code === 'KeyC') goChart();
  }
  else if (state === 'play') {
    if (code === 'Space') jump();
    else if (code === 'Escape') goMap();
    else if (code === 'KeyR') repeatHint();
  }
  else if (state === 'celebrate') { if (confirm && cele.done) nextAfterCelebrate(); else if (code === 'Escape') goMap(); }
  else if (state === 'chart' || state === 'finale') { if (code === 'Escape' || (confirm && state === 'finale' && fin.done)) goMap(); }
}
function onBackgroundTap(x, y) {
  if (state === 'title') startGame();
  else if (state === 'play') { player.target = screenToWorld(x, y); }
}
function startGame() {
  initAudio();
  sfx.unlock();
  setState('map'); mapVisit++;
  const my = seq;
  say(save.done.length ? "Hi! I'm Dash! Welcome back! Tap an island to play!" : "Hi! I'm Dash! Let's go on a counting adventure! Tap the island to start!").then(() => {});
  void my;
}
function repeatHint() {
  if (!level || level.complete) return;
  say(`Find ${spoken(level.next)}!`);
  level.idle = 0; level.hint = 4;
}

// ---------- Camera ----------
function computeZoom() { zoom = clamp(Math.min(W, H) / 640, 0.55, 1.45); }
function screenToWorld(x, y) { return { x: (x - W / 2) / zoom + cam.x, y: (y - H / 2) / zoom + cam.y }; }
function worldToScreen(x, y) { return { x: (x - cam.x) * zoom + W / 2, y: (y - cam.y) * zoom + H / 2 }; }

// ============================================================
// Update
// ============================================================
function update(dt) {
  for (const k in pressAnim) { pressAnim[k] = Math.max(0, pressAnim[k] - dt * 5); }
  for (const k in tileAnim) { tileAnim[k] = Math.max(0, tileAnim[k] - dt * 2.5); }
  computeZoom();
  const gp = pollGamepad();
  updateParts(sparts, dt);
  if (state === 'play') updatePlay(dt, gp);
  if (state === 'map') updateMap(dt);
  if (state === 'celebrate' || state === 'finale') {
    const rate = state === 'finale' ? 1.6 : 0.9;
    if (Math.random() < dt * rate) {
      const x = rand(W * 0.1, W * 0.9), y = rand(H * 0.1, H * 0.45);
      burst(sparts, x, y, 40, [pick(RAINBOW), pick(RAINBOW), '#fff'], { min: 80, max: 340, g: 140, drag: 1.2, life: 1.4, type: 'circle' });
      sfx.firework();
    }
    if (Math.random() < dt * 30) sparts.push({ x: rand(0, W), y: -10, vx: rand(-30, 30), vy: rand(60, 160), life: 5, age: 0, size: rand(4, 8), color: pick(RAINBOW), type: 'confetti', rot: rand(0, TAU), vr: rand(-4, 4), g: 20, drag: 0.2 });
  }
}

function updatePlay(dt, gp) {
  const L = level, P = player;
  L.time += dt; L.sayCool -= dt;
  if (!L.complete) L.idle += dt;
  if (L.hint > 0) L.hint -= dt;
  // input
  let ix = 0, iy = 0;
  if (keys.ArrowLeft || keys.KeyA) ix -= 1;
  if (keys.ArrowRight || keys.KeyD) ix += 1;
  if (keys.ArrowUp || keys.KeyW) iy -= 1;
  if (keys.ArrowDown || keys.KeyS) iy += 1;
  if (gp) { ix += gp.x; iy += gp.y; }
  if (ix || iy) P.target = null;
  if (movePointer != null) { const p = pointers.get(movePointer); if (p) P.target = screenToWorld(p.x, p.y); }
  let dx = 0, dy = 0;
  if (ix || iy) { const m = Math.hypot(ix, iy); dx = ix / Math.max(1, m); dy = iy / Math.max(1, m); }
  else if (P.target) {
    const tx = P.target.x - P.x, ty = P.target.y - P.y, d = Math.hypot(tx, ty);
    if (d > 12) { const s = Math.min(1, d / 50); dx = tx / d * s; dy = ty / d * s; }
    else if (movePointer == null) P.target = null;
  }
  if (L.complete) { dx = dy = 0; P.target = null; }
  const SPEED = 350;
  P.knock = Math.max(0, (P.knock || 0) - dt);
  if (P.knock <= 0) {
    const k = 1 - Math.exp(-14 * dt);
    P.vx += (dx * SPEED - P.vx) * k; P.vy += (dy * SPEED - P.vy) * k;
  }
  P.x = clamp(P.x + P.vx * dt, 60, L.w - 60);
  P.y = clamp(P.y + P.vy * dt, 110, L.h - 30);
  const sp = Math.hypot(P.vx, P.vy);
  P.moving = sp > 40;
  if (P.moving) {
    const prev = P.walk; P.walk += dt * sp * 0.045;
    if (Math.floor(prev / Math.PI) !== Math.floor(P.walk / Math.PI) && P.z <= 0) {
      burst(parts, P.x - P.face * 10, P.y, 3, [L.th.dust], { min: 20, max: 60, g: -40, type: 'circle', life: 0.6, size: 0.9 });
      sfx.step();
    }
  }
  if (Math.abs(P.vx) > 25) P.face = P.vx > 0 ? 1 : -1;
  // hop
  if (P.z > 0 || P.vz > 0) {
    P.vz -= 1700 * dt; P.z += P.vz * dt;
    if (P.z <= 0) { P.z = 0; P.vz = 0; sfx.land(); burst(parts, P.x, P.y, 10, [L.th.dust, '#fff'], { min: 60, max: 160, g: -30, type: 'circle', life: 0.5 }); }
  }
  // tokens
  for (const tk of L.tokens) {
    tk.appear = Math.min(1, tk.appear + dt * 2);
    if (tk.got) continue;
    tk.wig = Math.max(0, tk.wig - dt * 2.5); tk.cool = Math.max(0, tk.cool - dt);
    const d = Math.hypot(tk.x - P.x, (tk.y - 50) - (P.y - 35 - P.z));
    if (d < TOKEN_R + 30 && !L.complete) {
      if (tk.n === L.next) collect(tk);
      else if (tk.cool <= 0) bumpWrong(tk, d);
    }
  }
  // idle reminder
  if (L.idle > 9 && !L.complete) { say(`Find ${spoken(L.next)}!`); L.idle = 0; L.hint = 6; }
  // critters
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
  // flyers -> slots
  for (let i = L.flyers.length - 1; i >= 0; i--) {
    const f = L.flyers[i]; f.t += dt / 0.75;
    if (f.t >= 1) { L.slotPop[f.slot] = 1; L.flyers.splice(i, 1); sfx.pop(); }
  }
  for (let i = 0; i < 10; i++) L.slotPop[i] = Math.max(0, L.slotPop[i] - dt * 2);
  updateParts(parts, dt);
  for (let i = floats.length - 1; i >= 0; i--) { floats[i].age += dt; if (floats[i].age > floats[i].life) floats.splice(i, 1); }
  // camera
  const k = 1 - Math.exp(-6 * dt);
  cam.x += (P.x - cam.x) * k; cam.y += (P.y - 40 - cam.y) * k;
  const vw = W / zoom, vh = H / zoom, M = 140;
  if (vw >= L.w + M * 2) cam.x = L.w / 2; else cam.x = clamp(cam.x, vw / 2 - M, L.w - vw / 2 + M);
  if (vh >= L.h + M * 2) cam.y = L.h / 2; else cam.y = clamp(cam.y, vh / 2 - M - 60, L.h - vh / 2 + M);
  // finish
  if (L.complete) { L.completeT += dt; if (L.completeT > 2.2) goCelebrate(L.wi); }
}

function updateMap(dt) {
  // hold a locked island for 3 seconds (grown-up shortcut) to unlock it
  for (const [, p] of pointers) {
    if (p.btn && p.btn.startsWith('isl')) {
      const i = +p.btn.slice(3);
      if (i >= save.unlocked) {
        p.t += dt;
        if (p.t > 3) { save.unlocked = i + 1; store(); sfx.unlock(); say('Unlocked!'); p.btn = null; }
      }
    }
  }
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
    case 'lock':
      c.lineWidth = s * 0.16; c.beginPath(); c.arc(0, -s * 0.15, s * 0.28, Math.PI, 0); c.lineTo(s * 0.28, 0); c.moveTo(-s * 0.28, 0); c.lineTo(-s * 0.28, -s * 0.15); c.stroke();
      c.beginPath(); rrPath(c, -s * 0.42, -s * 0.05, s * 0.84, s * 0.6, s * 0.1); c.fill(); break;
  }
}
function roundBtn(id, x, y, r, color, iconName, onTap, o = {}) {
  const sc = 1 - (pressAnim[id] || 0) * 0.15 + (o.pulse ? Math.sin(T * 5) * 0.06 : 0);
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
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
  if (label) outlinedText(ctx, label, tx, h * 0.03, h * 0.42, '#fff', 'rgba(0,0,0,0.35)', 0.14);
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

// ============================================================
// Draw: screens
// ============================================================
function drawTitle() {
  skyBg('#7fd3ff', '#e9fbff');
  driftClouds();
  // hills
  ctx.fillStyle = '#7fd35a'; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, H * 0.72 + Math.sin(x * 0.006 + 1) * 30);
  ctx.lineTo(W, H); ctx.fill();
  ctx.fillStyle = '#97de6c'; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, H * 0.8 + Math.sin(x * 0.009) * 22);
  ctx.lineTo(W, H); ctx.fill();
  const u = Math.min(W, H);
  // orbiting numbers
  for (let i = 1; i <= 10; i++) {
    const a = T * 0.4 + i * TAU / 10;
    const x = W / 2 + Math.cos(a) * Math.min(W * 0.4, u * 0.62), y = H * 0.56 + Math.sin(a) * u * 0.2;
    drawToken(ctx, x, y + Math.sin(T * 2 + i) * 6, u * 0.055, i);
  }
  // title
  const title = "Dash's Number Quest";
  const ts = Math.min(W / 11, u * 0.11);
  ctx.font = font(ts);
  let tw = ctx.measureText(title).width, x = W / 2 - tw / 2;
  for (let i = 0; i < title.length; i++) {
    const ch = title[i], cw = ctx.measureText(ch).width;
    const y = H * 0.17 + Math.sin(T * 3 + i * 0.5) * ts * 0.08;
    outlinedText(ctx, ch, x + cw / 2, y, ts, RAINBOW[i % RAINBOW.length], OUT, 0.2);
    x += cw;
  }
  outlinedText(ctx, 'Count from 1 to 100!', W / 2, H * 0.17 + ts * 0.95, ts * 0.42, '#fff', OUT, 0.18);
  // Dash
  const hop = Math.abs(Math.sin(T * 3)) * u * 0.04;
  ell(ctx, W / 2, H * 0.73, u * 0.12, u * 0.025, 'rgba(0,0,0,0.15)');
  drawDash(ctx, W / 2, H * 0.73 - hop, u / 260, 1, { happy: true, wave: true });
  // play button
  const bw = Math.min(W * 0.5, 300), bh = Math.min(90, u * 0.14);
  pillBtn('play', W / 2, H * 0.88, bw, bh, '#3cc35a', 'PLAY', 'play', startGame, { pulse: true });
}

function drawMap() {
  skyBg('#7fd3ff', '#3fb7e8');
  // sea sparkle
  for (let i = 0; i < 40; i++) {
    const x = (i * 173 + T * 10) % W, y = H * 0.15 + (i * 97) % (H * 0.85);
    ctx.globalAlpha = 0.25 + 0.25 * Math.sin(T * 2 + i); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.quadraticCurveTo(x, y - 5, x + 10, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  driftClouds(0.6);
  const u = Math.min(W, H);
  outlinedText(ctx, "Dash's Number Quest", W / 2, Math.max(36, H * 0.07), Math.min(W / 17, 54), '#ffd23f', OUT, 0.2);
  // layout
  const land = W > H * 1.05;
  const cols = land ? 5 : 2, rows = land ? 2 : 5;
  const top = H * 0.15, bottom = H - Math.max(70, H * 0.1);
  const cw = W / cols, ch = (bottom - top) / rows;
  const r = Math.min(cw * 0.34, ch * 0.36, 95);
  const nodes = [];
  for (let i = 0; i < 10; i++) {
    const row = Math.floor(i / cols); let col = i % cols; if (row % 2) col = cols - 1 - col;
    nodes.push({ x: cw * (col + 0.5), y: top + ch * (row + 0.5) + (land ? ((col % 2) ? -ch * 0.06 : ch * 0.06) : 0) });
  }
  // dotted path
  ctx.setLineDash([2, 16]); ctx.lineCap = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); nodes.forEach((n, i) => i ? ctx.lineTo(n.x, n.y) : ctx.moveTo(n.x, n.y)); ctx.stroke(); ctx.setLineDash([]);
  const cur = currentIsland();
  nodes.forEach((n, i) => {
    const th = WORLDS[i], locked = i >= save.unlocked, done = !!save.done[i];
    const isCur = i === cur;
    const pa = pressAnim['isl' + i] || 0;
    const bob = Math.sin(T * 1.5 + i) * 3;
    ctx.save(); ctx.translate(n.x, n.y + bob); ctx.scale(1 - pa * 0.1, 1 - pa * 0.1);
    if (isCur) { ctx.beginPath(); ctx.ellipse(0, r * 0.1, r * (1.15 + Math.sin(T * 5) * 0.06), r * 0.75 * (1.15 + Math.sin(T * 5) * 0.06), 0, 0, TAU); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 6; ctx.stroke(); }
    ell(ctx, 0, r * 0.3, r * 1.02, r * 0.5, 'rgba(255,255,255,0.35)');
    ellS(ctx, 0, r * 0.16, r * 0.95, r * 0.55, th.out, 4);
    ellS(ctx, 0, 0, r * 0.95, r * 0.55, th.g1, 4);
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.95, r * 0.55, 0, 0, TAU); ctx.clip();
    ell(ctx, -r * 0.3, -r * 0.1, r * 0.4, r * 0.2, th.g3); ctx.restore();
    const dk = th.tall[0], ds = r / (BIG[dk] ? 260 : 130);
    ctx.save(); ctx.translate(-r * 0.32, r * 0.1); ctx.scale(ds, ds); D[dk](ctx, 0.3, T); ctx.restore();
    if (!locked && isCur) drawDash(ctx, r * 0.35, r * 0.15 - Math.abs(Math.sin(T * 4)) * 8, r / 110, -1, { happy: true });
    else if (!locked) drawToken(ctx, r * 0.38, -r * 0.08, r * 0.24, i * 10 + 1);
    if (locked) {
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.98, r * 0.58, 0, 0, TAU); ctx.fillStyle = 'rgba(60,60,90,0.45)'; ctx.fill();
      const hold = [...pointers.values()].find(p => p.btn === 'isl' + i);
      if (hold && hold.t > 0.3) { ctx.beginPath(); ctx.arc(0, 0, r * 0.4, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, hold.t / 3)); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 8; ctx.stroke(); }
      ctx.save(); ctx.translate(0, -r * 0.05); icon(ctx, 'lock', r * 0.5); ctx.restore();
    }
    // label
    const lw = r * 1.15, lh = Math.max(26, r * 0.36);
    rrF(ctx, -lw / 2, r * 0.6, lw, lh, lh / 2, OUT);
    rrF(ctx, -lw / 2 + 3, r * 0.6 + 3, lw - 6, lh - 6, lh / 2 - 3, locked ? '#9a9ab5' : '#ffffff');
    outlinedText(ctx, `${i * 10 + 1} - ${i * 10 + 10}`, 0, r * 0.6 + lh / 2 + 1, lh * 0.6, locked ? '#e9e9f5' : OUT, 'rgba(0,0,0,0)', 0);
    if (done) { ctx.save(); ctx.translate(r * 0.75, -r * 0.42); ctx.rotate(Math.sin(T * 2 + i) * 0.15); shape(ctx, '#ffd23f', () => starPath(ctx, 0, 0, r * 0.24, 0, 5, 0.5), 4); ctx.restore(); }
    ctx.restore();
    buttons.push({ id: 'isl' + i, x: n.x, y: n.y, r: r * 0.95, silent: locked, onTap: () => {
      if (locked) { sfx.boing(); say('This island is locked! Finish the one before it first.'); }
      else startLevel(i);
    } });
  });
  // corner buttons
  const br = clamp(u * 0.06, 26, 40), m = 14;
  roundBtn('music', W - m - br, m + br, br, '#9b6bff', Music.on ? 'music' : 'musicOff', () => { Music.on = !Music.on; });
  roundBtn('chart', W - m - br, H - m - br, br * 1.15, '#ff9a3c', 'grid', goChart);
  roundBtn('title', m + br, m + br, br, '#3fa9ff', 'back', () => { stopTalking(); setState('title'); });
}

function drawPlay() {
  const L = level, th = L.th;
  ctx.fillStyle = th.out; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-cam.x, -cam.y);
  ctx.drawImage(L.ground, 0, 0, L.w, L.h);
  const vx0 = cam.x - W / 2 / zoom - 200, vx1 = cam.x + W / 2 / zoom + 200, vy0 = cam.y - H / 2 / zoom - 100, vy1 = cam.y + H / 2 / zoom + 320;
  const inView = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;
  for (const f of L.flats) if (inView(f.x, f.y)) { ctx.save(); ctx.translate(f.x, f.y); ctx.scale(f.s, f.s); F[f.k](ctx, f.v, T); ctx.restore(); }
  // hint trail
  const target = L.tokens.find(t => t.n === L.next && !t.got);
  if (target && (L.hint > 0 || L.wi === 0 && L.found < 3) && !L.complete) {
    const dx = target.x - player.x, dy = target.y - player.y, d = Math.hypot(dx, dy);
    const n = Math.floor(d / 46);
    for (let i = 1; i < n; i++) {
      const f = (i * 46 + (T * 90) % 46) / d; if (f > 1) continue;
      const x = player.x + dx * f, y = player.y + dy * f;
      ctx.globalAlpha = 0.85 * Math.sin(f * Math.PI);
      ctx.fillStyle = '#fff'; ctx.beginPath(); starPath(ctx, x, y - 6, 9, T * 2 + i, 5, 0.5); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // shadows
  for (const d of L.decos) if (inView(d.x, d.y)) ell(ctx, d.x, d.y, d.r * 0.75 * d.s, d.r * 0.22 * d.s, 'rgba(0,0,0,0.13)');
  for (const tk of L.tokens) if (!tk.got) ell(ctx, tk.x, tk.y, 30, 9, 'rgba(0,0,0,0.14)');
  for (const cr of L.critters) ell(ctx, cr.x, cr.y, 18, 6, 'rgba(0,0,0,0.14)');
  ell(ctx, player.x, player.y, 30 - Math.min(14, player.z * 0.08), 9, 'rgba(0,0,0,0.18)');
  // y-sorted world
  const list = [];
  for (const d of L.decos) if (inView(d.x, d.y)) list.push(d);
  for (const cr of L.critters) if (inView(cr.x, cr.y)) list.push(cr);
  list.push(player);
  list.sort((a, b) => a.y - b.y);
  for (const o of list) {
    if (o === player) {
      drawDash(ctx, player.x, player.y - player.z, 1.05, player.face, { walk: player.walk, moving: player.moving && player.z <= 0, happy: L.complete || player.z > 0, helmet: th.helmet, wave: L.complete });
    } else if (o.k in CR) {
      ctx.save(); ctx.translate(o.x, o.y - o.z); ctx.scale(o.face, 1); CR[o.k](ctx, T + o.v * 10, o); ctx.restore();
    } else {
      // fade decorations that hide Dash
      const hides = !o.border && player.y < o.y && player.y > o.y - (BIG[o.k] ? 260 : 140) * o.s && Math.abs(player.x - o.x) < o.r * o.s * 0.95;
      if (hides) ctx.globalAlpha = 0.45;
      ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.s * o.flip, o.s); D[o.k](ctx, o.v, T); ctx.restore();
      ctx.globalAlpha = 1;
    }
  }
  // tokens float on top so they are always visible
  for (const tk of L.tokens) {
    if (tk.got) continue;
    const isNext = tk.n === L.next;
    const wig = Math.sin(tk.wig * 30) * tk.wig * 10;
    const sc = easeOutBack(tk.appear) * (isNext ? 1.12 + Math.sin(T * 5) * 0.05 : 1);
    drawToken(ctx, tk.x + wig, tk.y - 52 + Math.sin(T * 2 + tk.ph) * 6, TOKEN_R * sc, tk.n, { glow: isNext && !L.complete });
  }
  drawParts(ctx, parts);
  for (const f of floats) {
    const p = f.age / f.life, s = easeOutElastic(Math.min(1, p * 2.5));
    ctx.globalAlpha = p > 0.75 ? (1 - p) / 0.25 : 1;
    outlinedText(ctx, f.text, f.x, f.y - p * 80, 64 * s, f.col.light, OUT, 0.16);
    outlinedText(ctx, f.sub, f.x, f.y - p * 80 + 48 * s, 30 * s, '#fff', OUT, 0.2);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  drawHUD();
}

function drawHUD() {
  const L = level, u = Math.min(W, H);
  const br = clamp(u * 0.06, 26, 40), m = 14;
  roundBtn('home', m + br, m + br, br, '#3fa9ff', 'home', goMap);
  roundBtn('music', W - m - br, m + br, br, '#9b6bff', Music.on ? 'music' : 'musicOff', () => { Music.on = !Music.on; });
  // "Find N" bubble
  const ph = br * 2.3;
  const word = L.complete ? 'You did it!' : numWord(L.next);
  const fs = ph * 0.34;
  ctx.font = font(fs);
  const pw = Math.min(W - (br * 2 + m * 2) * 2 - 10, ph * 1.25 + ctx.measureText(word).width + ph * 0.9);
  const px = W / 2 - pw / 2, py = m;
  const pp = (pressAnim.find || 0);
  ctx.save(); ctx.translate(W / 2, py + ph / 2); ctx.scale(1 - pp * 0.08, 1 - pp * 0.08); ctx.translate(-W / 2, -(py + ph / 2));
  rrF(ctx, px, py + 5, pw, ph, ph / 2, 'rgba(0,0,0,0.2)');
  rrF(ctx, px, py, pw, ph, ph / 2, OUT);
  rrF(ctx, px + 3, py + 3, pw - 6, ph - 6, ph / 2 - 3, '#fffdf5');
  if (L.complete) { ctx.save(); ctx.translate(px + ph / 2, py + ph / 2); shape(ctx, '#ffd23f', () => starPath(ctx, 0, 0, ph * 0.36, T, 5, 0.5), 4); ctx.restore(); }
  else drawToken(ctx, px + ph / 2, py + ph / 2, ph * 0.38 * (1 + Math.sin(T * 5) * 0.04), L.next);
  outlinedText(ctx, word, px + ph * 1.0 + (pw - ph * 1.0 - ph * 0.75) / 2, py + ph * 0.5, Math.min(fs, (pw - ph * 1.8) / Math.max(4, word.length) * 1.9), tokenColor(L.complete ? 1 : L.next).dark, 'rgba(0,0,0,0)', 0, 700);
  ctx.save(); ctx.translate(px + pw - ph * 0.45, py + ph / 2); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 0, ph * 0.3, 0, TAU); ctx.fill(); icon(ctx, 'speaker', ph * 0.24); ctx.restore();
  ctx.restore();
  buttons.push({ id: 'find', x: px, y: py, w: pw, h: ph, onTap: repeatHint, silent: true });
  // number line of this world
  const sr = Math.min(22, (W - 2 * m) / 10 / 2.5), gap = sr * 2.45;
  const sy = py + ph + sr + 12;
  const sx0 = W / 2 - gap * 4.5;
  for (let i = 0; i < 10; i++) {
    const n = L.first + i, x = sx0 + gap * i;
    const got = L.tokens[i] && L.tokens[i].got && !L.flyers.some(f => f.slot === i);
    const pop = L.slotPop[i];
    if (got) drawToken(ctx, x, sy, sr * (1 + pop * 0.5), n);
    else {
      ctx.beginPath(); ctx.arc(x, sy, sr, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = n === L.next ? '#fff' : 'rgba(58,46,77,0.35)'; ctx.setLineDash(n === L.next ? [] : [4, 4]); ctx.stroke(); ctx.setLineDash([]);
      outlinedText(ctx, String(n), x, sy + 1, sr * (String(n).length > 2 ? 0.75 : 0.95), 'rgba(58,46,77,0.45)', 'rgba(0,0,0,0)', 0);
      if (n === L.next && !L.complete) { ctx.beginPath(); ctx.arc(x, sy, sr * (1.2 + Math.sin(T * 6) * 0.1), 0, TAU); ctx.strokeStyle = tokenColor(n).main; ctx.lineWidth = 3; ctx.stroke(); }
    }
  }
  // flyers
  for (const f of L.flyers) {
    const t = Math.min(1, f.t), e = t * t * (3 - 2 * t);
    const tx = sx0 + gap * f.slot, ty = sy;
    const x = lerp(f.x0, tx, e), y = lerp(f.y0, ty, e) - Math.sin(t * Math.PI) * 120;
    drawToken(ctx, x, y, lerp(TOKEN_R * zoom, sr, e) * (1 + Math.sin(t * Math.PI) * 0.4), f.n);
  }
  // off-screen arrow to the next number
  const target = L.tokens.find(t => t.n === L.next && !t.got);
  if (target && !L.complete) {
    const s = worldToScreen(target.x, target.y - 52);
    const inset = 56, topInset = sy + sr + 40;
    if (s.x < inset || s.x > W - inset || s.y < topInset || s.y > H - inset) {
      const cx = W / 2, cy = (topInset + H - inset) / 2;
      const dx = s.x - cx, dy = s.y - cy;
      const kx = dx ? ((dx > 0 ? W - inset : inset) - cx) / dx : Infinity;
      const ky = dy ? ((dy > 0 ? H - inset : topInset) - cy) / dy : Infinity;
      const k = Math.min(kx, ky);
      const ax = cx + dx * k, ay = cy + dy * k, ang = Math.atan2(dy, dx);
      const pulse = 1 + Math.sin(T * 8) * 0.1;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang); ctx.translate(Math.sin(T * 8) * 5, 0); ctx.scale(pulse, pulse);
      shape(ctx, tokenColor(L.next).main, () => { ctx.moveTo(44, 0); ctx.lineTo(16, -24); ctx.lineTo(16, 24); ctx.closePath(); }, 5, '#fff');
      ctx.restore();
      drawToken(ctx, ax - Math.cos(ang) * 10, ay - Math.sin(ang) * 10, 26, L.next);
    }
  }
  // jump button
  const jr = br * 1.35;
  roundBtn('jump', W - m - jr, H - m - jr, jr, '#ff9a3c', 'jump', jump, { silent: true });
  // level intro banner
  if (L.time < 3.2) {
    const a = L.time < 0.4 ? L.time / 0.4 : L.time > 2.6 ? (3.2 - L.time) / 0.6 : 1;
    const s = easeOutBack(Math.min(1, L.time / 0.5));
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.save(); ctx.translate(W / 2, H * 0.45); ctx.scale(s, s);
    const tsz = Math.min(W / 10, 64);
    outlinedText(ctx, L.th.name, 0, 0, tsz, '#ffd23f', OUT, 0.2);
    outlinedText(ctx, `Count ${L.first} to ${L.last}!`, 0, tsz * 0.95, tsz * 0.55, '#fff', OUT, 0.2);
    ctx.restore(); ctx.globalAlpha = 1;
  }
  // controls hint on the very first level
  if (L.wi === 0 && L.time < 9 && L.found === 0) {
    const a = clamp(Math.min(L.time - 3, 9 - L.time), 0, 1);
    ctx.globalAlpha = a;
    outlinedText(ctx, 'Tap, drag, or use the arrow keys to walk!', W / 2, H - m - 30, Math.min(W / 24, 26), '#fff', OUT, 0.2);
    ctx.globalAlpha = 1;
  }
}

function drawCelebrate() {
  const th = WORLDS[cele.wi];
  skyBg(th.bg[0], th.bg[1]);
  driftClouds(0.4);
  const u = Math.min(W, H);
  const land = W > H;
  // sunburst
  ctx.save(); ctx.translate(W / 2, land ? H * 0.42 : H * 0.34); ctx.rotate(T * 0.2);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, Math.max(W, H), i * TAU / 14, i * TAU / 14 + 0.18); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  const tsz = Math.min(W / 8, 80);
  outlinedText(ctx, 'Hooray!', W / 2, H * 0.1 + Math.sin(T * 4) * 5, tsz * (1 + Math.sin(T * 6) * 0.03), '#ffd23f', OUT, 0.2);
  outlinedText(ctx, `You counted to ${cele.wi * 10 + 10}!`, W / 2, H * 0.1 + tsz * 0.85, tsz * 0.45, '#fff', OUT, 0.22);
  // Dash dancing
  const dy = land ? H * 0.545 : H * 0.45;
  const hop = Math.abs(Math.sin(T * 5)) * u * 0.04;
  ell(ctx, W / 2, dy, u * 0.1, u * 0.02, 'rgba(0,0,0,0.15)');
  drawDash(ctx, W / 2, dy - hop, u / (land ? 410 : 330), Math.sin(T * 2.5) > 0 ? 1 : -1, { happy: true, wave: true, walk: T * 8, moving: true });
  // bubbles
  const r = Math.min(W / 13, H / 11, 54);
  const gx = r * 2.5, gyTop = land ? H * 0.64 : H * 0.6;
  cele.bub = [];
  for (let i = 0; i < 10; i++) {
    const row = Math.floor(i / 5), col = i % 5;
    const x = W / 2 + (col - 2) * gx, y = gyTop + row * r * 2.4;
    cele.bub.push({ x, y });
    const n = cele.wi * 10 + i + 1;
    const active = i <= cele.idx || cele.done;
    const hi = cele.hi === i;
    const s = hi ? 1.3 + Math.sin(T * 12) * 0.05 : 1 + (pressAnim['b' + i] || 0) * 0.2;
    drawToken(ctx, x, y + (hi ? -10 : Math.sin(T * 3 + i) * 3), r * s, n, { dim: !active, glow: hi });
    if (hi) outlinedText(ctx, numWord(n), x, y + r * 1.45, r * 0.5, '#fff', OUT, 0.22);
    buttons.push({ id: 'b' + i, x, y, r, silent: true, onTap: () => { sfx.pop(); say(spoken(n), { interrupt: true }); burst(sparts, x, y, 10, RAINBOW, { g: 200, max: 260 }); } });
  }
  drawParts(ctx, sparts);
  const br = clamp(u * 0.06, 26, 40), m = 14;
  roundBtn('home', m + br, m + br, br, '#3fa9ff', 'home', goMap);
  if (cele.done) {
    const bh = Math.min(78, u * 0.13);
    const y = H - m - bh / 2 - 4;
    const last = cele.wi >= 9;
    pillBtn('next', W / 2 + bh * 0.9, y, Math.min(W * 0.46, 280), bh, '#3cc35a', last ? 'WOW!' : 'NEXT', last ? 'star' : 'play', nextAfterCelebrate, { pulse: true });
    roundBtn('again', W / 2 - Math.min(W * 0.23, 140) - bh * 0.35, y, bh * 0.5, '#ff9a3c', 'redo', () => startLevel(cele.wi));
  }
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
    outlinedText(ctx, String(n), 0, w * 0.04, w * (n === 100 ? 0.4 : 0.5), reached || hi ? '#fff' : '#b5aecb', reached || hi ? col.dark : 'rgba(0,0,0,0)', reached || hi ? 0.16 : 0);
    ctx.restore();
    if (onTap) buttons.push({ id: 't' + n, x, y, w: size, h: size, silent: true, onTap: () => onTap(n) });
  }
}

function drawChart() {
  skyBg('#ffe9a8', '#ffc7e3');
  const u = Math.min(W, H), m = 14;
  const br = clamp(u * 0.06, 26, 40);
  const tsz = Math.min(W / 14, 46);
  outlinedText(ctx, 'My Number Chart', W / 2, m + br, tsz, '#fff', OUT, 0.2);
  const bh = Math.min(60, u * 0.1);
  const top = m + br * 2 + 12, bottom = H - bh - m * 2;
  const size = Math.min((W - 2 * m) / 10, (bottom - top) / 10);
  const x0 = W / 2 - size * 5, y0 = top + (bottom - top - size * 10) / 2;
  drawChartGrid(x0, y0, size, (n) => { seq++; chartHi = 0; tileAnim[n] = 1; sfx.pop(); say(spoken(n)); }, (n) => n === chartHi);
  roundBtn('back', m + br, m + br, br, '#3fa9ff', 'back', goMap);
  const y = H - m - bh / 2;
  const bw = Math.min(W * 0.42, 260);
  pillBtn('c1', W / 2 - bw / 2 - 8, y, bw, bh, '#3cc35a', '1, 2, 3...', null, () => { const top = Math.max(10, save.best); countSequence(Array.from({ length: top }, (_, i) => i + 1), 1.1); });
  pillBtn('c10', W / 2 + bw / 2 + 8, y, bw, bh, '#9b6bff', '10, 20, 30...', null, () => countSequence([10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 0.9));
}

function drawFinale() {
  skyBg('#5b3bd6', '#ff7eb6');
  ctx.save(); ctx.translate(W / 2, H * 0.4); ctx.rotate(T * 0.25);
  for (let i = 0; i < 16; i++) { ctx.fillStyle = i % 2 ? 'rgba(255,230,120,0.18)' : 'rgba(255,255,255,0.1)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, Math.max(W, H), i * TAU / 16, (i + 1) * TAU / 16); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  const u = Math.min(W, H);
  const tsz = Math.min(W / 9, 72);
  outlinedText(ctx, 'COUNTING CHAMPION!', W / 2, H * 0.09, tsz * (1 + Math.sin(T * 5) * 0.03), '#ffd23f', OUT, 0.2);
  // trophy
  const s = u / 420;
  ctx.save(); ctx.translate(W / 2 - u * 0.17, H * 0.42 + Math.sin(T * 2) * 6); ctx.scale(s, s);
  rr(ctx, -50, 40, 100, 24, 8, '#a0632f'); rr(ctx, -16, 10, 32, 34, 6, '#ffc21f');
  shape(ctx, '#ffd23f', () => { ctx.moveTo(-60, -90); ctx.lineTo(60, -90); ctx.quadraticCurveTo(60, 14, 0, 16); ctx.quadraticCurveTo(-60, 14, -60, -90); ctx.closePath(); });
  ctx.lineWidth = 12; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.arc(-62, -50, 24, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(62, -50, 24, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
  ctx.lineWidth = 6; ctx.strokeStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(-62, -50, 24, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(62, -50, 24, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
  outlinedText(ctx, '100', 0, -46, 44, '#fff', '#c98a00', 0.16);
  ell(ctx, -30, -64, 8, 18, 'rgba(255,255,255,0.5)', 0.2);
  ctx.restore();
  drawDash(ctx, W / 2 + u * 0.2, H * 0.55 - Math.abs(Math.sin(T * 5)) * u * 0.05, u / 330, -1, { happy: true, wave: true });
  // tens row
  const r = Math.min(W / 24, 34);
  for (let i = 1; i <= 10; i++) {
    const x = W / 2 + (i - 5.5) * r * 2.3, y = H * 0.74;
    const hi = fin.hi === i;
    drawToken(ctx, x, y - (hi ? 14 : 0), r * (hi ? 1.35 : 1), i * 10, { glow: hi, dim: !fin.done && fin.hi < i, colorN: i });
  }
  drawParts(ctx, sparts);
  const m = 14, bh = Math.min(70, u * 0.12);
  if (fin.done) {
    pillBtn('fchart', W / 2 - Math.min(W * 0.22, 150), H - m - bh / 2, Math.min(W * 0.42, 260), bh, '#ff9a3c', 'Chart', 'grid', goChart);
    pillBtn('fmap', W / 2 + Math.min(W * 0.22, 150), H - m - bh / 2, Math.min(W * 0.42, 260), bh, '#3fa9ff', 'Map', 'home', goMap, { pulse: true });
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
    else if (state === 'finale') drawFinale();
    if (state !== 'play') drawParts(ctx, state === 'celebrate' || state === 'finale' ? [] : sparts);
  } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
// Wait briefly for the rounded font so the first frames look right
const go = () => requestAnimationFrame(frame);
if (document.fonts && document.fonts.load) Promise.race([document.fonts.load(font(40)), wait(1500)]).then(go, go);
else go();

// tiny debug/test hook
window.__dash = { get state() { return state; }, get level() { return level; }, startLevel, goCelebrate, goFinale, goChart, goMap, player, save };
})();
