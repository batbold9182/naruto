# Contributing to Jutsu Dojo

Thanks for helping! Every kind of contribution is welcome: bug reports, ideas, code, tests, docs, art and play-testing.
This guide covers how to get the game running, how a change gets merged, the project's rules, and short recipes for
the most common kinds of change.

## Ways to help

| You'd like to…                   | Start here                                                                                               |
| -------------------------------- | -------------------------------------------------------------------------------------------------------- |
| **Report a bug**                 | Open an issue (see [Reporting a bug](#reporting-a-bug))                                                  |
| **Suggest an idea**              | Open an issue describing what you'd like and why; no code needed                                         |
| **Play-test**                    | Play the story mode and open issues for anything confusing, unfair or broken                             |
| **Fix a bug or do a small task** | Issues labelled **`good first issue`**                                                                   |
| **Game content**                 | Characters, jutsus, story stages, balance: `shared/src/data/`, `shared/src/config.ts`                    |
| **Effects and the arena**        | Motions, impacts, fighter animation (PixiJS): `frontend/src/arena/`                                      |
| **Screens and UI**               | React screens and components: `frontend/src/screens/`, `frontend/src/components/`                        |
| **Server and networking**        | Rooms, events, the computer opponent: `server/src/`, `shared/src/protocol/`                              |
| **Hand-sign recognition**        | Webcam tracking and the model: `handtracking/`, `frontend/src/camera/`, [model/](model/README.md)        |
| **Art and sound**                | Your own or properly licensed work only (see [Art and other people's work](#art-and-other-peoples-work)) |
| **Docs and tests**               | Fix anything unclear in the docs; add tests for code that has none                                       |

[PLAN.md](PLAN.md) lists what's done, what's next and what's parked. If you want to work on something, **comment on its
issue first** so nobody else picks it up at the same time. For anything bigger than a small fix, open an issue first so
we can agree on the approach before you write the code.

## Reporting a bug

Open an issue with:

- what you did, step by step (which screen, which character, which signs);
- what you expected, and what happened instead;
- your browser and OS;
- a screenshot or clip if it's visual, and any red errors from the browser console (F12 → Console).

## Setup

You need **Node 26** (the version CI uses) and Git.

```powershell
npm install
npm run dev:server      # http://localhost:3001
npm run dev:frontend    # http://localhost:5173
```

Open http://localhost:5173 and pick **Story → First Signs** to get into a battle. Signs are on the keyboard (see
[Controls](README.md#controls)).

- **No art needed:** the arena draws placeholder fighters and effects until images are added.
- **Dev tools** (only in `npm run dev:frontend`, never in the production build; code in `frontend/src/dev/`):
  **Shift + 1…=** casts the 1st…12th jutsu in your list, the battle panel has a ▶ button per jutsu plus Win/Lose,
  the story map has **Unlock all** / **Reset**, and the browser console has `dev.cast("amaterasu")`,
  `dev.unlockAll()` and `dev.reset()`. Casts still send the real signs, so the server checks everything as usual.
- **Cheats** (god mode, free chakra, no cooldowns, passive opponent, undying opponent whose HP stops at 1): start the server with
  `npm run dev:server:cheats` instead of `npm run dev:server`, then tick them in the battle's **Dev: cheats** panel
  or call `dev.cheats({ godMode: true })`. A normal server ignores them, and they're refused when
  `NODE_ENV=production`. Server code: `server/src/dev/cheats.ts`.
- **No database needed** to play. Only for database work: `npm run infra:up` (Postgres and Redis in Docker) and
  `npm run db:push`. Copy `.env.example` to `.env` first.
- **Hand-sign model (Python):** see [model/README.md](model/README.md).

## How a change gets merged

`master` is protected: nobody pushes to it directly, every change goes through a pull request.

1. **Fork** the repo and **create a branch** from an up-to-date `master`, named after what it does: `fix-…` for bugs,
   `add-…` for new things, `docs-…` for docs (`fix-firestorm-direction`, `add-impact-dome`, `docs-setup`).
2. Make the change, with tests where it makes sense (see [Rules](#rules)).
3. Run **`npm run check`** before pushing. It runs format, lint, typecheck and all tests, the same as CI.
   `npm run fix` fixes formatting and most lint errors for you.
4. Open a pull request against `master`:
   - say what changed and why, in a few lines;
   - add **`Closes #<issue>`** if it finishes an issue, so the issue closes when the PR is merged;
   - for anything visual (effects, UI), add a screenshot or a short clip;
   - mention any change players will notice, like new signs for an existing jutsu or different balance.
5. CI must be green (Lint, Format, Test, Typecheck, Build). A maintainer reviews, may ask for changes, and merges.

Keep a pull request to one thing. Two small PRs are reviewed faster than one big one, and a refactor is easier to review
when it's separate from a behavior change.

## Rules

- **Tests live next to the code** as `*.test.ts`. New logic (rules, maths, data, store, server handlers) needs a test.
  Drawing, animation and layout are checked by eye, so keep their maths in a separate pure function you can test (for
  example `frontend/src/arena/vfx/geometry.ts`).
- **One file, one job.** Pure logic is kept apart from React, PixiJS, sockets and the database, so it's easy to test.
- **The server decides.** Damage, HP, cooldowns and who wins are computed on the server (`server/`, using
  `shared/src/rules/`). The frontend only sends signs and shows what happened.
- **Components don't hold game logic.** They read state with `useGame(selector)` and act through the functions in
  `frontend/src/game/`.
- **All durations are milliseconds.** Code that depends on time or randomness takes them as parameters (`now`, `rng`),
  so tests can control them.
- **Ids are plain ASCII**: `konoha_senpu`, not `konoha_senpū`. Ids are matched exactly; macrons go in `romaji` only.
- **Names** are `camelCase`; types, classes and components `PascalCase`; fixed constants `UPPER_CASE` (ESLint enforces it).
  Database tables and columns are `snake_case`.
- **Type-only imports** use `import type` (ESLint enforces it).
- **Game content lives in TypeScript files** under `shared/src/data/`, reviewed and tested like code. The database is
  for player data only.

## Art and other people's work

This is an **unofficial, non-commercial fan project**. _Naruto_ and its characters belong to their owners.

- **Never commit official or copied art, sounds or music.** Put test images in `frontend/public/art-private/`, which is
  git-ignored. Only work you made yourself, or that is licensed for this use, goes in `frontend/public/art/`. Say where
  it comes from in the PR.
- Image rules (size, facing, transparency):
  [frontend/public/art-private/README.md](frontend/public/art-private/README.md).
- The same goes for code: don't paste code you don't have the right to share.

## Where things are

| Folder                                      | What                                                                                    |
| ------------------------------------------- | --------------------------------------------------------------------------------------- |
| `shared/src/data/`                          | Game content: characters, jutsus, fusions, story chapters                               |
| `shared/src/rules/`, `shared/src/config.ts` | Pure game rules (sign matching, damage, who can use what) and tuning numbers            |
| `shared/src/protocol/`                      | The events the client and server send each other                                        |
| `server/src/`                               | The game server: rooms, event handlers (`net/handlers/`), the computer opponent (`ai/`) |
| `database/`                                 | Postgres schema (Drizzle), for player data                                              |
| `frontend/src/screens/`, `components/`      | React screens and UI                                                                    |
| `frontend/src/store/`, `game/`, `net/`      | Client state (Zustand), commands, the socket connection                                 |
| `frontend/src/arena/`                       | The PixiJS battle arena; `arena/vfx/` holds the effects                                 |
| `frontend/src/input/`, `camera/`            | Sign input: keyboard now, webcam later                                                  |
| `handtracking/`, `model/`                   | Hand-sign recognition (in progress)                                                     |
| `scripts/`                                  | Helper scripts (see [scripts/README.md](scripts/README.md))                             |

## Recipes

Short how-tos for common changes. Each one says which test protects it.

### Game content

- **Add a character:** create `shared/src/data/characters/<id>.ts` with `defineCharacter({ ...stats }, [signature
jutsus])` (`lee.ts` is a short example), add it to `CHARACTER_KITS` in `characters/index.ts`, and add a story stage
  that unlocks them (`rewards: { unlockCharacter: "<id>" }`). `natures` decide which element jutsus they can use;
  everyone gets the basic jutsus (`jutsus/default.ts`). `story.test.ts` fails if nobody can unlock them.
- **Add a jutsu for an element:** add an entry to `shared/src/data/jutsus/common.ts`. Give it a `guard` to make it
  defensive.
- **Sign clashes:** after any jutsu change, run `npm test`. `data.test.ts` checks every jutsu "is reachable and never
  fires early" for every character; if it fails, pick different signs.
- **Add a story stage:** add it to a chapter in `shared/src/data/story/`: `opponent`, `ai` difficulty (`signMs`,
  `mistakeChance`, `smartness`), `dialogue`, `requires` (earlier stage ids), optional `rewards`. `story.test.ts`
  checks references, ordering and ranges. For a new chapter, create `chapterN.ts` and add it to `CHAPTERS`.
- **Tune combat:** numbers and timings are in `shared/src/config.ts` (for example `COUNTER_MULTIPLIER`), per-jutsu
  `power` / `guard`, and the computer opponent's choices in `scoreJutsu` (`server/src/ai/Bot.ts`). Say in the PR what
  felt wrong and how the change fixes it.

### Effects and the arena

- **Give a jutsu its own look:** add an entry to `VFX_BY_EFFECT` in `frontend/src/arena/vfx/registry.ts`, keyed by the
  jutsu's `effect` id, for example `konoha_senpu: { motion: "rush", travelMs: 220, impact: "streaks" }`. Set `motion`
  explicitly (anything left out comes from the element), keep `travelMs` under 1.2 s (`MAX_HOLD_MS`, or HP drops
  before the hit lands), and add a `resolveVfx(...)` test in `effects.test.ts`, since a wrong key silently falls back to
  the default.
- **Add a motion** (what happens between the cast and the hit): add the name to `VfxMotion`, create
  `arena/vfx/motions/<name>.ts` exporting a `Motion` (`{ hits, run(kit, vfx, caster, target) }`, see `vortex.ts`)
  whose `run` resolves at the moment of contact, and add it to `MOTIONS` in `motions/index.ts`. Maths goes in
  `arena/vfx/geometry.ts` with tests (reuse `stopShortX`), drawings in `arena/vfx/shapes/`. Ground shapes use
  `kit.placeOnGround` and `kit.fadeAway`.
- **Add an impact** (what the hit looks like where it lands): add the name to `VfxImpact`, create
  `arena/vfx/impacts/<name>.ts` exporting an `Impact` (`(kit, vfx, at) => void`, see `burst.ts`), and add it to
  `IMPACTS` in `impacts/index.ts`. It runs after the hit and nothing waits for it, so keep it short (under ~700 ms),
  multiply sizes by `vfx.scale`, and destroy what you draw when its tween ends. `kit.ring` draws the expanding ring.
  If the player prefers reduced motion, `kit.calm` is true: move less (see `arcs.ts` and `implode.ts`).
- **Check effects from both sides.** In a battle, after the intro dialogue, paste this into the browser console:

  ```js
  const url =
    performance
      .getEntriesByType("resource")
      .map((e) => e.name)
      .find((n) => n.includes("/src/store/gameStore.ts?")) ?? "/src/store/gameStore.ts";
  const { gameStore } = await import(url);
  gameStore
    .getState()
    .addEffect({ jutsuId: "oka_shoten", from: "opponent", damage: 60, counter: false, guarded: false });
  ```

  `from` is `"me"` (you cast) or `"opponent"` (they cast at you). The opponent's version must be mirrored and go the
  other way. It only plays the visuals; HP comes from the server.

### Screens and UI

- **Add a screen:** add a variant to `Screen` (`frontend/src/store/screens.ts`), a component in
  `frontend/src/screens/`, a case in `App.tsx`, and a navigation function in `frontend/src/game/storyCommands.ts`.
- **Add UI:** a component in `frontend/src/components/` that reads with `useGame(selector)` and acts through the
  functions in `frontend/src/game/`.

### Server and networking

- **Add a client → server event:** add its type to `ClientToServerEvents` (`shared/src/protocol/events.ts`), a
  handler in `server/src/net/handlers/<event>.ts` (listen with `safeOn`) added to `handlers/index.ts`, send it from
  `frontend/src/game/commands.ts`, and test it in `server/src/net/connection.test.ts`.
- **Add a server → client event:** add it to `ServerToClientEvents`, emit it on the server, and handle it in
  `frontend/src/net/bindSocket.ts` by updating the store.
- **Add a room type (for example PvP duels):** implement `Room` from `server/src/rooms/Room.ts`; `StoryBattle` is the
  template.

### Input

- **Add a sign source (for example the webcam recognizer):** implement `SignSource` in `frontend/src/input/` and add it
  to `signSources` in `frontend/src/services.ts`. The rest of the game doesn't change.

## License of your contribution

The project is under the [Sustainable Use License](LICENCE.MD) (non-commercial use; not an OSI open-source license).
**By opening a pull request, you agree that your contribution is licensed under the same license**, and that you have
the right to submit it.
