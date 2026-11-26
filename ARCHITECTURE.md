# Architecture

How the code is organized, where to put new things, and how one hand sign travels through the system.
Game design lives in [DESIGN.md](DESIGN.md); this file is about the code.

## Big picture

```
                         @naruto/shared  (types, game data, rules, socket protocol)
                        ┌────────┴─────────┬──────────────────┐
                        ▼                  ▼                  ▼
  @naruto/frontend ◄─ socket.io ─► @naruto/server ──► @naruto/database
  (React, browser)                (Node, authoritative)   (Postgres schema)
        ▲
  @naruto/handtracking  (sign lock-in + model fusion, used by the webcam recognizer later)
```

- **`shared` is the single source of truth.** Signs, elements, jutsus, characters, fusions, timing constants and the socket event types live here. Client and server import the same code, so they can never disagree about what Fire + Wind makes.
- **The server is authoritative.** The client predicts (shows the sign trail, matches jutsus) but the server re-checks every sign and cast. Never trust the client.
- **Packages import each other only through their `index.ts`** (`import { … } from "@naruto/shared"`), never deep paths.

## Packages

### `shared/src`

| Path                       | What                                                                                      |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| `index.ts`                 | Public API — re-exports everything below                                                  |
| `config.ts`                | Timing constants (ms): sign interval, sequence timeout, fusion window, KO time            |
| `types.ts`                 | `Jutsu`, `Character`, `Fusion`, `ChakraNature`                                            |
| `data/signs.ts`            | The 12 signs, romaji, keyboard keys, `isSign`                                             |
| `data/elements.ts`         | Elements, romaji, counter cycle table                                                     |
| `data/fusions.ts`          | Which element pairs fuse into what                                                        |
| `data/jutsus/common.ts`    | Jutsus anyone with the right nature can use                                               |
| `data/jutsus/fused.ts`     | Fusion results (no signs)                                                                 |
| `data/characters/<id>.ts`  | One character: stats + signature jutsus                                                   |
| `data/characters/index.ts` | Character list (select-screen order)                                                      |
| `data/index.ts`            | Registry: `CHARACTERS`, `CHARACTER_BY_ID`, `CASTABLE_JUTSUS`, `ALL_JUTSUS`, `JUTSU_BY_ID` |
| `rules/`                   | Pure logic: `matchJutsu`, `canUseJutsu`, `findFusion`, `beats`                            |
| `protocol/events.ts`       | Socket event types (`ClientToServerEvents`, `ServerToClientEvents`, `PlayerSnapshot`)     |
| `data/data.test.ts`        | **Data integrity checks** — run after every content change                                |

### `server/src`

| Path                       | What                                                                |
| -------------------------- | ------------------------------------------------------------------- |
| `index.ts`                 | Boot only                                                           |
| `config.ts`                | Env → `ServerConfig`                                                |
| `net/http.ts`, `net/io.ts` | HTTP (`/health`) and Socket.IO (+ optional Redis adapter)           |
| `net/connection.ts`        | Per socket: join room, welcome, initial sync, register handlers     |
| `net/handlers/`            | **One file per client event**                                       |
| `game/Player.ts`           | One player's state; composes the pieces below                       |
| `game/Resources.ts`        | HP, chakra, regen, knockout/respawn                                 |
| `game/SignBuffer.ts`       | Recent signs + human-speed / timeout rules                          |
| `game/Cooldowns.ts`        | Per-jutsu cooldowns                                                 |
| `game/castJutsu.ts`        | Pure cast rules: `checkCast`, `resolveFusion`                       |
| `rooms/Room.ts`            | Room interface (`join`, `leave`, `sync`, `onCast`, `start`, `stop`) |
| `rooms/DojoRoom.ts`        | Free-for-all room: casts hit every other member, regen sync tick    |
| `test/fakes.ts`            | Fake socket + fake io for tests                                     |

### `frontend/src`

| Path                                   | What                                                                         |
| -------------------------------------- | ---------------------------------------------------------------------------- |
| `main.tsx`                             | `startGame()`, then render `<App/>`                                          |
| `services.ts`                          | Singletons outside React (socket, webcam, commands) and `startGame()` wiring |
| `store/gameStore.ts`                   | Zustand store — the **only** client state                                    |
| `net/bindSocket.ts`                    | Server events → store (the only socket listener)                             |
| `game/commands.ts`                     | Player actions → store + socket                                              |
| `game/sequence.ts`, `game/messages.ts` | Pure helpers: sign-sequence rules, log-line text                             |
| `input/SignSource.ts`                  | Interface for anything that produces signs                                   |
| `input/keyboard.ts`                    | Keyboard sign source (webcam recognizer later, same interface)               |
| `input/shortcuts.ts`                   | Esc → camera                                                                 |
| `camera/webcam.ts`                     | Owns the `MediaStream`; store only holds the status                          |
| `components/`                          | React components — layout and display only, no game logic                    |

**Frontend rule: per-frame work stays outside React.** The socket, input, webcam (and later the recognizer and PixiJS effects) run as plain modules and write to the store. Components select only the slice they render, so a chakra tick re-renders only the chakra bar. Select primitives or stable references in `useGame(...)` — never build new objects/arrays inside a selector.

### `handtracking/src`

`combine.ts` blends landmark-model and image-model probabilities; `lockIn.ts` turns noisy per-frame predictions into discrete sign events (time-based, so frame rate doesn't matter). MediaPipe / ONNX wrappers go here later.

### `database/src`

Drizzle schema (`schema.ts`) and `createDb()`. Jutsu/character **definitions are not in the database** — they're code in `shared`. The DB stores only ids that reference them (`player_unlocks.jutsu_id`, `match_players.character_id`).

## Life of a sign

```
 1. Player presses "8"             frontend/input/keyboard.ts       → sign "ram"
 2. commands.makeSign("ram")       frontend/game/commands.ts
      • nextSequence()             adds to the on-screen trail (store)
      • emit signLocked            → server
      • matchJutsu(trail, canUse)  if a jutsu matches → emit castRequest, clear trail
 3. signLocked handler             server/net/handlers/signLocked.ts
      • Player.addSign()           SignBuffer: too fast? timed out?  → signAccepted / signRejected
 4. castRequest handler            server/net/handlers/castRequest.ts
      • Player.cast()              knocked out? → checkCast (allowed? signs? cooldown? chakra?)
                                   → spend chakra, start cooldown → resolveFusion
      • room.onCast()              DojoRoom: broadcast castResolved to the room,
                                   takeDamage() on every other member → damaged + stateSync
 5. Every 250 ms                   DojoRoom tick → stateSync if HP/chakra changed (regen)
 6. Client                         frontend/net/bindSocket.ts → store → components re-render
```

## How to…

**Add a common jutsu** — add an entry to `shared/src/data/jutsus/common.ts`. Run `npm test`: `data.test.ts` fails if its signs clash with another jutsu for any character.

**Add a character** — create `shared/src/data/characters/<id>.ts` with `defineCharacter({...stats}, [...signatureJutsus])` (no `owner:` needed — it's set for you), then add it to `data/characters/index.ts`. Run `npm test`.

**Add a fusion** — add the pair to `data/fusions.ts` and the result to `data/jutsus/fused.ts`.

**Change timings** — `shared/src/config.ts`. All times are milliseconds.

**Add a client → server event**

1. Add its type to `ClientToServerEvents` in `shared/src/protocol/events.ts`.
2. Create `server/src/net/handlers/<event>.ts` exporting `register<Event>({ member, room })`.
3. Add it to the list in `server/src/net/handlers/index.ts`.
4. Emit it from a function in `frontend/src/game/commands.ts`.
5. Test it in `server/src/net/connection.test.ts`.

**Add a server → client event** — add it to `ServerToClientEvents`, emit it on the server, handle it in `frontend/src/net/bindSocket.ts` (update the store), and read it in a component.

**Add a room type (e.g. duels)** — implement `Room` from `server/src/rooms/Room.ts`. Handlers call only `room.sync` / `room.onCast`, so they don't change.

**Add a sign source (webcam recognizer)** — implement `SignSource` in `frontend/src/input/`, and add it to `signSources` in `frontend/src/services.ts`.

**Add UI** — a component in `frontend/src/components/` that reads with `useGame(selector)` and acts through `commands`. No game logic in components.

## Conventions

- **One file, one job.** If a file does two things, split it.
- **Pure logic is separate from state and I/O** (`rules/`, `castJutsu.ts`, `sequence.ts`, `messages.ts`) so it's trivially testable.
- **Tests live next to the code** as `*.test.ts`.
- **All durations are milliseconds**; time-dependent methods take a `now` parameter (default `Date.now()`) so tests control the clock.
- **Type-only imports** use `import type` / inline `type` (enforced by ESLint).

## Commands

```powershell
npm run dev:server      # game server  http://localhost:3001
npm run dev:frontend    # web client   http://localhost:5173
npm test                # all tests (Vitest)
npm run lint            # ESLint
npm run format          # Prettier (write)
npm run typecheck       # tsc in every package
npm run check           # format check + lint + typecheck + tests — run before committing
```
