# Project War: working rules

## Every new animation gets an Animator setup
Any feature that adds a new pose or motion for a fighter (player, party member, hireling or enemy) must ship with all of these in the same change:

1. **An Animator type**: an option in the type list (`animator/template.html`, `#newtype`), a default name and length in `mkAnim`, and a preview case in `figureAt` (one-shot types also go in `ONESHOT`).
2. **A game hook**: the game asks for it by kind (`playerState()` / the enemy `est` in `game/app.js`, a `st: { kind }` read by `M3.statePose`), so an animation of that type made in the Animator replaces the built-in.
3. **A built-in fallback**: a `STATE_POSE` entry (or a fallback in `M3.statePose`) in `rig/model3d.js`, so the game looks right before anyone animates it; `registerAnim` must file the type as a one-shot (`ONE`) or a loop (`CLOOP`) with a sensible default length.
4. **Load built-ins**: the type is in the Animator's `Load built-ins` list (with a loop length in `BASE_LOOPS` if it loops), so the built-in can be loaded as keys and edited.

Current state types made this way: idle, walk, hurt, dying, falling, clash, parry, dash, jump, shoot, block, stun, shieldup (shield raised), bash (shield slam), carry (carrying a downed ally), launched (juggled in the air), charge, secondwind, whirl (whirlwind), hookthrow (grapple hook) — the active skills. picklock and strut (Motley the thief picking a chest, and her walk; the thief is drawn with the player rig, so it reads the 1H loop). Attacks: built-in styles can be loaded and replaced via `base`; new attacks are Animator attacks ("Knock up" checkbox, stored as `juggle`, makes an attack launch enemies for juggling).

## Other standing rules
- Never anything that costs money: free plans and free tiers only (Cloudflare Worker + Durable Object on the free plan, GitHub Pages/raw).
- The live page is `docs/index.html` (copy of `dist/boat.html`, the docks page with the mercenary game inside it, built with `DISCORD_CLIENT_ID=1575635299189653668 npm run build`; `dist/arena.html` is still the standalone mercenary page, and the branch `backup/mercenary-live-page` holds the commit where it was live); the `project-war` Worker serves it from the repo, so a push updates the game.
- Run `npm test` before pushing.
- Server data: `/data/me` (save, by Discord token), `/data/book`, `/data/profile/<id>` on the `project-war` Worker, D1 `project-war` (id 8cfe8027-14b7-4e81-9404-3b56aef642ca). The Worker is deployed through the Cloudflare connector; keep `server/worker.js` and `server/party-room.js` in step with what is deployed.
