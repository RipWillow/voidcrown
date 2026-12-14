// Headless phone test (Playwright Chromium, 390x844, touch). Usage: BASE=http://127.0.0.1:8765/ node tests/browser.test.js
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:8765/';
const SHOTS = process.env.SHOTS || '/tmp/voidcrown-shots';
const QUICK = process.env.QUICK === '1';
let fail = 0; const log = (ok, m) => { if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
const errors = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const t0 = Date.now();
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.__SK);
log(await page.isVisible('text=VOID CROWN >> nth=1') || await page.isVisible('.brand'), 'onboarding shows on first visit');
log(await page.$$eval('.hero', (h) => h.length) === 6, 'ace picker shows 6 heroes');
await page.tap('.hero >> nth=2'); log(await page.evaluate(() => JSON.parse(localStorage.getItem('vc.hero'))) === 'isra', 'picking an ace saves it'); await page.waitForTimeout(500);
await page.screenshot({ path: SHOTS + '/01-onboarding.png' });
await page.tap('text=Launch');
await page.waitForTimeout(1500);
await page.screenshot({ path: SHOTS + '/02-feed.png' });
const nCards = await page.$$eval('.card', (c) => c.length);
log(nCards >= 20, 'feed shows ' + nCards + ' cabinets');
await page.evaluate(() => { localStorage.setItem('vc.sparks', JSON.stringify({ day: new Date().toDateString(), n: 99 })); });

// Run the current play runner to the end of its round. mode: undefined (win bot) | 'lose'
async function runRound(mode, speed) {
  return page.evaluate(async ({ mode, speed }) => {
    const A = window.__SK.app; window.__SK_SPEED = speed;
    A.play.opts.bot = true; A.play.opts.botMode = mode;
    const ov = document.querySelector('#overlay'); ov.click();
    const t = performance.now();
    while (A.play && A.play.g.state === 'play' && performance.now() - t < 20000) await new Promise((r) => setTimeout(r, 50));
    await new Promise((r) => setTimeout(r, 900));
    return { state: A.play ? A.play.g.state : 'closed', t: A.play ? A.play.g.t : 0, overlay: document.querySelector('#overlay .panel h2') ? document.querySelector('#overlay .panel h2').textContent : '' };
  }, { mode, speed });
}

// 1) every starter: loads, can be won, can be lost, round ends with a result screen
const starters = await page.evaluate(() => window.__SK.feedItems().map((f) => f.recipe));
for (let i = 0; i < starters.length; i++) {
  const r = starters[i];
  let won = null, tries = 0;
  for (; tries < 5 && !won; tries++) {
    await page.evaluate((i) => { const P = window.__SK; P.openPlay(P.app.feed[i].recipe, { from: 'feed', i }); }, i);
    const res = await runRound(undefined, 4);
    if (res.state === 'win') won = res;
  }
  await page.evaluate((i) => { const P = window.__SK; P.closePlay(); P.openPlay(P.app.feed[i].recipe, { from: 'feed', i }); }, i);
  const lost = await runRound('lose', 4);
  log(!!won && lost.state === 'lose' && /Mission failed/.test(lost.overlay), 'starter ' + String(i + 1).padStart(2) + ' ' + r.t.padEnd(18) + ' win:' + (won ? 'yes (try ' + tries + ', ' + won.t.toFixed(1) + 's, "' + won.overlay + '")' : 'NO') + ' lose:' + lost.state + ' ("' + lost.overlay + '")');
  await page.evaluate(() => window.__SK.closePlay());
}

// 2) real touch input for each control type
async function openByCtl(ctl) { await page.evaluate((ctl) => { const P = window.__SK; const i = P.app.feed.findIndex((f) => f.recipe.ctl === ctl); window.__SK_SPEED = 1; P.openPlay(P.app.feed[i].recipe, { from: 'feed', i }); }, ctl); await page.tap('#overlay'); await page.waitForTimeout(150); }
const st = () => page.evaluate(() => { const g = window.__SK.app.play.g; return { x: g.p.x, y: g.p.y, ground: g.p.ground, lane: g.lane, hits: g.hits, state: g.state, ents: g.ents.filter((e) => e.k === 'tg').map((e) => ({ x: e.x, y: e.y })) }; });
await openByCtl('jump'); await page.tap('#game', { position: { x: 195, y: 500 } }); await page.waitForTimeout(80);
let s = await st(); log(!s.ground, 'touch tap makes the player jump'); await page.evaluate(() => window.__SK.closePlay());
await openByCtl('lanes'); await page.tap('#game', { position: { x: 330, y: 600 } }); await page.waitForTimeout(150);
s = await st(); log(s.lane === 2, 'tap right half switches lane (lane=' + s.lane + ')'); await page.evaluate(() => window.__SK.closePlay());
await openByCtl('drag'); const before = await st();
await page.mouse.move(150, 600); await page.mouse.down(); await page.mouse.move(80, 560, { steps: 6 }); await page.waitForTimeout(100);
s = await st(); await page.mouse.up();
log(s.x < before.x - 30, 'drag moves the player (x ' + before.x.toFixed(0) + ' -> ' + s.x.toFixed(0) + ')');
await page.screenshot({ path: SHOTS + '/03-game-drag.png' }); await page.evaluate(() => window.__SK.closePlay());
await openByCtl('tap'); await page.waitForTimeout(1300);
s = await st();
if (s.ents.length) {
  const pos = await page.evaluate(({ x, y }) => { const rn = window.__SK.app.play; const v = { s: Math.min(rn.cw / 360, rn.ch / 640) }; v.ox = (rn.cw - 360 * v.s) / 2; v.oy = (rn.ch - 640 * v.s) / 2; return { x: v.ox + x * v.s, y: v.oy + y * v.s }; }, s.ents[0]);
  await page.tap('#game', { position: pos }); await page.waitForTimeout(80);
  const s2 = await st(); log(s2.hits >= 1, 'tapping a target pops it (hits=' + s2.hits + ')');
} else log(false, 'no tap target appeared');
await page.screenshot({ path: SHOTS + '/04-game-tap.png' }); await page.evaluate(() => window.__SK.closePlay());
await openByCtl('turret'); const a0 = await page.evaluate(() => window.__SK.app.play.g.aim);
await page.tap('#game', { position: { x: 40, y: 300 } }); await page.waitForTimeout(120);
const a1 = await page.evaluate(() => window.__SK.app.play.g.aim);
log(a1 < a0 - 0.3, 'touch aims the gate turret (aim ' + a0.toFixed(2) + ' -> ' + a1.toFixed(2) + ')'); await page.evaluate(() => window.__SK.closePlay());
// game in play, mid-round, autopilot at normal speed
await page.evaluate(() => { const P = window.__SK; const i = P.app.feed.findIndex((f) => f.recipe.t === 'Hold the Gate'); P.openPlay(P.app.feed[i].recipe, { from: 'feed', i }); P.app.play.opts.bot = true; window.__SK_SPEED = 1; document.querySelector('#overlay').click(); });
await page.waitForTimeout(2200); await page.screenshot({ path: SHOTS + '/05-game-turret.png' }); await page.evaluate(() => window.__SK.closePlay());
await page.evaluate(() => { const P = window.__SK; const i = P.app.feed.findIndex((f) => f.recipe.t === 'Flagship Assault'); P.openPlay(P.app.feed[i].recipe, { from: 'feed', i }); P.app.play.opts.bot = true; window.__SK_SPEED = 1; document.querySelector('#overlay').click(); });
await page.waitForTimeout(3200); await page.screenshot({ path: SHOTS + '/06-game-flagship.png' }); await page.evaluate(() => window.__SK.closePlay());

// 3) Quick Make: 10 prompts through the real UI, each must be beatable via the beat-to-publish flow
const prompts = ['boarding action clear the corridor with lasers', 'tank duel in the ash wastes', 'turret defense hold the gate against the swarm', 'ace dogfight with missiles', 'hive swarm survival', 'drop pod landing through flak', 'raiders buggy chase on the road', 'warp rift escape', 'knights recover the relics', 'orbital strike the heretics'];
let shareCode = null;
for (let k = 0; k < prompts.length; k++) {
  await page.tap('#tabs button[data-tab=make]');
  await page.fill('#prompt', prompts[k]);
  await page.tap('#makeBtn');
  await page.waitForSelector('#editScreen:not(.hidden)');
  await page.waitForTimeout(400);
  const d = await page.evaluate(() => ({ r: window.__SK.app.draft.recipe, share: document.querySelector('#shareDraftBtn').textContent }));
  if (k === 0) { await page.waitForTimeout(900); await page.screenshot({ path: SHOTS + '/07-editor.png' }); }
  const locked = d.share === 'Beat it to share';
  await page.tap('#shareDraftBtn'); const modalOpen = await page.isVisible('#modal:not(.hidden)');
  let won = false, tries = 0;
  for (; tries < 6 && !won; tries++) {
    await page.tap('#testBtn');
    const res = await runRound(undefined, 4);
    won = res.state === 'win' && /You beat it/.test(res.overlay);
    if (!won) await page.evaluate(() => window.__SK.closePlay());
  }
  const pubBtn = won && await page.isVisible('text=Publish & share');
  if (pubBtn) { await page.tap('text=Publish & share'); }
  const link = pubBtn ? await page.textContent('.linkbox') : '';
  if (k === 3) { await page.waitForTimeout(500); await page.screenshot({ path: SHOTS + '/08-share.png' }); shareCode = link; }
  await page.evaluate(() => { document.querySelector('#modal').classList.add('hidden'); window.__SK.closePlay(); });
  log(locked && !modalOpen && won && link.includes('#g='), 'prompt "' + prompts[k] + '" -> "' + d.r.t + '" [' + d.r.th + '/' + d.r.ctl + '/' + d.r.win + '] locked-before-win:' + locked + ' beaten:' + won + ' (tries ' + tries + ') published:' + !!link);
}
const mineCount = await page.evaluate(() => JSON.parse(localStorage.getItem('vc.mine') || '[]').filter((m) => m.pub).length);
log(mineCount === prompts.length, 'My Games has ' + mineCount + ' published games');
await page.tap('#tabs button[data-tab=mine]'); await page.waitForTimeout(300); await page.screenshot({ path: SHOTS + '/09-mygames.png' });

// 4) remix lineage
await page.tap('#tabs button[data-tab=feed]'); await page.waitForTimeout(500);
await page.evaluate(() => { document.querySelector('#feed').scrollTop = 0; });
await page.waitForTimeout(400);
await page.locator('.card').nth(prompts.length).locator('text=Remix').tap();
const rm = await page.evaluate(() => window.__SK.app.draft.recipe);
log(rm.p && rm.p.t && rm.gen === 1 && /Remix$/.test(rm.t), 'remix keeps lineage (parent "' + (rm.p && rm.p.t) + '" by ' + (rm.p && rm.p.by) + ', gen ' + rm.gen + ')');

// 5) share link round-trip in a fresh browser (opens straight into play)
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p2 = await ctx2.newPage(); p2.on('pageerror', (e) => errors.push('pageerror(share): ' + e.message)); p2.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const url = shareCode.replace(/^https?:\/\/[^/]+\/(voidcrown\/)?/, BASE);
await p2.goto(url); await p2.waitForFunction(() => window.__SK && window.__SK.app.play);
const rt = await p2.evaluate((code) => { const P = window.__SK; return { same: JSON.stringify(P.app.play.recipe) === JSON.stringify(P.decode(code)), visible: !document.querySelector('#playScreen').classList.contains('hidden'), title: P.app.play.recipe.t, by: P.app.play.recipe.by }; }, url.split('#g=')[1]);
await p2.screenshot({ path: SHOTS + '/10-shared-link.png' });
log(rt.same && rt.visible, 'share link opens straight into "' + rt.title + '" and recipe round-trips (' + url.length + ' chars)');
const p3 = await ctx2.newPage(); p3.on('pageerror', (e) => errors.push('pageerror(bad link): ' + e.message));
await p3.goto(BASE + '#g=garbage!!'); await p3.waitForFunction(() => window.__SK); await p3.waitForTimeout(300);
log(await p3.evaluate(() => !window.__SK.app.play && document.querySelectorAll('.card').length >= 20), 'broken share link falls back to feed without crashing');
// 6) PWA bits
const man = await page.evaluate(async () => (await fetch('manifest.webmanifest')).json());
log(man.icons.length >= 2 && man.display === 'standalone', 'manifest ok');
const ext = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => !n.startsWith(location.origin)));
log(ext.length === 0, 'no external requests (' + ext.length + ')');
log(errors.length === 0, 'no console errors' + (errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''));
console.log((fail ? fail + ' FAILED' : 'ALL PASS') + ' in ' + ((Date.now() - t0) / 1000).toFixed(0) + 's');
await browser.close();
process.exit(fail ? 1 : 0);
