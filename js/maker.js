// "Make from prompt". Today: Quick Make, a local keyword parser (no AI, works offline, free).
// Later: swap generateGame() for a call to a real LLM endpoint that returns the same recipe JSON.
// Everything it returns goes through normalize(), so a model can never inject code.
import { normalize } from './recipe.js';
import { THEME_IDS } from './themes.js';
import { rng } from './engine.js';
import { winRate } from './bot.js';

const THEME_WORDS = {
  vanguard: ['knight', 'knights', 'vanguard', 'armor', 'armored', 'armour', 'boarding', 'board', 'corridor', 'hull', 'breach', 'soldier', 'soldiers', 'iron', 'super-soldier', 'trooper', 'troopers'],
  dominion: ['throne', 'throneworld', 'dominion', 'orbital', 'drop', 'pod', 'cathedral', 'crusade', 'banner', 'king', 'crown', 'flagship', 'gothic', 'grimdark'],
  raiders: ['raider', 'raiders', 'buggy', 'buggies', 'skarrak', 'convoy', 'scrap', 'tank', 'tanks', 'junk', 'warband', 'green', 'brutes', 'war-rig'],
  swarm: ['swarm', 'hive', 'bug', 'bugs', 'alien', 'aliens', 'brood', 'insect', 'insects', 'acid', 'spore', 'spores', 'devour', 'devouring', 'queen', 'xeno'],
  choir: ['warp', 'cult', 'cultist', 'cultists', 'heretic', 'heretics', 'rift', 'choir', 'sorcery', 'hex', 'wraith', 'wraiths', 'possessed', 'purple'],
  void: ['space', 'void', 'asteroid', 'asteroids', 'meteor', 'meteors', 'stars', 'dogfight', 'fighter', 'fighters', 'ace', 'pilot', 'pirate', 'pirates', 'galaxy', 'mines', 'minefield'],
  forge: ['reactor', 'meltdown', 'forge', 'plasma', 'factory', 'core', 'lava', 'fire', 'hot', 'furnace', 'molten'],
  ash: ['ash', 'artillery', 'barrage', 'shells', 'desert', 'wasteland', 'wastes', 'titan', 'rescue', 'pilots', 'downed', 'trenches', 'trench', 'bombard']
};
const CTL_WORDS = {
  turret: ['turret', 'turrets', 'emplacement', 'defense', 'defence', 'defend', 'gate', 'wall', 'tower', 'cannon', 'bastion'],
  tap: ['tap', 'tapping', 'orbital', 'snipe', 'sniper', 'purge', 'whack', 'click', 'target', 'targets', 'smash', 'reflex', 'strike'],
  lanes: ['lane', 'lanes', 'road', 'convoy', 'highway', 'bike', 'bikes', 'buggy', 'buggies', 'roll', 'barrel', 'track'],
  jump: ['jump', 'jumping', 'leap', 'leaping', 'hop', 'platform', 'footfall', 'shockwave', 'shockwaves', 'titan', 'stomp'],
  drag: ['fly', 'flying', 'dogfight', 'ace', 'boarding', 'corridor', 'dodge', 'escape', 'tank', 'flagship', 'drop', 'pod', 'maze', 'swarm', 'drift', 'artillery', 'barrage']
};
const GOAL_WORDS = {
  boss: ['tank', 'duel', 'flagship', 'boss', 'dreadship', 'cruiser', 'mothership', 'queen', 'war-rig', 'frigate', 'walker'],
  kills: ['boarding', 'clear', 'destroy', 'kill', 'kills', 'exterminate', 'dogfight', 'shoot', 'blast', 'down', 'cleanse'],
  goal: ['reach', 'escape', 'exit', 'extract', 'extraction', 'land', 'landing', 'drop', 'pod', 'rift', 'beacon', 'door', 'evac'],
  collect: ['collect', 'relic', 'relics', 'rescue', 'pilots', 'loot', 'salvage', 'grab', 'recover', 'gather', 'crates'],
  score: ['score', 'points', 'highscore'],
  survive: ['survive', 'survival', 'hold', 'last', 'endure', 'dodge', 'defend', 'outlast']
};
const has = (words, list) => list.some((w) => w.includes(' ') ? words.join(' ').includes(w) : words.includes(w));
const count = (words, list) => list.reduce((n, w) => n + (words.includes(w) ? 1 : 0), 0);

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function pick(R, arr) { return arr[Math.floor(R() * arr.length)]; }

export function quickMake(prompt, opts) {
  const text = String(prompt || '').toLowerCase().slice(0, 300);
  const words = text.replace(/[^a-z0-9\- ]/g, ' ').split(/\s+/).filter(Boolean).map((w) => w === 'missle' ? 'missile' : w);
  const R = rng(hashStr(text + '|' + ((opts && opts.salt) || 0)) || 7);
  const r = {};
  // faction theme
  let bestTheme = null, bestN = 0;
  for (const id of THEME_IDS) { const n = count(words, THEME_WORDS[id]); if (n > bestN) { bestN = n; bestTheme = id; } }
  r.th = bestTheme || pick(R, THEME_IDS);
  // control
  r.ctl = null;
  for (const c of ['turret', 'tap', 'lanes', 'jump', 'drag']) if (has(words, CTL_WORDS[c])) { r.ctl = c; break; }
  // goal
  r.win = null;
  for (const w of ['boss', 'kills', 'score', 'goal', 'collect', 'survive']) if (has(words, GOAL_WORDS[w])) { r.win = w; break; }
  const weapons = has(words, ['laser', 'lasers', 'missile', 'missiles', 'guns', 'gun', 'shoot', 'shooting', 'blast', 'ace', 'dogfight', 'boarding', 'fire', 'cannon', 'cannons', 'bolts', 'rockets', 'plasma']);
  const swarmy = has(words, ['swarm', 'horde', 'waves', 'wave', 'hive', 'bugs', 'tide', 'invasion', 'boarders', 'aliens', 'brood']);
  const hunters = has(words, ['dogfight', 'fighters', 'hunters', 'chase', 'chased', 'chasing', 'wraiths', 'hunted', 'enemies', 'pursuit']);
  if (r.ctl === 'tap') r.win = 'taps';
  if (!r.ctl) r.ctl = r.win === 'goal' || r.win === 'kills' || r.win === 'boss' || hunters || weapons ? 'drag' : r.win === 'collect' || r.win === 'score' ? pick(R, ['drag', 'drag', 'jump', 'lanes']) : swarmy ? pick(R, ['drag', 'turret']) : pick(R, ['drag', 'drag', 'jump', 'lanes', 'tap', 'turret']);
  if (!r.win && has(words, ['artillery', 'barrage', 'shells', 'bombard', 'bombardment', 'shelling'])) r.win = 'survive';
  if (!r.win) r.win = r.ctl === 'tap' ? 'taps' : r.ctl === 'turret' ? 'survive' : swarmy || hunters ? 'survive' : pick(R, ['survive', 'survive', 'collect', r.ctl === 'drag' ? 'goal' : 'score']);
  // difficulty + speed
  const hard = has(words, ['hard', 'insane', 'extreme', 'brutal', 'impossible', 'difficult', 'chaotic', 'crazy', 'grimdark', 'deadly']);
  const easy = has(words, ['easy', 'chill', 'relax', 'calm', 'simple', 'kids', 'training', 'cadet', 'slow']);
  r.spd = 1;
  if (has(words, ['fast', 'quick', 'speedy', 'hyper', 'turbo', 'rapid', 'speed', 'afterburner'])) r.spd = 1.35;
  if (has(words, ['insane', 'extreme', 'lightning', 'ultra', 'warp-speed'])) r.spd = 1.6;
  if (easy) r.spd = Math.min(r.spd, 0.85);
  const lvl = hard ? 3 : easy ? 1 : 2;
  // weapons, swarms, hunters, artillery, bosses
  r.fire = has(words, ['missile', 'missiles', 'rockets']) ? 3 : weapons || swarmy || r.win === 'kills' || r.win === 'boss' ? 2 : 0;
  r.wave = swarmy ? lvl : 0;
  r.en = hunters ? (has(words, ['squadron', 'many', 'lots', 'army']) ? 3 : lvl === 3 ? 2 : 1 + (R() < 0.4 ? 1 : 0)) : 0;
  r.stomp = has(words, ['artillery', 'barrage', 'shells', 'bombard', 'bombardment', 'shelling', 'mortar', 'mortars']) ? Math.max(1, lvl) : 0;
  r.boss = has(words, GOAL_WORDS.boss) ? 1 : 0;
  r.drop = has(words, ['drop', 'pod', 'landing', 'land', 'descent', 'descend']) ? 1 : 0;
  if (r.drop && r.ctl === 'drag' && !r.boss) r.win = 'goal';
  r.ally = has(words, ['heretic', 'heretics', 'cult', 'cultists', 'allies', 'ally', 'friendly', 'hostages', 'civilians']) ? 1 : 0;
  // hazards
  const wantsHaz = has(words, ['incoming', 'flak', 'asteroid', 'asteroids', 'meteor', 'meteors', 'debris', 'rain', 'storm', 'falling', 'bombs', 'shockwave', 'shockwaves', 'footfall', 'titan', 'plasma', 'warpfire', 'dodge']);
  r.hz = wantsHaz ? Math.max(2, lvl) : r.fire || r.wave || r.stomp ? (R() < 0.4 ? 1 : 0) : (R() < 0.7 ? lvl - (R() < 0.5 ? 1 : 0) : 0);
  if (r.ally && !r.hz) r.hz = 2;
  r.bnc = has(words, ['mines', 'mine', 'minefield', 'orbs', 'ricochet', 'bouncing', 'drifting']) ? Math.max(1, lvl) : (R() < 0.15 ? 1 : 0);
  r.walls = has(words, ['maze', 'walls', 'reactor', 'bars', 'tight', 'narrow', 'meltdown']) ? 1 : 0;
  r.ice = has(words, ['drift', 'drifting', 'slippery', 'ice', 'icy', 'zero-g', 'inertia']) ? 1 : 0;
  r.ramp = has(words, ['faster', 'accelerate', 'accelerating', 'ramp', 'escalate', 'escalating', 'intense', 'harder', 'afterburner']) ? 1 : (R() < 0.2 ? 1 : 0);
  r.grav = 1;
  if (has(words, ['low gravity', 'moon', 'float', 'floaty', 'zero-g', 'jetpack'])) r.grav = 0.5;
  if (has(words, ['heavy', 'high gravity', 'gravity', 'titan', 'footfall'])) r.grav = r.grav === 0.5 ? 0.5 : 1.3;
  r.co = r.win === 'collect' || r.win === 'score' ? 2 : (has(words, GOAL_WORDS.collect) ? 2 : (R() < 0.3 ? 1 : 0));
  r.tg = r.ctl === 'tap' ? lvl : 0;
  if (r.ctl === 'tap' && r.bnc === 0 && R() < 0.3) r.bnc = 1;
  // numbers: "20 seconds", "destroy 12"
  const secs = text.match(/(\d{1,2})\s*(s|sec|secs|second|seconds)\b/);
  r.dur = secs ? +secs[1] : (r.win === 'survive' ? 8 + Math.floor(R() * 3) : r.win === 'boss' ? 13 : 10 + Math.floor(R() * 3));
  const numM = text.match(/\b(\d{1,2})\b(?!\s*(s|sec|secs|second|seconds|k)\b)/);
  r.n = numM ? +numM[1] : (r.win === 'collect' ? Math.round(r.dur * 0.5) : r.win === 'score' ? Math.round(r.dur * 1.4) : r.win === 'taps' ? Math.round(r.dur * (0.9 + 0.2 * r.tg)) : r.win === 'kills' ? Math.round(r.dur * 0.9) : r.win === 'boss' ? 14 : 5);
  // title
  const quoted = String(prompt || '').match(/["\u201c]([^"\u201d]{2,32})["\u201d]/);
  const adj = { vanguard: ['Iron', 'Steel', 'Vanguard'], dominion: ['Throne', 'Crown', 'Gilded'], raiders: ['Skarrak', 'Scrap', 'Rust'], swarm: ['Hunger', 'Brood', 'Swarm'], choir: ['Hollow', 'Warp', 'Rift'], void: ['Void', 'Star', 'Dark'], forge: ['Forge', 'Ember', 'Reactor'], ash: ['Ash', 'Dust', 'Trench'] };
  const nouns = { survive: ['Siege', 'Storm', 'Last Stand', 'Gauntlet'], collect: ['Salvage', 'Recovery', 'Rescue'], goal: r.drop ? ['Descent', 'Drop', 'Landfall'] : ['Breakout', 'Extraction', 'Escape'], score: ['Blitz', 'Run'], taps: ['Strike', 'Purge', 'Lance'], kills: ['Sweep', 'Purge', 'Crusade', 'Onslaught'], boss: ['Showdown', 'Takedown', 'Duel'] };
  r.t = quoted ? quoted[1] : pick(R, adj[r.th]) + ' ' + pick(R, nouns[r.win] || nouns.survive);
  return normalize(r);
}

// Make sure the autopilot can win it at least sometimes; ease off difficulty until it can.
export function tune(recipe, tries) {
  let r = normalize(recipe); tries = tries || 6;
  for (let i = 0; i < 12; i++) {
    const wr = winRate(r, tries, 11);
    if (wr >= 0.34) return { recipe: r, winRate: wr, eased: i };
    const x = Object.assign({}, r);
    if (x.ramp && x.spd > 1.2) x.ramp = 0;
    else if (x.spd > 1.1) x.spd = Math.max(1, x.spd - 0.2);
    else if ((x.win === 'kills' || x.win === 'boss' || x.ctl === 'turret') && x.fire < 3) x.fire++;
    else if (x.wave > 1) x.wave--;
    else if (x.stomp > 1) x.stomp--;
    else if (x.en > 1) x.en--;
    else if (x.hz > 1) x.hz--;
    else if (x.bnc > 1) x.bnc--;
    else if (['collect', 'score', 'taps', 'kills', 'boss'].includes(x.win) && x.n > (x.win === 'boss' ? 6 : 3)) x.n = Math.max(x.win === 'boss' ? 6 : 3, Math.round(x.n * 0.75));
    else if (x.ramp) x.ramp = 0;
    else if (x.walls) x.walls = 0;
    else if (x.ice) x.ice = 0;
    else if (x.en && x.win !== 'kills') x.en--;
    else if (x.stomp) x.stomp--;
    else if (x.spd > 0.7) x.spd -= 0.15;
    else if (x.dur < 15 && x.win !== 'survive') x.dur++;
    else if (x.dur > 5 && x.win === 'survive') x.dur--;
    else break;
    r = normalize(x);
  }
  return { recipe: r, winRate: winRate(r, tries, 11), eased: 12 };
}

// The single swap point for a future AI generator.
// Contract: (prompt: string, opts?: {salt?: number, base?: Recipe}) => Promise<Recipe>
export async function generateGame(prompt, opts) {
  // Future: const res = await fetch(AI_ENDPOINT, { method: 'POST', body: JSON.stringify({ prompt }) });
  //         return tune(normalize(await res.json())).recipe;
  return tune(quickMake(prompt, opts)).recipe;
}
