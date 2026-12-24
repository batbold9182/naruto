# Plan

What's done, what's next, and what's parked. Details of how things work live in ARCHITECTURE.md; this file is only the to-do list.

## Arena effects (VFX)

| Step | What                              | Status                                           |
| ---- | --------------------------------- | ------------------------------------------------ |
| 1    | Element effects                   | ✅ Done                                          |
| 2    | Hits land                         | ✅ Done                                          |
| 3    | Animation director (HP at impact) | ✅ Done                                          |
| 4    | Sign bubbles                      | ✅ Done — manual check pending                   |
| 5    | Sound                             | ⏸ Skipped for now                                |
| 6    | Fusion and signature visuals      | 🔨 In progress (6b: only Ōka Shōten's leap left) |

### 1. Element effects ✅

- `vfx/registry.ts` (`resolveVfx`) picks a look per jutsu: element defaults, then per-effect entries.
  - Fire: fireball with embers and a burst.
  - Wind: crescent slashes.
  - Lightning: zig-zag bolt and a screen flash.
  - Water: water ball with droplets and a splash.
  - Earth: spinning rock with dust.
  - None: chakra orb.
  - Per-effect entries: kunai, shuriken, clone, substitution, water wall and earth wall.
- `vfx/VfxPlayer.ts` plays a cast: the motion from `vfx/motions/`, then the impact from `vfx/impacts/`; `pixi/Particles.ts` is the particle system (capped at 300 particles).
- Optional effect art: `art-private/fx/<effect>.png`, then `art/fx/<effect>.png`, replaces the drawn shapes. It's preloaded during the countdown.

### 2. Hits land ✅

- On impact the target flashes, shakes and gets knocked back, and a damage popup appears.
- The screen shakes, more for counters and for big hits (60 damage or more).
- Reduced-motion users get lighter effects.

### 3. Animation director ✅

- ~~`game/hpDirector.ts` holds the target's displayed HP from the cast until the arena reports the impact.~~ Replaced:
  the server now lands hits 0.8 s after the cast (`hitLanded`), when the arena shows them.
  - If no impact is reported, it releases after 1.2 s.
  - Story battles only; dojo HP updates instantly.
- Every HP display reads `shownHp(state, side)`.
- Projectiles, slashes and bolts launch after a 120 ms wind-up lunge.

### 4. Sign bubbles ✅

- Romaji bubbles appear above each fighter: blue for the player, red for the opponent.
- When the jutsu fires, the row bursts upward. When the sequence times out, it fades.
- Manual check by the user is pending.
- Possible tweak: cap the opponent's row, which can reach 8 bubbles when the bot weaves a wrong sign and keeps going.

### 5. Sound ⏸ (skipped for now)

When picked up again:

- Sound effects first, music later.
- Use Howler.js.
- Audio files: `art-private/sfx/` or `art/sfx/`, found with the same `assetProbe` lookup as the art.
- Sounds for sign lock-in, cast, the hit for each element, guard, KO, countdown and "Start!".
- A volume or mute setting, remembered in localStorage.

### 6. Fusion and signature visuals 🔨 (in progress)

**Progress on 6b (shared motions):**

| Motion      | Status | Used by (registry)                             | Notes                                                                                         |
| ----------- | ------ | ---------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `rush`      | ✅     | Rasengan, Chidori, Raikiri                     | `stopShortX` with `RUSH_GAP`, `Fighter.dash` / `hold`                                         |
| `volley`    | ✅     | Hōsenka                                        | `volleyShots`, 5 shots staggered 70 ms                                                        |
| `ground`    | ✅     | Sabaku Kyū, Sabaku Sōsō (sand), Tsūga (spikes) | `drawEruption` rises, then sinks (`fadeAway`); `eruption: "sand" \| "spikes"` in the registry |
| `wave`      | ✅     | Shock Wave (water color), Mud Flow             | `stopShortX`, `drawWave`; grow → roll → collapse                                              |
| `shockwave` | ✅     | Ōka Shōten                                     | `stopShortX`, `drawCracks` grown by redrawing                                                 |
| `vortex`    | ✅     | Firestorm                                      | `stopShortX`, `drawVortex` travels and spins                                                  |

All six motions are done (PRs #14–#16). The maths is in `vfx/geometry.ts`, the drawings in `vfx/shapes/`. Travel times are guarded by tests: a motion's `travelMs` must stay under the HP director's `MAX_HOLD_MS`, or HP drops before the hit.

**Still open in 6b:**

- ✅ **Impacts:** `dome` (Rasenshuriken), `frost` (Ice Storm), `steam` (Fizzle), `arcs` (Chidori, Raikiri, Shock Wave) and `implode` (Sabaku Sōsō in sand, Wild Lion's Mane in white) are animated in `vfx/impacts/`. `arcs` and `implode` move less with reduced motion (`kit.calm`).
- ✅ **Refactor** ([issue #17](https://github.com/batbold9182/naruto/issues/17)): one `stopShortX` (default `STOP_GAP`, rush passes `RUSH_GAP`), and `placeOnGround` / `fadeAway` in `VfxPlayer`, used by vortex, shockwave, wave and ground. Also fixed: the opponent's Firestorm flew away from the player.
- ✅ **Split `VfxPlayer`:** all 13 motions live in `vfx/motions/<name>.ts`, picked from `MOTIONS: Record<VfxMotion, Motion>` (the compiler refuses a motion with no entry). Shared helpers are in the motion kit (`motions/kit.ts`: `placeOnGround`, `fadeAway`, `windUp`, `trail`, `makeProjectile`, `flyTo`, `wait`). `VfxPlayer` went from ~570 lines to ~150.
- ✅ **Impacts the same way:** every impact (the 6 element defaults and the 5 above) lives in `vfx/impacts/<name>.ts`, picked from `IMPACTS: Record<VfxImpact, Impact>`; `ring` moved into the kit. `VfxPlayer` is now only `play()` (~35 lines).
- ⬜ Ōka Shōten's leap (`Fighter.hop`); today Sakura punches with the normal wind-up lunge.
- Projectile shapes: `spiral` (Rasengan) and `windShuriken` (Rasenshuriken) are in use; `shard` (Ice Storm) too; `sandHand` waits for 6c.
- ⬜ **Looks still missing** (they fall back to their element default): Jiraiya's Toad Oil Flame Bullet (`gamayu_endan`) and Lava Burst. Plus a test that every signature and fusion has its own entry in `VFX_BY_EFFECT`.

**Goal:** each of the 6 fusions and the 10 character signature jutsus is recognizable (the Academy Ninja's kunai, shuriken and substitution already have their own) at a glance. Big moves get a build-up, so they feel different from a kunai.

**Today:** the build-up, tiers and banner (6a) don't exist yet. Signatures without an entry still fall back to their element default. Fusions are drawn 1.4× bigger. The arena doesn't know which two jutsus a fusion came from: the server sends `fusedFrom`, but `ArenaEffect` drops it.

**Testing a look by hand** (until the dev gallery exists): in a battle, after the intro dialogue, run in the browser console:

```js
const url =
  performance
    .getEntriesByType("resource")
    .map((e) => e.name)
    .find((n) => n.includes("/src/store/gameStore.ts?")) ?? "/src/store/gameStore.ts";
const { gameStore } = await import(url);
gameStore.getState().addEffect({ jutsuId: "oka_shoten", from: "opponent", damage: 60, counter: false, guarded: false });
```

`from` is `"me"` (you cast at the opponent) or `"opponent"` (they cast at you); any other value counts as the opponent. It must import the same `gameStore` URL the app uses (Vite adds `?t=` after an edit); a plain import gives a second store the arena never reads. It's visual only: HP is the server's.

#### Tiers (what gets a build-up)

| Tier                   | Which jutsus                                  | Build-up before the motion                                                                        |
| ---------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Basic                  | Kunai, shuriken, common element jutsus, walls | None (today's 120 ms wind-up)                                                                     |
| Signature              | A character's own jutsu with power ≥ 45       | ~350 ms: chakra gathers in the caster's hand, the backdrop dims slightly, a name banner slides in |
| Fusion                 | Any fusion result                             | ~450 ms: two orbs in the parents' element colors spiral together at the hand, then the banner     |
| Weak signature, Fizzle | Kage Bunshin, Fizzle                          | Banner only                                                                                       |

The banner shows the romaji with the English name under it, for example "Rasengan / Spiraling Sphere". It's skipped under reduced motion.

#### New building blocks (shared, reused across jutsus)

- **Motions:**
  - `rush`: the caster dashes to the target carrying the effect in their hand, hits, then hops back. Used by Rasengan, Chidori and Raikiri.
  - `volley`: 3–5 small projectiles fanned out and staggered. Used by Hosenka and Ice Storm.
  - `ground`: an eruption under the target, with nothing flying across. Used by Sabaku Kyū, Sabaku Sōsō, Tsūga and Lava Burst.
  - `wave`: a wall of water or mud rolling along the ground. Used by Shock Wave and Mud Flow.
  - `vortex`: a spinning column travelling along the ground. Used by Firestorm.
  - `shockwave`: a ground slam whose cracks race toward the target. Used by Ōka Shōten.
- **Shapes:**
  - `spiral`: a swirling orb (Rasengan).
  - `windShuriken`: a big spinning ring (Rasenshuriken).
  - `shard`: ice.
  - `sandHand`: Gaara.
- **Impacts** (all ✅, in `vfx/impacts/`):
  - `dome`: an expanding sphere (Rasenshuriken).
  - `implode`: sand squeezes in, then bursts (Sōsō).
  - `frost`.
  - `steam`.
  - `arcs`: crackling lightning that lingers briefly.

#### Signature looks

| Character | Jutsu         | Look                                                                                              |
| --------- | ------------- | ------------------------------------------------------------------------------------------------- |
| Naruto    | Rasengan      | `rush` with a blue `spiral` in hand; grinding spiral particles on contact, big knockback          |
| Naruto    | Kage Bunshin  | Upgraded `clone`: 3 ghosts fan out (today: 1)                                                     |
| Naruto    | Rasenshuriken | Build-up, then a large `windShuriken` projectile; impact `dome` with wind streaks, heaviest shake |
| Sasuke    | Chidori       | `rush` with crackling lightning in hand and arcs along the dash path; `arcs` impact ✅            |
| Sasuke    | Hōsenka       | `volley` of 5 small fireballs                                                                     |
| Kakashi   | Raikiri       | Like Chidori but white-blue and sharper: a single slash streak, brighter flash                    |
| Kakashi   | Tsūga         | `ground`: ninja hounds burst up under the target (placeholder: earth spikes), dust                |
| Gaara     | Sabaku Kyū    | `ground`: sand rises around the target and closes                                                 |
| Gaara     | Sabaku Sōsō   | Sabaku Kyū, then an `implode` squeeze, a big dust burst and heavy shake                           |
| Sakura    | Ōka Shōten    | Caster leaps and punches the ground, `shockwave` cracks run to the target, rocks fly up           |

#### Fusion looks

All fusions open with the merge build-up (two parent-colored orbs spiral together).

| Fusion     | Elements          | Look                                                                                                                                                  |
| ---------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Firestorm  | Fire + wind       | `vortex`: a spinning fire tornado crosses the ground, embers                                                                                          |
| Shock Wave | Water + lightning | `wave` of water with lightning `arcs` riding on it                                                                                                    |
| Mud Flow   | Water + earth     | Brown `wave`, droplets and dust on impact                                                                                                             |
| Lava Burst | Earth + fire      | `ground` eruption of orange rock under the target, embers and glow                                                                                    |
| Ice Storm  | Wind + water      | `volley` of ice `shard`s, `frost` impact                                                                                                              |
| Fizzle     | Fire + water      | The orbs meet and puff into `steam` at the caster with a gray "Fizzle…" banner; nothing is thrown (today: a small orb turns to `steam` on the target) |

#### Plumbing

- Pass `fusedFrom` through `bindSocket` to `ArenaEffect`, so the merge build-up knows the parent colors.
- `resolveVfx` adds a `tier` and the new motion, shape and impact fields. Effect entries are keyed by the jutsu's `effect` id, as today.
- Raise the HP director's failsafe from 1.2 s to about 2 s, because a build-up plus a rush is longer. Normally HP still drops at the reported impact.
- Art: `art-private/fx/<effect>.png` replaces the drawn shape as today, for example `rasengan.png` or `ice_storm.png`.
- A data-driven test: every jutsu in the shared data must resolve to its own entry or a deliberate element default, so a new jutsu can't silently turn into a plain orb.

#### Dev VFX gallery

A dev-only panel in the battle screen, next to "DEV: SKIP BATTLE", with a button for each jutsu. A button plays that jutsu's effect from either side without fighting, so every look can be checked by hand in a few seconds. It isn't included in production builds.

#### Order (each slice is tested and checked in the browser before the next)

1. **6a. Plumbing and gallery:** `fusedFrom` in effects, tiers, the build-up (charge, dim, banner), the dev gallery, the coverage test and the failsafe change.
2. **6b. Shared motions:** `rush`, `volley`, `ground`, `wave`, `vortex`, `shockwave`, and the new shapes and impacts.
3. **6c. Signatures:** the 10 entries above, built from 6b.
4. **6d. Fusions:** the merge build-up and the 6 looks.

## Characters and jutsus

| Item                                                                                                                                                                                | Status                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rock Lee (`lee`): taijutsu only, Leaf Hurricane and Primary Lotus (both `rush`), unlocked by stage `ch1-7` "Springtime of Youth" after Sakura                                       | ✅ Done (PR #20). No sprites yet: placeholder ninja                                                                                                                         |
| Itachi (`itachi`): fire, water, wind; signatures Dragon Fire (`ryuka`), Amaterasu (fire) and Tsukuyomi (non-elemental genjutsu); stage `ch1-8` "Crimson Eyes in the Mist" after Lee | ✅ Done (PR #24, #26). Sprites and own VFX for all three. Amaterasu burns (20/s for 5 s; counters and guards only change the first second), with black flames on the target |
| Jiraiya (`jiraiya`): fire, earth, water, wind; Toad Oil Flame Bullet, Wild Lion's Mane; stage `ch1-9` "The Gallant Toad Sage"                                                       | ✅ Done (PR #27). No sprites; Toad Oil Flame Bullet has no own VFX yet                                                                                                      |
| Close [issue #19](https://github.com/batbold9182/naruto/issues/19) (Add new character): still open, though Lee, Itachi and Jiraiya are in                                           | ⬜ (on GitHub)                                                                                                                                                              |
| **Jutsu pools:** kunai, shuriken and substitution in `jutsus/default.ts` for everyone (`DEFAULT_JUTSU`); `genin` keeps only stats                                                   | ✅ Done (PR #21)                                                                                                                                                            |
| Per-character folders, a sign allocator script, data files with a schema                                                                                                            | ⏸ Only past ~20–30 characters                                                                                                                                               |

Adding a character: one file in `shared/src/data/characters/`, one line in its `index.ts`, and a way to unlock them (a story stage with `rewards.unlockCharacter`, or `STARTER_CHARACTER_IDS`). Jutsu `id`s and `effect`s must be plain ASCII (`konoha_senpu`, not `konoha_senpū`): the VFX registry matches them exactly. The romaji is where the macron goes.

## Arena art

- **Characters:** `idle.png` for Naruto, Sakura, Gaara and Kakashi (split from one sheet with `scripts/split-sprites.py`) and Sasuke; their `cast`, `hurt` and `ko` states are still missing, so those fall back to `idle`. Itachi and Jiraiya have all poses (`idle`, `run`, `jump`, `cast`, `hurt`, `ko`), split from a grid sheet with `--rows`/`--states`; Pain, Madara and Hashirama are split too, for later. Rock Lee still has none.
- **Backgrounds:** four scenes (`leaf-village`, `valley-falls`, `rain-village`, `ruins`), split with `scripts/split-backgrounds.py`. Each battle picks one at random (`BACKGROUNDS` / `randomBackground` in `arena/sprites.ts`).
- **To check:** the floor line sits at different heights in different backgrounds, so fighters may float or sink on some. Fix by cropping the images or by a per-background ground offset.
- **Later:** a background per story stage instead of a random one.
- All of this art lives in the git-ignored `art-private/`; only the scripts are committed.

## Later roadmap (not started)

- **Webcam recognition, stage A:** MediaPipe hand landmarks feeding a small landmark classifier, which replaces the keyboard fallback.
- **Accounts and progress in Postgres:** story progress moves from localStorage to the database.
- **Codex:** a browsable list of jutsus, signs and fusions.
- **PvP duels:** human against human, using the StoryBattle room shape.
- **CD:** not needed yet. CI (GitHub Actions) is in place, and `master` only accepts changes through a pull request whose checks pass.
- **Dependabot PRs open:** ESLint 10 (`eslint` #9, `@eslint/js` #12; merge together), `eslint-config-prettier` 10 (#11), Vite 8 (#10, a major upgrade: test the dev server and build), GitHub Actions (#7), minor/patch group (#18). Check each one's CI before merging.
- **Game content stays in the repo** (TypeScript, reviewed and tested in CI). The database is for player data first: progress, unlocks, accounts.
