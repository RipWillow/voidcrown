// Canvas 2D renderer + juice (particles, shake, flashes). Reads game state, never changes rules.
// Every ship, soldier, bug and raider is drawn from simple shapes at runtime: no image files.
import { W, H, TOP, GROUND, GATE_Y } from './engine.js';
import { HEROES } from './themes.js';

let HERO = HEROES[0];
export function setHero(h) { if (h) HERO = h; }
export function makeFx() { return { parts: [], texts: [], rings: [], shake: 0, flash: 0, flashC: '#fff', time: 0 }; }

function burst(fx, x, y, n, colors, speed, grav, size) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.9);
    fx.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 0.4 + Math.random() * 0.5, c: colors[i % colors.length], s: size * (0.5 + Math.random()), g: grav });
  }
}
export function handleEvents(fx, g, th, sfx) {
  for (const e of g.events) {
    switch (e.type) {
      case 'coin': burst(fx, e.x, e.y, 12, [th.coin, '#fff'], 220, 300, 4); fx.texts.push({ x: e.x, y: e.y - 10, t: g.r.win === 'score' ? '+2' : '+1', life: 0, c: th.coin }); sfx && sfx.coin(); break;
      case 'pop': burst(fx, e.x, e.y, 16, [th.enemy, th.ui, '#fff'], 280, 200, 4); fx.rings.push({ x: e.x, y: e.y, r: 10, life: 0, c: th.ui }); sfx && sfx.pop(); break;
      case 'kill': burst(fx, e.x, e.y, 14, [th.enemy, '#ffb347', '#fff'], 240, 120, 4); fx.rings.push({ x: e.x, y: e.y, r: 6, life: 0, c: '#ffb347' }); fx.shake = Math.max(fx.shake, 3); sfx && sfx.kill(); break;
      case 'bhit': burst(fx, e.x, e.y, 4, ['#ffd75e', '#fff'], 160, 0, 3); sfx && sfx.clank(); break;
      case 'bossdown': burst(fx, e.x, e.y, 70, [th.enemy, '#ffb347', '#ffd75e', '#fff'], 420, 150, 6); fx.rings.push({ x: e.x, y: e.y, r: 20, life: 0, c: '#ffd75e' }); fx.shake = 22; fx.flash = 0.5; fx.flashC = '#ffd75e'; sfx && sfx.boom(); break;
      case 'blast': burst(fx, e.x, e.y, 26, ['#ff7a1a', '#ffd75e', '#6b5b4b'], 260, 60, 5); fx.rings.push({ x: e.x, y: e.y, r: (e.extra || 40) * 0.6, life: 0, c: '#ffb347' }); fx.shake = Math.max(fx.shake, 8); sfx && sfx.boom(); break;
      case 'zap': sfx && sfx.zap(); break;
      case 'bfire': sfx && sfx.enemyShot(); break;
      case 'hit': case 'boom': burst(fx, e.x, e.y, 38, ['#ff7a1a', '#ffd75e', th.hazard, '#fff'], 380, 300, 5); fx.shake = 18; fx.flash = 0.5; fx.flashC = '#ff2a2a'; sfx && sfx.hit(); break;
      case 'jump': burst(fx, e.x, e.y, 6, ['#ffb347', th.fg], 90, 0, 3); sfx && sfx.jump(); break;
      case 'land': burst(fx, e.x, e.y, 4, [th.fg], 60, 0, 2); break;
      case 'goal': burst(fx, e.x, e.y, 40, [th.goal, th.coin, '#fff'], 300, 100, 5); break;
      case 'bounce': burst(fx, e.x, e.y, 3, [th.bouncer], 80, 0, 2); sfx && sfx.bounce(); break;
      case 'miss': fx.rings.push({ x: e.x, y: e.y, r: 6, life: 0, c: th.fg }); sfx && sfx.miss(); break;
      case 'swish': sfx && sfx.swish(); break;
      case 'win': for (let i = 0; i < 70; i++) fx.parts.push({ x: Math.random() * W, y: TOP - 10 - Math.random() * 60, vx: (Math.random() - 0.5) * 120, vy: 80 + Math.random() * 160, life: 0, max: 1.6 + Math.random(), c: ['#ffd75e', '#d4a72c', HERO.main, th.ui, '#fff'][i % 5], s: 4 + Math.random() * 3, g: 120, conf: Math.random() * 6 }); fx.flash = 0.35; fx.flashC = '#ffe9a8'; sfx && sfx.win(); break;
      case 'lose': sfx && sfx.lose(); break;
      case 'open': burst(fx, e.x, e.y, 24, [th.goal, '#fff'], 200, 0, 4); fx.rings.push({ x: e.x, y: e.y, r: 20, life: 0, c: th.goal }); fx.texts.push({ x: e.x, y: e.y + (e.y > H / 2 ? -50 : 50), t: 'OPEN!', life: 0, c: th.goal }); sfx && sfx.start(); break;
    }
  }
  g.events.length = 0;
}

export function viewFor(cw, ch) { const s = Math.min(cw / W, ch / H); return { s, ox: (cw - W * s) / 2, oy: (ch - H * s) / 2 }; }

function poly(ctx, x, y, r, n, inner, rot) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? r * inner : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath();
}
function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); }
function path(ctx, pts) { ctx.beginPath(); for (const [x, y] of pts) ctx.lineTo(x, y); ctx.closePath(); }
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  r = Math.max(0, Math.min(255, Math.round(r * k))); g = Math.max(0, Math.min(255, Math.round(g * k))); b = Math.max(0, Math.min(255, Math.round(b * k)));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

// ---- player: ace fighter, armored trooper, gate turret ----
function drawShip(ctx, s, main, trim, t, enemy) {
  const fl = 0.7 + Math.random() * 0.5;
  ctx.fillStyle = '#ff9a2e'; ctx.globalAlpha = 0.9;
  for (const sx of [-0.32, 0.32]) { path(ctx, [[sx * s - 4, 0.8 * s], [sx * s + 4, 0.8 * s], [sx * s, (0.8 + 0.7 * fl) * s]]); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.fillStyle = shade(main, 0.55);
  path(ctx, [[0, -1.2 * s], [0.3 * s, -0.3 * s], [1.25 * s, 0.45 * s], [1.15 * s, 0.75 * s], [0.4 * s, 0.6 * s], [0.38 * s, 0.9 * s], [-0.38 * s, 0.9 * s], [-0.4 * s, 0.6 * s], [-1.15 * s, 0.75 * s], [-1.25 * s, 0.45 * s], [-0.3 * s, -0.3 * s]]); ctx.fill();
  ctx.fillStyle = main;
  path(ctx, [[0, -1.25 * s], [0.26 * s, -0.3 * s], [1.05 * s, 0.4 * s], [0.36 * s, 0.45 * s], [0.3 * s, 0.8 * s], [-0.3 * s, 0.8 * s], [-0.36 * s, 0.45 * s], [-1.05 * s, 0.4 * s], [-0.26 * s, -0.3 * s]]); ctx.fill();
  ctx.fillStyle = trim; ctx.fillRect(-1.0 * s, 0.38 * s, 0.32 * s, 0.12 * s); ctx.fillRect(0.68 * s, 0.38 * s, 0.32 * s, 0.12 * s);
  ctx.fillRect(-0.06 * s, 0.05 * s, 0.12 * s, 0.7 * s);
  ctx.fillStyle = enemy ? '#ff3b3b' : '#9fe8ff'; ctx.beginPath(); ctx.ellipse(0, -0.45 * s, 0.14 * s, 0.32 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(-0.05 * s, -0.66 * s, 0.05 * s, 0.2 * s);
}
function drawTrooper(ctx, s, main, trim, dead) {
  ctx.fillStyle = shade(main, 0.5); ctx.fillRect(-0.55 * s, 0.45 * s, 0.4 * s, 0.55 * s); ctx.fillRect(0.15 * s, 0.45 * s, 0.4 * s, 0.55 * s);
  ctx.fillStyle = main; ctx.fillRect(-0.62 * s, -0.25 * s, 1.24 * s, 0.8 * s);
  ctx.fillStyle = shade(main, 0.75); ctx.beginPath(); ctx.ellipse(-0.72 * s, -0.2 * s, 0.34 * s, 0.26 * s, 0, 0, Math.PI * 2); ctx.ellipse(0.72 * s, -0.2 * s, 0.34 * s, 0.26 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = trim; ctx.fillRect(-0.62 * s, 0.25 * s, 1.24 * s, 0.12 * s); ctx.fillRect(-0.85 * s, -0.4 * s, 0.26 * s, 0.08 * s); ctx.fillRect(0.59 * s, -0.4 * s, 0.26 * s, 0.08 * s);
  ctx.fillStyle = main; ctx.beginPath(); ctx.arc(0, -0.62 * s, 0.42 * s, Math.PI, 0); ctx.lineTo(0.38 * s, -0.3 * s); ctx.lineTo(-0.38 * s, -0.3 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = dead ? '#333' : '#9fe8ff'; ctx.fillRect(-0.3 * s, -0.66 * s, 0.6 * s, 0.13 * s);
  ctx.fillStyle = trim; ctx.fillRect(-0.05 * s, -1.04 * s, 0.1 * s, 0.32 * s);
}
function drawTurret(ctx, p, aim, main, trim, t) {
  ctx.fillStyle = '#3a3f4a'; path(ctx, [[p.x - 44, H], [p.x - 34, p.y - 6], [p.x + 34, p.y - 6], [p.x + 44, H]]); ctx.fill();
  ctx.fillStyle = trim; ctx.fillRect(p.x - 34, p.y - 6, 68, 5);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(aim + Math.PI / 2);
  ctx.fillStyle = shade(main, 0.6); ctx.fillRect(-9, -40, 7, 32); ctx.fillRect(2, -40, 7, 32);
  ctx.fillStyle = '#222'; ctx.fillRect(-9, -42, 7, 4); ctx.fillRect(2, -42, 7, 4);
  ctx.fillStyle = main; circle(ctx, 0, 0, 20); ctx.fill();
  ctx.fillStyle = trim; circle(ctx, 0, 0, 9); ctx.fill();
  ctx.restore();
}

// ---- enemies by faction skin ----
function drawSkin(ctx, skin, x, y, r, col, t, dir) {
  ctx.save(); ctx.translate(x, y);
  if (skin === 'bug') {
    ctx.strokeStyle = shade(col, 0.5); ctx.lineWidth = 2.5;
    for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) { const w = Math.sin(t * 18 + i) * 3; ctx.beginPath(); ctx.moveTo(s * r * 0.5, i * r * 0.4); ctx.lineTo(s * r * 1.15, i * r * 0.5 + w); ctx.stroke(); }
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.7, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade(col, 0.6); for (let i = -1; i <= 1; i++) ctx.fillRect(-r * 0.6, i * r * 0.38 - 1.5, r * 1.2, 3);
    ctx.fillStyle = shade(col, 1.3); ctx.beginPath(); ctx.ellipse(0, r * 0.85, r * 0.42, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f2e6c9'; ctx.lineWidth = 2.5; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * r * 0.25, r * 1.05); ctx.quadraticCurveTo(s * r * 0.45, r * 1.45, s * r * 0.05, r * 1.5); ctx.stroke(); }
    ctx.fillStyle = '#ffe14d'; circle(ctx, -r * 0.2, r * 0.8, 2.2); ctx.fill(); circle(ctx, r * 0.2, r * 0.8, 2.2); ctx.fill();
  } else if (skin === 'buggy') {
    ctx.fillStyle = '#1b1b1b'; for (const sx of [-1, 1]) for (const sy of [-1, 1]) ctx.fillRect(sx * r * 0.95 - 4, sy * r * 0.55 - 6, 8, 12);
    ctx.fillStyle = col; path(ctx, [[-r * 0.8, -r], [r * 0.8, -r], [r * 0.9, r * 0.6], [0, r * 1.15], [-r * 0.9, r * 0.6]]); ctx.fill();
    ctx.fillStyle = shade(col, 0.6); ctx.fillRect(-r * 0.5, -r * 0.6, r, r * 0.7);
    ctx.fillStyle = '#c9c2b0'; for (const sx of [-0.6, 0, 0.6]) { path(ctx, [[sx * r - 3, r * 0.75], [sx * r + 3, r * 0.75], [sx * r, r * 1.35]]); ctx.fill(); }
    ctx.fillStyle = '#ffd23f'; circle(ctx, -r * 0.3, -r * 0.3, 2.5); ctx.fill(); circle(ctx, r * 0.3, -r * 0.3, 2.5); ctx.fill();
    ctx.fillStyle = 'rgba(80,80,80,.6)'; circle(ctx, r * 0.5 + Math.sin(t * 9) * 2, -r * 1.2 - (t * 30 % 8), 3); ctx.fill();
  } else if (skin === 'sprite') {
    const f = Math.sin(t * 14 + x) * 2;
    ctx.globalAlpha = 0.35; ctx.fillStyle = col; circle(ctx, 0, 0, r * 1.35); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -r * 1.35 - f); ctx.quadraticCurveTo(r * 1.1, -r * 0.1, r * 0.55, r * 0.8); ctx.quadraticCurveTo(0, r * 1.15, -r * 0.55, r * 0.8); ctx.quadraticCurveTo(-r * 1.1, -r * 0.1, 0, -r * 1.35 - f); ctx.fill();
    ctx.fillStyle = shade(col, 1.6); ctx.beginPath(); ctx.ellipse(0, r * 0.2, r * 0.38, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0526'; circle(ctx, 0, r * 0.2, r * 0.18); ctx.fill();
  } else if (skin === 'fighter') {
    ctx.rotate(Math.PI);
    drawShip(ctx, r * 0.85, col, '#2a2a2a', t, true);
  } else { // drone: angular armored gun-drone with a single red eye
    ctx.fillStyle = shade(col, 0.55); path(ctx, [[-r * 1.3, -r * 0.2], [-r * 0.6, -r * 0.5], [-r * 0.6, r * 0.3]]); ctx.fill(); path(ctx, [[r * 1.3, -r * 0.2], [r * 0.6, -r * 0.5], [r * 0.6, r * 0.3]]); ctx.fill();
    ctx.fillStyle = '#4a4f5a'; poly(ctx, 0, 0, r * 0.95, 3, 1, Math.PI / 6); ctx.fill();
    ctx.fillStyle = col; ctx.fillRect(-r * 0.75, -r * 0.18, r * 1.5, r * 0.36);
    ctx.fillStyle = '#ff2a2a'; circle(ctx, 0, r * 0.1, r * 0.3); ctx.fill();
    ctx.fillStyle = '#ffe0e0'; circle(ctx, -r * 0.08, 0, r * 0.1); ctx.fill();
  }
  ctx.restore();
}

function drawHazard(ctx, e, th, t) {
  const r = e.r, rot = e.rot || 0;
  switch (th.shape) {
    case 'shell': {
      const a = Math.atan2(e.vy || 1, e.vx || 0);
      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(a - Math.PI / 2);
      ctx.fillStyle = 'rgba(255,150,60,.35)'; circle(ctx, 0, -r * 1.2, r * 0.6); ctx.fill();
      ctx.fillStyle = shade(th.hazard, 0.6); path(ctx, [[-r * 0.7, -r * 0.9], [r * 0.7, -r * 0.9], [r * 0.4, -r * 0.4], [-r * 0.4, -r * 0.4]]); ctx.fill();
      ctx.fillStyle = th.hazard; ctx.beginPath(); ctx.moveTo(-r * 0.45, -r * 0.6); ctx.lineTo(r * 0.45, -r * 0.6); ctx.lineTo(r * 0.45, r * 0.4); ctx.quadraticCurveTo(0, r * 1.4, -r * 0.45, r * 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d4a72c'; ctx.fillRect(-r * 0.45, r * 0.05, r * 0.9, r * 0.18);
      ctx.restore(); break;
    }
    case 'spore': ctx.fillStyle = 'rgba(166,221,58,.25)'; circle(ctx, e.x, e.y, r * 1.4); ctx.fill(); ctx.fillStyle = th.hazard; poly(ctx, e.x, e.y, r * 1.15, 8, 0.6, rot); ctx.fill(); ctx.fillStyle = shade(th.hazard, 0.6); circle(ctx, e.x, e.y, r * 0.45); ctx.fill(); break;
    case 'warp': case 'plasma': { const f = 1 + Math.sin(t * 20 + e.x) * 0.08; ctx.fillStyle = 'rgba(255,120,30,.3)'; circle(ctx, e.x, e.y, r * 1.45 * f); ctx.fill(); ctx.fillStyle = th.hazard; circle(ctx, e.x, e.y, r * f); ctx.fill(); ctx.fillStyle = th.shape === 'warp' ? '#ffd0ff' : '#fff3b0'; circle(ctx, e.x - r * 0.2, e.y - r * 0.2, r * 0.45); ctx.fill(); break; }
    case 'scrap': ctx.fillStyle = th.hazard; poly(ctx, e.x, e.y, r * 1.1, 6, 0.7, rot); ctx.fill(); ctx.fillStyle = '#2a2a2a'; circle(ctx, e.x, e.y, r * 0.5); ctx.fill(); ctx.fillStyle = Math.floor(t * 10) % 2 ? '#ffd23f' : '#ff5a1f'; circle(ctx, e.x + r * 0.5, e.y - r * 0.9, 3); ctx.fill(); break;
    default: ctx.fillStyle = th.hazard; ctx.strokeStyle = shade(th.hazard, 0.6); ctx.lineWidth = 2.5; poly(ctx, e.x, e.y, r * 1.05, 6, 0.82, rot); ctx.fill(); ctx.stroke(); ctx.fillStyle = shade(th.hazard, 0.7); circle(ctx, e.x + r * 0.3, e.y + r * 0.1, r * 0.25); ctx.fill(); circle(ctx, e.x - r * 0.35, e.y - r * 0.3, r * 0.15); ctx.fill();
  }
}
function drawShockwave(ctx, e, th, t) {
  const dir = Math.sign(e.vx) || 1;
  ctx.save(); ctx.translate(e.x, GROUND);
  ctx.fillStyle = 'rgba(255,170,60,.25)'; ctx.beginPath(); ctx.ellipse(0, 0, e.r * 1.4, e.r * 1.9, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(dir * 3, 0, e.r * 0.9, e.r * 1.7, 0, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = th.hazard === '#3b3330' ? '#6b5b4b' : th.hazard; for (let i = 0; i < 4; i++) { const k = (t * 8 + i) % 1; ctx.fillRect(-dir * (e.r + k * 14), -k * 18 - 4, 5, 5); }
  ctx.restore();
}
function drawBoss(ctx, e, th, t, g) {
  const tank = th.skin === 'buggy';
  ctx.save(); ctx.translate(e.x, e.y);
  if (e.hitT > 0) ctx.globalAlpha = 0.7;
  if (tank) {
    ctx.fillStyle = '#1e1e1e'; ctx.fillRect(-66, -30, 20, 64); ctx.fillRect(46, -30, 20, 64);
    ctx.fillStyle = '#444'; for (let y = -28 + (t * 40 % 10); y < 32; y += 10) { ctx.fillRect(-64, y, 16, 3); ctx.fillRect(48, y, 16, 3); }
    ctx.fillStyle = th.enemy; path(ctx, [[-48, -32], [48, -32], [52, 24], [30, 38], [-30, 38], [-52, 24]]); ctx.fill();
    ctx.fillStyle = shade(th.enemy, 0.6); ctx.fillRect(-40, -22, 80, 10);
    ctx.fillStyle = '#c9c2b0'; for (const sx of [-36, -12, 12, 36]) { path(ctx, [[sx - 5, 36], [sx + 5, 36], [sx, 50]]); ctx.fill(); }
    const a = Math.atan2(g.p.y - e.y, g.p.x - e.x);
    ctx.save(); ctx.rotate(a - Math.PI / 2); ctx.fillStyle = '#2b2b2b'; ctx.fillRect(-6, 10, 12, 40); ctx.fillStyle = shade(th.enemy, 0.8); circle(ctx, 0, 0, 20); ctx.fill(); ctx.fillStyle = '#ffd23f'; circle(ctx, 0, 6, 4); ctx.fill(); ctx.restore();
  } else {
    ctx.fillStyle = '#ff9a2e'; for (const sx of [-30, 0, 30]) { ctx.globalAlpha = 0.6 + Math.random() * 0.4; path(ctx, [[sx - 7, -40], [sx + 7, -40], [sx, -58 - Math.random() * 10]]); ctx.fill(); }
    ctx.globalAlpha = e.hitT > 0 ? 0.7 : 1;
    ctx.fillStyle = '#2f323a'; path(ctx, [[-90, -20], [-40, -40], [40, -40], [90, -20], [60, 10], [-60, 10]]); ctx.fill();
    ctx.fillStyle = th.enemy; path(ctx, [[-44, -40], [44, -40], [36, 30], [0, 58], [-36, 30]]); ctx.fill();
    ctx.fillStyle = '#3a3f4a'; for (const sx of [-24, 0, 24]) { path(ctx, [[sx - 6, -40], [sx + 6, -40], [sx, -62]]); ctx.fill(); }
    ctx.fillStyle = '#d4a72c'; ctx.fillRect(-36, -8, 72, 6); ctx.fillRect(-3, -36, 6, 70);
    ctx.fillStyle = '#ff2a2a'; for (const sx of [-60, -30, 30, 60]) { circle(ctx, sx, 0, 4); ctx.fill(); }
    ctx.fillStyle = '#ffe14d'; circle(ctx, 0, 40, 6); ctx.fill();
  }
  ctx.restore(); ctx.globalAlpha = 1;
  const w = 140, f = Math.max(0, e.hp / e.max);
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(e.x - w / 2, e.y - 66, w, 8);
  ctx.fillStyle = f > 0.35 ? '#e0453a' : '#ffd23f'; ctx.fillRect(e.x - w / 2 + 1, e.y - 65, (w - 2) * f, 6);
}

function drawDeco(ctx, th, t) {
  const seedPts = (n, k) => { const a = []; let s = k; for (let i = 0; i < n; i++) { s = (s * 9301 + 49297) % 233280; const u = s / 233280; s = (s * 9301 + 49297) % 233280; a.push([u * W, (s / 233280) * H]); } return a; };
  ctx.save();
  switch (th.deco) {
    case 'stars': for (const [x, y] of seedPts(70, 3)) { ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.5 + x)); ctx.fillStyle = '#fff'; ctx.fillRect(x, (y + t * (20 + x % 30)) % H, 2, 2); } break;
    case 'scan': ctx.strokeStyle = th.ui; ctx.globalAlpha = 0.08; ctx.lineWidth = 2; for (let x = 0; x <= W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = (t * 40) % 80; y <= H; y += 80) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } ctx.globalAlpha = 0.06; ctx.fillStyle = th.ui; ctx.fillRect(0, (t * 120) % H, W, 30); break;
    case 'spires': for (const [x, y] of seedPts(30, 4)) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffe9c0'; ctx.fillRect(x, y * 0.6, 1.5, 1.5); } ctx.globalAlpha = 0.35; ctx.fillStyle = '#0a0406'; for (let i = 0; i < 9; i++) { const x = i * 45, hh = 90 + ((i * 53) % 70); path(ctx, [[x - 14, H], [x - 14, H - hh], [x, H - hh - 40], [x + 14, H - hh], [x + 14, H]]); ctx.fill(); } break;
    case 'dust': ctx.strokeStyle = '#c9a66b'; ctx.lineWidth = 1.5; for (const [x, y] of seedPts(26, 5)) { ctx.globalAlpha = 0.25; const xx = (x + t * 140) % (W + 60) - 30; ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx + 22, y + 2); ctx.stroke(); } break;
    case 'spores': for (const [x, y] of seedPts(28, 9)) { ctx.globalAlpha = 0.3; ctx.fillStyle = '#a6dd3a'; circle(ctx, x + Math.sin(t + y) * 8, H - ((H - y + t * 20) % H), 2 + (x % 3)); ctx.fill(); } break;
    case 'warp': ctx.lineWidth = 3; for (let i = 0; i < 6; i++) { ctx.globalAlpha = 0.12; ctx.strokeStyle = i % 2 ? '#ff3d7f' : '#b26bff'; ctx.beginPath(); ctx.arc(W / 2, H * 0.45, 60 + i * 45, t * (0.4 + i * 0.1) + i, t * (0.4 + i * 0.1) + i + 2.2); ctx.stroke(); } break;
    case 'embers': for (const [x, y] of seedPts(30, 5)) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffb347'; circle(ctx, x + Math.sin(t + y) * 6, H - ((H - y + t * 40) % H), 2); ctx.fill(); } break;
    case 'ash': for (const [x, y] of seedPts(45, 7)) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#d8d0c4'; ctx.fillRect((x + Math.sin(t + y) * 10 + W) % W, (y + t * 22) % H, 2.5, 2.5); } break;
  }
  ctx.restore();
}

export function draw(ctx, cw, ch, dpr, g, fx, th, dt, opts) {
  opts = opts || {};
  fx.time += dt;
  const v = viewFor(cw, ch);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const grd = ctx.createLinearGradient(0, 0, 0, ch); grd.addColorStop(0, th.bg[0]); grd.addColorStop(1, th.bg[1]);
  ctx.fillStyle = grd; ctx.fillRect(0, 0, cw, ch);
  let sx = 0, sy = 0;
  if (fx.shake > 0) { sx = (Math.random() - 0.5) * fx.shake; sy = (Math.random() - 0.5) * fx.shake; fx.shake = Math.max(0, fx.shake - dt * 50); }
  ctx.setTransform(dpr * v.s, 0, 0, dpr * v.s, dpr * (v.ox + sx * v.s), dpr * (v.oy + sy * v.s));
  ctx.save(); ctx.beginPath(); ctx.rect(-v.ox / v.s, 0, cw / v.s, H); ctx.clip();
  drawDeco(ctx, th, fx.time);
  const r = g.r, p = g.p, t = fx.time;
  // arena dressing
  if (r.ctl === 'jump') { ctx.fillStyle = '#2a2622'; ctx.fillRect(-200, GROUND, W + 400, H - GROUND + 200); ctx.fillStyle = th.bar; ctx.fillRect(-200, GROUND, W + 400, 4); ctx.fillStyle = 'rgba(0,0,0,.35)'; for (let x = -((g.t * 120) % 40); x < W; x += 40) ctx.fillRect(x, GROUND + 10, 20, 6); }
  if (r.ctl === 'lanes') { ctx.strokeStyle = th.ui; ctx.globalAlpha = 0.3; ctx.lineWidth = 3; ctx.setLineDash([22, 22]); ctx.lineDashOffset = -g.t * 250 * g.m; for (const x of [125, 235]) { ctx.beginPath(); ctx.moveTo(x, TOP); ctx.lineTo(x, H); ctx.stroke(); } ctx.setLineDash([]); ctx.globalAlpha = 1; }
  if (r.ctl === 'turret') { ctx.fillStyle = '#3a3f4a'; ctx.fillRect(-200, GATE_Y, W + 400, 14); ctx.fillStyle = '#d4a72c'; for (let x = 0; x < W; x += 24) { ctx.fillRect(x, GATE_Y, 12, 5); } ctx.fillStyle = '#23262d'; ctx.fillRect(-200, GATE_Y + 14, W + 400, H); }
  if (r.walls) { ctx.strokeStyle = th.bar; ctx.lineWidth = 8; ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(t * 4)); ctx.strokeRect(4, TOP + 4, W - 8, H - TOP - 8); ctx.globalAlpha = 1; }
  if (g.goal) {
    const gg = g.goal, open = g.t >= gg.open, pulse = open ? 1 + Math.sin(t * 5) * 0.08 : 1;
    ctx.save(); if (!open) ctx.globalAlpha = 0.45;
    ctx.fillStyle = th.goal; ctx.globalAlpha *= 0.22; circle(ctx, gg.x, gg.y, gg.r * 1.5 * pulse); ctx.fill(); ctx.globalAlpha = open ? 1 : 0.6;
    ctx.lineWidth = 4; ctx.strokeStyle = th.goal; circle(ctx, gg.x, gg.y, gg.r * pulse); ctx.stroke();
    if (r.drop) { ctx.setLineDash([6, 6]); circle(ctx, gg.x, gg.y, gg.r * 0.7); ctx.stroke(); ctx.setLineDash([]); }
    ctx.fillStyle = th.goal; ctx.font = '900 22px Impact, "Arial Black", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (open) { if (r.drop) ctx.fillText('H', gg.x, gg.y + 1); else { path(ctx, [[gg.x - 10, gg.y + 8], [gg.x, gg.y - 10], [gg.x + 10, gg.y + 8], [gg.x, gg.y + 2]]); ctx.fill(); } }
    else ctx.fillText(Math.ceil(gg.open - g.t), gg.x, gg.y + 1);
    ctx.textBaseline = 'alphabetic'; ctx.restore();
  }
  for (const e of g.ents) {
    if (e.k === 'bar') { ctx.fillStyle = '#1b1b1b'; ctx.fillRect(e.x, e.y, e.w, e.h); ctx.fillStyle = th.bar; for (let x = e.x - ((t * 40) % 20); x < e.x + e.w; x += 20) { ctx.save(); ctx.beginPath(); ctx.rect(e.x, e.y, e.w, e.h); ctx.clip(); path(ctx, [[x, e.y + e.h], [x + 10, e.y], [x + 18, e.y], [x + 8, e.y + e.h]]); ctx.fill(); ctx.restore(); } }
    else if (e.k === 'stomp') {
      const f = Math.min(1, e.age / e.warn);
      if (!e.live) { ctx.fillStyle = 'rgba(255,40,40,.16)'; circle(ctx, e.x, e.y, e.R); ctx.fill(); ctx.fillStyle = 'rgba(255,60,40,.32)'; circle(ctx, e.x, e.y, e.R * f); ctx.fill(); ctx.strokeStyle = Math.floor(t * 10) % 2 ? '#ff3b3b' : '#ffd23f'; ctx.lineWidth = 3; circle(ctx, e.x, e.y, e.R); ctx.stroke(); ctx.beginPath(); ctx.moveTo(e.x - 10, e.y); ctx.lineTo(e.x + 10, e.y); ctx.moveTo(e.x, e.y - 10); ctx.lineTo(e.x, e.y + 10); ctx.stroke(); }
      else { ctx.fillStyle = 'rgba(255,200,90,.85)'; circle(ctx, e.x, e.y, e.R); ctx.fill(); ctx.fillStyle = '#fff6d0'; circle(ctx, e.x, e.y, e.R * 0.5); ctx.fill(); }
    }
  }
  for (const e of g.ents) {
    if (e.k === 'hz') drawHazard(ctx, e, th, t);
    else if (e.k === 'roll') drawShockwave(ctx, e, th, t);
    else if (e.k === 'co') {
      const pulse = 1 + Math.sin(t * 6 + e.x) * 0.08;
      ctx.fillStyle = 'rgba(255,215,94,.22)'; circle(ctx, e.x, e.y, e.r * 1.6 * pulse); ctx.fill();
      if (/pilot/.test(th.words.co)) { ctx.save(); ctx.translate(e.x, e.y); drawTrooper(ctx, e.r * 0.85, '#c9c2b0', '#ff7a1a', false); ctx.restore(); ctx.strokeStyle = th.coin; ctx.lineWidth = 2; circle(ctx, e.x, e.y, e.r * 1.5 * pulse); ctx.stroke(); }
      else { const sxx = Math.abs(Math.cos(e.rot || 0)) * 0.6 + 0.4; ctx.save(); ctx.translate(e.x, e.y); ctx.scale(sxx, 1); ctx.fillStyle = th.coin; ctx.strokeStyle = shade(th.coin, 0.55); ctx.lineWidth = 2.5; path(ctx, [[0, -e.r * 1.1], [e.r * 0.7, 0], [0, e.r * 1.1], [-e.r * 0.7, 0]]); ctx.fill(); ctx.stroke(); ctx.fillStyle = shade(th.coin, 0.55); ctx.fillRect(-1.5, -e.r * 0.6, 3, e.r * 1.2); ctx.fillRect(-e.r * 0.35, -e.r * 0.2, e.r * 0.7, 3); ctx.restore(); }
    }
    else if (e.k === 'en' || e.k === 'sk' || e.k === 'sw') drawSkin(ctx, th.skin, e.x, e.y, e.r, th.enemy, t + e.x * 0.01);
    else if (e.k === 'boss') drawBoss(ctx, e, th, t, g);
    else if (e.k === 'bn') { ctx.fillStyle = '#2a2d33'; poly(ctx, e.x, e.y, e.r * 1.25, 8, 0.7, t); ctx.fill(); circle(ctx, e.x, e.y, e.r * 0.85); ctx.fill(); ctx.strokeStyle = th.bouncer; ctx.lineWidth = 2; circle(ctx, e.x, e.y, e.r * 0.6); ctx.stroke(); ctx.fillStyle = Math.floor(t * 4 + e.x) % 2 ? th.bouncer : '#fff'; circle(ctx, e.x, e.y, 3.5); ctx.fill(); }
    else if (e.k === 'eb') { ctx.fillStyle = 'rgba(255,60,60,.35)'; circle(ctx, e.x, e.y, e.r * 1.7); ctx.fill(); ctx.fillStyle = '#ff4d4d'; circle(ctx, e.x, e.y, e.r); ctx.fill(); ctx.fillStyle = '#ffe0e0'; circle(ctx, e.x, e.y, e.r * 0.45); ctx.fill(); }
    else if (e.k === 'bul') { ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x - e.vx * 0.022, e.y - e.vy * 0.022); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineCap = 'butt'; }
    else if (e.k === 'tg') {
      const life = 1 - e.age / e.life;
      if (th.words.tg === 'heretics') { ctx.fillStyle = '#3d1a4a'; path(ctx, [[e.x, e.y - e.r * 0.95], [e.x + e.r * 0.75, e.y + e.r * 0.85], [e.x - e.r * 0.75, e.y + e.r * 0.85]]); ctx.fill(); ctx.fillStyle = th.enemy; circle(ctx, e.x, e.y - e.r * 0.3, e.r * 0.36); ctx.fill(); ctx.fillStyle = '#1a0526'; circle(ctx, e.x, e.y - e.r * 0.25, e.r * 0.24); ctx.fill(); ctx.fillStyle = '#ffd23f'; circle(ctx, e.x - e.r * 0.1, e.y - e.r * 0.28, 2); ctx.fill(); circle(ctx, e.x + e.r * 0.1, e.y - e.r * 0.28, 2); ctx.fill(); }
      else drawSkin(ctx, th.skin, e.x, e.y, e.r * 0.62, th.enemy, t);
      ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 2.5; circle(ctx, e.x, e.y, e.r); ctx.stroke();
      ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.moveTo(e.x + Math.cos(a) * e.r * 0.75, e.y + Math.sin(a) * e.r * 0.75); ctx.lineTo(e.x + Math.cos(a) * e.r * 1.2, e.y + Math.sin(a) * e.r * 1.2); } ctx.stroke();
      ctx.strokeStyle = th.ui; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * life); ctx.stroke();
    }
    else if (e.k === 'bomb') {
      if (r.ally) { ctx.fillStyle = 'rgba(60,200,120,.25)'; circle(ctx, e.x, e.y, e.r * 1.2); ctx.fill(); ctx.save(); ctx.translate(e.x, e.y + 2); drawTrooper(ctx, e.r * 0.75, '#2f6db5', '#d4a72c', false); ctx.restore(); ctx.strokeStyle = '#3cc878'; ctx.lineWidth = 3; circle(ctx, e.x, e.y, e.r * 1.15); ctx.stroke(); }
      else { ctx.fillStyle = 'rgba(178,107,255,.3)'; circle(ctx, e.x, e.y, e.r * 1.3); ctx.fill(); ctx.fillStyle = '#1b1020'; circle(ctx, e.x, e.y, e.r); ctx.fill(); ctx.strokeStyle = '#b26bff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(e.x - 9, e.y - 9); ctx.lineTo(e.x + 9, e.y + 9); ctx.moveTo(e.x + 9, e.y - 9); ctx.lineTo(e.x - 9, e.y + 9); ctx.stroke(); ctx.fillStyle = Math.floor(t * 12) % 2 ? '#ffd23f' : '#ff7b00'; circle(ctx, e.x + e.r * 0.6, e.y - e.r * 1.05, 4); ctx.fill(); }
    }
  }
  // player
  const dead = g.state === 'lose';
  if (r.ctl === 'turret') drawTurret(ctx, p, g.aim, HERO.main, HERO.trim, t);
  else if (r.ctl !== 'tap' && !(dead && fx.time % 0.2 < 0.1 && g.t - g.endT < 0.01)) {
    ctx.save(); ctx.translate(p.x, p.y);
    if (r.ctl === 'jump') { const k = Math.min(0.2, Math.abs(p.vy) / 3000); ctx.scale(1 - k, 1 + k); drawTrooper(ctx, p.r * 1.05, HERO.main, HERO.trim, dead); }
    else { ctx.rotate(Math.max(-0.35, Math.min(0.35, (p.vx || 0) / 1400))); if (r.drop) { ctx.fillStyle = HERO.main; path(ctx, [[-14, -20], [14, -20], [18, 14], [0, 24], [-18, 14]]); ctx.fill(); ctx.fillStyle = HERO.trim; ctx.fillRect(-14, -6, 28, 6); ctx.fillStyle = '#9fe8ff'; ctx.fillRect(-6, -16, 12, 6); ctx.fillStyle = '#ff9a2e'; ctx.globalAlpha = 0.7; path(ctx, [[-10, 22], [10, 22], [0, 34 + Math.random() * 8]]); ctx.fill(); ctx.globalAlpha = 1; } else drawShip(ctx, p.r * 1.05, HERO.main, HERO.trim, t); }
    ctx.restore();
  }
  // fx
  for (const q of fx.parts) { q.life += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; ctx.globalAlpha = Math.max(0, 1 - q.life / q.max); ctx.fillStyle = q.c; if (q.conf !== undefined) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.conf + q.life * 6); ctx.fillRect(-q.s, -q.s / 2, q.s * 2, q.s); ctx.restore(); } else ctx.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s); }
  fx.parts = fx.parts.filter((q) => q.life < q.max);
  for (const q of fx.rings) { q.life += dt; ctx.globalAlpha = Math.max(0, 1 - q.life / 0.35); ctx.strokeStyle = q.c; ctx.lineWidth = 3; circle(ctx, q.x, q.y, q.r + q.life * 120); ctx.stroke(); }
  fx.rings = fx.rings.filter((q) => q.life < 0.35);
  ctx.font = '900 20px Impact, "Arial Black", system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const q of fx.texts) { q.life += dt; ctx.globalAlpha = Math.max(0, 1 - q.life / 0.7); ctx.fillStyle = q.c; ctx.fillText(q.t, q.x, q.y - q.life * 50); }
  fx.texts = fx.texts.filter((q) => q.life < 0.7);
  ctx.globalAlpha = 1;
  ctx.restore();
  // HUD
  if (!opts.noHud) {
    ctx.save(); ctx.translate(0, -Math.min(v.oy / v.s, 60));
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(-v.ox / v.s, -200, cw / v.s, TOP + 200);
    ctx.fillStyle = th.ui; ctx.fillRect(-v.ox / v.s, TOP - 2, cw / v.s, 2);
    const left = Math.max(0, r.dur - g.t), frac = Math.min(1, g.t / r.dur);
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(14, TOP - 14, W - 28, 6);
    ctx.fillStyle = left < 2.5 && g.state === 'play' && Math.floor(t * 6) % 2 ? '#ff4d4d' : th.ui; ctx.fillRect(14, TOP - 14, (W - 28) * (r.win === 'survive' ? frac : 1 - frac), 6);
    ctx.fillStyle = '#fff'; ctx.font = '400 20px Impact, "Arial Black", "Arial Narrow", system-ui, sans-serif'; ctx.textAlign = 'left';
    let goalTxt;
    const boss = g.ents.find((e) => e.k === 'boss');
    if (r.win === 'survive') goalTxt = r.ctl === 'turret' ? 'HOLD THE GATE' : 'SURVIVE';
    else if (r.win === 'collect') goalTxt = 'RECOVERED ' + g.got + ' / ' + r.n;
    else if (r.win === 'goal') goalTxt = (r.drop ? 'LAND ON THE ' : 'REACH THE ') + th.words.goal.toUpperCase();
    else if (r.win === 'score') goalTxt = 'SCORE ' + g.score + ' / ' + r.n;
    else if (r.win === 'kills') goalTxt = 'DESTROYED ' + g.kills + ' / ' + r.n;
    else if (r.win === 'boss') goalTxt = 'HULL ' + (boss ? Math.ceil(boss.hp / 3) : 0) + ' / ' + r.n;
    else goalTxt = 'HITS ' + g.hits + ' / ' + r.n;
    ctx.fillText(goalTxt, opts.padLeft ? 52 : 14, 30);
    ctx.textAlign = 'right'; ctx.fillText(left.toFixed(1) + 's', W - 14, 30);
    ctx.restore();
  }
  if (fx.flash > 0) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = fx.flash; ctx.fillStyle = fx.flashC; ctx.fillRect(0, 0, cw, ch); ctx.globalAlpha = 1; fx.flash = Math.max(0, fx.flash - dt * 2); }
}
