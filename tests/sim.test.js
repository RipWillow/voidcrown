// Headless logic tests: every starter is winnable by the autopilot and losable; Quick Make prompts
// produce playable games; share codes round-trip.
import { STARTERS } from '../js/starters.js';
import { normalize, encode, decode } from '../js/recipe.js';
import { simulate, winRate } from '../js/bot.js';
import { quickMake, tune } from '../js/maker.js';
let fail = 0;
const log = (ok, msg) => { if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + msg); };
const N = +(process.env.N || 20);
log(STARTERS.length === 20, STARTERS.length + ' starters');
STARTERS.forEach((s, i) => {
  const r = normalize(s);
  const wr = winRate(r, N, 1);
  let lost = 0; for (let k = 0; k < 5; k++) if (simulate(r, 100 + k, 'lose').state === 'lose') lost++;
  const rt = decode(encode(r));
  const same = JSON.stringify(rt) === JSON.stringify(r);
  const kept = ['ctl', 'win', 'n', 'dur', 'hz', 'fire', 'wave', 'stomp', 'boss', 'ally', 'drop', 'en', 'bnc', 'walls'].every((k) => s[k] === undefined || s[k] === r[k]);
  log(wr >= 0.25 && lost >= 4 && same && kept, String(i + 1).padStart(2) + ' ' + r.t.padEnd(18) + ' ' + r.ctl.padEnd(6) + ' ' + r.win.padEnd(7) + ' n' + String(r.n).padEnd(3) + ' bot wins ' + Math.round(wr * 100) + '%  lose-bot loses ' + lost + '/5  code ' + encode(r).length + 'ch' + (kept ? '' : ' (recipe got clamped: ' + JSON.stringify(r) + ')'));
});
export const PROMPTS = ['boarding action clear the corridor', 'tank duel in the ash wastes', 'turret defense hold the gate against the swarm', 'ace dogfight with lasers', 'hive swarm survival, hard', 'drop pod landing through flak', 'raiders buggy chase on the road', 'warp rift escape from the cult', 'knights recover the relics', 'missiles vs flagship boss', 'orbital strike the heretics', 'artillery barrage in the trenches'];
for (const p of PROMPTS) {
  const raw = quickMake(p); const t = tune(raw); const r = t.recipe;
  log(t.winRate > 0, 'prompt "' + p + '" -> ' + r.t + ' [' + r.th + '/' + r.ctl + '/' + r.win + ' hz' + r.hz + ' en' + r.en + ' fire' + r.fire + ' wave' + r.wave + ' stomp' + r.stomp + (r.boss ? ' boss' : '') + (r.drop ? ' drop' : '') + (r.ally ? ' ally' : '') + (r.walls ? ' walls' : '') + '] bot wins ' + Math.round(t.winRate * 100) + '% eased ' + t.eased);
}
const garbage = decode('not-a-real-code!!');
log(garbage === null, 'garbage share code rejected');
const evil = decode(btoa(JSON.stringify({ t: '<img src=x onerror=alert(1)>', ctl: 'eval', hz: 99, dur: 1e9, th: '__proto__', fire: 50, wave: -4 })));
log(evil && !evil.t.includes('<') && evil.ctl === 'drag' && evil.hz === 3 && evil.dur === 15 && evil.th === 'vanguard' && evil.fire === 3 && evil.wave === 0, 'malicious share code sanitized');
console.log(fail ? fail + ' FAILED' : 'ALL PASS');
process.exit(fail ? 1 : 0);
