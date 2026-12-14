# VOID CROWN

Grimdark arcade missions that run in a phone browser with nothing to download.
Fly as one of six ace pilots through **10-second missions**: boarding actions, turret defense, tank duels, dogfights, drop-pod landings and flagship assaults. Tap **Remix** to change any mission, or **Make** your own from a sentence. You have to beat your own mission before you can share it, and a share link opens straight into play.

**Play:** https://ripwillow.github.io/voidcrown/

> **Original fan-inspired setting.** VOID CROWN is an independent game with its own original factions, characters, names and artwork, all drawn in code. It is inspired by the broad grimdark sci-fi genre, is **not affiliated with, endorsed by or connected to any game publisher**, and uses no third-party trademarks, logos or designs.

## The setting
The **Throneworld Dominion** holds the line against three enemies. Each season its best pilot wins the **Void Crown**.
- **Iron Vanguard**: armored super-soldier knights of the Dominion. Gunmetal and gold.
- **Skarrak Raiders**: a brutish green warband of scrap buggies, raider bikes and war-rigs.
- **The Hungering Swarm**: a devouring alien brood of swarmers, stalkers and a brood queen.
- **The Hollow Choir**: warp-cult heretics, warp wraiths and the cult dreadship.

**Playable aces** (cosmetic only, everyone plays the same; all wear full, practical flight armor):
Capt. Valka Thorne "Gilded Lance", Sgt. Kade Morrow "Anvil", Lt. Isra Vance "Red Kestrel", Darian Holt "Ashwing", Marshal Ysolde Karr "Iron Saint", Tomas Reyes "Nightjar".

## 20 starter missions
| Mission | Goal |
|---|---|
| Corridor Purge | Boarding action: blast 10 boarders out of the corridor. |
| Hold the Gate | Aim the gate turret and stop the swarm reaching the wall for 10s. |
| Iron Duel | Tank duel: dodge the raider war-rig's shells and break its 10-point hull. |
| Dogfight Over Vex | Shoot down 8 raider fighters on your tail. |
| Hunger Tide | Survive three swarm waves with your guns blazing. |
| Drop Pod Down | Dodge rising flak and land on the pad once it lights up. |
| Skarrak Road War | Switch lanes to escape the raider convoy. |
| Rift Runner | Outrun the warp wraiths and dive into the rift exit. |
| Relic Leap | Leap over shockwaves and grab 4 relics. |
| Orbital Lance | Tap 11 targets to call down the orbital strike. |
| Void Minefield | Thread the drifting mines and reach the beacon. |
| Barrel Roll | Roll between lanes as the asteroid field speeds up. |
| Titan Footfall | Jump every shockwave from the war-titan's stomps. |
| Meltdown Sprint | Weave the reactor bars and reach the blast door. |
| Downed Aces | Swoop down the lanes and rescue 5 downed pilots. |
| Shell Storm | Get out of every red circle before the shells land. |
| Shield Wall | Turret defense: drop 12 raider bikes before they hit the wall. |
| Heretic Purge | Tap 10 heretics, never your own troopers. |
| Asteroid Run | Grab salvage between the rocks and score 19. |
| Flagship Assault | Boss fight: break the renegade flagship's 11-point hull. |

## How it works
- Every mission is a small JSON **recipe** (rules, numbers, faction), never code. One fixed runtime (`js/engine.js`) plays every recipe, so shared missions are safe and always behave the same way.
- **Mechanics:** fly (drag), jump, lane switching, tap targets, and a **gate turret** you aim by touch. Auto-fire and spread fire, **swarm waves**, hunters that respawn, telegraphed **artillery** blast zones, a **boss ship** (flagship or war-rig) with a hull bar that fires back, **drop-pod landings**, **allies** you must not hit, mines, pickups, deadly walls, drift, speed ramp, and destroy / boss / survive / recover / reach / score goals.
- **Quick Make** (`js/maker.js`) is an offline keyword parser, not AI. Words like boarding, tank, turret, dogfight, swarm, warp, raiders, knights, lasers, missiles and ace map to mechanics and factions. An autopilot (`js/bot.js`) then plays the mission and eases the difficulty until it can be beaten. `generateGame(prompt)` is the one function to swap for a real AI endpoint later, and its output goes through `normalize()` either way.
- **Sharing:** the whole recipe is encoded into the link (`#g=...`, about 100 to 170 characters). No backend, no accounts, no trackers, no external requests. My Missions, best times, your ace and nickname are stored in localStorage (`vc.*` keys).
- **Monetization hooks:** `js/ads.js` is a no-op ad abstraction (gameplayStart/Stop, interstitial, rewarded) with untested adapters for the CrazyGames and Poki SDKs. "Get more sparks" is a placeholder.
- Installable PWA (manifest plus service worker); works offline after the first visit.

## Run locally
```
node tests/serve.js 8765        # then open http://127.0.0.1:8765/
```
No build step: plain ES modules and Canvas 2D. All sound is synthesized with WebAudio.

## Tests
```
node tests/sim.test.js           # headless logic: all starters winnable and losable, Quick Make prompts, share codes
npm i -D playwright && npx playwright install chromium
BASE=http://127.0.0.1:8765/ node tests/browser.test.js   # 390x844 touch phone, headless Chromium
```

Forked from PocketArcade (same engine, re-themed and extended).
