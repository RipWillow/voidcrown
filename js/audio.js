// Synthesized sound effects (WebAudio). No audio files to download.
// Tuned for a war-in-space feel: deep booms, laser zaps, a brass-style fanfare on wins.
let ac = null, master = null;
let muted = false;
try { muted = localStorage.getItem('vc.mute') === '1'; } catch (e) {}
export function isMuted() { return muted; }
export function setMuted(m) { muted = !!m; try { localStorage.setItem('vc.mute', muted ? '1' : '0'); } catch (e) {} if (master) master.gain.value = muted ? 0 : 0.6; }
export function unlock() {
  try {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.6; master.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume();
  } catch (e) {}
}
function tone(f, dur, type, vol, slide, delay) {
  if (!ac || muted) return;
  const t0 = ac.currentTime + (delay || 0), o = ac.createOscillator(), gn = ac.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
  gn.gain.setValueAtTime(vol || 0.15, t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(gn); gn.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(dur, vol, freq, delay) {
  if (!ac || muted) return;
  const t0 = ac.currentTime + (delay || 0);
  const len = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), gn = ac.createGain();
  s.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq || 1200; gn.gain.value = vol || 0.3;
  s.connect(f); f.connect(gn); gn.connect(master); s.start(t0);
}
let lastZap = 0;
const now = () => (ac ? ac.currentTime : 0);
export const sfx = {
  coin() { tone(784, 0.07, 'square', 0.08); tone(1175, 0.14, 'triangle', 0.1, null, 0.06); },
  jump() { tone(160, 0.18, 'sawtooth', 0.12, 420); noise(0.12, 0.12, 2500); },
  hit() { noise(0.7, 0.7, 380); tone(110, 0.6, 'sine', 0.5, 28); tone(70, 0.5, 'square', 0.12, 30); },
  boom() { noise(0.45, 0.5, 520); tone(90, 0.35, 'sine', 0.35, 35); },
  kill() { noise(0.18, 0.3, 900); tone(220, 0.12, 'square', 0.07, 70); },
  clank() { tone(330, 0.05, 'square', 0.05, 180); },
  zap() { if (!ac || now() - lastZap < 0.07) return; lastZap = now(); tone(1500, 0.08, 'sawtooth', 0.035, 380); },
  enemyShot() { tone(500, 0.12, 'square', 0.05, 140); },
  pop() { tone(1800, 0.06, 'sawtooth', 0.07, 400); noise(0.14, 0.25, 1400, 0.03); tone(120, 0.15, 'sine', 0.25, 50, 0.03); },
  win() {
    const n = [[262, 0], [330, 0.12], [392, 0.24], [523, 0.36]];
    for (const [f, d] of n) { tone(f, 0.22, 'sawtooth', 0.07, null, d); tone(f / 2, 0.22, 'square', 0.04, null, d); }
    tone(523, 0.7, 'sawtooth', 0.08, null, 0.5); tone(659, 0.7, 'sawtooth', 0.06, null, 0.5); tone(784, 0.7, 'triangle', 0.08, null, 0.5); tone(131, 0.8, 'square', 0.05, null, 0.5);
  },
  lose() { [196, 165, 131, 98].forEach((f, i) => tone(f, 0.26, 'sawtooth', 0.08, null, i * 0.16)); tone(55, 0.9, 'sine', 0.3, 30, 0.5); },
  click() { tone(420, 0.04, 'square', 0.05, 300); },
  bounce() { tone(150, 0.06, 'triangle', 0.08, 260); },
  swish() { noise(0.12, 0.18, 2200); tone(300, 0.1, 'sawtooth', 0.04, 120); },
  miss() { tone(110, 0.06, 'sine', 0.1); },
  start() { tone(220, 0.09, 'sawtooth', 0.07); tone(330, 0.09, 'sawtooth', 0.07, null, 0.09); tone(440, 0.16, 'square', 0.06, null, 0.18); }
};
