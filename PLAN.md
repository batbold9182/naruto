# Plan

What's next, what's done and what's parked. How things work is in ARCHITECTURE.md; this file is only the to-do list.
Last checked against the code: 2026-12-26.

Two topics have their own plan:

- [COMBAT_PLAN.md](COMBAT_PLAN.md): fusion, delayed hits, guards, balance and bots. All 7 steps are built.
- [model/IMAGE_MODEL_PLAN.md](model/IMAGE_MODEL_PLAN.md): the image model for hand signs. Planned, nothing built yet.

## Next

| Item                                                                                                                                                   | Where                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| ⬜ Play every stage by keyboard and by webcam, then update the docs                                                                                    | last box in [COMBAT_PLAN.md](COMBAT_PLAN.md)           |
| ⬜ Lava Burst's own look (today: a bigger fireball)                                                                                                    | [Arena effects](#arena-effects)                        |
| ⬜ Test: every signature and fusion has its own entry in `VFX_BY_EFFECT`                                                                               | `frontend/src/arena/effects.test.ts`                   |
| ⬜ Fusion merge animation and name banner                                                                                                              | [Arena effects](#arena-effects)                        |
| ⬜ Image model, step B0: look at the data before training                                                                                              | [model/IMAGE_MODEL_PLAN.md](model/IMAGE_MODEL_PLAN.md) |
| ⬜ UI/UX redesign: designed in Figma first, then built                                                                                                 | `frontend/src/screens/`, `frontend/src/components/`    |
| ⬜ Connect the database and save matches, then balance with real data                                                                                  | [Later](#later)                                        |     |
| ⬜ Go through the open Dependabot PRs. Merge `eslint` 10 and `@eslint/js` 10 together; Vite 8 is a major upgrade, so test the dev server and the build | GitHub                                                 |

## Done

| What                | Summary                                                                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Combat rework       | Fusion, hits that land 0.8 s after the cast, guards, timers, balance tool, new HP, chakra and damage                                                                      |
| Smarter bots        | They choose better, read the player and fuse on purpose, a bit more each stage                                                                                            |
| Webcam recognition  | MediaPipe hand landmarks and a nearest-neighbor classifier, playable in dev mode only: it learns from the samples in your browser. The keyboard always works              |
| Lobby and bug fixes | Dojo lobby, and fixes for wrong or malformed stages, HP refilling before the last hit and interrupted dev casts                                                           |
| Dev tools           | Cast buttons and Shift + number in battle, Hand Lab, server cheats (`npm run dev:server:cheats`)                                                                          |
| Arena effects       | A look per element, 16 motions, 12 impacts, particles, damage popups, sign bubbles; lighter with reduced motion                                                           |
| Signature jutsus    | Every signature has its own look (table below)                                                                                                                            |
| Characters          | Academy Ninja (placeholder art), Naruto, Sasuke, Sakura, Gaara, Kakashi, Lee, Itachi and Jiraiya, the rest with all 6 poses (`idle`, `run`, `jump`, `cast`, `hurt`, `ko`) |
| Jutsu pools         | Kunai, shuriken and substitution for everyone, in `jutsus/default.ts`                                                                                                     |
| CI                  | GitHub Actions on every pull request; `master` only accepts PRs whose checks pass                                                                                         |

## Arena effects

### Signature looks ✅

| Character | Jutsu                 | Look                                                                |
| --------- | --------------------- | ------------------------------------------------------------------- |
| Naruto    | Rasengan              | `rush` with a spinning blue spiral in hand                          |
| Naruto    | Shadow Clone          | `clones`: three clones run in and vanish in smoke                   |
| Naruto    | Rasenshuriken         | A big wind shuriken, then a `dome` of wind                          |
| Sasuke    | Chidori               | `rush` with blue crackling lightning                                |
| Sasuke    | Hōsenka               | `volley` of 5 small fireballs                                       |
| Kakashi   | Raikiri               | Like Chidori, in yellow                                             |
| Kakashi   | Tsuiga                | `ground`: three ninja dogs burst out and bite                       |
| Sakura    | Ōka Shōten            | `shockwave`: leap, ground punch, pink cracks, then rocks and petals |
| Gaara     | Sabaku Kyū            | `ground`: sand rises around the target                              |
| Gaara     | Sabaku Sōsō           | The same, then the sand squeezes (`implode`)                        |
| Lee       | Leaf Hurricane        | `whirlwind`: a spinning kick with green wind                        |
| Lee       | Primary Lotus         | `lotus`: up into the air, then a slam                               |
| Itachi    | Dragon Fire           | A bigger fireball                                                   |
| Itachi    | Amaterasu             | Black and purple flames that keep burning on the target             |
| Itachi    | Tsukuyomi             | `genjutsu`: glowing eyes, a dark world and a red moon               |
| Jiraiya   | Toad Oil Flame Bullet | `stream`: a jet of fire from the mouth                              |
| Jiraiya   | Wild Lion's Mane      | `hair`: shoots out, squeezes and pulls back                         |

### Fusion looks

| Fusion     | Elements          | Look                                              | Status |
| ---------- | ----------------- | ------------------------------------------------- | ------ |
| Firestorm  | Fire + wind       | `vortex`: a fire tornado crosses the ground       | ✅     |
| Shock Wave | Water + lightning | `wave` of water, `arcs` impact                    | ✅     |
| Mud Flow   | Water + earth     | Brown `wave`                                      | ✅     |
| Ice Storm  | Wind + water      | `volley` of ice shards, `frost` impact            | ✅     |
| Fizzle     | Fire + water      | A small orb that turns to `steam`                 | ✅     |
| Lava Burst | Earth + fire      | `ground`: burning rock bursts up under the target | ⬜     |

Lava Burst can use the `spikes` eruption, which is drawn but unused since Tsuiga got its dogs.

### Merge animation and banner ⬜

- **Merge:** two orbs in the parents' element colors spiral together in the caster's hand.
- **Banner:** the jutsu's name slides in, romaji with English under it, for fusions and big signatures. A small gray "Fizzle…" for a failed fusion. No banner with reduced motion.
- **Timing:** it has to fit in the 0.8 s before the hit (`HIT_DELAY_MS`), inside the charge that's already there. The old idea of an extra 350–450 ms doesn't work anymore.
- **Needed first:** the server already sends `fusedFrom`, but `ArenaEffect` drops it. Pass it through `bindSocket`, so the arena knows the two elements.

### Smaller ideas

- A dev gallery that plays any jutsu from either side. The dev cast buttons only cover your own character.
- Cap the opponent's sign bubbles: the row can reach 8 when a bot weaves a wrong sign.
- Gaara's `sandHand` shape is drawn but unused.

### Testing a look by hand

For your own character, use the dev cast buttons. For any other jutsu, or from the opponent's side, run this in the browser console during a battle:

```js
const url =
  performance
    .getEntriesByType("resource")
    .map((e) => e.name)
    .find((n) => n.includes("/src/store/gameStore.ts?")) ?? "/src/store/gameStore.ts";
const { gameStore } = await import(url);
const jutsu = { jutsuId: "oka_shoten", from: "opponent" };
gameStore.getState().addEffect({ kind: "cast", ...jutsu });
setTimeout(
  () =>
    gameStore.getState().addEffect({
      kind: "hit",
      ...jutsu,
      damage: 60,
      counter: false,
      absorbed: 0,
      dodged: false,
      shieldBroken: false,
    }),
  800,
);
```

`from` is `"me"` or `"opponent"`. It must import the same `gameStore` URL the app uses (Vite adds `?t=` after an edit); a plain import gives a second store the arena never reads. It's only visual: HP is the server's.

## Adding a character

One file in `shared/src/data/characters/`, one line in its `index.ts`, and a way to unlock them (a story stage with `rewards.unlockCharacter`, or `STARTER_CHARACTER_IDS`). Jutsu `id`s and `effect`s must be plain ASCII (`konoha_senpu`, not `konoha_senpū`): the VFX registry matches them exactly. The romaji is where the macron goes.

Per-character folders, a sign allocator script and data files with a schema are only worth it past ~20–30 characters.

## Arena art

- All character and background art is in the git-ignored `art-private/`; only the scripts that split the sheets are committed (`scripts/split-sprites.py`, `scripts/split-backgrounds.py`).
- Pain, Madara and Hashirama have all 6 poses, but aren't in the game yet.
- Four backgrounds, one picked at random per battle.
- ⬜ Check that fighters don't float or sink on any background, since the floor line differs. Fix by cropping or with an offset per background.
- ⬜ Later: a background per story stage.

## Later

- **Sound:** effects first, music later, with Howler.js. Files in `art-private/sfx/` or `art/sfx/`, found like the art (`assetProbe`). Sounds for sign lock-in, cast, hits per element, guard, KO, countdown and "Start!", with a volume or mute setting kept in localStorage.
- **Database (Postgres):** the schema exists, but the server doesn't use it yet. Player data first: accounts, progress (today in localStorage) and unlocks. Then save every match, for balancing; what to save is in [COMBAT_PLAN.md](COMBAT_PLAN.md). Jutsus, characters and stages stay in the repo.
- **PvP duels:** human against human, using the StoryBattle room shape.
- **Codex:** a list of jutsus, signs and fusions to browse.
- **CD:** not needed yet.
