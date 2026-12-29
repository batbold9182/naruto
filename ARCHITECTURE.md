# Architecture

How the code is organized, where to put new things, and how a hand sign and a story battle travel through the system.
Game design lives in [DESIGN.md](DESIGN.md); this file is about the code.

## Big picture

```
                         @naruto/shared  (types, game data, rules, socket protocol)
                        ┌────────┴─────────┬──────────────────┐
                        ▼                  ▼                  ▼
  @naruto/frontend ◄─ socket.io ─► @naruto/server ─ ─► @naruto/database
  (React, browser)                (Node, authoritative)   (Postgres schema, not used yet)
        ▲
  @naruto/handtracking  (hand landmarks → signs, used by the webcam input)
```

- **`shared` is the single source of truth.** Signs, elements, jutsus, characters, story stages, combat rules, timing constants and the socket event types live here. Client and server import the same code, so they can never disagree about what Fire + Wind makes or how much a counter hits for.
- **The server is authoritative.** The client predicts (shows the sign trail, matches jutsus) but the server re-checks every sign and cast, computes all damage, and runs the computer opponent. Never trust the client.
- **Packages import each other only through their `index.ts`** (`import { … } from "@naruto/shared"`), never deep paths.

## Game modes

| Mode      | Where it runs                                  | Who you fight                         |
| --------- | ---------------------------------------------- | ------------------------------------- |
| **Dojo**  | `server/rooms/DojoRoom.ts`                     | Everyone else in the dojo (FFA)       |
| **Story** | `server/rooms/StoryBattle.ts` — one per battle | The stage's computer opponent (`Bot`) |

Every player connects into the **lobby** (`rooms/Lobby.ts`), where nobody can be hit: that covers the menu, story map, dialogue, countdown and results. Opening the Dojo screen moves them into the dojo (`enterDojo`), closing it moves them back (`leaveDojo`). Starting a story battle **moves** them into a private `StoryBattle`; when they leave the battle screen (after a win or loss, or by retreating) they move back to the lobby, fully healed.

## Packages

### `shared/src`

| Path                       | What                                                                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.ts`                 | Public API — re-exports everything below                                                                                                                                        |
| `config.ts`                | Constants: sign interval, sequence timeout, fusion window, KO time, `HIT_DELAY_MS` (ms); `COUNTER_MULTIPLIER`, `DODGE_BOOST`                                                    |
| `types.ts`                 | `Jutsu` (incl. optional `guard` and `burn`), `Character`, `Fusion`, story types (`Chapter`, `Stage`, `StageAi`, `Goal`, …)                                                      |
| `data/signs.ts`            | The 12 signs, romaji, keyboard keys, `isSign`                                                                                                                                   |
| `data/elements.ts`         | Elements, romaji, counter cycle table                                                                                                                                           |
| `data/fusions.ts`          | Which element pairs fuse into what                                                                                                                                              |
| `data/jutsus/default.ts`   | Jutsus everyone has: kunai, shuriken, Substitution                                                                                                                              |
| `data/jutsus/common.ts`    | Jutsus anyone with the right nature can use (walls and Clone have a `guard`)                                                                                                    |
| `data/jutsus/fused.ts`     | Fusion results (no signs)                                                                                                                                                       |
| `data/characters/<id>.ts`  | One character: stats + signature jutsus (`genin.ts` is the starter, basics only)                                                                                                |
| `data/characters/index.ts` | Character list (select-screen order) and `STARTER_CHARACTER_IDS`                                                                                                                |
| `data/story/chapterN.ts`   | One chapter: stages with opponent, AI difficulty, dialogue, requirements, rewards                                                                                               |
| `data/story/academy.ts`    | `ACADEMY`: the Academy's practice fights. Stages like any other, but not in `STAGES`: always open, no rewards, not counted as progress. Each has goals                          |
| `data/story/index.ts`      | `CHAPTERS`, `STAGES` (story only), `STAGE_BY_ID` (story and Academy)                                                                                                            |
| `data/index.ts`            | Registry: `CHARACTERS`, `CHARACTER_BY_ID`, `CASTABLE_JUTSUS`, `ALL_JUTSUS`, `JUTSU_BY_ID`                                                                                       |
| `rules/`                   | Pure logic: `matchJutsu`, `canUseJutsu`, `findFusion`, `fusionOptions`, `fusionChakra`/`secondCastCost`, `beats`/`beatenBy`, `computeDamage`, `dealsDamage`, story/unlock rules |
| `protocol/events.ts`       | Socket event types, `PlayerSnapshot`, `HitLanded`, `CombatState`, `DevCheats`, `BOT_PLAYER_ID`                                                                                  |
| `data/*.test.ts`           | **Data integrity checks** (jutsus per character, story stages, unlocks) — run after every content change                                                                        |

### `server/src`

| Path                               | What                                                                                                                              |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `index.ts`                         | Boot only                                                                                                                         |
| `config.ts`                        | Env → `ServerConfig`                                                                                                              |
| `net/http.ts`, `net/io.ts`         | HTTP (`/health`) and Socket.IO (+ optional Redis adapter)                                                                         |
| `net/connection.ts`                | Per socket: create the `Member`, put it in the lobby, welcome, sync, register handlers (and the dev cheats with `--cheats`)       |
| `net/handlers/`                    | **One file per client event** (incl. `startBattle`, `enterDojo`), listening with `safeOn` so a bad message can't crash the server |
| `game/Player.ts`                   | One player's state (human or bot): resources, signs, cooldowns, last element, guard                                               |
| `game/Resources.ts`                | HP, chakra, regen, burn (damage over time), knockout/respawn                                                                      |
| `game/SignBuffer.ts`               | Recent signs + human-speed / timeout rules                                                                                        |
| `game/Cooldowns.ts`                | Per-jutsu cooldowns                                                                                                               |
| `game/castJutsu.ts`                | Pure cast rules: `checkCast`, `resolveFusion`                                                                                     |
| `game/applyHit.ts`                 | Apply a jutsu to a target: `computeDamage` (counter), dodge boost, then guards, then HP                                           |
| `game/Guards.ts`                   | Active guards: dodge, decoy, shield                                                                                               |
| `game/FlyingHits.ts`               | Attacks in the air: launched by a cast, landed 0.8 s later through `applyHit`                                                     |
| `game/Goals.ts`                    | Counts a practice fight's goals from the hits that landed                                                                         |
| `ai/Bot.ts`                        | The computer opponent: weaves signs, times its casts, reacts to attacks                                                           |
| `ai/choose.ts`                     | Pure: which jutsu or fusion pair is worth most (`scoreJutsu`, `chooseJutsu`, `chooseFusion`)                                      |
| `ai/read.ts`                       | Pure: predicts the player's attack and picks a guard (`predictAttack`, `chooseGuard`)                                             |
| `ai/fusing.ts`                     | Pure: what a cast would become after the last one (`castBecomes`, `fusedJutsu`)                                                   |
| `ai/view.ts`                       | `BotView`: the only things the bot may know about the player (`lookAt`)                                                           |
| `rooms/Room.ts`                    | `Room` interface (`add`, `remove`, `sync`, `onCast`), `Member`, `moveMember`, `syncMember`                                        |
| `rooms/Lobby.ts`                   | Where players wait between fights: nobody gets hit                                                                                |
| `rooms/DojoRoom.ts`                | Free-for-all: casts fly at every other member, regen sync tick                                                                    |
| `rooms/StoryBattle.ts`             | One human vs a `Bot`: ticks the bot, applies hits both ways, ends at 0 HP or when the goals are done                              |
| `rooms/combatSync.ts`              | Sends `combatState` (cooldowns, guards, fusion window) when one of them changes                                                   |
| `balance/`                         | `npm run balance`: simulated fights for every stage (`simulate.ts`, `run.ts`)                                                     |
| `dev/cheats.ts`                    | God mode, free chakra, … Only on a server started with `--cheats`, never in production                                            |
| `test/fakes.ts`, `test/botView.ts` | Fake socket, fake io and `fakeMember`; a ready-made `BotView` for the bot tests                                                   |

### `frontend/src`

| Path                                              | What                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `main.tsx`                                        | `startGame()`, then render `<App/>`                                                                                                                                                                                                                                                                    |
| `App.tsx`                                         | Header + the current screen (switch on `store.screen`)                                                                                                                                                                                                                                                 |
| `services.ts`                                     | Singletons outside React (socket, webcam, `handSigns`, `commands`, `story`) and `startGame()` wiring                                                                                                                                                                                                   |
| `store/gameStore.ts`                              | Zustand store — the **only** client state (incl. screen, progress, opponent)                                                                                                                                                                                                                           |
| `store/screens.ts`                                | `Screen` union and `isPlayScreen` (dojo/battle: signs and camera active)                                                                                                                                                                                                                               |
| `net/bindSocket.ts`                               | Server events → store (the only socket listener)                                                                                                                                                                                                                                                       |
| `net/dojoLifecycle.ts`                            | Opening the Dojo screen → `enterDojo`; closing it → `leaveDojo`                                                                                                                                                                                                                                        |
| `net/battleLifecycle.ts`                          | The countdown ends → `startBattle`; leaving the battle screen → `leaveBattle`                                                                                                                                                                                                                          |
| `game/commands.ts`                                | Player actions → store + socket (select character, make a sign)                                                                                                                                                                                                                                        |
| `game/activeCharacter.ts`                         | Who you play right now: the character a practice fight lends you, else your pick. Use it instead of `state.character` for anything in a fight                                                                                                                                                          |
| `game/storyCommands.ts`                           | Story navigation (open screens, start stage, finish dialogue/battle)                                                                                                                                                                                                                                   |
| `game/storyFlow.ts`                               | Pure: which screen comes next                                                                                                                                                                                                                                                                          |
| `game/combatView.ts`                              | Pure: `combatState` (time left) → end times on the client's own clock                                                                                                                                                                                                                                  |
| `game/sequence.ts`, `game/messages.ts`            | Pure helpers: sign-sequence rules, log-line text                                                                                                                                                                                                                                                       |
| `story/progressStorage.ts`                        | Cleared stages and read Academy lessons in `localStorage` (swap for the database later)                                                                                                                                                                                                                |
| `academy/`                                        | The Academy's lessons: `lessons.ts` (order, practice fight), `facts.ts` (pure: what they teach, read from the game data), `notes.tsx` (their text), `GoalList.tsx` (a practice fight's goals)                                                                                                          |
| `input/SignSource.ts`                             | Interface for anything that produces signs                                                                                                                                                                                                                                                             |
| `input/keyboard.ts`                               | Keyboard sign source                                                                                                                                                                                                                                                                                   |
| `input/shortcuts.ts`                              | Esc → camera                                                                                                                                                                                                                                                                                           |
| `camera/webcam.ts`                                | Owns the `MediaStream`; store only holds the status                                                                                                                                                                                                                                                    |
| `camera/handSignInput.ts`                         | Webcam sign source (`HandSignInput`): landmarks → recognizer → signs. Idle until it has signs to learn from                                                                                                                                                                                            |
| `camera/playerSigns.ts`, `camera/signRecorder.ts` | The player's own signs, taught in the Academy: saving them, and recording one (pure: time to form it, 2 s of frames, rejected without hands)                                                                                                                                                           |
| `camera/handTracker.ts`                           | Loads MediaPipe's hand tracker (lazy) and turns its result into our `Hand` type                                                                                                                                                                                                                        |
| `camera/handSamples.ts`, `camera/drawHands.ts`    | Hand Lab samples in `localStorage` or JSON files; drawing the tracked hands                                                                                                                                                                                                                            |
| `screens/`                                        | One component per screen: menu, academy, story map, dialogue, battle, result, dojo, ranked (a placeholder)                                                                                                                                                                                             |
| `components/`                                     | Reusable pieces (picker, bars, timers, trails, opponent panel, log) — display only. `useTimeLeft` counts a timer down                                                                                                                                                                                  |
| `dev/`                                            | Dev tools: jutsu buttons and hotkeys, cheats, progress, webcam panel, Hand Lab. Not in the production build, see [Dev tools](#dev-tools)                                                                                                                                                               |
| `arena/effects.ts`                                | `ArenaEffect` (a cast, with `fusedFrom` for fusions, or a hit, queued in the store), `hitPopupText`                                                                                                                                                                                                    |
| `arena/banner.ts`                                 | Pure: which casts show their name (`bannerFor`): fusions and signatures that do 70 damage or more                                                                                                                                                                                                      |
| `arena/vfx/registry.ts`                           | Pure: jutsu → visual (`resolveVfx`): per-effect entry → element default → orb                                                                                                                                                                                                                          |
| `arena/assetProbe.ts`                             | Cached "does this file exist?" check (images now, sounds later)                                                                                                                                                                                                                                        |
| `arena/sprites.ts`, `arena/tween.ts`              | Pure: image lookup per character/state and hand sign, background list + random pick; tween runner                                                                                                                                                                                                      |
| `arena/vfx/VfxPlayer.ts`                          | Plays a cast (`MOTIONS`), a hit (`IMPACTS`) and the guards on screen. `vfx/motions/`: one file per motion plus `kit.ts` (shared helpers), `merge.ts` (a fusion's charge) and `taijutsu.ts` (Lee: dust instead of chakra); `vfx/impacts/`: one file per impact                                          |
| `arena/vfx/context.ts`                            | `VfxContext` (`layer` in front of the fighters, `behind` them, tweens, particles, shake, flash, calm) and `Point`                                                                                                                                                                                      |
| `arena/vfx/geometry.ts`                           | Pure maths: `stopShortX` (where a motion stops; `STOP_GAP`, `RUSH_GAP`), `volleyShots`                                                                                                                                                                                                                 |
| `arena/vfx/guards.ts`                             | How each kind of guard looks while it's up (`GUARD_LOOKS`), and the dodge                                                                                                                                                                                                                              |
| `arena/vfx/shapes/`                               | Drawings only: `projectiles.ts`, `ground.ts` (walls, eruptions incl. ninja dogs, wave, vortex, cracks, log), `impacts.ts` (dome, implode, frost, steam, arcs; animated in `vfx/impacts/`), `streams.ts` (fire jet, hair), `lava.ts`, `moon.ts`, `petals.ts`, `shared.ts` (sand colors, `seededRandom`) |
| `arena/pixi/`                                     | PixiJS battle scene: `ArenaScene`, `Fighter`, `Particles`, `SignBubbles`, `NameBanner`, texture loader                                                                                                                                                                                                 |
| `public/art-private/` (git-ignored)               | Your test PNGs — see its README for layout and image rules                                                                                                                                                                                                                                             |
| `public/art/`                                     | Committed, licensed art (same layout)                                                                                                                                                                                                                                                                  |

**Frontend rule: per-frame work stays outside React.** The socket, input, webcam, hand tracking and PixiJS run as plain modules and write to the store. Components select only the slice they render, so a chakra tick re-renders only the chakra bar. Select primitives or stable references in `useGame(...)` — never build new objects/arrays inside a selector.

**Screens:** `menu → storyMap → dialogue (before) → battle → dialogue (after, on a win) → result`, plus `dojo` from the menu. Navigation is `store.screen`, changed only through `story.*` commands; `storyFlow.ts` decides what comes next.

**Battle arena (PixiJS, every story fight):**

```
castResolved ─► bindSocket ─► store.effects (cast) ─► PixiArena ─► ArenaScene.playEffect
                                                       └─► VfxPlayer.cast: charge in the hand → motion → reaches the target at 0.8 s
hitLanded    ─► bindSocket ─► store.effects (hit)  ─► … └─► hurt flash/shake, damage popup, VfxPlayer.impact
opponentState / stateSync ─► store ─► bars / KO fall
combatState  ─► game/combatView (time left → end time) ─► store.combat / opponentGuards ─► CombatTimers, JutsuList
```

- **Sign bubbles** (`pixi/SignBubbles.ts`, pure layout/diff in `arena/signRow.ts`): each side's woven signs pop in as romaji bubbles — yours above your head (blue), the opponent's above their name (red). When the row empties it bursts upward if the jutsu went off, or fades if the sequence timed out. The player's final sign is cleared from `sequence` on a match, so `commands` stores the full cast in `store.castSigns` (`completeSequence`) and `PixiArena` releases that.
- **Fusions:** `castResolved.fusedFrom` reaches the arena in the cast effect. `VfxPlayer.cast` then plays `merge` instead of the usual charge: two orbs in the two elements' colors circle the hand and become the new jutsu's chakra, in front of the caster's own walls. The motion has to leave `MIN_MERGE_MS` (300) of the 0.8 s for it (tested). `NameBanner` slides the name in from the caster's side, one at a time, and is skipped with reduced motion.
- **Timers:** `rooms/combatSync.ts` sends `combatState` when a cooldown, guard or fusion window starts, changes or ends (time left, never clock times). The client stores end times and `useTimeLeft` counts down.
- **Hits are two events:** `castResolved` starts the motion; `hitLanded` comes `HIT_DELAY_MS` (0.8 s) later with the damage, and the arena then plays the impact, hurt and damage number. HP is always the server's value, which changes at that same moment, so nothing on the client has to hold it back.

- **Countdown:** every battle opens with 3 → 2 → 1 over the empty backdrop while all art loads. Fighters appear only once their art is known (no placeholder flash), then "Start!" → `store.startFighting()` → `battlePhase = "fighting"` → `battleLifecycle` sends `startBattle`. Sign keys are ignored until then (`canWeaveSigns`), and the server opponent waits `BOT_START_DELAY_MS` (0.8 s) after Start.
- Each fighter is a `Fighter`: a PNG per state (`idle`, `run`, `jump`, `cast`, `hurt`, `ko`) or a built-in placeholder drawing. Lookup order (`spriteCandidates`): `art-private/<id>/<state>.png` → `art/<id>/<state>.png` → the same for `idle` → placeholder. Missing files are skipped (`assetProbe`: a HEAD request checks the content type, once per URL per page load).
- **Effects** come from `vfx/registry.ts` (`resolveVfx`): element defaults (fire = fireball + embers + burst, wind = crescent slashes, lightning = zig-zag bolt + screen flash, water = water ball + droplets + splash, earth = spinning rock + dust, none = chakra orb), then per-effect entries (kunai, shuriken, and the signature and fusion looks, some with their own impact: `dome` Rasenshuriken, `arcs` Chidori/Raikiri/Shock Wave, `implode` Sabaku Sōsō/Wild Lion's Mane/Tsukuyomi, `blossom` Ōka Shōten, `frost` Ice Storm, `steam` Fizzle). `effects.test.ts` fails if a signature or fusion has no entry. Fusions are drawn 1.4× and shake more. `vfx/VfxPlayer.ts` plays the motion (from `vfx/motions/`) and the impact (from `vfx/impacts/`); `pixi/Particles.ts` is a capped (300) particle system; the scene adds screen shake (bigger for hits ≥ 60) and respects reduced motion. `art-private/fx/<effect>.png` → `art/fx/<effect>.png` replaces drawn projectile shapes; effect art for everything either fighter could cast is preloaded during the countdown.
- **Motions** (`VfxDef.motion`, one file each in `vfx/motions/`, listed in `MOTIONS`; each is `{ charge?, contactMs?, run(kit, vfx, caster, target) }`; attacks have `contactMs`, and `charge` replaces the chakra in the hand):
  - `projectile`, `slash`, `bolt`: wind-up lunge, then the shape flies / blades fly / the bolt flickers across.
  - `rush` (Rasengan, Chidori, Raikiri): the jutsu forms in the hand (`Fighter.hold`), the caster runs (`Fighter.dash` to `stopShortX(..., RUSH_GAP)`), hits, runs home. Lightning crackles in the hand (`drawArcs`, redrawn every 45 ms).
  - `whirlwind` (Leaf Hurricane) and `lotus` (Primary Lotus): Lee runs in, then a spinning kick, or a leap and a slam. He charges with dust (`taijutsu.ts`), not chakra.
  - `volley` (Hōsenka): 5 small shots fanned out and staggered (`volleyShots`); the hit lands with the first.
  - `ground` (Sabaku Kyū/Sōsō, Tsuiga): sand or ninja dogs burst out under the target (`drawEruption`), then sink.
  - `lava` (Lava Burst): the ground melts under the target as a last warning, then burning rocks and a fountain of lava burst out. The pool and tall rocks are in `VfxContext.behind`, the low rocks in front, so the target stands in the middle (`shapes/lava.ts`).
  - `wave` (Shock Wave, Mud Flow): a wave grows at the caster's hand, rolls to `stopShortX`, collapses.
  - `shockwave` (Ōka Shōten): Sakura leaps and hits the ground, then cracks grow from her fist to `stopShortX` by redrawing `drawCracks` with a longer length each frame.
  - `vortex` (Firestorm): a fire vortex grows in at the caster's hand and travels to `stopShortX`, spinning by redrawing `drawVortex` with a later `phase`.
  - `guard`: defensive jutsus, only the cast gesture. The guard itself is drawn by `vfx/guards.ts` (`GUARD_LOOKS`: wall, clone, see-through) for as long as the server lists it in `PlayerSnapshot.guards` (`PixiArena` → `ArenaScene.setGuards` → `VfxPlayer.showGuards`).
  - `clones` (Shadow Clone): three copies in the run pose (`Fighter.copy("run")`) appear in smoke, run in one after another and vanish; the first one lands the hit.
  - `stream` (Gamayu Endan) and `hair` (Wild Lion's Mane): one Graphics stretched from the caster's head to the target, redrawn every frame (`shapes/streams.ts`).
  - `genjutsu` (Tsukuyomi): no projectile; the eyes glow (`Fighter.facePoint`), then a dark layer and a red moon in `VfxContext.behind` (between the background and the fighters).
  - Every attack motion **resolves at contact**: the impact plays when `hitLanded` arrives; cleanup (sinking, fading, running home) runs un-awaited afterwards. Ground shapes have their origin at the bottom center and face right: `placeOnGround(g, x, fighter, facing)` puts them on the floor, mirrored and on the layer, and `fadeAway(g, { ms, shrink })` fades (and optionally sinks) them, then destroys them. `contactMs(vfx)` says how long the motion takes to reach the target; `VfxPlayer` charges in the caster's hand for the rest of `HIT_DELAY_MS`, so contact and `hitLanded` coincide (`VfxPlayer.test.ts` checks every attack, and that each leaves at least 100 ms to charge).
- **Backgrounds:** a stage can name its own (`background`, the Academy uses `academy`). Otherwise each battle picks a random name from `BACKGROUNDS` (`randomBackground`), then loads it like the other art (`art-private/backgrounds/<name>.png` → `art/…` → drawn backdrop).
- Fighter motion is shared by every character (idle bob, attack lunge, hurt tint + shake + knockback, KO fall); the right-side fighter is mirrored.
- PixiJS is lazy-loaded (`React.lazy`) so it only downloads when a battle with the arena opens.
- The server stays authoritative: the scene only animates what `castResolved`, `hitLanded` and `opponentState` report.

### `handtracking/src`

Hand landmarks → signs. Plain functions and classes, with no MediaPipe and no browser, so everything is testable in Node. MediaPipe itself is in `frontend/src/camera/handTracker.ts`.

| Path            | What                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| `hands.ts`      | `Hand` (21 points), `Label` (the 12 signs or "none"), `Sample`                                         |
| `features.ts`   | Landmarks → a list of numbers that's the same wherever the hands are and at any distance               |
| `knn.ts`        | `Knn`: a nearest-neighbor classifier that "trains" by keeping the samples                              |
| `recognizer.ts` | `SignRecognizer`: a guess per frame → threshold → `SignLockIn`                                         |
| `lockIn.ts`     | Noisy guesses per frame → one sign event. Based on time, so the frame rate doesn't matter              |
| `evaluate.ts`   | The Hand Lab's report: train on one round, test on another                                             |
| `combine.ts`    | Blends landmark and image model results. Waits for the image model ([plan](model/IMAGE_MODEL_PLAN.md)) |

### `database/src`

Drizzle schema (`schema.ts`) and `createDb()`. The server lists this package, but doesn't use it yet. Jutsu/character/stage **definitions are not in the database** — they're code in `shared`. The DB stores only ids that reference them (`player_unlocks.jutsu_id`, `match_players.character_id`). Story progress is still in the browser; it moves here once accounts exist.

## Combat

```
damage = power × (counter ? COUNTER_MULTIPLIER : 1)      shared/rules/damage.ts (never a counter for fusions)
       × (boosted ? DODGE_BOOST : 1), then guards absorb   server/game/applyHit.ts, Guards.ts
```

- **Counter** — the attack's element beats the element the target used **last** (Fire after the target used Wind). ×1.5. Fusions don't get it, they hit hard enough. `PlayerSnapshot.lastElement` carries it to the client, which shows it for both fighters (`LastElement`).
- **Fusion** — cast two jutsus whose elements fuse (`data/fusions.ts`), and the second one becomes the fused jutsu (`resolveFusion`).
  - **Time:** the second jutsu's **first sign** must come within `FUSION_WINDOW_MS` (1.5 s) of the first cast. Finishing it may take longer, so slower webcam players can fuse too.
  - **Cost:** both casts together take 70–85% of max chakra (`fusionChakra`), so the second one costs the rest (`secondCastCost`). With too little chakra it's cast normally (`tooLittleToFuse`).
  - The first jutsu still lands its own hit. A fused jutsu can't fuse again, and Fire + Water only fizzles.
- **Guard** — casting a jutsu with `guard` puts it up in `player.guards` (`game/Guards.ts`), unless it completed a fusion: a `dodge` (Substitution: one hit misses, next attack × `DODGE_BOOST`), a `decoy` (Clone: one hit, up to `absorbs`) or a `shield` (walls: up to `absorbs` in total). The dodge has its own slot and is used first; between the others, a weaker one never replaces a stronger one. Guards don't change `lastElement` (what counters work against). `PlayerSnapshot.guards` lists the ones that are up.
- **Burn** — a jutsu with `burn` (Amaterasu) adds its first second to the hit, so counters and guards apply to it; unless the target dodged, the rest ticks in `Resources.tick` at the plain rate. A new burn replaces the old one, and a KO puts it out. `StoryBattle.tick` checks for the end, so a burn can win between hits. `PlayerSnapshot.burning` makes the arena draw flames.
- **Flight** — an attack lands `HIT_DELAY_MS` (0.8 s) after the cast. `game/FlyingHits.ts` holds the attacks in the air; counters and guards are worked out on landing, so a guard cast mid-flight works. A knocked-out caster's attacks are lost (the first hit to land wins), and leaving or ending the fight drops them.
- **Practice fights** — a stage with `goals` (the Academy) is won when every goal is done, and nobody can be knocked out before that. `game/Goals.ts` counts them from the same `hitLanded` events the client gets (your hit, a counter, a dodge, a block), and `goalProgress` sends the count. `playAs` lends the player a character for that fight: `StoryBattle` gives their own back when they leave.
- `game/applyHit.ts` is the single place a hit is applied, called by `FlyingHits` for both `DojoRoom` and `StoryBattle`, so both modes follow the same rules.

## Characters and unlocks

- New players have only the **starters** (`STARTER_CHARACTER_IDS` — the Academy Ninja: no element, basic jutsus).
- Every other character is unlocked by **beating them** in story mode: the stage that has them as opponent has `rewards: { unlockCharacter: "<id>" }`.
- Rules in `shared/rules/story.ts`: `unlockedCharacterIds(cleared)`, `isCharacterUnlocked`, `stageUnlockingCharacter`.
- Enforced on the client (picker greys locked characters, `commands.selectCharacter` refuses them). The server doesn't check yet, because progress lives in the browser — add the check in `selectCharacter`/`startBattle` once progress is in the database.
- `story.test.ts` guarantees: every non-starter is unlocked by exactly one stage, and that stage's opponent is that character.

## The computer opponent (`server/ai/Bot.ts`)

- Plays through a normal `Player`, so it obeys the same signs, chakra and cooldowns as a human, and the human can **read its signs** as they arrive (`opponentSign`).
- Driven by `StoryBattle.tick(now)` every 50 ms — no timers of its own, so tests control the clock.
- **What it knows:** only `BotView` (`ai/view.ts`), built each tick by `lookAt`: what the player could also see about the bot, so never the player's cooldowns.
- **Choosing** (`ai/choose.ts`): with probability `smartness` the best jutsu by `scoreJutsu`, otherwise a random one. The score is what a jutsu is worth per sign of time it takes: damage after counters, fusions and the player's guards, or the damage a guard could stop.
- **Reading** (`ai/read.ts`, chance `reads`): it notices an attack in the air, or one whose first signs you're weaving, drops its own jutsu and guards if that's in time and worth it.
- **Fusing** (chance `fuses`): plans two jutsus that fuse (`chooseFusion`) and casts the second within the window.
- **Weaving** (`ai/Bot.ts`): one sign per `signMs`; each sign has `mistakeChance` to fumble (wrong sign → abandons the jutsu). It pauses before a cast and rests after it, so the player has time to react.
- **Balance tool:** `npm run balance [fights]` (`server/src/balance/`) plays every stage with the real `StoryBattle` on a made-up clock; the player is a second `Bot` with the `"human"` pace, as 4 kinds of player (keyboard or webcam, only attacking or also guarding). Fixed seeds: only a change to the game changes the result.
- All difficulty lives in each stage's `ai` block; `passive: true` (the dummy) never acts, and with a `script` it casts those jutsus in turn instead of choosing.

## Life of a sign

```
 1. Player presses "8"             frontend/input/keyboard.ts       → sign "ram"
    or holds the sign up           frontend/camera/handSignInput.ts
                                   both → handleSign in services.ts (play screens only, after the countdown)
 2. commands.makeSign("ram")       frontend/game/commands.ts
      • nextSequence()             adds to the on-screen trail (store)
      • emit signLocked            → server
      • matchJutsu(trail, canUse)  if a jutsu matches → emit castRequest, clear trail
 3. signLocked handler             server/net/handlers/signLocked.ts
      • Player.addSign()           SignBuffer: too fast? timed out?  → signAccepted / signRejected
 4. castRequest handler            server/net/handlers/castRequest.ts
      • Player.cast()              knocked out? → checkCast (allowed? signs? cooldown? chakra?)
                                   → tryFusion (needs the extra chakra) → spend chakra, start cooldown, raise guard
      • member.room.onCast()       castResolved at once, and the attack goes into FlyingHits
                                   (dojo: one per other member; StoryBattle: at the bot)
 5. 0.8 s later                    FlyingHits.land → applyHit → hitLanded + new HP
    Every 250 ms (dojo) / 50 ms (story)   regen sync → stateSync if HP/chakra changed
 6. Client                         frontend/net/bindSocket.ts → store → components re-render
```

## Webcam signs

```
webcam.ts ─► handTracker (MediaPipe) ─► toHands ─► SignRecognizer: toFeatures → Knn → threshold → SignLockIn
                                                                   │ a sign locked in
                                                                   └─► handleSign, the same as the keyboard
```

- **Learning the player's hands:** the classifier needs examples, and everyone's hands and camera differ. In the Academy (Hand signs → Webcam, `academy/HandPractice.tsx`) the player copies each sign and resting hands for 2 seconds. 40 frames per sign are kept in `localStorage`, landmarks only. The recognizer switches to them once all 13 are there; until then it uses the Hand Lab's samples, if there are any (dev).
- **The tracker files** come from `npm run models:hands` and aren't in git, so run it before building for production.
- **First time:** `npm run models:hands` puts MediaPipe's files in `frontend/public/models/` (git-ignored). Then record signs at `http://localhost:5173/handlab.html`.
- **Results and next steps:** [model/README.md](model/README.md) and [model/IMAGE_MODEL_PLAN.md](model/IMAGE_MODEL_PLAN.md).

## Dev tools

`main.tsx` loads `frontend/src/dev/` only when `import.meta.env.DEV` is true, so none of it ships. Game code must not import from `dev/` in any other way (an ESLint rule checks this).

- **Casting:** Shift + 1…9, 0, -, = or the buttons under the battle. `devCast.ts` weaves the jutsu's real signs, so the server checks everything as in a normal cast.
- **Console:** `window.dev` has `cast()`, `unlockAll()`, `reset()` and `cheats()`.
- **Cheats:** god mode, free chakra, no cooldowns, passive or undying opponent. They're on the server, so start it with `npm run dev:server:cheats`.
- **Hand Lab** (`/handlab.html`, `dev/handlab/`): record hand sign samples and see how well they're told apart.

## Life of a story battle

```
 1. Story map → "Fight"            story.startStage(id): unlocked? character picked? → dialogue (before)
 2. Dialogue done                  screen = battle; the arena loads the art and counts 3-2-1
 3. battleLifecycle                countdown over (battlePhase = fighting) → emit startBattle { stageId }
 4. startBattle handler            new StoryBattle(stage, …); moveMember(member, battle); battle.start()
                                   → battleStarted { opponent } ; human healed to full
 5. Every 50 ms                    StoryBattle.tick: land due hits → hitLanded + stateSync + opponentState,
                                   then Bot.tick → opponentSign / castResolved
 6. Human casts                    castRequest → member.room.onCast → castResolved, attack in the air
 7. Someone at 0 HP                battleEnded { won } ; fight frozen, human stays (HP as it ended)
 8. Client                         onBattleEnded → story.battleEnded(stageId, won) → clearStage at once (on win)
                                   → 1.2 s for the final hit → dialogue (after) → result ; progress saved to localStorage
    Leaving the screen             battleLifecycle → emit leaveBattle → back to the lobby, healed
    (result shown, or retreat)
```

## How to…

**Add a common jutsu** — add an entry to `shared/src/data/jutsus/common.ts` (or `default.ts` if everyone should have it). Run `npm test`: `data.test.ts` fails if its signs clash with another jutsu for any character. Give it a `guard` to make it defensive.

**Add a character**

1. Create `shared/src/data/characters/<id>.ts` with `defineCharacter({...stats}, [...signatureJutsus])` (no `owner:` needed).
2. Add it to `data/characters/index.ts`.
3. Add a story stage where they're the opponent, with `rewards: { unlockCharacter: "<id>" }` — otherwise `story.test.ts` fails (nobody could unlock them). Or add the id to `STARTER_CHARACTER_IDS`.

**Add a story stage** — add it to a chapter in `shared/src/data/story/`: `opponent` (optional `maxHp` for this stage only), `ai` difficulty (`signMs`, `mistakeChance`, `smartness`, optional `reads` and `fuses`), `dialogue.before/after`, `requires` (earlier stage ids), optional `rewards`. `story.test.ts` checks references, ordering and ranges. Check the difficulty with `npm run balance`.

**Add an Academy lesson** — a lesson gets its ✓ when its practice fight is won or, without one, when it's read to the end (`isLessonDone`). To add one: a `LessonId` and an entry in `frontend/src/academy/lessons.ts`, and its text in `NOTES` (`notes.tsx`). Take numbers and tables from the game data through `facts.ts`, so the lesson can't contradict the rules. For a practice fight, add a stage to `ACADEMY` (`shared/src/data/story/academy.ts`) with `goals`, and put its id in the lesson's `practice`; tests check that every one belongs to a lesson and that the player can cast the jutsus it shows.

**Add a chapter** — create `data/story/chapterN.ts` and add it to `CHAPTERS` in `data/story/index.ts`.

**Tune combat** — `COUNTER_MULTIPLIER`, `DODGE_BOOST` and `HIT_DELAY_MS` in `shared/src/config.ts`; per-jutsu `power` / `guard`; fusion cost in `shared/src/rules/fusionCost.ts`; bot priorities in `scoreJutsu` (`server/src/ai/choose.ts`). Then run `npm run balance` and compare.

**Change timings** — `shared/src/config.ts`. All times are milliseconds.

**Add a client → server event**

1. Add its type to `ClientToServerEvents` in `shared/src/protocol/events.ts`.
2. Create `server/src/net/handlers/<event>.ts` exporting `register<Event>({ member, lobby, dojo })`, listening with `safeOn` — use `member.room` for the current room.
3. Add it to the list in `server/src/net/handlers/index.ts`.
4. Emit it from a function in `frontend/src/game/commands.ts` (or `net/battleLifecycle.ts`).
5. Test it in `server/src/net/connection.test.ts`.

**Add a server → client event** — add it to `ServerToClientEvents`, emit it on the server, handle it in `frontend/src/net/bindSocket.ts` (update the store), and read it in a component.

**Add a room type (e.g. PvP duels)** — implement `Room` from `server/src/rooms/Room.ts` and move members in with `moveMember`. Handlers only call `member.room.sync` / `member.room.onCast`, so they don't change. `StoryBattle` is the template.

**Add a screen** — add a variant to `Screen` (`frontend/src/store/screens.ts`), a component in `frontend/src/screens/`, a case in `App.tsx`, and a navigation function in `game/storyCommands.ts`.

**Add a sign source** — implement `SignSource` (`frontend/src/input/SignSource.ts`) and add it to `signSources` in `frontend/src/services.ts`. The webcam (`HandSignInput`) is one too.

**Give a jutsu its own look** — add an entry to `VFX_BY_EFFECT` in `frontend/src/arena/vfx/registry.ts`, keyed by the jutsu's `effect` id (a wrong key silently falls back to the element default). Set `motion` explicitly: anything you leave out comes from the element (wind's default motion is `slash`, which ignores `shape`). Add a `resolveVfx(...)` test, and check it in a battle with the console snippet in PLAN.md.

**Add a VFX motion** — add it to `VfxMotion`, create `arena/vfx/motions/<name>.ts` exporting a `Motion` (`{ charge?, contactMs, run(kit, vfx, caster, target) }`, see `vortex.ts`) whose `run` resolves at contact, `contactMs(vfx)` after it starts (leave `contactMs` out if it isn't an attack), and add it to `MOTIONS` in `motions/index.ts`. The `kit` has the shared context and helpers. Ground shapes: use `placeOnGround` and `fadeAway` (never destroy by hand). Put any maths in `arena/vfx/geometry.ts` (reuse `stopShortX` for where it stops) with tests in `geometry.test.ts`; put the drawing in `arena/vfx/shapes/`. `VfxPlayer.test.ts` checks that every attack reaches the target at 0.8 s and leaves nothing on screen.

**Add a VFX impact** — add it to `VfxImpact`, create `arena/vfx/impacts/<name>.ts` exporting an `Impact` (`(kit, vfx, at) => void`, see `burst.ts`) and add it to `IMPACTS` in `impacts/index.ts`. Impacts run after the hit and are never awaited: keep them short, scale sizes by `vfx.scale`, and destroy what they draw when the tween ends. `kit.ring(at, color, radius, ms)` is the shared expanding ring; check `kit.calm` (reduced motion) and move less when it is set (see `arcs.ts`); drawings go in `arena/vfx/shapes/`.

**Add UI** — a component in `frontend/src/components/` that reads with `useGame(selector)` and acts through `commands` / `story`. No game logic in components.

## Conventions

- **One file, one job.** If a file does two things, split it.
- **Pure logic is separate from state and I/O** (`rules/`, `castJutsu.ts`, `applyHit.ts`, `storyFlow.ts`, `sequence.ts`, `messages.ts`, `scoreJutsu`) so it's trivially testable.
- **Tests live next to the code** as `*.test.ts`.
- **All durations are milliseconds**; time-dependent methods take a `now` parameter (default `Date.now()`) so tests control the clock. Randomness is injected (`rng`) for the same reason.
- **Type-only imports** use `import type` / inline `type` (enforced by ESLint).

## Commands

```powershell
npm run dev:server         # game server  http://localhost:3001
npm run dev:server:cheats  # the same, with the dev cheats
npm run dev:frontend       # web client   http://localhost:5173
npm run balance            # simulate every story stage (npm run balance 100 = 100 fights each)
npm run models:hands       # MediaPipe's hand tracking files (once, for webcam signs)
npm test                   # all tests (Vitest)
npm run lint               # ESLint
npm run format             # Prettier (write)
npm run typecheck          # tsc in every package
npm run fix                # ESLint auto-fixes, then Prettier (write)
npm run infra:up           # start Postgres and Redis in Docker (infra:down stops them)
npm run db:push            # put the schema in the database
npm run check              # format check + lint + typecheck + tests — run before committing
```

`master` is protected: work on a branch, push it, and merge through a pull request once CI (Format, Lint, Typecheck, Test, Build) is green.
