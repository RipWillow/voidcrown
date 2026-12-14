import { STEP, createGame, step } from './engine.js';
import { normalize, encode, decode, describe, gameId } from './recipe.js';
import { THEMES, THEME_IDS, HEROES, heroById } from './themes.js';
import { STARTERS } from './starters.js';
import { draw, makeFx, handleEvents, viewFor, setHero } from './render.js';
import { sfx, unlock, isMuted, setMuted } from './audio.js';
import { botInput } from './bot.js';
import { generateGame } from './maker.js';
import { ads, initAds } from './ads.js';
import { store } from './storage.js';

const $ = (s) => document.querySelector(s);
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
const uid = () => Math.random().toString(36).slice(2, 10);
const baseUrl = () => location.href.split('#')[0];
const shareUrl = (r) => baseUrl() + '#g=' + encode(r);

// ---------- daily theme ----------
const DAILY = [
  { th: 'swarm', name: 'Swarm Tide Incoming', prompt: 'hive swarm waves, hold the gate with a turret' },
  { th: 'choir', name: 'Warp Storm', prompt: 'warp rift escape, wraiths chase you' },
  { th: 'raiders', name: 'Raider Rampage', prompt: 'raiders buggy chase on the convoy road' },
  { th: 'vanguard', name: 'Boarding Action', prompt: 'knights boarding action, clear the corridor with lasers' },
  { th: 'dominion', name: 'Flagship Hunt', prompt: 'missiles vs the renegade flagship boss' },
  { th: 'void', name: 'Ace Day', prompt: 'ace dogfight with lasers in the void' },
  { th: 'ash', name: 'Big Guns', prompt: 'artillery barrage in the trenches, survive' },
  { th: 'forge', name: 'Meltdown', prompt: 'reactor meltdown, reach the blast door' }
];
function daily() { const d = new Date(); return DAILY[Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) % DAILY.length]; }

// ---------- runner: steps + draws one game on one canvas ----------
class Runner {
  constructor(canvas, recipe, opts) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.opts = opts || {}; this.input = { tx: null, ty: null, ax: 0, ay: 0, jump: false, lane: 0, taps: [] };
    this.setRecipe(recipe);
  }
  setRecipe(r) { this.recipe = normalize(r); this.th = THEMES[this.recipe.th]; this.reset(); }
  reset() { this.g = createGame(this.recipe, (Math.random() * 4294967295) >>> 0); this.fx = makeFx(); this.acc = 0; this.endWait = 0; this.ended = false; this.input.tx = null; this.input.jump = false; this.input.lane = 0; this.input.taps = []; }
  resize() {
    const r = this.canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), hh = Math.max(1, Math.round(r.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== hh) { this.canvas.width = w; this.canvas.height = hh; }
    this.cw = r.width; this.ch = r.height; this.dpr = dpr; this.rect = r;
  }
  takeInput() { const i = this.input, o = { tx: i.tx, ty: i.ty, ax: i.ax, ay: i.ay, jump: i.jump, lane: i.lane, taps: i.taps }; i.jump = false; i.lane = 0; i.taps = []; return o; }
  tick(dt) {
    this.resize();
    if (!this.cw || !this.ch) return;
    if (!this.paused) {
      const sp = window.__SK_SPEED || 1;
      this.acc += Math.min(dt, 0.1) * sp; let n = 0;
      while (this.acc >= STEP && n < 6 * sp) {
        step(this.g, this.opts.bot ? botInput(this.g, this.opts.botMode) : this.takeInput(), STEP);
        handleEvents(this.fx, this.g, this.th, this.opts.sound ? sfx : null);
        this.acc -= STEP; n++;
      }
    }
    draw(this.ctx, this.cw, this.ch, this.dpr, this.g, this.fx, this.th, this.paused ? 0 : dt, { noHud: this.opts.noHud, padLeft: this.opts.sound });
    if (this.g.state !== 'play') {
      this.endWait += dt;
      if (!this.ended) { this.ended = true; this.opts.onEnd && this.opts.onEnd(this.g); }
      if (this.opts.bot && this.endWait > 1.3) this.reset();
    }
  }
  toLogical(cx, cy) { const v = viewFor(this.cw, this.ch); return { x: (cx - this.rect.left - v.ox) / v.s, y: (cy - this.rect.top - v.oy) / v.s }; }
  snapshot(simT) { this.resize(); for (let t = 0; t < simT && this.g.state === 'play'; t += STEP) { step(this.g, botInput(this.g), STEP); this.g.events.length = 0; } draw(this.ctx, this.cw, this.ch, this.dpr, this.g, this.fx, this.th, 0, { noHud: true }); }
}

// ---------- app state ----------
const app = { tab: 'feed', play: null, playCtx: null, preview: null, attract: null, draft: null, makeSalt: {} };
const toastEl = $('#toast'); let toastT = 0;
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2200); }
function refreshSparks() { $('#sparksN').textContent = store.sparks(); }
function muteIcon() { $('#muteBtn').innerHTML = isMuted() ? '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16 9l5 6M21 9l-5 6" stroke="#e0453a" stroke-width="2.4"/></svg>' : '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16 8a5 5 0 010 8M18.5 5.5a8.5 8.5 0 010 13" stroke="#d4a72c" stroke-width="2.2" fill="none"/></svg>'; }
$('#muteBtn').addEventListener('click', () => { setMuted(!isMuted()); muteIcon(); unlock(); sfx.click(); });
$('#sparksBtn').addEventListener('click', sparksModal);
$('#moreSparks').addEventListener('click', sparksModal);

function showTab(t) {
  app.tab = t;
  for (const [k, id] of [['feed', '#feedScreen'], ['make', '#makeScreen'], ['edit', '#editScreen'], ['mine', '#mineScreen']]) $(id).classList.toggle('hidden', k !== t);
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t || (t === 'edit' && b.dataset.tab === 'make')));
  if (t === 'mine') renderMine();
  if (t === 'feed') renderFeedIfStale();
  if (t !== 'edit') app.preview = null;
}
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => { unlock(); sfx.click(); showTab(b.dataset.tab); }));

// ---------- modal ----------
function openModal(...kids) { const s = $('#sheet'); s.innerHTML = ''; s.append(...kids); $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); }
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });

function sparksModal() {
  openModal(
    h('h2', { text: 'Sparks' }),
    h('p', { text: 'Sparks power mission making. Quick Make uses 1 spark, and you get 10 free sparks every day. You have ' + store.sparks() + '.' }),
    h('p', { text: 'Soon: watch a short ad here for +5 sparks, or go Pro for unlimited making.' }),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', text: 'Get +5 sparks (ad placeholder)', onclick: async () => {
      const res = await ads.rewarded();
      if (res.granted || res.placeholder) { store.addSparks(5); refreshSparks(); toast(res.placeholder ? '+5 sparks (demo, no ad shown)' : '+5 sparks!'); }
      else toast('Ad not available right now');
      closeModal();
    } })),
    h('div', { class: 'row' }, h('button', { class: 'btn', text: 'Close', onclick: closeModal }))
  );
}

function shareModal(r) {
  const url = shareUrl(r);
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast('Link copied!'); } catch (e) { toast('Long-press the link to copy'); } };
  openModal(
    h('h2', { text: 'Share "' + r.t + '"' }),
    h('p', { text: 'Anyone who opens this link drops straight into your mission. No app, no account.' }),
    h('div', { class: 'linkbox', text: url }),
    h('div', { class: 'row' },
      navigator.share ? h('button', { class: 'btn primary', text: 'Share', onclick: () => navigator.share({ title: r.t + ' - Void Crown', text: 'Can you beat my Void Crown mission "' + r.t + '"?', url }).catch(() => {}) }) : null,
      h('button', { class: navigator.share ? 'btn' : 'btn primary', text: 'Copy link', onclick: copy })),
    h('div', { class: 'row' }, h('button', { class: 'btn', text: 'Done', onclick: closeModal }))
  );
}

// ---------- feed ----------
let feedStamp = '';
function feedItems() {
  const d = daily();
  const mine = store.mine().filter((m) => m.pub).map((m) => ({ recipe: normalize(m.recipe), mine: m.id }));
  const st = STARTERS.map((s) => ({ recipe: normalize(s) }));
  st.sort((a, b) => (b.recipe.th === d.th) - (a.recipe.th === d.th));
  return mine.concat(st);
}
function renderFeedIfStale() { const s = JSON.stringify(store.mine().filter((m) => m.pub).map((m) => m.id)); if (s !== feedStamp) { feedStamp = s; renderFeed(); } }
let io = null;
function renderFeed() {
  const d = daily();
  const dl = $('#daily'); dl.innerHTML = '';
  dl.append(h('div', {}, h('span', { text: "Today's operation" }), h('b', { text: d.name })), h('button', { text: 'Make one', onclick: () => { $('#prompt').value = d.prompt; showTab('make'); } }));
  const feed = $('#feed'); feed.innerHTML = '';
  app.feed = feedItems();
  if (io) io.disconnect();
  io = new IntersectionObserver((ents) => {
    for (const e of ents) {
      const c = e.target, i = +c.dataset.i;
      if (e.isIntersecting && !c.dataset.drawn) { c.dataset.drawn = 1; const rn = new Runner(c.querySelector('canvas'), app.feed[i].recipe, { bot: true, noHud: true }); rn.snapshot(2.2); c.runner = rn; }
      if (e.isIntersecting && e.intersectionRatio > 0.6) { app.attract = c.runner; app.attractCard = c; }
    }
  }, { root: feed, threshold: [0, 0.6] });
  app.feed.forEach((it, i) => {
    const r = it.recipe, th = THEMES[r.th], ds = describe(r);
    const st = store.stats()[gameId(r)];
    const meta = 'by ' + (r.by || 'anonymous') + (r.p ? ' \u00b7 remix of ' + r.p.t : '') + (st && st.wins ? ' \u00b7 cleared' + (st.best ? ' in ' + st.best.toFixed(1) + 's' : '') : '');
    const card = h('article', { class: 'card', 'data-i': i },
      h('div', { class: 'in', style: '--c:' + th.ui },
        h('canvas', { class: 'thumb', onclick: () => openPlay(r, { from: 'feed', i }) }),
        h('div', { class: 'info' },
          h('h2', { text: r.t }), h('p', { class: 'meta', text: meta }),
          h('div', { class: 'tags' }, ds.tags.map((t) => h('span', { class: 'tag', text: t }))),
          h('p', { class: 'goal' }, h('b', { text: ds.goal }), ' \u00b7 ' + ds.how),
          h('div', { class: 'row' },
            h('button', { class: 'btn primary big', text: 'Play', onclick: () => openPlay(r, { from: 'feed', i }) }),
            h('button', { class: 'btn', text: 'Remix', onclick: () => remix(r) }),
            h('button', { class: 'btn', text: 'Share', onclick: () => shareModal(r) })),
          i === 0 ? h('div', { class: 'hint', text: 'Swipe up for more missions' }) : null)));
    feed.append(card); io.observe(card);
  });
}

// ---------- play ----------
const playCanvas = $('#game'), overlay = $('#overlay');
const keys = new Set();
let drag = null;
function openPlay(recipe, ctx) {
  unlock();
  const r = normalize(recipe);
  app.playCtx = ctx || {};
  $('#playScreen').classList.remove('hidden');
  app.play = new Runner(playCanvas, r, { sound: true, onEnd: onRoundEnd });
  app.play.paused = true;
  showReady();
}
function closePlay() {
  $('#playScreen').classList.add('hidden'); overlay.classList.add('hidden');
  if (app.play && app.play.g.state === 'play' && !app.play.paused) ads.gameplayStop();
  app.play = null;
  const ctx = app.playCtx || {};
  if (ctx.from === 'share') { history.replaceState(null, '', baseUrl()); if (!store.onboarded()) onboarding(); }
  if (ctx.from === 'test') showTab('edit');
}
$('#backBtn').addEventListener('click', closePlay);
function startRound() { overlay.classList.add('hidden'); app.play.paused = false; sfx.start(); ads.gameplayStart(); }
function retry() { if (!app.play) return; app.play.reset(); startRound(); }
function showReady() {
  const r = app.play.recipe, ds = describe(r), ctx = app.playCtx;
  overlay.innerHTML = '';
  const panel = h('div', { class: 'panel' },
    ctx.from === 'share' ? h('p', { text: 'Shared mission' }) : ctx.from === 'test' ? h('p', { text: 'Beat your own mission to publish it' }) : null,
    h('h2', { text: r.t }),
    h('p', { text: 'by ' + (r.by || 'anonymous') + (r.p ? ' \u00b7 remix of ' + r.p.t + (r.p.by ? ' by ' + r.p.by : '') : '') }),
    h('p', { class: 'how', text: ds.how }),
    h('p', { class: 'how', style: 'color:var(--y)', text: ds.goal }),
    ds.avoid ? h('p', { text: ds.avoid }) : null,
    h('p', { class: 'tap', text: 'Tap to launch' }));
  overlay.append(panel);
  overlay.classList.remove('hidden');
  overlay.onclick = () => { unlock(); startRound(); };
}
function killerWord(g) {
  const w = THEMES[g.r.th].words, k = g.killer && g.killer.k;
  if (k === 'hz' || k === 'roll') return 'The ' + w.hz + ' got you!';
  if (k === 'en' || k === 'sk') return 'The ' + w.en + ' got you!';
  if (k === 'bn') return 'A ' + w.bn.replace(/s$/, '') + ' got you!';
  if (k === 'sw') return g.r.ctl === 'turret' ? 'The ' + w.sw + ' breached the wall!' : 'The ' + w.sw + ' got you!';
  if (k === 'eb' || k === 'boss') return 'The ' + w.boss + ' got you!';
  if (k === 'stomp') return 'Caught in the blast!';
  return g.why;
}
function onRoundEnd(g) {
  ads.gameplayStop();
  const r = app.play.recipe, id = gameId(r), stats = store.stats();
  const s = stats[id] || { plays: 0, wins: 0, best: 0 };
  s.plays++;
  let newBest = false;
  if (g.state === 'win') { s.wins++; if (r.win !== 'survive' && (!s.best || g.t < s.best)) { s.best = Math.round(g.t * 10) / 10; newBest = true; } ads.happyTime(); }
  stats[id] = s; store.setStats(stats);
  const ctx = app.playCtx;
  if (ctx.from === 'test' && g.state === 'win' && app.draft) { app.draft.beaten = true; saveDraft(true); }
  const n = store.bumpRounds();
  setTimeout(async () => {
    if (!app.play || app.play.g !== g) return;
    if (n % 6 === 0) await ads.interstitial();
    showResult(g, s, newBest);
  }, 700);
}
function showResult(g, s, newBest) {
  const r = app.play.recipe, ctx = app.playCtx, win = g.state === 'win';
  overlay.innerHTML = ''; overlay.onclick = null;
  const btns = [];
  if (ctx.from === 'test' && win) {
    btns.push(h('div', { class: 'row' }, h('button', { class: 'btn go big', text: 'Publish & share', onclick: () => { publishDraft(); } })));
    btns.push(h('div', { class: 'row' }, h('button', { class: 'btn', text: 'Back to editor', onclick: closePlay }), h('button', { class: 'btn', text: 'Play again', onclick: retry })));
  } else {
    btns.push(h('div', { class: 'row' }, h('button', { class: 'btn primary big', text: win ? 'Play again' : 'Retry', onclick: retry })));
    const row2 = [];
    if (ctx.from === 'feed' && app.feed && ctx.i < app.feed.length - 1) row2.push(h('button', { class: 'btn', text: 'Next mission', onclick: () => { openPlay(app.feed[ctx.i + 1].recipe, { from: 'feed', i: ctx.i + 1 }); } }));
    if (ctx.from === 'test') row2.push(h('button', { class: 'btn', text: 'Back to editor', onclick: closePlay }));
    else row2.push(h('button', { class: 'btn', text: 'Remix', onclick: () => { closePlay(); remix(r); } }));
    if (ctx.from !== 'test') row2.push(h('button', { class: 'btn', text: 'Share', onclick: () => shareModal(r) }));
    btns.push(h('div', { class: 'row' }, row2));
    if (ctx.from === 'share') btns.push(h('div', { class: 'row' }, h('button', { class: 'btn', text: 'More missions', onclick: () => { closePlay(); showTab('feed'); } })));
  }
  const panel = h('div', { class: 'panel ' + (win ? 'win' : 'lose') },
    h('h2', { text: win ? (ctx.from === 'test' ? 'You beat it!' : 'Victory!') : 'Mission failed' }),
    h('div', { class: 'num', text: win ? (r.win === 'survive' ? r.dur + 's' : g.t.toFixed(1) + 's') : (r.win === 'survive' ? g.t.toFixed(1) + 's' : (g.r.win === 'taps' ? g.hits : g.r.win === 'goal' ? '' : g.r.win === 'boss' ? Math.ceil((g.ents.find((e) => e.k === 'boss') || { hp: 0 }).hp / 3) + ' hull' : g.score) + (g.r.win === 'goal' ? 'So close' : ' / ' + r.n)) }),
    h('p', { text: win ? (ctx.from === 'test' ? 'Your mission is beatable. Publish it and send the link to friends.' : (newBest ? 'New best time! ' : 'Wins: ' + s.wins + ' of ' + s.plays + '. ') + heroById(store.hero()).call + ' reporting victory.') : killerWord(g) }),
    btns);
  overlay.append(panel); overlay.classList.remove('hidden');
}
function pointerPos(e) { return app.play.toLogical(e.clientX, e.clientY); }
playCanvas.addEventListener('pointerdown', (e) => {
  if (!app.play || app.play.paused) return;
  e.preventDefault(); unlock();
  const rn = app.play, r = rn.recipe, p = pointerPos(e);
  try { playCanvas.setPointerCapture(e.pointerId); } catch (err) {}
  if (r.ctl === 'drag') { drag = { id: e.pointerId, sx: p.x, sy: p.y, px: rn.g.p.x, py: rn.g.p.y }; rn.input.tx = rn.g.p.x; rn.input.ty = rn.g.p.y; }
  else if (r.ctl === 'turret') { drag = { id: e.pointerId, aim: true }; rn.input.tx = p.x; rn.input.ty = p.y; rn.input.taps.push(p); }
  else if (r.ctl === 'jump') rn.input.jump = true;
  else if (r.ctl === 'lanes') rn.input.lane = e.clientX < rn.rect.left + rn.rect.width / 2 ? -1 : 1;
  else rn.input.taps.push(p);
});
playCanvas.addEventListener('pointermove', (e) => {
  if (!app.play || !drag || e.pointerId !== drag.id) return;
  const p = pointerPos(e), k = 1.15;
  if (drag.aim) { app.play.input.tx = p.x; app.play.input.ty = p.y; return; }
  app.play.input.tx = drag.px + (p.x - drag.sx) * k; app.play.input.ty = drag.py + (p.y - drag.sy) * k;
});
const endDrag = (e) => { if (drag && e.pointerId === drag.id) { drag = null; if (app.play) app.play.input.tx = app.play.input.ty = null; } };
playCanvas.addEventListener('pointerup', endDrag); playCanvas.addEventListener('pointercancel', endDrag);
function updateAxes() { if (!app.play) return; const i = app.play.input; i.ax = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0); i.ay = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0); }
window.addEventListener('keydown', (e) => {
  if (!app.play || $('#playScreen').classList.contains('hidden')) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const rn = app.play;
  if (e.code === 'Escape') { closePlay(); return; }
  if (rn.paused) { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); unlock(); startRound(); } return; }
  if (rn.g.state !== 'play') { if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') { e.preventDefault(); retry(); } return; }
  if (e.code === 'KeyR') { retry(); return; }
  if (e.repeat) return;
  keys.add(e.code); updateAxes();
  const r = rn.recipe;
  if (r.ctl === 'jump' && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')) { e.preventDefault(); rn.input.jump = true; }
  if (r.ctl === 'lanes' && (e.code === 'ArrowLeft' || e.code === 'KeyA')) rn.input.lane = -1;
  if (r.ctl === 'lanes' && (e.code === 'ArrowRight' || e.code === 'KeyD')) rn.input.lane = 1;
  if (r.ctl === 'lanes') { rn.input.ax = 0; rn.input.ay = 0; }
  if (r.ctl === 'turret') rn.input.ay = 0;
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); updateAxes(); if (app.play && app.play.recipe.ctl !== 'drag') { app.play.input.ax = 0; app.play.input.ay = 0; } });
window.addEventListener('blur', () => { keys.clear(); updateAxes(); });

// ---------- make ----------
const EXAMPLES = ['boarding action clear the corridor', 'turret defense vs the swarm', 'tank duel in the ash wastes', 'ace dogfight with lasers', 'drop pod landing through flak', 'raiders buggy chase', 'warp rift escape', 'rescue downed pilots', 'missiles vs flagship boss', 'artillery barrage, survive'];
const SURPRISE = ['knights hold the gate turret', 'hard hive swarm survival with missiles', 'orbital strike the heretics', 'void minefield reach the beacon', 'reactor meltdown escape', 'raiders convoy lanes fast', 'titan footfall shockwave jump', 'recover the relics, low gravity leap', 'cult dreadship boss with lasers', 'asteroid run collect salvage', 'destroy 10 raider bikes from the wall turret', 'drop pod into the cathedral, hard']
$('#examples').append(...EXAMPLES.map((x) => h('button', { class: 'chip', text: x, onclick: () => { $('#prompt').value = x; } })));
async function doMake(prompt) {
  prompt = String(prompt || '').trim();
  if (!prompt) { toast('Type an idea first, or tap an example'); return; }
  if (store.sparks() <= 0) { sparksModal(); return; }
  const btn = $('#makeBtn'); btn.disabled = true; btn.firstChild.textContent = 'Forging... ';
  await new Promise((res) => setTimeout(res, 30));
  try {
    const salt = (app.makeSalt[prompt] = (app.makeSalt[prompt] || 0) + 1) - 1;
    const r = await generateGame(prompt, { salt });
    r.by = store.nick(); r.p = null; r.gen = 0;
    store.addSparks(-1); refreshSparks();
    openEditor(r, {});
    toast('Mission "' + r.t + '" ready! Tweak it, then beat it to publish.');
  } catch (e) { console.error(e); toast('Could not make that one, try other words'); }
  btn.disabled = false; btn.firstChild.textContent = 'Quick Make ';
}
$('#makeBtn').addEventListener('click', () => { unlock(); sfx.click(); doMake($('#prompt').value); });
$('#surpriseBtn').addEventListener('click', () => { const p = SURPRISE[Math.floor(Math.random() * SURPRISE.length)]; $('#prompt').value = p; doMake(p); });
$('#blankBtn').addEventListener('click', () => openEditor({ t: 'My Mission', by: store.nick(), th: 'vanguard', ctl: 'drag', win: 'survive', hz: 1 }, {}));

// ---------- editor ----------
function remix(r) {
  const nick = store.nick();
  const base = normalize(r);
  const x = Object.assign({}, base, { p: { t: base.t, by: base.by || 'anonymous' }, gen: base.gen + 1, by: nick, t: (base.t + ' Remix').slice(0, 32) });
  openEditor(x, {});
  toast('Remixing "' + base.t + '". Change anything!');
}
function openEditor(r, opts) {
  app.draft = { id: opts.id || uid(), recipe: normalize(r), beaten: !!opts.beaten, pub: !!opts.pub };
  showTab('edit');
  app.preview = new Runner($('#preview'), app.draft.recipe, { bot: true, noHud: false });
  buildEditor();
}
function changed(patch, rebuild) {
  const d = app.draft;
  d.recipe = normalize(Object.assign({}, d.recipe, patch));
  d.beaten = false;
  if (app.preview) app.preview.setRecipe(d.recipe);
  if (rebuild) buildEditor(); else updateActions();
}
function updateActions() {
  const d = app.draft;
  $('#testBtn').textContent = d.beaten ? 'Play again' : 'Play to publish';
  const sh = $('#shareDraftBtn'); sh.textContent = d.beaten ? 'Share' : 'Beat it to share'; sh.classList.toggle('go', d.beaten); sh.disabled = false;
}
function slider(label, key, min, max, stepv, fmt, onIn) {
  const d = app.draft, out = h('output', { text: fmt(d.recipe[key]) });
  const inp = h('input', { type: 'range', min, max, step: stepv, value: d.recipe[key], 'aria-label': label });
  inp.addEventListener('input', () => { out.textContent = fmt(+inp.value); changed({ [key]: +inp.value }, false); inp.value = app.draft.recipe[key]; out.textContent = fmt(app.draft.recipe[key]); });
  return h('div', { class: 'sl' }, h('label', { text: label }), inp, out);
}
function toggle(label, key) {
  const on = !!app.draft.recipe[key];
  return h('div', { class: 'tg' }, h('span', { text: label }), h('button', { class: 'sw' + (on ? ' on' : ''), role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': label, onclick: () => { sfx.click(); changed({ [key]: on ? 0 : 1 }, true); } }));
}
function chips(options, key, allowed) {
  const cur = app.draft.recipe[key];
  return h('div', { class: 'chips' }, options.map(([v, l]) => h('button', { class: 'chip' + (cur === v ? ' on' : ''), disabled: allowed && !allowed.includes(v), text: l, onclick: () => { sfx.click(); const patch = { [key]: v }; if (key === 'ctl') patch.win = v === 'tap' ? 'taps' : (app.draft.recipe.win === 'taps' ? 'survive' : app.draft.recipe.win); changed(patch, true); } })));
}
function buildEditor() {
  const d = app.draft, r = d.recipe, ed = $('#editor'), lvl = (v) => ['Off', 'Low', 'Mid', 'High'][v];
  const scroll = ed.scrollTop; ed.innerHTML = '';
  const title = h('input', { type: 'text', value: r.t, maxlength: 32, 'aria-label': 'Title' });
  title.addEventListener('input', () => { d.recipe.t = title.value.slice(0, 32) || 'Untitled'; d.beaten = d.beaten; updateActions(); });
  const goalsFor = { drag: ['survive', 'collect', 'goal', 'score', 'kills', 'boss'], jump: ['survive', 'collect', 'score'], lanes: ['survive', 'collect', 'score'], tap: ['taps'], turret: ['survive', 'kills', 'boss'] }[r.ctl];
  const isTur = r.ctl === 'turret';
  const isTap = r.ctl === 'tap';
  ed.append(
    h('div', { class: 'rc' }, h('h3', { text: 'Title' }), r.p ? h('p', { class: 'lineage', text: 'Remix of "' + r.p.t + '" by ' + (r.p.by || 'anonymous') + (r.gen > 1 ? ' (generation ' + r.gen + ')' : '') }) : null, title),
    h('div', { class: 'rc' }, h('h3', { text: 'Controls' }), chips([['drag', 'Fly (drag)'], ['jump', 'Jump'], ['lanes', 'Lane switch'], ['tap', 'Tap targets'], ['turret', 'Gate turret']], 'ctl')),
    h('div', { class: 'rc' }, h('h3', { text: 'Goal' }), chips([['survive', 'Survive'], ['collect', 'Recover'], ['goal', 'Reach / land'], ['score', 'Score'], ['taps', 'Hit targets'], ['kills', 'Destroy'], ['boss', 'Boss']], 'win', goalsFor),
      slider('Time limit', 'dur', 5, 15, 1, (v) => v + 's'),
      ['collect', 'score', 'taps', 'kills', 'boss'].includes(r.win) ? slider(r.win === 'boss' ? 'Boss hull' : 'Target', 'n', 1, 40, 1, (v) => String(v)) : null),
    h('div', { class: 'rc' }, h('h3', { text: 'Rules' }),
      !isTur ? slider(r.ctl === 'jump' ? 'Shockwaves' : isTap ? (r.ally ? 'Allies' : 'Warp charges') : r.boss ? 'Incoming + boss fire' : 'Incoming', 'hz', 0, 3, 1, lvl) : null,
      r.ctl === 'drag' || r.ctl === 'lanes' || isTur ? slider(isTur ? 'Turret fire rate' : 'Auto-fire', 'fire', isTur ? 1 : 0, 3, 1, lvl) : null,
      r.ctl === 'drag' || isTur ? slider('Swarm waves', 'wave', 0, 3, 1, lvl) : null,
      r.ctl === 'drag' ? slider('Artillery', 'stomp', 0, 3, 1, lvl) : null,
      r.ctl === 'drag' || r.ctl === 'lanes' ? slider('Hunters', 'en', 0, 3, 1, lvl) : null,
      r.ctl !== 'jump' && !isTur ? slider(isTap ? 'Moving targets' : 'Mines', 'bnc', 0, r.ctl === 'lanes' ? 1 : 3, 1, lvl) : null,
      isTap ? slider('Target rush', 'tg', 1, 3, 1, lvl) : !isTur ? slider('Pickups', 'co', 0, 3, 1, lvl) : null,
      slider('Speed', 'spd', 0.6, 2, 0.1, (v) => v.toFixed(1) + 'x'),
      r.ctl === 'jump' ? slider('Gravity', 'grav', 0.4, 2, 0.1, (v) => v.toFixed(1) + 'x') : null,
      toggle('Speed ramp (gets faster)', 'ramp'),
      r.ctl === 'drag' ? toggle('Drift (slippery thrusters)', 'ice') : null,
      r.ctl === 'drag' || isTur ? toggle('Boss ship', 'boss') : null,
      r.ctl === 'drag' && r.win === 'goal' ? toggle('Drop pod landing', 'drop') : null,
      isTap ? toggle('Allies in the line of fire', 'ally') : null,
      r.ctl === 'drag' ? toggle('Deadly walls', 'walls') : null),
    h('div', { class: 'rc' }, h('h3', { text: 'Faction' }), h('div', { class: 'swatches' }, THEME_IDS.map((id) => { const t = THEMES[id]; return h('button', { class: 'swatch' + (r.th === id ? ' on' : ''), style: 'background:linear-gradient(135deg,' + t.bg[0] + ',' + t.bg[1] + ' 55%,' + t.ui + ');color:' + t.fg, text: t.name, 'aria-label': t.name + ' theme', onclick: () => { sfx.click(); changed({ th: id }, true); } }); })))
  );
  ed.scrollTop = scroll;
  updateActions();
}
function saveDraft(silent) {
  const d = app.draft; if (!d) return;
  d.recipe.by = d.recipe.by || store.nick();
  const mine = store.mine(); const i = mine.findIndex((m) => m.id === d.id);
  const entry = { id: d.id, recipe: d.recipe, beaten: d.beaten, pub: d.beaten && (d.pub || (i >= 0 && mine[i].pub)), at: Date.now() };
  if (i >= 0) mine[i] = entry; else mine.unshift(entry);
  store.setMine(mine.slice(0, 200));
  if (!silent) toast('Saved to My Games');
}
function publishDraft() {
  const d = app.draft; if (!d || !d.beaten) return;
  if (!d.recipe.by && store.nick()) d.recipe.by = store.nick();
  d.pub = true; saveDraft(true);
  const mine = store.mine(); const i = mine.findIndex((m) => m.id === d.id); if (i >= 0) { mine[i].pub = true; store.setMine(mine); }
  feedStamp = '';
  sfx.win();
  shareModal(d.recipe);
}
$('#testBtn').addEventListener('click', () => { unlock(); saveDraft(true); openPlay(app.draft.recipe, { from: 'test' }); });
$('#saveBtn').addEventListener('click', () => { saveDraft(false); });
$('#shareDraftBtn').addEventListener('click', () => {
  if (!app.draft.beaten) { toast('Beat your own game once to unlock sharing'); return; }
  publishDraft();
});

// ---------- my games ----------
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
function renderMine() {
  const el = $('#mine'); el.innerHTML = '';
  const mine = store.mine();
  el.append(h('h1', { text: 'My Games' }));
  if (!mine.length) el.append(h('p', { class: 'sub', text: 'No missions yet. Make one or remix one from the feed.' }), h('button', { class: 'btn primary', text: 'Make a mission', onclick: () => showTab('make') }));
  for (const m of mine) {
    const r = normalize(m.recipe), th = THEMES[r.th];
    el.append(h('div', { class: 'item' },
      h('div', { class: 'sq', style: 'background:linear-gradient(135deg,' + th.bg[0] + ',' + th.ui + ')' }),
      h('div', { class: 't' }, h('b', { text: r.t }), h('span', { class: m.pub ? 'ok' : 'warn', text: m.pub ? 'Published' : m.beaten ? 'Beaten, ready to publish' : 'Draft: beat it to publish' })),
      h('button', { class: 'btn', text: 'Play', onclick: () => openPlay(r, { from: 'mine' }) }),
      h('button', { class: 'btn', text: 'Edit', onclick: () => openEditor(r, { id: m.id, beaten: m.beaten, pub: m.pub }) }),
      m.beaten ? h('button', { class: 'btn', text: 'Share', onclick: () => shareModal(r) }) : null,
      h('button', { class: 'btn del', text: 'X', 'aria-label': 'Delete ' + r.t, onclick: () => { if (confirm('Delete "' + r.t + '"?')) { store.setMine(store.mine().filter((x) => x.id !== m.id)); feedStamp = ''; renderMine(); } } })));
  }
  const nick = h('input', { type: 'text', value: store.nick(), maxlength: 20, placeholder: 'Creator nickname (optional)', 'aria-label': 'Nickname' });
  nick.addEventListener('change', () => { store.setNick(nick.value.trim()); toast('Nickname saved'); });
  el.append(h('h1', { text: 'Your ace', style: 'margin-top:22px;font-size:20px' }), heroPicker(() => renderMine()),
    h('h1', { text: 'Settings', style: 'margin-top:22px;font-size:20px' }), h('div', { class: 'rc' }, h('h3', { text: 'Creator nickname' }), nick, h('p', { class: 'note', text: 'Shown on games you make. No account needed. Your games and scores stay on this device; share links carry the whole game.' })),
    h('div', { class: 'row' }, h('button', { class: 'btn', text: 'How to play', onclick: onboarding }), installEvt ? h('button', { class: 'btn', text: 'Install app', onclick: () => { installEvt.prompt(); installEvt = null; } }) : null));
}

// ---------- onboarding ----------
const HELM = (hr) => '<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><path d="M8 31V18a12 12 0 0124 0v13l-5 4H13z" fill="' + hr.main + '"/><rect x="11" y="18" width="18" height="5" rx="1" fill="#9fe8ff"/><rect x="19" y="4" width="2" height="10" fill="' + hr.trim + '"/><rect x="8" y="27" width="24" height="3" fill="' + hr.trim + '"/></svg>';
function heroPicker(after) {
  const cur = store.hero();
  return h('div', { class: 'heroes' }, HEROES.map((hr) => {
    const b = h('button', { class: 'hero' + (hr.id === cur ? ' on' : ''), 'aria-label': 'Fly as ' + hr.name, onclick: () => { store.setHero(hr.id); setHero(hr); sfx.click(); document.querySelectorAll('.hero').forEach((x) => x.classList.toggle('on', x === b)); after && after(hr); } });
    const pic = h('span', { class: 'helm' }); pic.innerHTML = HELM(hr);
    b.append(pic, h('b', { text: hr.name }), h('small', { text: '“' + hr.call + '”' }), h('span', { class: 'bio', text: hr.bio }));
    return b;
  }));
}
function onboarding() {
  const nick = h('input', { type: 'text', value: store.nick(), maxlength: 20, placeholder: 'Your creator name (optional)', 'aria-label': 'Nickname' });
  openModal(
    h('h2', { class: 'brand' }, 'Welcome to ', h('b', { text: 'VOID CROWN' })),
    h('p', { text: 'The Throneworld Dominion is under siege. Fly 10-second missions against the Skarrak Raiders, the Hungering Swarm and the Hollow Choir, then build your own.' }),
    h('ul', { class: 'steps' },
      h('li', {}, h('i', { text: '1' }), h('span', {}, h('b', { text: 'Swipe & fly' }), ' 10-second missions')),
      h('li', {}, h('i', { text: '2', style: 'background:#c4262e' }), h('span', {}, h('b', { text: 'Remix' }), ' any mission: rules, speed, faction')),
      h('li', {}, h('i', { text: '3', style: 'background:#7b3fe4' }), h('span', {}, h('b', { text: 'Make' }), ' your own from one sentence. Beat it, then share the link'))),
    h('h3', { class: 'pick', text: 'Choose your ace' }),
    heroPicker(),
    nick,
    h('div', { class: 'row' }, h('button', { class: 'btn primary big', text: 'Launch', onclick: () => { store.setNick(nick.value.trim()); store.setOnboarded(); closeModal(); unlock(); sfx.start(); } }))
  );
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  try {
    if (app.play && !$('#playScreen').classList.contains('hidden')) app.play.tick(dt);
    else if (app.tab === 'edit' && app.preview) app.preview.tick(dt);
    else if (app.tab === 'feed' && app.attract && $('#modal').classList.contains('hidden')) app.attract.tick(dt);
  } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}

// ---------- boot ----------
function openFromHash() {
  const m = location.hash.match(/^#g=([A-Za-z0-9_-]+)/);
  if (!m) return false;
  const r = decode(m[1]);
  if (!r) { toast('That game link looks broken'); history.replaceState(null, '', baseUrl()); return false; }
  openPlay(r, { from: 'share' });
  return true;
}
window.addEventListener('hashchange', openFromHash);
setHero(heroById(store.hero()));
muteIcon(); refreshSparks(); renderFeedIfStale();
initAds();
const shared = openFromHash();
if (!shared && !store.onboarded()) onboarding();
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
// Test hooks (used by the automated browser tests; harmless for players).
window.__SK = { app, STARTERS, normalize, encode, decode, openPlay, closePlay, retry, openEditor, shareUrl, doMake, feedItems };
