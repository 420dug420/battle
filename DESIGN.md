# Project War: decisions for upcoming work

## Classes (back burner until the user says so): mage, flame blade, musketeer, troglodyte (later)
- Unlocked at **level 10**; players are classless before that.
- **Hard locks** on weapons and armor per class (a mage can't wear plate, a musketeer needs a musket).
- Can change class later **for a lot of gold**.
- Active skills: a **shared pool**, and each class has **one signature skill**.
- **Mage**: aimed ranged spells (mouse aims, projectiles travel); spells cost **cooldowns only** (no mana).
- **Musketeer**: charged shots (hold to charge, release to fire). The musket is also a **melee weapon**: **3 melee hits load one shot**.
- **Flame blade**: on the first death of a run they don't die: they stand back up with a **flaming blade for 30 s** doing bonus damage. Can also be **activated by hand on a 5-minute cooldown**.
- **Troglodyte** (later): feral (fast, clawing, climbing) **and** cave dweller (clubs, rocks, tough skin).
- **Enemies get classes too**, as new enemy types (enemy mages, musketeers...).

## Active skills on E (next to build), bought at the Trainer
First set: **Charge** (rush forward, knock enemies down), **Second wind** (restore stamina and some HP), **Whirlwind** (spin attack all around), **Grapple hook** (spear-on-a-rope pull, in the spirit of a classic fighting-game "get over here").

## Burning village (after skills)
- New map with **spearmen, shield-wall troops and berserkers**.
- **Fire spreads over the waves, shrinking the field, and never resets**: it keeps closing in, pushing the party to vote to leave.

## Book of Swords / profiles (later)
Players will set: a title/epithet, company banner and logo, a short bio line, pinned achievements.

## Wanted features (decided 2026-11-27, not built yet)
- **Sieges**: the endgame mode, up to 5 players attacking a fort (ladders, ram, archers on the walls, a gate to break).
- **Living camp**: hirelings idle and spar at the fire, and offline players appear as ghosts in camp.
- **Rare named weapons** as drops (no crafting).
- **Weather and time of day**, random per run (rain slows, night shrinks vision, fog hides archers).
- **Spectators**: people in the voice channel who aren't playing watch live and cheer, giving the party small buffs.
- **Bosses** with phases and arenas, as rare encounters (a warlord who calls reinforcements, a giant you climb).
- **Dynamic music** that swells with wave intensity and style rank.
- **Companies**: cosmetic only for now (name, banner).
- **Destructible battlefields**: cosmetic breakage only (fences, carts, braziers).
- **AI director**: watches how the party is doing and shapes the next waves both ways (mercy when struggling, ambushes when cruising).

## Not now / later
Persistent world map (later), daily faction war (later), mounted combat (not now), PvP (not now), replays and clips (not now), loot crafting (no).

## Kept as is
- Death penalty: lose the run's gold; gear, levels and skills stay.

## Rule
Every new pose or motion ships with its Animator setup (see CLAUDE.md).

## Overnight build (2026-11-27): choices made without asking
- Active skills: Charge 250 G (8 s), Second wind 200 G (30 s, +25% HP, full stamina), Whirlwind 300 G (10 s, two hits around you), Grapple hook 350 G (9 s, pulls one enemy in, stuns 1 s). Learned at the Trainer; buying one fills an empty E/R slot; swap in Tab.
- Skills cannot start mid-swing, while grabbing, in the air, slamming, carrying or stunned.
- Living camp: the first two hirelings spar near the Hire board, the next two sit by the fire, at most four shown. Up to three other players from the Book of Swords (most recently seen) wander the right side as pale ghosts with "(away)"; refreshed at most every 5 minutes.
- Battlefield: the knight has a fixed greathelm look, the general a crested helm and gilded armor. On line maps hirelings hold a rank just ahead of the nearest player until an enemy is within 130 px.
- Difficulty check (crude bot that can't parry, leather armor): level 1 solo dies on wave 3; level 6 with 2 hirelings dies on waves 5-7; level 10 with 3 hirelings reaches waves 8-10. Left as is (hard, as asked).
- Backdrops: Training Fields is now a dead moor under a black sun with a far city of spires, gallows and skulls on pikes. Battlefield is a storm with a castle burning on the hill and the enemy host on the ridge. All original pixel art.

## Dungeon and progression (decided 2026-11-29, not built yet)
- **Dungeon mode**: a separate mode beside the wave run (camp offers both). Linear rooms, left to right; the door opens when the room is cleared. About 10 minutes per dungeon. Ends with a boss room, then a treasure room.
- **First dungeon**: cursed forest. Enemies are new monsters (not the army types). Features: secret rooms and breakables (barrels, crates, urns). No traps, no keys.
- **Multiplayer**: one shared camera; the door opens when all living players stand at it.
- **Death**: same as the wave run: lose the run's gold, keep gear and levels.
- **Motley**: the first random-encounter NPC. Halfway through each run there is an event with her; players make a choice, and it has consequences.
- **Progression**: gold and gear come too fast. Fix with a steeper curve (higher prices and less gold), not a new system. Target about 25 hours to level 20.
- **After the dungeon**: itemization and loot.
- 4 new 1H attacks added to the library as selectable styles (no role): Harvest Moon (knock up), Crescent Sweep, Falcon Dive, Wolf Fang.

## Itemization v1 (built 2026-11-29)
- Rolled gear: weapon, armor and shield items roll a base, a rarity (Common, Magic, Rare, Epic, Legendary: 0/1/2/3/3 bonus stats, legendary x1.5 and a name) and random stats (damage, HP, stamina, speed, regen, armor, gold found, XP). Stats grow a little with the wave it dropped at.
- Mail and heater drop from wave 5, plate and kite from wave 10, so luck can't skip the Smith.
- Two accessory slots. Each accessory has one trait: Cricket's Garter (double jump), Ogre's Knuckle (throws x3), Leech Tooth (+2 HP per kill), Hedgehog Brooch (3 thorns damage), Dead Man's Ring (survive one killing blow per run), Blood Pact Locket (+40% dmg under 30% HP), Juggler's Bell (+50% vs airborne), Wind Anklet (free dashes), Gambler's Die (kill gold x0 or x2), Magpie Feather (better rarity odds).
- Drops: every chest gives each player an item; tank 6%, elite 30%, knight 60%, general 100% per player (bosses roll luckier). Per player, auto-collected.
- Choice made without asking: run loot works like run gold. Leaving keeps it, dying loses it.
- Bag holds 30; a find into a full bag sells on the spot. Sell from the bag (B, or the button on the Tab sheet).

## Horror fishing game (built 2026-11-30, page `fish/boat.html`, code in `fish/`)
Side view on a boat. Project War is shelved on branch `archive/side-scroller`; its mercenary rig, Animator and fish library are reused.
- **Player** (`player.js`, no DOM): walk, run, jump, stand on crates/rails/the wheelhouse roof, climb ladders (W/S), go over the rail, swim, haul back aboard at the stern ladder (auto-rescue after 12 s). Layout comes from `info.col` built in `boat3d.js`.
- **Fishing** (`fishing.js`, no DOM): a living sea of fish and crawlers around the boat; baits (worm, shrimp, cut, chum, lure, live) with appeal by species; crab pots with five minigames (tie, bait, heave, soak, haul); rod with cast charge, wait, bite, fight (tension, stamina, run/surge/dive, snap makes the fish flee); hold, freshness, selling at the quay.
- **Monster**: rare, more likely in the abyss, at night, with live bait. It takes the hooked fish, tows the boat, slams the hull; crew harpoons (cap, bleed) plus reeling kill it; the carcass is towed to the quay.
- **Art** (`seaart.js`): sky, horizon, water volume per biome, surface, weather, grade. **Boat** (`boat3d.js`): hull textures, dressing.
- **Animations** (CLAUDE.md rule, all four parts done): climb, swim, cast, reel, brace, haul, harpoon, with built-ins and Animator entries.
- **Controls**: A/D walk, Shift run, Space jump, W ladder/climb aboard, E use (helm/pump/pots/winch/sell), R rod, Q/Z bait, hold F to charge a cast, Space strikes and reels, S sinks the lure, H harpoon, C pot cam, [ ] switch pot.
- **Not built**: rival boats and boarders, a wheelhouse interior, saving progress.
- **Refinement (2026-11-30, evening)**: seabed several times deeper (shallows 14 to 55 m, kelp to 190, open sea to 900, the Deep 1200 to 5000); depth drawn as 34·d^0.72 pixels so it reads as deep; the lure sinks 2 m/s (4 holding S, to 900 m). Monsters are huge (Ironmaw 18 m, Megalodon 36, Leviathan 46, Pale Behemoth 70; the boat is 14), drawn at true size, and the view zooms out to fit one. Art: far parallax ridges, caustics, fog bands, bloom, monster bubbles and shading.
- **Cast and line (2026-12-01)**: the camera sits exactly on the lure from the cast to the bite (critically damped, very stiff in flight) and leans toward the landing spot while charging. The lure is now visible in flight (an arc above the sea, starting at the rod tip), rides the real wave height near the surface and the still water below. Lines hang with a sag in proportion to their length instead of a fixed offset, so big waves no longer whip them.
- **Progress** is kept in the browser (localStorage key `horror-fishing-save-v1`): gold, upgrades, baits, hold, stats, boat place, fuel, hull, time of day; "New game" erases it. **Back end checked 2026-12-01**: the deployed `project-war` Worker matches `server/worker.js`, D1 `players` matches the code (1 row). Nothing server-side is wired to the fishing page yet: it needs Discord sign-in in `boat.html`, a route serving it from the Worker, and a `fish_saves` table.
- **Fight rework (2026-12-01)**: one meter on screen in a fight, line tension (0..1, snaps at 1). W lifts the rod, S lowers the tip (`R.rodA`). The fish has modes pull, run, dive, jump, erratic. In jump and erratic the rod must be down, in all others up; wrong posture raises tension. Reeling during run raises tension; reeling in any other mode with the right posture lets it decay, far slower for big fish (and monsters). The fish keeps the side it was hooked on (no crossing the boat). Under 5 m from the boat it is caught. Reeling with no fish on brings the lure up toward the surface.
- **Catching and mounts**: fish of 1 m or more hang from the rigging mounts (3 at start, upgrade slot `rack`: Long spar 5, Gantry 8, rendered by `boat3d.js` as `info.mounts`); smaller ones, or any once the mounts are full, are held overhead (`catchup` pose, Animator type "Hold a catch overhead") and then go in the hold. Selling at the quay pays for hold and mounts. Mounts are saved. The rod lift is an offset on the reel/brace poses, so Animator-made versions get it too.
- **Checked by eye**: pull, run, dive, jump fights, tension meter alone on screen, three fish on the spar, small fish held up. **Not checked**: erratic and big-fish landing on the mounts in a real fight, the Long spar and Gantry looks, the held-fish hand position (it sits on top of the raised arm), the lone `alongside` state is now unreachable.
- **The docks and the joined game (2026-12-02, `fish/dockdata.js`, `fish/dockart.js`, `fish/boatview.js`)**: the page now starts on a quay with no boat. World x, like the sea: land ends at x -10 (a wall), a pier runs to x 28, a bought boat is tied at x 10 beside it (drawn behind the pier). The camp's tents and station props from the mercenary game (`game/camp.js`, now exporting its art pieces) stand on the shore at twice their size: Book of Swords, Trainer, Smith, Weapon rack, Hire board, Mission cart; plus a fish market (E sells hold and mounts, bait buttons work) and a boatyard (500 G, `DOCK.boatPrice`). Fishing from the pier end uses the same rod and fight; no monsters and no mounts on the docks without a boat (`F.noMonsters`, `F.hasBoat`, `F.atDock`). Boarding: E at the gangway (x 10). Back ashore: G anywhere on the boat when it is beside the pier and slow (`atMoor`). Falling in at the dock hauls you out after 1.8 s.
- **How the two games share a page**: `dist/boat.html` carries the whole mercenary page (`dist/arena.html`) as a string and mounts it in a same-origin frame (`srcdoc`, `data-pw-embed`) over the canvas, created 1.2 s after load and hidden (`display:none`). In that mode `game/app.js` hides its own header, side panel and stage and publishes `window.PWAPI` (`state`, `gold`, `setGold`, `open(station)`, `panelOnly`, `focus`). A tent calls `PWAPI.open(id)`: the menu appears over the dock (transparent frame, `panelonly`), the first time through character creation. The cart opens the map list, Depart runs the real mission in the frame with the real combat, and when the run is over and the camp phase is back the frame hides and the dock returns. Gold is one pot: the camp's profile (`pw.run.profile`) is the truth, the dock page copies it into `F.gold` each frame and writes changes back. Saves: `horror-fishing-save-v1` v2 adds `owned`, `loc`, `pz`; a v1 save is treated as having a boat and its gold is added to the pot once.
- **Not joined yet**: the live Discord Activity page (`docs/index.html`) is still the mercenary page alone. Inside the dock page the Discord sign-in, party rooms and server saves do not run (the frame is nested and has no Discord frame id), so missions there are solo and local. `ghostLoad` is off when embedded. Seen working in a headless browser: walking the dock, opening a tent menu and creating a fighter, a mission started from the cart and ended by death with the result screen back to the dock, gold both ways, selling, buying and boarding the boat, tying up with G, casting and landing a fish from the pier end. Not checked: the other tents' menus in the dock view (Book, Smith, Weapon rack, Hire), a mission won by clearing waves, the pier at night, a boat larger than the starting hull at the mooring.
