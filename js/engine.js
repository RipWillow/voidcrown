// The one fixed runtime. Pure logic, no DOM: the same code runs the game, the editor preview,
// the in-app "beatable?" check and the automated tests.
export const W = 360, H = 640, TOP = 64, GROUND = 588, LANES = [70, 180, 290], LANE_Y = 566, GATE_Y = 540, TURRET_Y = 604;
export const STEP = 1 / 60;
export const BUL_V = 660;
export const BOSS_HP = 3; // hits per hull point

export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const DANGER = { hz: 1, en: 1, bn: 1, sk: 1, roll: 1, sw: 1, eb: 1, boss: 1 };
export function isDanger(e) { return DANGER[e.k] === 1 || (e.k === 'stomp' && e.live === 1); }
const KILLABLE = { hz: 1, en: 1, sk: 1, sw: 1 };
export function isTarget(e) { return KILLABLE[e.k] === 1 || e.k === 'boss'; }

export function emptyInput() { return { tx: null, ty: null, ax: 0, ay: 0, jump: false, lane: 0, taps: [] }; }
export function fireRate(r) { return r.ctl === 'turret' ? 4 + 1.5 * r.fire : 2.5 + 1.5 * r.fire; }

export function createGame(r, seed) {
  const R = rng((seed >>> 0) || 1);
  const g = { r, R, t: 0, state: 'play', why: '', score: 0, got: 0, hits: 0, kills: 0, ents: [], events: [], m: 1,
    acc: { hz: 0, co: 0, tg: 0, bomb: 0, row: 0, sk: 0, roll: 0, coin: 0, fire: 0.6, wave: 0.75, stomp: 0.2, boss: 0 }, sched: [], lane: 1, jbuf: 0, prevFree: 1, coinWait: 0, enWait: 0, endT: 0, aim: -Math.PI / 2 };
  const p = { x: 180, y: 0, vx: 0, vy: 0, r: 16, ground: true };
  g.p = p;
  if (r.ctl === 'drag') p.y = r.drop ? TOP + 46 : r.goal ? H - 60 : 470;
  else if (r.ctl === 'jump') p.y = GROUND - p.r;
  else if (r.ctl === 'lanes') { p.y = LANE_Y; p.x = LANES[1]; }
  else if (r.ctl === 'turret') { p.y = TURRET_Y; p.r = 22; }
  else { p.x = -999; p.y = -999; p.r = 0; }
  const h = 105 + 30 / r.grav;
  g.gv = 1500 * r.grav; g.jv = Math.sqrt(2 * g.gv * h); g.air = 2 * g.jv / g.gv;
  if (r.ctl === 'drag') {
    if (r.goal) g.goal = { x: 60 + R() * 240, y: r.drop ? H - 62 : TOP + 50, r: 30, open: Math.round(r.dur * 0.45 * 10) / 10 };
    if (r.walls) {
      const ys = r.goal ? [TOP + 200, TOP + 360] : [TOP + 150, TOP + 300];
      let last = -1;
      for (const y of ys) {
        const gw = 100 - (r.spd - 1) * 20;
        let gx = 24 + R() * (W - 48 - gw);
        if (last >= 0 && Math.abs(gx - last) < 60) gx = (gx + 150) % (W - 48 - gw) + 24;
        last = gx;
        g.ents.push({ k: 'bar', x: 0, y, w: gx, h: 16 });
        g.ents.push({ k: 'bar', x: gx + gw, y, w: W - gx - gw, h: 16 });
      }
    }
    for (let i = 0; i < r.en; i++) g.ents.push({ k: 'en', x: i % 2 ? W - 36 : 36, y: r.drop ? H - 90 - Math.floor(i / 2) * 70 : TOP + 40 + Math.floor(i / 2) * 70 + (r.goal ? 120 : 0), vx: 0, vy: 0, r: 15 });
    if (r.boss) g.ents.push({ k: 'boss', x: 180, y: TOP + 74, vx: 60 + 10 * r.spd, vy: 0, r: 40, hp: r.win === 'boss' ? r.n * BOSS_HP : 30, max: r.win === 'boss' ? r.n * BOSS_HP : 30, hitT: 0 });
  }
  if (r.ctl === 'turret' && r.boss) g.ents.push({ k: 'boss', x: 180, y: TOP + 74, vx: 60 + 10 * r.spd, vy: 0, r: 40, hp: r.win === 'boss' ? r.n * BOSS_HP : 30, max: r.win === 'boss' ? r.n * BOSS_HP : 30, hitT: 0 });
  if (r.ctl === 'drag' && r.hz) {
    const cnt = Math.round([0, 1.15, 1.9, 2.7][r.hz] * Math.sqrt(r.spd) * 2.2);
    for (let i = 0; i < cnt; i++) {
      if (r.drop) { const y = p.y + 170 + R() * (H - 20 - p.y - 170); g.ents.push({ k: 'hz', x: 18 + R() * (W - 36), y, vx: 0, vy: -(150 + R() * 90) * r.spd, r: 11 + R() * 8, rot: R() * 6, vr: R() * 4 - 2 }); }
      else { const y = TOP + 10 + R() * (p.y - 170 - TOP); g.ents.push({ k: 'hz', x: 18 + R() * (W - 36), y, vx: 0, vy: (150 + R() * 90) * r.spd, r: 11 + R() * 8, rot: R() * 6, vr: R() * 4 - 2 }); }
    }
  }
  if (r.ctl === 'lanes') {
    const gap = (r.hz ? [0, 1.0, 0.78, 0.62][r.hz] : 0.8) / Math.sqrt(r.spd);
    for (let y = p.y - 230; y > TOP - 24; y -= gap * 250 * r.spd) spawnRow(g, y);
  }
  if (r.ctl === 'drag' || r.ctl === 'lanes') {
    for (let i = 0; i < r.bnc; i++) {
      const a = Math.PI * (0.15 + 0.7 * R());
      const sp = 120 + 20 * r.bnc;
      g.ents.push({ k: 'bn', x: 50 + R() * 260, y: r.drop ? H - 200 + R() * 80 : TOP + 40 + R() * 120, vx: Math.cos(a) * sp * (R() < 0.5 ? -1 : 1), vy: Math.sin(a) * sp, r: 14 });
    }
  }
  return g;
}

function spawnRow(g, y) {
  const r = g.r, R = g.R, sp = 250 * (g.m || r.spd);
  const free = Math.max(0, Math.min(2, g.prevFree + Math.floor(R() * 3) - 1));
  g.prevFree = free;
  if (r.hz) {
    const two = r.hz >= 2 && R() < 0.25 + 0.15 * r.hz;
    const others = [0, 1, 2].filter((l) => l !== free);
    const block = two ? others : [others[Math.floor(R() * 2)]];
    for (const l of block) g.ents.push({ k: 'hz', x: LANES[l], y, vx: 0, vy: sp, r: 19, rot: R() * 6, vr: 0, lane: 1 });
  }
  const coinChance = r.win === 'collect' || r.win === 'score' ? 0.55 + 0.15 * r.co : 0.18 * r.co;
  if (R() < coinChance) g.ents.push({ k: 'co', x: LANES[free], y, vx: 0, vy: sp, r: 13, rot: 0 });
}
function spawnWave(g) {
  const r = g.r, R = g.R, m = g.m, tur = r.ctl === 'turret';
  const n = tur ? 2 + r.wave : 2 + r.wave;
  const span = W - 80, off = R() * 30 - 15;
  for (let i = 0; i < n; i++) {
    const x0 = 40 + (n === 1 ? span / 2 : span * i / (n - 1)) + off;
    const vy = (tur ? 62 + 12 * r.wave : 125 + 22 * r.wave) * m * (0.9 + R() * 0.2);
    g.ents.push({ k: 'sw', x0, x: x0, y: TOP - 18 - (i % 2) * 34 - R() * 14, vx: 0, vy, r: 14, ph: R() * 6.28, amp: 14 + R() * 10 });
  }
}
function ev(g, type, x, y, extra) { g.events.push({ type, x, y, extra }); }
function end(g, state, why) { if (g.state !== 'play') return; g.state = state; g.why = why; g.endT = g.t; ev(g, state, g.p.x, g.p.y); }
function hitBar(e, x, y, rad) {
  const cx = Math.max(e.x, Math.min(x, e.x + e.w)), cy = Math.max(e.y, Math.min(y, e.y + e.h));
  return (x - cx) * (x - cx) + (y - cy) * (y - cy) < rad * rad;
}
export { hitBar };

function freeSpot(g, avoidR) {
  const R = g.R, p = g.p;
  for (let i = 0; i < 20; i++) {
    const x = 40 + R() * (W - 80), y = TOP + 50 + R() * (H - TOP - 110);
    if (Math.hypot(x - p.x, y - p.y) < avoidR) continue;
    if (g.ents.some((e) => e.k === 'bar' && hitBar(e, x, y, 34))) continue;
    if (g.ents.some((e) => (e.k === 'co' || e.k === 'tg' || e.k === 'bomb') && Math.hypot(e.x - x, e.y - y) < 70)) continue;
    return { x, y };
  }
  return null;
}
export function swX(e, t) { return e.x0 + Math.sin(t * 2.6 + e.ph) * e.amp; }

export function step(g, inp, dt) {
  if (g.state !== 'play') return;
  dt = dt || STEP;
  const r = g.r, R = g.R, p = g.p;
  g.t += dt;
  const m = r.spd * (r.ramp ? 1 + 0.9 * Math.min(1, g.t / r.dur) : 1);
  g.m = m; const sm = Math.sqrt(m);
  // ---- player control ----
  if (r.ctl === 'drag') {
    let tx = inp.tx, ty = inp.ty; const kb = inp.ax || inp.ay;
    if (kb) { const l = Math.hypot(inp.ax, inp.ay) || 1; tx = p.x + inp.ax / l * 60; ty = p.y + inp.ay / l * 60; }
    if (r.ice) {
      if (tx != null) { p.vx += (tx - p.x) * 10 * dt; p.vy += (ty - p.y) * 10 * dt; }
      const f = Math.pow(0.3, dt); p.vx *= f; p.vy *= f;
      const sp = Math.hypot(p.vx, p.vy); if (sp > 480) { p.vx *= 480 / sp; p.vy *= 480 / sp; }
    } else if (tx != null) {
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), max = (kb ? 290 : 560) * dt;
      if (d > max) { p.vx = dx / d * max / dt; p.vy = dy / d * max / dt; } else { p.vx = dx / dt; p.vy = dy / dt; }
    } else { p.vx = 0; p.vy = 0; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    const minX = p.r, maxX = W - p.r, minY = TOP + p.r, maxY = H - p.r;
    if (p.x < minX) { p.x = minX; p.vx = Math.abs(p.vx) * 0.5; }
    if (p.x > maxX) { p.x = maxX; p.vx = -Math.abs(p.vx) * 0.5; }
    if (p.y < minY) { p.y = minY; p.vy = Math.abs(p.vy) * 0.5; }
    if (p.y > maxY) { p.y = maxY; p.vy = -Math.abs(p.vy) * 0.5; }
    if (r.walls) {
      const e = 8;
      if (p.x - p.r < e || p.x + p.r > W - e || p.y - p.r < TOP + e || p.y + p.r > H - e) return end(g, 'lose', 'You touched the wall!');
    }
  } else if (r.ctl === 'jump') {
    if (inp.jump) g.jbuf = 0.13;
    g.jbuf -= dt;
    if (g.jbuf > 0 && p.ground) { p.vy = -g.jv; p.ground = false; g.jbuf = 0; ev(g, 'jump', p.x, p.y + p.r); }
    if (!p.ground) {
      p.vy += g.gv * dt; p.y += p.vy * dt;
      if (p.y >= GROUND - p.r) { p.y = GROUND - p.r; p.vy = 0; p.ground = true; ev(g, 'land', p.x, GROUND); }
    }
  } else if (r.ctl === 'lanes') {
    if (inp.lane) { const nl = Math.max(0, Math.min(2, g.lane + Math.sign(inp.lane))); if (nl !== g.lane) { g.lane = nl; ev(g, 'swish', p.x, p.y); } }
    p.x += (LANES[g.lane] - p.x) * Math.min(1, dt * 20);
  } else if (r.ctl === 'turret') {
    let ax = inp.tx, ay = inp.ty;
    const tp = inp.taps && inp.taps.length ? inp.taps[inp.taps.length - 1] : null;
    if (tp) { ax = tp.x; ay = tp.y; }
    if (ax != null) g.aim = Math.atan2(ay - p.y, ax - p.x);
    else if (inp.ax) g.aim += inp.ax * 2.6 * dt;
    if (g.aim > 0) g.aim = g.aim > Math.PI / 2 ? -Math.PI + 0.12 : -0.12;
    g.aim = Math.max(-Math.PI + 0.12, Math.min(-0.12, g.aim));
  } else if (r.ctl === 'tap') {
    for (const tp of inp.taps || []) {
      let best = null, bd = 1e9;
      for (const e of g.ents) if (e.k === 'tg') { const d = Math.hypot(e.x - tp.x, e.y - tp.y); if (d < e.r + 14 && d < bd) { bd = d; best = e; } }
      if (best) { best.dead = true; g.hits++; g.score++; ev(g, 'pop', best.x, best.y); continue; }
      const bomb = g.ents.find((e) => e.k === 'bomb' && Math.hypot(e.x - tp.x, e.y - tp.y) < e.r + 2);
      if (bomb) { g.p.x = bomb.x; g.p.y = bomb.y; ev(g, 'boom', bomb.x, bomb.y); return end(g, 'lose', r.ally ? 'You hit an ally!' : 'You set off a warp charge!'); }
      ev(g, 'miss', tp.x, tp.y);
    }
  }
  // ---- weapons ----
  if (r.fire && (r.ctl === 'drag' || r.ctl === 'lanes' || r.ctl === 'turret')) {
    g.acc.fire += dt * fireRate(r);
    while (g.acc.fire >= 1) {
      g.acc.fire -= 1;
      if (r.ctl === 'turret') {
        const c = Math.cos(g.aim), s = Math.sin(g.aim);
        g.ents.push({ k: 'bul', x: p.x + c * 30, y: p.y + s * 30, vx: c * BUL_V, vy: s * BUL_V, r: 4 });
      } else {
        g.ents.push({ k: 'bul', x: p.x, y: p.y - p.r, vx: 0, vy: -BUL_V, r: 4 });
        if (r.fire >= 3) { g.ents.push({ k: 'bul', x: p.x - 10, y: p.y - p.r + 6, vx: -60, vy: -BUL_V, r: 4 }); g.ents.push({ k: 'bul', x: p.x + 10, y: p.y - p.r + 6, vx: 60, vy: -BUL_V, r: 4 }); }
      }
      ev(g, 'zap', p.x, p.y);
    }
  }
  // ---- spawning ----
  const started = g.t > 0.45;
  if (r.ctl === 'drag' && r.hz && started) {
    g.acc.hz += dt * [0, 1.15, 1.9, 2.7][r.hz] * sm;
    while (g.acc.hz >= 1) {
      g.acc.hz -= 1;
      if (r.drop) g.ents.push({ k: 'hz', x: 18 + R() * (W - 36), y: H + 20, vx: 0, vy: -(150 + R() * 90) * m, r: 11 + R() * 8, rot: R() * 6, vr: R() * 4 - 2 });
      else g.ents.push({ k: 'hz', x: 18 + R() * (W - 36), y: TOP - 20, vx: 0, vy: (150 + R() * 90) * m, r: 11 + R() * 8, rot: R() * 6, vr: R() * 4 - 2 });
    }
  }
  if ((r.ctl === 'drag' || r.ctl === 'turret') && r.wave && g.t > 0.3) {
    g.acc.wave += dt * sm / [0, 2.6, 2.0, 1.6][r.wave];
    if (g.acc.wave >= 1) { g.acc.wave -= 1; spawnWave(g); }
  }
  if (r.ctl === 'drag' && r.stomp && started) {
    g.acc.stomp += dt * [0, 0.9, 1.3, 1.75][r.stomp] * sm;
    if (g.acc.stomp >= 1) {
      g.acc.stomp -= 1;
      const aimP = R() < 0.55;
      const x = aimP ? p.x + (R() - 0.5) * 40 : 40 + R() * (W - 80), y = aimP ? p.y + (R() - 0.5) * 40 : TOP + 50 + R() * (H - TOP - 100);
      g.ents.push({ k: 'stomp', x: Math.max(30, Math.min(W - 30, x)), y: Math.max(TOP + 30, Math.min(H - 30, y)), R: 44 + 6 * r.stomp, r: 0, age: 0, warn: Math.max(0.85, 1.15 / sm), live: 0 });
    }
  }
  if (r.ctl === 'drag' && r.en && r.fire) {
    const have = g.ents.filter((e) => e.k === 'en').length;
    g.enWait -= dt;
    if (have < r.en && g.enWait <= 0) { g.ents.push({ k: 'en', x: 30 + R() * (W - 60), y: TOP + 10, vx: 0, vy: 60, r: 15 }); g.enWait = 0.7; }
  }
  if (r.ctl === 'lanes' && started) {
    const gap = (r.hz ? [0, 1.0, 0.78, 0.62][r.hz] : 0.8) / sm;
    g.acc.row += dt;
    if (g.acc.row >= gap) { g.acc.row = 0; spawnRow(g, TOP - 24); }
    if (r.en) {
      g.acc.sk += dt * (0.25 + 0.2 * r.en) * sm;
      if (g.acc.sk >= 1) { g.acc.sk = 0; g.ents.push({ k: 'sk', x: LANES[Math.floor(R() * 3)], y: TOP - 20, vx: 0, vy: 150 * m, r: 15 }); }
    }
  }
  if (r.ctl === 'jump' && started) {
    if (r.hz) g.acc.roll += dt * [0, 0.75, 1.05, 1.4][r.hz] * sm;
    const wantCoin = r.win === 'collect' || r.win === 'score' ? 0.6 + 0.2 * r.co : 0.25 * r.co;
    g.acc.coin += dt * wantCoin * sm;
    for (const kind of ['roll', 'coin']) {
      if (g.acc[kind] < 1) continue;
      const side = R() < 0.5 ? -1 : 1, v = (165 + R() * 55) * m, sx = side < 0 ? -24 : W + 24;
      const arr = g.t + (Math.abs(sx - p.x)) / v;
      const gap = g.air + 0.22;
      g.sched = g.sched.filter((a) => a > g.t - 1);
      if (g.sched.every((a) => Math.abs(a - arr) > gap)) {
        g.acc[kind] -= 1; g.sched.push(arr);
        if (kind === 'roll') g.ents.push({ k: 'roll', x: sx, y: GROUND - 15, vx: -side * v, vy: 0, r: 15, rot: 0 });
        else g.ents.push({ k: 'co', x: sx, y: GROUND - 16 - 92, vx: -side * v, vy: 0, r: 13, rot: 0 });
      } else g.acc[kind] = 0.85;
    }
  }
  if (r.ctl === 'drag' && r.co) {
    const persist = r.win === 'collect' || r.win === 'score';
    const want = persist ? Math.max(1, Math.min(3, r.co)) : r.co;
    const have = g.ents.filter((e) => e.k === 'co').length;
    g.coinWait -= dt;
    if (have < want && g.coinWait <= 0) {
      const s = freeSpot(g, 90);
      if (s) g.ents.push({ k: 'co', x: s.x, y: s.y, vx: 0, vy: 0, r: 13, rot: 0, life: persist ? 1e9 : 3.5, age: 0 });
      g.coinWait = persist ? 0.25 : 0.9;
    }
  }
  if (g.goal && !g.goal.opened && g.t >= g.goal.open) { g.goal.opened = true; ev(g, 'open', g.goal.x, g.goal.y); }
  if (r.ctl === 'tap' && g.t > 0.3) {
    g.acc.tg += dt * (1.25 + 0.45 * r.tg) * sm;
    if (g.acc.tg >= 1) {
      const s = freeSpot(g, 0);
      if (s) {
        g.acc.tg -= 1;
        const e = { k: 'tg', x: s.x, y: s.y, vx: 0, vy: 0, r0: 36 - 3 * r.tg, r: 36 - 3 * r.tg, life: (1.95 - 0.25 * r.tg) / sm, age: 0 };
        if (r.bnc) { const a = R() * Math.PI * 2, sp = (40 + 35 * r.bnc); e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; }
        g.ents.push(e);
      }
    }
    if (r.hz) {
      g.acc.bomb += dt * [0, 0.55, 0.85, 1.15][r.hz] * sm;
      if (g.acc.bomb >= 1) { const s = freeSpot(g, 0); if (s) { g.acc.bomb -= 1; g.ents.push({ k: 'bomb', x: s.x, y: s.y, vx: 0, vy: 0, r: 24, life: 2.3, age: 0 }); } }
    }
  }
  // ---- move entities ----
  for (const e of g.ents) {
    if (e.k === 'hz' || e.k === 'roll' || e.k === 'co' || e.k === 'eb') {
      e.x += e.vx * dt; e.y += e.vy * dt;
      if (e.vr) e.rot += e.vr * dt;
      if (e.k === 'roll') e.rot += e.vx * dt / e.r;
      if (e.k === 'co') { e.rot += dt * 4; if (e.life) { e.age += dt; if (e.age > e.life) e.dead = true; } }
      if (e.y > H + 40 || e.y < -60 || e.x < -60 || e.x > W + 60) e.dead = true;
    } else if (e.k === 'bul') {
      e.x += e.vx * dt; e.y += e.vy * dt;
      if (e.y < TOP - 30 || e.x < -20 || e.x > W + 20 || e.y > H + 20) e.dead = true;
    } else if (e.k === 'sw') {
      e.y += e.vy * dt; const nx = swX(e, g.t); e.vx = (nx - e.x) / dt; e.x = nx;
      if (r.ctl === 'turret') { if (e.y + e.r >= GATE_Y) { ev(g, 'hit', e.x, GATE_Y); g.killer = e; return end(g, 'lose', 'The swarm breached the gate!'); } }
      else if (e.y > H + 40) e.dead = true;
    } else if (e.k === 'stomp') {
      e.age += dt;
      if (!e.live && e.age >= e.warn) { e.live = 1; ev(g, 'blast', e.x, e.y, e.R); }
      if (e.age >= e.warn + 0.25) e.dead = true;
    } else if (e.k === 'boss') {
      e.x += e.vx * m * dt; if (e.x < 80) { e.x = 80; e.vx = Math.abs(e.vx); } if (e.x > W - 80) { e.x = W - 80; e.vx = -Math.abs(e.vx); }
      e.y = TOP + 74 + Math.sin(g.t * 1.7) * 8;
      if (e.hitT > 0) e.hitT -= dt;
      if (r.hz && g.t > 0.8) {
        g.acc.boss += dt * [0, 0.9, 1.35, 1.9][r.hz] * sm;
        if (g.acc.boss >= 1) {
          g.acc.boss -= 1;
          const dx = p.x - e.x, dy = p.y - (e.y + 30), d = Math.hypot(dx, dy) || 1, v = 210 * m;
          g.ents.push({ k: 'eb', x: e.x, y: e.y + 30, vx: dx / d * v, vy: dy / d * v, r: 8, rot: 0 });
          ev(g, 'bfire', e.x, e.y + 30);
        }
      }
    } else if (e.k === 'en') {
      if (g.t > 0.7) {
        const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, sp = (52 + 26 * r.en) * m;
        const k = Math.min(1, dt * 2.5);
        e.vx += (dx / d * sp - e.vx) * k; e.vy += (dy / d * sp - e.vy) * k;
        for (const o of g.ents) if (o !== e && o.k === 'en') { const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy); if (od < 34 && od > 0) { e.vx += ox / od * 60 * dt * 10; e.vy += oy / od * 60 * dt * 10; } }
        e.x += e.vx * dt; e.y += e.vy * dt;
      }
    } else if (e.k === 'sk') {
      e.y += e.vy * dt;
      const dx = p.x - e.x, mx = 70 * m * dt;
      if (e.y < p.y - 60) e.x += Math.max(-mx, Math.min(mx, dx));
      if (e.y > H + 40) e.dead = true;
    } else if (e.k === 'bn' || (e.k === 'tg' && (e.vx || e.vy))) {
      const mm = e.k === 'bn' ? m : sm;
      e.x += e.vx * mm * dt; e.y += e.vy * mm * dt;
      if (e.x < e.r) { e.x = e.r; e.vx = Math.abs(e.vx); if (e.k === 'bn') ev(g, 'bounce', e.x, e.y); }
      if (e.x > W - e.r) { e.x = W - e.r; e.vx = -Math.abs(e.vx); if (e.k === 'bn') ev(g, 'bounce', e.x, e.y); }
      if (e.y < TOP + e.r) { e.y = TOP + e.r; e.vy = Math.abs(e.vy); }
      if (e.y > H - e.r) { e.y = H - e.r; e.vy = -Math.abs(e.vy); }
    }
    if (e.k === 'tg') { e.age += dt; e.r = e.r0 * Math.max(0.25, 1 - 0.6 * e.age / e.life); if (e.age > e.life) { e.dead = true; ev(g, 'fade', e.x, e.y); } }
    if (e.k === 'bomb') { e.age += dt; if (e.age > e.life) e.dead = true; }
  }
  // ---- bullets ----
  for (const b of g.ents) {
    if (b.k !== 'bul' || b.dead) continue;
    for (const e of g.ents) {
      if (e.dead || !isTarget(e) || (e.k === 'hz' && e.lane)) continue;
      const rr = e.k === 'boss' ? e.r + 18 : e.r + b.r + 2;
      if (Math.abs(e.x - b.x) < rr && Math.abs(e.y - b.y) < (e.k === 'boss' ? e.r - 8 : rr) && (e.k === 'boss' || Math.hypot(e.x - b.x, e.y - b.y) < rr)) {
        b.dead = true;
        if (e.k === 'boss') {
          e.hp--; e.hitT = 0.08; ev(g, 'bhit', b.x, b.y);
          if (e.hp <= 0) { e.dead = true; ev(g, 'bossdown', e.x, e.y); if (r.win === 'boss') { end(g, 'win', 'Target destroyed!'); } }
        } else { e.dead = true; g.kills++; ev(g, 'kill', e.x, e.y); }
        break;
      }
    }
  }
  if (g.state !== 'play') return;
  // ---- collisions ----
  if (r.ctl !== 'tap' && r.ctl !== 'turret') {
    for (const e of g.ents) {
      if (e.dead) continue;
      if (e.k === 'stomp') {
        if (e.live && Math.hypot(e.x - p.x, e.y - p.y) < e.R + p.r * 0.4) { ev(g, 'hit', p.x, p.y); g.killer = e; return end(g, 'lose', 'Caught in the blast!'); }
      } else if (isDanger(e)) {
        if (Math.hypot(e.x - p.x, e.y - p.y) < (e.r + p.r) * 0.78) { ev(g, 'hit', p.x, p.y); g.killer = e; return end(g, 'lose', 'Ouch! Hit by ' + e.k); }
      } else if (e.k === 'bar') {
        if (hitBar(e, p.x, p.y, p.r * 0.85)) { ev(g, 'hit', p.x, p.y); return end(g, 'lose', 'You hit a wall!'); }
      } else if (e.k === 'co') {
        if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + p.r) { e.dead = true; g.got++; ev(g, 'coin', e.x, e.y); }
      }
    }
    if (g.goal && g.t >= g.goal.open && Math.hypot(g.goal.x - p.x, g.goal.y - p.y) < g.goal.r + p.r * 0.4) { ev(g, 'goal', g.goal.x, g.goal.y); return end(g, 'win', 'Made it!'); }
  }
  if (g.ents.some((e) => e.dead)) g.ents = g.ents.filter((e) => !e.dead);
  // ---- win / lose ----
  if (r.win === 'score') g.score = g.got * 2 + Math.floor(g.t);
  else if (r.win === 'collect') g.score = g.got;
  else if (r.win === 'kills') g.score = g.kills;
  if (r.win === 'survive') { if (g.t >= r.dur) end(g, 'win', 'Survived!'); }
  else if (r.win === 'collect' && g.got >= r.n) end(g, 'win', 'Got them all!');
  else if (r.win === 'score' && g.score >= r.n) end(g, 'win', 'High score!');
  else if (r.win === 'taps' && g.hits >= r.n) end(g, 'win', 'Sharp shooter!');
  else if (r.win === 'kills' && g.kills >= r.n) end(g, 'win', 'Sector cleared!');
  if (g.state === 'play' && r.win !== 'survive' && g.t >= r.dur) end(g, 'lose', 'Time\'s up!');
}

// Linear prediction used by the bot.
export function predict(g, e, tau) {
  if (e.k === 'en') { return { x: e.x + e.vx * tau, y: e.y + e.vy * tau }; }
  if (e.k === 'sw') return { x: swX(e, g.t + tau), y: e.y + e.vy * tau };
  if (e.k === 'boss') { let x = e.x + e.vx * g.m * tau; if (x < 80) x = 160 - x; if (x > W - 80) x = 2 * (W - 80) - x; return { x, y: e.y }; }
  if (e.k === 'bn') {
    let x = e.x + e.vx * g.m * tau, y = e.y + e.vy * g.m * tau;
    if (x < e.r) x = 2 * e.r - x; if (x > W - e.r) x = 2 * (W - e.r) - x;
    if (y < TOP + e.r) y = 2 * (TOP + e.r) - y; if (y > H - e.r) y = 2 * (H - e.r) - y;
    return { x, y };
  }
  return { x: e.x + (e.vx || 0) * tau, y: e.y + (e.vy || 0) * tau };
}
