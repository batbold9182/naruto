# Refactor Plan

> Status: ✅ complete · 2026-11-26 — see [ARCHITECTURE.md](ARCHITECTURE.md) for the result
> Goal: make the codebase easy to understand and scale — **one file, one job**, and adding content (a jutsu, a character) means adding a file, not editing a big one.
> Every step is **structure only, no behavior change**, and must pass `npm test` + `npm run typecheck` before moving on.

## Why

| File                   | Lines | Problem                                                                               |
| ---------------------- | ----- | ------------------------------------------------------------------------------------- |
| `frontend/src/main.ts` | 243   | Webcam, socket, character picker, bars, sign input, jutsu list, log — all in one file |
| `server/src/index.ts`  | 132   | Env, HTTP, Redis, connections, regen tick, every event handler, combat                |
| `server/src/player.ts` | 169   | HP, chakra, regen, KO, sign buffer, cooldowns, cast validation, fusion                |
| `shared/src/jutsus.ts` | 257   | Types, every jutsu, and the matcher                                                   |

## Steps

### 1. Tests first ✅ done

- Vitest at the root; tests live next to the code as `*.test.ts`.
- 82 tests lock in current behavior:
  - `shared/src/rules.test.ts` — signs, counters, matcher, `canUseJutsu`, fusions
  - `shared/src/data.test.ts` — data integrity per character (replaced `shared/scripts/check.ts`)
  - `handtracking/src/lockIn.test.ts`, `combine.test.ts` — sign lock-in, model fusion
  - `server/src/player.test.ts` — selection, sign timing, casting, cooldown, chakra, fusion, damage, regen, KO/respawn
- Not covered yet: socket handlers in `server/src/index.ts` and the frontend (they get tests as they're split in steps 3–4).

### 2. Split `shared/` ✅ done

```
shared/src/
  index.ts             public API — other packages import only "@naruto/shared"
  config.ts            timing constants (sign interval, timeouts, fusion window, KO)
  types.ts             Jutsu, Character, Fusion, ChakraNature (+ re-exports Sign, Element)
  data/
    index.ts           registry: CHARACTERS, CHARACTER_BY_ID, SIGNATURE/CASTABLE/ALL_JUTSUS, JUTSU_BY_ID
    signs.ts           12 signs + romaji + keyboard keys
    elements.ts        elements, romaji, counter cycle
    fusions.ts         fusion table
    jutsus/common.ts   element-gated jutsus
    jutsus/fused.ts    fusion results
    characters/
      define.ts        defineCharacter() — sets `owner` on signature jutsus automatically
      naruto.ts  sasuke.ts  kakashi.ts  sakura.ts  gaara.ts   stats + signature jutsus
      index.ts         CHARACTER_KITS (select-screen order)
    data.test.ts
  rules/
    matchJutsu.ts  canUseJutsu.ts  findFusion.ts  beats.ts
    rules.test.ts
  protocol/events.ts   socket event types only
```

- **New character** = one file in `data/characters/` + one line in `data/characters/index.ts`. No `owner:` needed.
- Public API unchanged — server, frontend and handtracking needed no edits.
- A one-off script confirmed the new data deep-equals the old (all 12 exports); all 82 tests pass unchanged.

### 3. Split `server/` ✅ done

```
server/src/
  index.ts             boot only (~20 lines)
  config.ts            env → ServerConfig (PORT, SERVER_ID, REDIS_URL, SYNC_INTERVAL_MS)
  net/
    types.ts           GameServer, GameSocket
    http.ts            /health
    io.ts              Socket.IO + optional Redis adapter
    connection.ts      per socket: join room, welcome, initial sync, register handlers
    handlers/          one file per client event: selectCharacter, signLocked, castRequest
  game/
    types.ts           Result, CastResult, CastSuccess
    Resources.ts       HP, chakra, regen, KO/respawn
    SignBuffer.ts      sign timing rules
    Cooldowns.ts
    castJutsu.ts       checkCast + resolveFusion (pure functions)
    Player.ts          composes the above (was PlayerState in player.ts)
  rooms/
    Room.ts            interface: join, leave, sync, onCast, start, stop
    DojoRoom.ts        free-for-all; broadcasts via io.to("dojo") (DuelRoom.ts later, same interface)
  test/fakes.ts        fake socket + fake io for tests without a network
```

- **New client event** = type in `shared/src/protocol/events.ts` + one file in `net/handlers/` + one line in `net/handlers/index.ts`.
- **New room type** = implement `Room`; handlers don't change.
- One deliberate change: `castResolved` now goes to `io.to("dojo")` instead of `io.emit` (everyone joins the dojo, so same result today; duels will need rooms).
- The 22 player tests pass unchanged against `Player`. New: `castJutsu.test.ts` (5), `DojoRoom.test.ts` (6), `connection.test.ts` (8, covering every handler). **101 tests total.**
- Checked on the real running server with a socket client: select, rejected cast, signs, cast, regen.

### 4. Rebuild `frontend/` in React ✅ done

Stack: **Vite + React 19 + TypeScript**, **Zustand 5** for state. **PixiJS** gets added when the first effect is built (not installed yet — nothing to draw). Desktop only (Chrome/Edge recommended).

Rule: **per-frame work stays outside React.**

```
keyboard (webcam recognizer later) ─► commands ─► socket ─► server
socket events ─► bindSocket ─► Zustand store ─► React UI (each component reads its slice)
                                             └─► PixiJS VFX later (own canvas, outside React)
```

```
frontend/src/
  main.tsx             startGame() then render <App/>
  App.tsx              layout only
  services.ts          singletons outside React (socket, webcam, commands) + startGame()
  store/gameStore.ts   Zustand: connection, character, snapshot, sequence, log, camera status
  net/
    socket.ts          typed socket factory
    bindSocket.ts      server events → store (the only socket listener)
  game/
    commands.ts        player actions → store + socket (selectCharacter, makeSign)
    sequence.ts        pure sign-sequence rules (timeout, max length)
    messages.ts        pure log-line formatting
  input/
    SignSource.ts      interface: emits locked-in signs
    keyboard.ts        today (webcam recognizer later — same interface)
    shortcuts.ts       Esc → camera toggle
  camera/webcam.ts     owns the MediaStream; store only holds the status
  components/          Header, CameraView, CharacterPicker, StatBars, SignTrail, KeyLegend, JutsuList, EventLog
```

- Same look and behavior as before (CSS unchanged). Two small fixes: the key legend is now in sign order (was `0 bird` first), and the camera can't be started twice while it's starting.
- New tests (19): `commands`, `gameStore`, `bindSocket`, `keyboard`/`shortcuts`. **120 tests total.** Components have no tests yet (they hold no logic).
- Checked in the browser against the running server: character pick, sign trail, cast, chakra regen, rejection log, Esc, and a second tab's Fireball hitting the first (HP 120 → 80, then regen).

### 5. Tooling & docs ✅ done

- **ESLint 9** flat config at the root (`eslint.config.js`): `@eslint/js` + `typescript-eslint` recommended, React Hooks rules for the frontend, enforced `import type`, `eqeqeq`, Node/browser globals per package. 85 files, 0 problems.
- **Prettier** (`.prettierrc.json`, 120 columns). First run reformatted 19 files (line wrapping, table alignment) — no logic changes.
- **`npm run check`** = format check + lint + typecheck + tests. Run it before committing.
- **[ARCHITECTURE.md](ARCHITECTURE.md)**: package map, what lives where, life of a sign, how-to recipes, conventions.

## Commands

```powershell
npm test            # all tests
npm run typecheck   # all packages
```
