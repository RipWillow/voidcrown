// Faction palettes. Every name here is an original setting created for this game.
// skin = how enemies are drawn, shape = how incoming hazards are drawn, deco = background.
export const THEMES = {
  vanguard: { name: 'Iron Vanguard', bg: ['#15171c', '#2c3039'], ui: '#d4a72c', fg: '#f2ead3', hazard: '#9aa1ad', coin: '#ffd75e', enemy: '#c4262e', bouncer: '#a35cff', goal: '#d4a72c', bar: '#d4a72c', deco: 'scan', shape: 'shell', skin: 'drone', words: { hz: 'shells', co: 'relics', en: 'gun-drones', bn: 'void mines', goal: 'extraction point', sw: 'boarders', boss: 'traitor cruiser', tg: 'targets', ally: 'allies' } },
  dominion: { name: 'Throneworld', bg: ['#1a0a0d', '#4d1219'], ui: '#e6b84a', fg: '#fff1d6', hazard: '#ff7a3d', coin: '#ffe08a', enemy: '#8f5bff', bouncer: '#ff4d4d', goal: '#e6b84a', bar: '#e6b84a', deco: 'spires', shape: 'shell', skin: 'drone', words: { hz: 'flak bursts', co: 'banners', en: 'traitor drones', bn: 'void mines', goal: 'landing pad', sw: 'heretic gunships', boss: 'renegade flagship', tg: 'targets', ally: 'allies' } },
  raiders: { name: 'Skarrak Raiders', bg: ['#1b1910', '#46391a'], ui: '#8fd14f', fg: '#f3f0d8', hazard: '#d0702c', coin: '#ffd23f', enemy: '#5f9e2f', bouncer: '#e0453a', goal: '#8fd14f', bar: '#c9a227', deco: 'dust', shape: 'scrap', skin: 'buggy', words: { hz: 'scrap bombs', co: 'loot crates', en: 'raider buggies', bn: 'spike mines', goal: 'convoy gate', sw: 'raider bikes', boss: 'raider war-rig', tg: 'raiders', ally: 'allies' } },
  swarm: { name: 'Hungering Swarm', bg: ['#130a19', '#3c1238'], ui: '#ff4f8b', fg: '#ffe6f0', hazard: '#a6dd3a', coin: '#7ef2ff', enemy: '#c43c8e', bouncer: '#a6dd3a', goal: '#7ef2ff', bar: '#7a2a63', deco: 'spores', shape: 'spore', skin: 'bug', words: { hz: 'acid spores', co: 'bio-samples', en: 'stalkers', bn: 'spore pods', goal: 'evac shuttle', sw: 'swarmers', boss: 'brood queen', tg: 'bugs', ally: 'allies' } },
  choir: { name: 'Hollow Choir', bg: ['#10061a', '#3d1260'], ui: '#b26bff', fg: '#f1e6ff', hazard: '#ff7a1a', coin: '#7ef2ff', enemy: '#ff3d7f', bouncer: '#ff7a1a', goal: '#7ef2ff', bar: '#b26bff', deco: 'warp', shape: 'warp', skin: 'sprite', words: { hz: 'warpfire', co: 'sigil shards', en: 'warp wraiths', bn: 'hex orbs', goal: 'rift exit', sw: 'warp wraiths', boss: 'cult dreadship', tg: 'heretics', ally: 'loyal troopers' } },
  void: { name: 'Deep Void', bg: ['#04050c', '#141a35'], ui: '#5ec8ff', fg: '#e6f4ff', hazard: '#a08b70', coin: '#ffd75e', enemy: '#e0453a', bouncer: '#ff4d4d', goal: '#5ec8ff', bar: '#5ec8ff', deco: 'stars', shape: 'rock', skin: 'fighter', words: { hz: 'asteroids', co: 'salvage', en: 'raider fighters', bn: 'void mines', goal: 'beacon', sw: 'raider fighters', boss: 'pirate frigate', tg: 'targets', ally: 'allies' } },
  forge: { name: 'Forge Reactor', bg: ['#1a0c05', '#4f1d07'], ui: '#ff8a1a', fg: '#fff0e0', hazard: '#ff5a1f', coin: '#7ef2ff', enemy: '#ffd23f', bouncer: '#ff2e2e', goal: '#7ef2ff', bar: '#ff9a3c', deco: 'embers', shape: 'plasma', skin: 'drone', words: { hz: 'plasma globs', co: 'coolant cells', en: 'forge drones', bn: 'arc orbs', goal: 'blast door', sw: 'forge drones', boss: 'forge walker', tg: 'vents', ally: 'allies' } },
  ash: { name: 'Ash Wastes', bg: ['#22201e', '#5a4a3c'], ui: '#e0c27a', fg: '#fbf3e0', hazard: '#3b3330', coin: '#ffd75e', enemy: '#c4262e', bouncer: '#e0453a', goal: '#e0c27a', bar: '#8a7a5c', deco: 'ash', shape: 'shell', skin: 'buggy', words: { hz: 'artillery shells', co: 'downed pilots', en: 'raider bikes', bn: 'landmines', goal: 'rally point', sw: 'raider bikes', boss: 'siege tank', tg: 'targets', ally: 'allies' } }
};
export const THEME_IDS = Object.keys(THEMES);

// Playable aces. Same gameplay for everyone; this changes your ship and armor colors and your callsign.
// Every ace wears full, practical flight armor.
export const HEROES = [
  { id: 'valka', name: 'Capt. Valka Thorne', call: 'Gilded Lance', she: 1, main: '#d4a72c', trim: '#7a1418', bio: 'Throneworld interceptor ace. Reigning holder of the Void Crown, Ember Gulf circuit.' },
  { id: 'kade', name: 'Sgt. Kade Morrow', call: 'Anvil', she: 0, main: '#8a93a3', trim: '#d4a72c', bio: 'Iron Vanguard breacher. First through every hull, last one out.' },
  { id: 'isra', name: 'Lt. Isra Vance', call: 'Red Kestrel', she: 1, main: '#c4262e', trim: '#f2ead3', bio: 'Gunship pilot who flew forty sorties into the Hungering Swarm.' },
  { id: 'darian', name: 'Darian Holt', call: 'Ashwing', she: 0, main: '#565e6e', trim: '#ff8a1a', bio: 'Ash Wastes scout pilot. Outran the Skarrak war-rigs twice.' },
  { id: 'ysolde', name: 'Marshal Ysolde Karr', call: 'Iron Saint', she: 1, main: '#e8e2d0', trim: '#7b3fe4', bio: 'Commands the orbital lance batteries. Never misses twice.' },
  { id: 'tomas', name: 'Tomas Reyes', call: 'Nightjar', she: 0, main: '#2f6db5', trim: '#ffd75e', bio: 'Void-runner and rescue flier. Brought home every downed ace.' }
];
export function heroById(id) { return HEROES.find((h) => h.id === id) || HEROES[0]; }
