// Recipe = the whole game. Plain data only, never code. One fixed runtime plays every recipe.
import { THEMES } from './themes.js';

export const CONTROLS = ['drag', 'jump', 'lanes', 'tap', 'turret'];
export const GOALS = ['survive', 'collect', 'goal', 'score', 'taps', 'kills', 'boss'];
export const DEFAULTS = { v: 1, t: 'Untitled', by: '', p: null, gen: 0, th: 'vanguard', ctl: 'drag', win: 'survive', n: 5, dur: 8, spd: 1, grav: 1, hz: 1, en: 0, bnc: 0, co: 0, tg: 0, ice: 0, ramp: 0, walls: 0, goal: 0, fire: 0, wave: 0, stomp: 0, boss: 0, ally: 0, drop: 0 };
const KEYS = Object.keys(DEFAULTS);

function str(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max); }
function num(v, lo, hi, d, step) { v = Number(v); if (!isFinite(v)) v = d; v = Math.min(hi, Math.max(lo, v)); return step ? Math.round(v / step) * step : v; }
const r1 = (v) => Math.round(v * 10) / 10;

// Clamp everything into a safe, playable shape. Any input (shared link, AI output) goes through here.
export function normalize(x) {
  const s = Object.assign({}, DEFAULTS, x && typeof x === 'object' ? x : {});
  const r = {};
  r.v = 1;
  r.t = str(s.t, 32) || 'Untitled';
  r.by = str(s.by, 20);
  r.p = s.p && typeof s.p === 'object' && (s.p.t || s.p.by) ? { t: str(s.p.t, 32), by: str(s.p.by, 20) } : null;
  r.gen = num(s.gen, 0, 999, 0, 1);
  r.th = Object.prototype.hasOwnProperty.call(THEMES, s.th) ? s.th : 'vanguard';
  r.ctl = CONTROLS.includes(s.ctl) ? s.ctl : 'drag';
  r.win = GOALS.includes(s.win) ? s.win : 'survive';
  r.dur = num(s.dur, 5, 15, 8, 1);
  r.spd = r1(num(s.spd, 0.6, 2, 1));
  r.grav = r1(num(s.grav, 0.4, 2, 1));
  for (const k of ['hz', 'en', 'bnc', 'co', 'tg', 'fire', 'wave', 'stomp']) r[k] = num(s[k], 0, 3, 0, 1);
  for (const k of ['ice', 'ramp', 'walls', 'boss', 'ally', 'drop']) r[k] = s[k] ? 1 : 0;
  r.n = num(s.n, 1, 40, 5, 1);
  const c = r.ctl;
  if (c === 'tap') {
    r.win = 'taps'; r.en = 0; r.walls = 0; r.ice = 0; r.co = 0; if (!r.tg) r.tg = 1;
    r.fire = 0; r.wave = 0; r.stomp = 0; r.boss = 0; r.drop = 0;
    if (r.ally && !r.hz) r.hz = 1;
  } else {
    if (r.win === 'taps') r.win = 'survive';
    r.tg = 0; r.ally = 0;
  }
  if (c === 'turret') {
    if (!['survive', 'kills', 'boss'].includes(r.win)) r.win = 'survive';
    r.hz = 0; r.en = 0; r.bnc = 0; r.co = 0; r.walls = 0; r.ice = 0; r.stomp = 0; r.drop = 0;
    if (!r.fire) r.fire = 1;
    if (!r.wave && r.win !== 'boss') r.wave = 1;
  }
  if (c === 'jump' || c === 'lanes') {
    r.wave = 0; r.stomp = 0; r.boss = 0; r.drop = 0;
    if (r.win === 'kills' || r.win === 'boss') r.win = 'survive';
  }
  if (c === 'jump') r.fire = 0;
  if (r.win === 'goal' && c !== 'drag') r.win = 'survive';
  if (r.win === 'kills') { if (!r.fire) r.fire = 1; if (!r.wave && !r.en) r.wave = 1; }
  if (r.win === 'boss') { r.boss = 1; if (!r.fire) r.fire = 1; }
  r.goal = r.win === 'goal' ? 1 : 0;
  if (!r.goal) r.drop = 0;
  if (r.drop) r.walls = 0;
  if (c !== 'drag') { r.walls = 0; r.ice = 0; }
  if (c === 'jump') { r.en = 0; r.bnc = 0; }
  if (c === 'lanes') { r.bnc = Math.min(r.bnc, 1); }
  if ((r.win === 'collect' || r.win === 'score') && !r.co) r.co = 1;
  if (r.win === 'survive' && !(r.hz || r.en || r.bnc || r.walls || r.wave || r.stomp || r.boss)) r.hz = 1;
  if (c === 'jump' && !r.hz && r.win === 'survive') r.hz = 1;
  const collectCap = { drag: 0.8, jump: 0.45, lanes: 0.7 }[c] || 0.8;
  if (r.win === 'collect') r.n = Math.max(1, Math.min(r.n, Math.floor(r.dur * collectCap)));
  if (r.win === 'score') r.n = Math.max(3, Math.min(r.n, Math.floor(r.dur + 2 * r.dur * collectCap * 0.6)));
  if (r.win === 'taps') r.n = Math.max(3, Math.min(r.n, Math.floor(r.dur * (1.2 + 0.45 * r.tg) * 0.7)));
  if (r.win === 'kills') {
    const supply = (r.wave ? (2 + r.wave) / [0, 2.6, 2.0, 1.6][r.wave] : 0) + (c === 'drag' ? r.en * 0.9 : 0);
    r.n = Math.max(3, Math.min(r.n, 30, Math.floor((r.dur - 1.2) * supply * 0.6)));
  }
  if (r.win === 'boss') r.n = Math.max(6, Math.min(r.n, 40, Math.floor((r.dur - 1) * (c === 'turret' ? 4 + 1.5 * r.fire : (2.5 + 1.5 * r.fire) * (r.fire >= 3 ? 3 : 1)) * 0.5 / 3)));
  if (r.win === 'survive' || r.win === 'goal') r.n = DEFAULTS.n;
  return r;
}

// Compact share code: drop defaults, short JSON, base64url. Typical length 80-200 chars.
export function encode(recipe) {
  const r = normalize(recipe); const o = {};
  for (const k of KEYS) { if (k === 'v') continue; if (JSON.stringify(r[k]) !== JSON.stringify(DEFAULTS[k])) o[k] = r[k]; }
  const bytes = new TextEncoder().encode(JSON.stringify(o));
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decode(code) {
  try {
    const b = String(code).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b + '==='.slice((b.length + 3) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const o = JSON.parse(new TextDecoder().decode(bytes));
    if (!o || typeof o !== 'object') return null;
    return normalize(o);
  } catch (e) { return null; }
}
export function gameId(recipe) {
  const s = encode(recipe); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export function describe(r) {
  const w = THEMES[r.th].words;
  const how = { drag: 'Drag anywhere to fly', jump: 'Tap to jump', lanes: 'Tap left / right to switch lanes', tap: 'Tap the targets', turret: 'Touch to aim the turret, it fires itself' }[r.ctl];
  let goal;
  if (r.win === 'survive') goal = r.ctl === 'turret' ? 'Hold the gate for ' + r.dur + 's' : 'Survive ' + r.dur + 's';
  else if (r.win === 'collect') goal = 'Recover ' + r.n + ' ' + w.co + ' in ' + r.dur + 's';
  else if (r.win === 'goal') goal = (r.drop ? 'Land on the ' : 'Reach the ') + w.goal + ' once it opens (' + r.dur + 's)';
  else if (r.win === 'score') goal = 'Score ' + r.n + ' in ' + r.dur + 's';
  else if (r.win === 'kills') goal = 'Destroy ' + r.n + ' ' + (r.wave ? w.sw : w.en) + ' in ' + r.dur + 's';
  else if (r.win === 'boss') goal = 'Destroy the ' + w.boss + ' in ' + r.dur + 's';
  else goal = 'Hit ' + r.n + ' ' + w.tg + ' in ' + r.dur + 's';
  const avoid = [];
  if (r.hz) avoid.push(r.ctl === 'tap' ? (r.ally ? w.ally : 'warp charges') : r.boss ? w.hz + ' and enemy fire' : w.hz);
  if (r.en) avoid.push(w.en);
  if (r.wave && r.win !== 'kills') avoid.push(w.sw);
  if (r.stomp) avoid.push('blast zones');
  if (r.bnc && r.ctl !== 'tap') avoid.push(w.bn);
  if (r.walls) avoid.push('walls');
  const tags = [{ drag: 'Fly', jump: 'Jump', lanes: 'Lanes', tap: 'Tap', turret: 'Turret' }[r.ctl]];
  if (r.fire && r.ctl !== 'turret') tags.push(r.fire >= 3 ? 'Spread fire' : 'Auto-fire');
  if (r.hz) tags.push(r.ctl === 'jump' ? 'Shockwaves' : r.ctl === 'tap' ? (r.ally ? 'Allies' : 'Charges') : r.boss ? 'Enemy fire' : 'Incoming');
  if (r.wave) tags.push('Swarm waves');
  if (r.en) tags.push('Hunters');
  if (r.stomp) tags.push('Artillery');
  if (r.boss) tags.push('Boss');
  if (r.bnc) tags.push(r.ctl === 'tap' ? 'Moving targets' : 'Mines');
  if (r.co) tags.push('Recover');
  if (r.goal) tags.push(r.drop ? 'Landing' : 'Extract');
  if (r.walls) tags.push('Deadly walls');
  if (r.ice) tags.push('Drift');
  if (r.ramp) tags.push('Speed ramp');
  if (r.ctl === 'jump' && r.grav < 0.8) tags.push('Low gravity');
  if (r.ctl === 'jump' && r.grav > 1.3) tags.push('Heavy gravity');
  if (r.spd >= 1.4) tags.push('Fast');
  return { how, goal, avoid: avoid.length ? 'Avoid ' + avoid.join(', ') : '', tags };
}
