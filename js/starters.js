// Built-in starter missions. Each one is checked by tests/sim.test.js: the autopilot must be able
// to win it and it must be losable.
const S = (o) => Object.assign({ by: 'Void Crown' }, o);
export const STARTERS = [
  S({ t: 'Corridor Purge', th: 'vanguard', ctl: 'drag', win: 'kills', n: 10, dur: 10, fire: 2, wave: 2, hz: 0 }),
  S({ t: 'Hold the Gate', th: 'swarm', ctl: 'turret', win: 'survive', dur: 10, fire: 1, wave: 2 }),
  S({ t: 'Iron Duel', th: 'raiders', ctl: 'drag', win: 'boss', n: 10, dur: 12, fire: 2, boss: 1, hz: 1 }),
  S({ t: 'Dogfight Over Vex', th: 'void', ctl: 'drag', win: 'kills', n: 8, dur: 12, fire: 2, en: 2, hz: 0 }),
  S({ t: 'Hunger Tide', th: 'swarm', ctl: 'drag', win: 'survive', dur: 9, wave: 3, fire: 1, hz: 0 }),
  S({ t: 'Drop Pod Down', th: 'dominion', ctl: 'drag', win: 'goal', dur: 10, drop: 1, hz: 2 }),
  S({ t: 'Skarrak Road War', th: 'raiders', ctl: 'lanes', win: 'survive', dur: 10, hz: 2, ramp: 1 }),
  S({ t: 'Rift Runner', th: 'choir', ctl: 'drag', win: 'goal', dur: 10, en: 2, hz: 1 }),
  S({ t: 'Relic Leap', th: 'vanguard', ctl: 'jump', win: 'collect', n: 4, dur: 12, grav: 0.6, hz: 1, co: 2 }),
  S({ t: 'Orbital Lance', th: 'dominion', ctl: 'tap', win: 'taps', n: 11, dur: 10, tg: 2, hz: 0 }),
  S({ t: 'Void Minefield', th: 'void', ctl: 'drag', win: 'goal', dur: 10, bnc: 3, hz: 0 }),
  S({ t: 'Barrel Roll', th: 'void', ctl: 'lanes', win: 'survive', dur: 10, hz: 2, spd: 1.2, ramp: 1 }),
  S({ t: 'Titan Footfall', th: 'ash', ctl: 'jump', win: 'survive', dur: 10, hz: 2, grav: 1.3 }),
  S({ t: 'Meltdown Sprint', th: 'forge', ctl: 'drag', win: 'goal', dur: 10, walls: 1, hz: 1 }),
  S({ t: 'Downed Aces', th: 'ash', ctl: 'lanes', win: 'collect', n: 5, dur: 12, hz: 1, co: 2 }),
  S({ t: 'Shell Storm', th: 'ash', ctl: 'drag', win: 'survive', dur: 9, stomp: 2, hz: 0 }),
  S({ t: 'Shield Wall', th: 'raiders', ctl: 'turret', win: 'kills', n: 12, dur: 12, fire: 2, wave: 2 }),
  S({ t: 'Heretic Purge', th: 'choir', ctl: 'tap', win: 'taps', n: 10, dur: 10, tg: 1, hz: 2, ally: 1 }),
  S({ t: 'Asteroid Run', th: 'void', ctl: 'drag', win: 'score', n: 19, dur: 10, co: 2, hz: 2 }),
  S({ t: 'Flagship Assault', th: 'dominion', ctl: 'drag', win: 'boss', n: 11, dur: 14, fire: 2, boss: 1, hz: 1, wave: 1 })
];

// One-line goals shown in the README and the mission list.
export const BRIEFS = {
  'Corridor Purge': 'Boarding action: blast 10 boarders out of the corridor.',
  'Hold the Gate': 'Aim the gate turret and stop the swarm reaching the wall for 10s.',
  'Iron Duel': 'Tank duel: dodge the raider war-rig\'s shells and break its 10-point hull.',
  'Dogfight Over Vex': 'Shoot down 8 raider fighters on your tail.',
  'Hunger Tide': 'Survive three swarm waves with your guns blazing.',
  'Drop Pod Down': 'Dodge rising flak and land on the pad once it lights up.',
  'Skarrak Road War': 'Switch lanes to escape the raider convoy.',
  'Rift Runner': 'Outrun the warp wraiths and dive into the rift exit.',
  'Relic Leap': 'Leap over shockwaves and grab 4 relics.',
  'Orbital Lance': 'Tap 11 targets to call down the orbital strike.',
  'Void Minefield': 'Thread the drifting mines and reach the beacon.',
  'Barrel Roll': 'Roll between lanes as the asteroid field speeds up.',
  'Titan Footfall': 'Jump every shockwave from the war-titan\'s stomps.',
  'Meltdown Sprint': 'Weave the reactor bars and reach the blast door.',
  'Downed Aces': 'Swoop down the lanes and rescue 5 downed pilots.',
  'Shell Storm': 'Get out of every red circle before the shells land.',
  'Shield Wall': 'Turret defense: drop 12 raider bikes before they hit the wall.',
  'Heretic Purge': 'Tap 10 heretics, never your own troopers.',
  'Asteroid Run': 'Grab salvage between the rocks and score 19.',
  'Flagship Assault': 'Boss fight: break the renegade flagship\'s 11-point hull.'
};
