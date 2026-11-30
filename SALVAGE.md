# Project War: shelved 2026-11-29

The side-scroller is shelved. Its last state is kept on the branch `archive/side-scroller`, and the live page keeps running as it is.
This file lists what can move to a new game in the vein of RuneScape: a 3D or 3/4 world, click to move, tick-based combat, skills, equipment and inventory, NPCs, and a shared world.

## Moves over as is (the valuable part)

| Asset | Where | What it is | Notes for the new game |
|---|---|---|---|
| Character rig | `rig/model3d.js`, `rig/humantest.js` | Live 3D human models: 24 heads, 23 bodies, 10 liveries, 5 metals, 6 weapon kinds (sword, two-hander, axe, mace, spear, dagger), 3 shields, armor tiers, rank variants, Motley's own build | The biggest asset. It already renders in 3D, so any camera works. Today one fixed side camera reads each figure back into a pixel canvas. In a 3D world, put the models straight into the three.js scene instead: simpler and much faster. `humantest.js` is a minified bundle (three.js plus the character kit); `model3d.js` is the readable layer over it. |
| Animator | `animator/`, artifact a1a9a396-555a-4c90-b845-a63c30e440e4 | The keyframe editor: types, Load built-ins, Knock up, Use in game, a library synced to the artifact database | Works for any camera; add a camera angle control to check poses from above. The CLAUDE.md rule pattern (type + hook + fallback + built-in) carries over. |
| Animations | `game/anims.json` (43) | 17 attacks, idle, walk, hurt, block, parry, clash, dash, jump, stun, shield up, bash, carry, launched, charge, falling | Fit RS-style combat (one attack per weapon style). Missing: skilling (chop, mine, fish, cook, smith), run, emotes, sit, death from other angles. |
| Saves and login | `server/worker.js`, `server/token-worker.js`, `game/discord.js`, `game/cloud.js` | Discord Activity login, saves in D1 by Discord token, public profiles | Ready to reuse. Free plan. |
| Multiplayer room | `server/party-room.js` | Durable Object WebSocket relay (SQLite class, free plan) | A starting point. A shared world needs an authoritative server: a tick loop in a Durable Object per world or region. |
| Sound | `game/sfx.js` | Procedural Web Audio: swing, heavy swing, hit, crit, clang, parry, block, hurt, kill, step, level up; mute | Reuse; add skilling sounds the same way. |
| Deterministic helpers | `game/sim.js` (`makeRng`, `hash32`, fixed step) | Seeded random and hashing | RS combat is tick-based (0.6 s), which suits a deterministic server sim. |
| Build and tests | `build.mjs`, `package.json`, the `*tests.mjs` files, Playwright checks | esbuild to one HTML file, Discord client ID at build, test harness | Copy the setup. |
| UI look | `game/template.html` CSS, Pixelify Sans | Blue window panels, character sheet, bag, Book of Swords layout | The style carries over; the layouts get rebuilt for RS screens (inventory grid, equipment, skills, chat). |

## Moves over with rework

- **Items** (`game/items.js`): item shape, cleaning network or save data, bag, sell, equip slots. RS uses fixed items with stat bonuses rather than random rolls; switch to fixed named items (the code already has the pieces). Accessory traits could become RS-style special items.
- **Profile and progression** (`game/run.js`: `newProfile`, `fromJSON`, `derive`, XP curve): the save and clean-up pattern carries over. RS-style per-skill XP replaces the single level.
- **Weapon table** (`CFG.weaponClasses` / `weapons` in `sim.js`): damage, reach, one- or two-handed per weapon; a base for RS attack speed and bonuses.
- **Camp stations** (Smith, Trainer, Style, Book, cart) map to a town: smithy, trainer, shops, bank, a board of players.
- **Designs**: Motley as a roaming NPC with choices; the Cursed Forest area, its monsters and the Rootmother boss (mockup artifact 110a75bb-57c4-4c19-9678-0ec63fab4a94); chests and the thief.

## Doesn't move

- The combat sim and enemy AI (`game/sim.js`: lane movement, spacing, juggling, grabs, guard zone), the wave run (`run.js`), camp UI layout (`runui.js`), party snapshot sync (`party.js`, built around this sim), side-view art (`camp.js`, `backdrops.js`), campaign stage.

## What the new game needs that doesn't exist yet

A world: terrain or tiles, a camera, click-to-move pathfinding. Skills and resource nodes. NPCs and dialogue. Shops and a bank. Chat. A persistent shared-world server. Monster models: the rig is humans only.
