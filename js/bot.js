// A simple autopilot. Used for the editor's live preview, the "is it beatable?" check in Quick Make,
// and the automated tests. It sees the same state a player sees.
import { W, H, TOP, LANES, isDanger, isTarget, predict, hitBar, emptyInput, createGame, step, STEP, BUL_V, fireRate } from './engine.js';

export function botInput(g, mode) {
  const inp = emptyInput();
  if (g.state !== 'play') return inp;
  const r = g.r;
  if (mode === 'lose') return loseInput(g, inp);
  if (r.ctl === 'drag') return dragBot(g, inp);
  if (r.ctl === 'jump') return jumpBot(g, inp);
  if (r.ctl === 'lanes') return laneBot(g, inp);
  if (r.ctl === 'turret') return turretBot(g, inp);
  return tapBot(g, inp);
}

function shootTarget(g) {
  const p = g.p, r = g.r;
  const boss = g.ents.find((e) => e.k === 'boss');
  if (r.win === 'boss' && boss) { const tau = Math.max(0.05, (p.y - boss.y) / BUL_V); return { x: predict(g, boss, tau).x, y: H - 130, w: 0.9 }; }
  let best = null, bs = 1e9;
  for (const e of g.ents) {
    if (!isTarget(e) || e.k === 'boss' || e.y > p.y - 40 || e.y < TOP - 10) continue;
    const tau = (p.y - e.y) / (BUL_V + Math.max(0, e.vy || 0));
    const q = predict(g, e, tau);
    const sc = Math.abs(q.x - p.x) + (p.y - e.y) * 0.25;
    if (sc < bs) { bs = sc; best = q; }
  }
  if (best) return { x: Math.max(20, Math.min(W - 20, best.x)), y: H - 120, w: 0.9 };
  return { x: boss ? boss.x : 180, y: H - 130, w: 0.2 };
}

function dragTarget(g) {
  const p = g.p, r = g.r;
  if (r.win === 'kills' || r.win === 'boss') return shootTarget(g);
  if (g.goal && g.t < g.goal.open - 0.7) return { x: 180, y: r.drop ? TOP + 150 : H - 140, w: 0.15 };
  if (g.goal) {
    const bars = g.ents.filter((e) => e.k === 'bar' && e.y < p.y - p.r).sort((a, b) => b.y - a.y);
    if (bars.length) {
      const y = bars[0].y; const row = bars.filter((b) => b.y === y).sort((a, b) => a.x - b.x);
      const gx = row[0].x + row[0].w, gw = row[1].x - gx;
      const cx = gx + gw / 2;
      if (Math.abs(p.x - cx) > gw / 2 - p.r - 6 && p.y - y < 110) return { x: cx, y: p.y, w: 1.6 };
      return { x: cx, y: y - 30, w: 1.2 };
    }
    return { x: g.goal.x, y: g.goal.y, w: 1.2 };
  }
  const coins = g.ents.filter((e) => e.k === 'co');
  if (coins.length) {
    let best = null, bd = 1e9;
    for (const c of coins) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
    return { x: best.x, y: best.y, w: r.win === 'survive' ? 0.25 : 0.8 };
  }
  return { x: 180, y: H - 150, w: 0.15 };
}

function dragBot(g, inp) {
  const p = g.p, r = g.r;
  const tgt = dragTarget(g);
  const dangers = g.ents.filter((e) => isDanger(e) && e.k !== 'stomp');
  const stomps = g.ents.filter((e) => e.k === 'stomp');
  const bars = g.ents.filter((e) => e.k === 'bar');
  const cands = [[0, 0]];
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; for (const s of [24, 60, 110]) cands.push([Math.cos(a) * s, Math.sin(a) * s]); }
  let best = null, bc = 1e18;
  const lag = r.ice ? 0.35 : 0.08;
  for (const c of cands) {
    const qx = Math.max(p.r, Math.min(W - p.r, p.x + c[0])), qy = Math.max(TOP + p.r, Math.min(H - p.r, p.y + c[1]));
    let cost = 0;
    for (const tau of [0.06, 0.16, 0.3, 0.5]) {
      const f = Math.min(1, tau / lag);
      const px = p.x + (qx - p.x) * f + (r.ice ? p.vx * tau * 0.5 : 0), py = p.y + (qy - p.y) * f + (r.ice ? p.vy * tau * 0.5 : 0);
      for (const e of dangers) {
        const ep = predict(g, e, tau);
        const d = Math.hypot(ep.x - px, ep.y - py) - (e.r + p.r) * 0.8;
        if (d < 0) cost += 5000 / (1 + tau * 4);
        else if (d < 45) cost += (45 - d) * (45 - d) * 0.4 / (1 + tau * 3);
      }
      for (const s of stomps) {
        const at = s.age + tau;
        if (at > s.warn + 0.3) continue;
        const d = Math.hypot(s.x - px, s.y - py) - s.R - p.r * 0.4;
        if (d < 0) cost += (at >= s.warn - 0.12 ? 6000 : 600) / (1 + tau * 2);
        else if (d < 22) cost += (22 - d) * 8;
      }
      for (const b of bars) if (hitBar(b, px, py, p.r + 4)) cost += 4000; else if (hitBar(b, px, py, p.r + 16)) cost += 300;
    }
    for (const b of bars) for (let s = 0.25; s < 1; s += 0.25) if (hitBar(b, p.x + (qx - p.x) * s, p.y + (qy - p.y) * s, p.r + 2)) cost += 3000;
    if (r.walls) { const m = Math.min(qx - p.r, W - qx - p.r, qy - p.r - TOP, H - qy - p.r); if (m < 16) cost += 6000; else if (m < 40) cost += (40 - m) * 20; }
    cost += Math.hypot(qx - tgt.x, qy - tgt.y) * tgt.w;
    if (cost < bc) { bc = cost; best = [qx, qy]; }
  }
  inp.tx = best[0]; inp.ty = best[1];
  return inp;
}

function jumpBot(g, inp) {
  const p = g.p;
  if (!p.ground) return inp;
  let need = false, wantCoin = false;
  for (const e of g.ents) {
    const toward = (e.x < p.x && e.vx > 0) || (e.x > p.x && e.vx < 0);
    if (!toward) continue;
    const tmid = Math.abs(e.x - p.x) / Math.abs(e.vx);
    if (e.k === 'roll' && tmid <= g.air * 0.5) need = true;
    if (e.k === 'co') { const tr = 0.18 * (g.air / 0.8); if (tmid <= tr + 0.02 && tmid > tr - 0.06) wantCoin = true; }
  }
  if (need) inp.jump = true;
  else if (wantCoin) {
    const clash = g.ents.some((e) => e.k === 'roll' && Math.abs(e.x - p.x) / Math.abs(e.vx) < g.air + 0.15 && ((e.x < p.x && e.vx > 0) || (e.x > p.x && e.vx < 0)));
    if (!clash) inp.jump = true;
  }
  return inp;
}

function laneDanger(g, L) {
  const p = g.p; let c = 0;
  for (const e of g.ents) {
    if (!isDanger(e)) continue;
    const ex = e.k === 'bn' ? predict(g, e, 0.3).x : e.x;
    if (Math.abs(ex - LANES[L]) > 34 + (e.k === 'sk' ? 30 : 0)) continue;
    if (e.y > p.y + e.r + p.r) continue;
    const vy = Math.max(30, e.vy || 0);
    const tt = (p.y - e.y - (e.r + p.r)) / vy;
    if (tt < 1.0) c += 100 / (Math.max(tt, 0) + 0.05);
  }
  return c;
}
function laneBot(g, inp) {
  const p = g.p; let best = g.lane, bc = 1e18;
  for (let L = 0; L < 3; L++) {
    let c = laneDanger(g, L);
    const lo = Math.min(L, g.lane), hi = Math.max(L, g.lane);
    for (let k = lo; k <= hi; k++) if (k !== L) c += laneDanger(g, k) * 0.6;
    for (const e of g.ents) if (e.k === 'co' && Math.abs(e.x - LANES[L]) < 10 && e.y < p.y) c -= 40 / (1 + (p.y - e.y) / 200);
    c += Math.abs(L - g.lane) * 3 + Math.abs(L - 1) * 1;
    if (c < bc) { bc = c; best = L; }
  }
  inp.lane = Math.sign(best - g.lane);
  return inp;
}

// Aim at the enemy closest to the wall, leading it; spread shots across targets instead of overkilling one.
function turretBot(g, inp) {
  const p = g.p, r = g.r;
  const shotSoon = g.acc.fire + STEP * fireRate(r) >= 1;
  const cand = g.ents.filter((e) => e.k === 'sw' || e.k === 'boss');
  if (!cand.length) { inp.tx = 180; inp.ty = TOP + 100; return inp; }
  cand.sort((a, b) => (b.k === 'sw') - (a.k === 'sw') || b.y - a.y);
  let tgt = null;
  for (const e of cand) {
    if (e.k === 'sw' && e.claim && e.claim.n >= 1 && e.claim.until > g.t) continue;
    if (e.y < TOP - 5) continue;
    tgt = e; break;
  }
  tgt = tgt || cand[0];
  let q = { x: tgt.x, y: tgt.y };
  for (let i = 0; i < 3; i++) { const tau = Math.hypot(q.x - p.x, q.y - p.y) / BUL_V; q = predict(g, tgt, tau); }
  inp.tx = q.x; inp.ty = q.y;
  if (shotSoon && tgt.k === 'sw') tgt.claim = { n: 1, until: g.t + Math.hypot(q.x - p.x, q.y - p.y) / BUL_V + 0.06 };
  return inp;
}

function tapBot(g, inp) {
  g.botT = g.botT || 0;
  if (g.t - g.botT < 0.2) return inp;
  const bombs = g.ents.filter((e) => e.k === 'bomb');
  const ts = g.ents.filter((e) => e.k === 'tg' && e.age > 0.12 && !bombs.some((b) => Math.hypot(b.x - e.x, b.y - e.y) < b.r + 18));
  if (!ts.length) return inp;
  ts.sort((a, b) => (a.life - a.age) - (b.life - b.age));
  const e = ts[0];
  inp.taps.push(predict(g, e, 0.05));
  g.botT = g.t;
  return inp;
}

function loseInput(g, inp) {
  const p = g.p, r = g.r;
  if (r.ctl === 'turret') { inp.tx = 0; inp.ty = p.y - 4; return inp; }
  if (r.ctl === 'drag') {
    const d = g.ents.filter((e) => isDanger(e) || e.k === 'bar' || e.k === 'stomp');
    if (d.length) {
      let best = d[0], bd = 1e9;
      for (const e of d) { const ex = e.k === 'bar' ? e.x + e.w / 2 : e.x, ey = e.k === 'bar' ? e.y + 8 : e.y; const dd = Math.hypot(ex - p.x, ey - p.y); if (dd < bd) { bd = dd; best = e; } }
      inp.tx = best.k === 'bar' ? best.x + best.w / 2 : best.x; inp.ty = best.k === 'bar' ? best.y + 8 : best.y;
    } else if (r.walls) { inp.tx = 0; inp.ty = p.y; }
    else if (r.win === 'kills' || r.win === 'boss') { inp.tx = 10; inp.ty = H - 20; }
    return inp;
  }
  if (r.ctl === 'lanes') {
    let best = g.lane, bt = 1e9;
    for (const e of g.ents) if (isDanger(e) && e.y < p.y) { const tt = (p.y - e.y) / Math.max(30, e.vy || 30); if (tt < bt) { bt = tt; best = LANES.indexOf(e.x) >= 0 ? LANES.indexOf(e.x) : g.lane; } }
    inp.lane = Math.sign(best - g.lane);
    return inp;
  }
  if (r.ctl === 'tap') {
    const b = g.ents.find((e) => e.k === 'bomb');
    if (b) inp.taps.push({ x: b.x, y: b.y });
    return inp;
  }
  return inp; // jump: never jump
}

// Headless run of one round. Returns {state, t, why}.
export function simulate(recipe, seed, mode, maxT) {
  const g = createGame(recipe, seed);
  const lim = (maxT || recipe.dur + 1) / STEP;
  for (let i = 0; i < lim && g.state === 'play'; i++) { step(g, botInput(g, mode), STEP); g.events.length = 0; }
  return { state: g.state, t: g.t, why: g.why };
}
// How often the autopilot wins out of n seeded tries.
export function winRate(recipe, n, seed0) {
  let w = 0; for (let i = 0; i < n; i++) if (simulate(recipe, (seed0 || 1) + i * 7919).state === 'win') w++;
  return w / n;
}
