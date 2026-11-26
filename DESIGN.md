# Hand Sign Jutsu Game — Design Doc

> Status: draft · Last updated: 2026-11-26
> A browser game where you perform ninja hand signs at your webcam to cast jutsus and fuse them into combos. Personal fan project.

---

## 1. Concept

- The player makes **hand signs** in front of a webcam.
- A **sequence of signs** casts a **jutsu** (e.g. Snake → Ram → Monkey → Boar → Horse → Tiger = Fireball).
- Casting two jutsus back-to-back (or weaving signs from both) **fuses** them into a stronger combo (Fire + Wind → Firestorm).
- Combos are **discovered** by experimenting and recorded in a **Codex**.
- Later: **1v1 multiplayer duels** over sockets.

### Design pillars

1. **Your hands are the controller** — recognition must feel responsive and fair.
2. **Discovery** — mixing jutsus should reward experimentation.
3. **Spectacle** — every cast gets a satisfying visual/audio payoff.

---

## 2. Hand Signs

The 12 base signs:

| #   | Sign   | #   | Sign   |
| --- | ------ | --- | ------ |
| 1   | Rat    | 7   | Horse  |
| 2   | Ox     | 8   | Ram    |
| 3   | Tiger  | 9   | Monkey |
| 4   | Hare   | 10  | Bird   |
| 5   | Dragon | 11  | Dog    |
| 6   | Snake  | 12  | Boar   |

Plus a **`none`** class (idle hands, transitions, no hands visible).

---

## 3. Recognition Pipeline

### 3.1 Overview

```
webcam frame
   │
   ▼
MediaPipe Hands ──► 21 landmarks × 2 hands ──► Landmark classifier (MLP/KNN) ──► probs A
   │
   └─► bounding box around both hands ──► crop ──► Fine-tuned image model ──► probs B
                                                                                │
                                   Fusion (weighted by tracking quality) ◄──────┘
                                                │
                                                ▼
                                      Sign lock-in (time-based)
                                                │
                                                ▼
                                        `signLocked` event
```

### 3.2 Models

| Model                                                                               | Input                           | Strength                                                              | Weakness                                                 |
| ----------------------------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------- |
| **Landmark classifier** (small MLP or KNN)                                          | MediaPipe landmarks, normalized | Fast, ignores lighting/background, trains in seconds from calibration | Breaks when fingers interlock/occlude (Tiger, Ram, Bird) |
| **Image classifier** (fine-tuned MobileNetV3 / EfficientNet-Lite, or YOLO-nano cls) | Hand crop from MediaPipe bbox   | Handles occluded/interlocked fingers                                  | Needs more data; sensitive to domain shift               |

MediaPipe is used as a **hand cropper** even when its finger landmarks are unreliable — the bbox is usually still correct. Cropping removes background/clothing, which makes the image model generalize better with less data.

### 3.3 Fusion

Weighted average, trusting MediaPipe less when tracking quality drops:

```ts
function combine(mpProbs: number[], imgProbs: number[], mpTrackingQuality: number): Sign | null {
  const wMp = 0.5 * mpTrackingQuality; // 0..1: both hands tracked + landmark confidence
  const wImg = 1 - wMp;
  const scores = SIGNS.map((_, i) => wMp * mpProbs[i] + wImg * imgProbs[i]);
  const best = argmax(scores);
  return scores[best] > CONFIDENCE_THRESHOLD ? SIGNS[best] : null;
}
```

### 3.4 Lock-in rules (time-based, never frame-based)

| Situation                          | Hold time to lock |
| ---------------------------------- | ----------------- |
| Both models agree, high confidence | ~150 ms           |
| Only image model confident         | ~400 ms           |
| Models disagree                    | no lock           |

- Same sign can't lock twice in a row without passing through `none` or another sign (prevents accidental repeats).
- Sequence resets after ~2 s without a new sign.
- All timings in **milliseconds** so slow and fast machines are equally fair.

### 3.5 Calibration

First launch (and available any time from settings):

1. Player holds each sign for ~2 s while the app captures landmark samples.
2. Landmark classifier is trained instantly in-browser.
3. Samples stored in **IndexedDB** (per player, per device).
4. Show per-sign accuracy so the player can re-record weak signs.

### 3.6 Fallback input

Keys `1`–`0`, `-`, `=` map to the 12 signs. **Practice / dev mode only** — disabled in ranked multiplayer.

---

## 4. Model Training

### 4.1 Data

- **Start from existing public datasets** (Kaggle / Roboflow / GitHub have Naruto hand-seal datasets) and extend with our own captures.
- Built-in **data capture mode** in the client: hold a sign → frames saved with label (cropped via MediaPipe bbox).
- Target: **200–500 images per sign** + a large **`none`** class.
- Variety matters: different rooms, lighting, sleeves, skin tones, distances, people.
- Augmentation: brightness/contrast, small rotation, scale, horizontal flip **only where the sign is symmetric**.

### 4.2 Training

- Python, `training/` folder.
- Option A: **Ultralytics YOLO** (cls or detect, nano size).
- Option B: **PyTorch + timm** fine-tuning MobileNetV3 / EfficientNet-Lite.
- Hardware: local NVIDIA GPU or Google Colab. Expect < 1 h per run.
- Hold out a test set recorded by a **different person / room** to measure real generalization.

### 4.3 Export & runtime

- Export to **ONNX** → run in browser with **ONNX Runtime Web** (WebGPU, WASM fallback).
- Target: ≥ 15 FPS on a mid-range laptop. Cap inference at ~20 FPS.
- Quality tiers: lower camera resolution / lighter model on weak devices.

---

## 5. Jutsu & Fusion System

### 5.1 Elements

Fire · Wind · Water · Earth · Lightning (+ non-elemental, e.g. clones, substitution).

Counter cycle (each beats the next): **Fire → Wind → Lightning → Earth → Water → Fire**

### 5.2 Jutsu definition

Stored as data in `shared/` (versioned with code, easy to tweak):

```ts
interface Jutsu {
  id: string; // "fireball"
  name: string; // "Fireball Jutsu"
  element: Element;
  signs: Sign[]; // ["snake","ram","monkey","boar","horse","tiger"]
  chakraCost: number;
  power: number;
  cooldownMs: number;
  effect: string; // key into effects registry
}
```

Sign sequences are 3–6 signs. Longer sequences = stronger jutsu.

### 5.3 Fusion

```ts
interface Fusion {
  inputs: [string, string]; // jutsu ids or elements, order-independent
  result: string; // fused jutsu id
  windowMs: number; // max gap between the two casts
}
```

Example table:

| A     | B         | Result                                  |
| ----- | --------- | --------------------------------------- |
| Fire  | Wind      | Firestorm                               |
| Water | Lightning | Shock Wave                              |
| Water | Earth     | Mud Flow                                |
| Earth | Fire      | Lava Burst                              |
| Wind  | Water     | Ice Storm                               |
| Fire  | Water     | **Fizzle** (steam cloud, chakra wasted) |

- Fusing costs more chakra than the sum of parts but deals bonus power.
- First time a fusion happens → unlocked in the **Codex**.

### 5.4 Characters

Defined in `shared/src/data/characters/` (one file per character, signature jutsus included). The player picks one before casting.

```ts
interface Character {
  id: string;
  name: string;
  natures: ChakraNature[]; // elements this character can use
  maxHp: number;
  hpRegenPerSec: number;
  maxChakra: number;
  chakraRegenPerSec: number;
}
```

Rules (`canUseJutsu`):

- **Signature jutsu** (`jutsu.owner` set) → only its owner.
- **Non-elemental** jutsu (`element: "none"`, e.g. Clone) → everyone.
- **Elemental** jutsu → only if the element is in the character's `natures`.

Fusions follow automatically: you can only fuse elements you can cast, so single-nature characters (Naruto) rely on signatures instead of fusions.

| Character      | Natures         | HP (regen/s) | Chakra (regen/s) | Signatures                                            |
| -------------- | --------------- | ------------ | ---------------- | ----------------------------------------------------- |
| Naruto Uzumaki | Wind            | 120 (3)      | 150 (12)         | Rasengan, Kage Bunshin no Jutsu, Fūton: Rasenshuriken |
| Sasuke Uchiha  | Fire, Lightning | 100 (1)      | 100 (10)         | Chidori, Katon: Hōsenka no Jutsu                      |
| Kakashi Hatake | All five        | 100 (1)      | 80 (8)           | Raikiri, Doton: Tsuiga no Jutsu                       |
| Sakura Haruno  | Earth, Water    | 100 (2.5)    | 90 (15)          | Ōka Shōten                                            |
| Gaara          | Wind, Earth     | 140 (0.5)    | 130 (10)         | Sabaku Kyū, Sabaku Sōsō                               |

Sign sequences only need to be unambiguous **per character** (the matcher only considers usable jutsus). `npm test` (shared/src/data.test.ts) validates this, plus ids, owners and fusion results.

The server is authoritative: `selectCharacter` resets chakra/cooldowns; casts are rejected if the character can't use the jutsu.

### 5.5 HP & regeneration

- Each character has max HP and HP regen per second; jutsu `power` is the damage dealt.
- HP hits 0 → **knocked out** for `KO_RESPAWN_MS` (3 s): no signs, no casts, no regen. Then respawn at full HP and chakra.
- Regen is computed server-side from elapsed time (no per-frame loop). The server pushes `stateSync` every 250 ms, only when values changed, so bars fill smoothly.
- Dojo is free-for-all for now: a cast hits every other player on the same instance. Duels will target the opponent in the room.

### 5.6 Chakra

- Max chakra bar (per character), regenerates over time.
- Every cast costs chakra; can't cast if insufficient.
- Prevents spamming and makes long sequences a decision.

---

## 6. Game Modes

| Phase | Mode                  | Description                                                           |
| ----- | --------------------- | --------------------------------------------------------------------- |
| 1     | **Dojo (sandbox)**    | Free casting, discover fusions, fill the Codex. First thing we build. |
| 2     | **Training grounds**  | Targets/enemies with elemental weaknesses — cast the right counter.   |
| 3     | **Duel (1v1 online)** | Real-time PvP, counters and clashes.                                  |

---

## 7. Multiplayer

### 7.1 Principle

Recognition runs **entirely on each client**. Video never leaves the browser. Only small events go over the network.

```
Player A: webcam → models → signLocked ─┐
                                         ├─► server (authoritative) ─► broadcast
Player B: webcam → models → signLocked ─┘
```

### 7.2 Events (defined in `shared/`)

| Event             | Direction        | Payload                                              |
| ----------------- | ---------------- | ---------------------------------------------------- |
| `selectCharacter` | client → server  | `{ characterId }`                                    |
| `signLocked`      | client → server  | `{ sign, clientTs }`                                 |
| `castRequest`     | client → server  | `{ jutsuId }`                                        |
| `castResolved`    | server → clients | `{ playerId, jutsuId / fusionId, serverTs, damage }` |
| `stateSync`       | server → clients | chakra, hp, cooldowns                                |
| `matchEnd`        | server → clients | result                                               |

Signs are broadcast as they lock so the opponent sees you weaving and can react.

### 7.3 Anti-cheat (reasonable, not paranoid)

- **Server is authoritative**: validates sign order, chakra, cooldowns, fusion windows.
- **Minimum human speed** between signs; faster sequences rejected.
- **Keyboard fallback disabled** in ranked.
- Accept that a determined cheater could fake events; fine for friends-scale play.

### 7.4 Fairness & latency

- Time-based lock-in + capped inference FPS → no advantage from a faster PC.
- Server timestamps decide simultaneous casts, with a small grace window; **clash animation** covers near-ties.
- Mandatory calibration before ranked; show each player's recognition accuracy.
- Socket.IO / WebSocket is enough. WebRTC only if we later stream webcam video between players.

### 7.5 Scaling across multiple servers

```
                 ┌──────────────┐
 clients ──────► │ Load balancer│  (sticky sessions for WebSocket)
                 └──────┬───────┘
          ┌─────────────┼─────────────┐
          ▼             ▼             ▼
      game-server-1  game-server-2  game-server-N     (stateless except live matches)
          │             │             │
          ├─────────────┴──────┬──────┘
          ▼                    ▼
        Redis               PostgreSQL
  (pub/sub, matchmaking,   (players, unlocks,
   presence, sessions)      matches, ratings)
```

- **One match = one server instance.** Both players' sockets are routed to the instance that owns the match; all live state stays in that instance's memory (low latency, no DB writes per frame).
- **Matchmaking in Redis:** a shared queue any instance can read. When two players match, one instance claims the match and tells both clients which room/instance to join.
- **Socket.IO Redis adapter** so broadcasts (lobby chat, presence, invites) reach players on any instance. (Colyseus has equivalent Redis presence/driver if we switch.)
- **Sticky sessions** at the load balancer — WebSocket connections must stay on one instance.
- **Stateless auth:** JWT or Redis-backed sessions so any instance can authenticate any player.
- **Instance crash:** matches on that instance are lost → recorded as no-contest; acceptable for now.
- Postgres is written to only at match end / unlocks / account changes, so DB load stays low even with many instances.

---

## 8. Tech Stack

| Layer                       | Choice                                                                                                |
| --------------------------- | ----------------------------------------------------------------------------------------------------- |
| Language                    | TypeScript (client, server, shared), Python (training)                                                |
| Client build                | Vite                                                                                                  |
| Hand tracking               | MediaPipe Tasks Vision (web)                                                                          |
| Model runtime               | ONNX Runtime Web                                                                                      |
| Rendering / VFX             | PixiJS (2D) — Three.js if we go 3D                                                                    |
| Audio                       | Howler.js                                                                                             |
| Server                      | Node + Socket.IO (consider **Colyseus** once duels arrive), multiple instances behind a load balancer |
| Database                    | PostgreSQL + Drizzle ORM (`pg` / `postgres.js` driver)                                                |
| Shared live state / pub-sub | Redis (Socket.IO Redis adapter, matchmaking queue, sessions)                                          |
| Local dev                   | Docker Compose (Postgres + Redis)                                                                     |
| Training                    | Ultralytics YOLO or PyTorch + timm → ONNX                                                             |
| Monorepo                    | npm workspaces                                                                                        |

### 8.1 Repo layout

npm workspaces (no pnpm needed):

```
naruto/
  frontend/      webcam, UI, effects (Vite)
  handtracking/  recognition logic: model fusion, sign lock-in (later: MediaPipe + ONNX wrappers)
  server/        socket rooms, authoritative game rules
  database/      Postgres schema + client (Drizzle)
  shared/        event types, signs, jutsu & fusion definitions
  model/         Python: data capture, training, ONNX export
  sound/         audio assets
  docker-compose.yml   Postgres + Redis for local dev
  DESIGN.md
```

---

## 9. Data Storage

| Data                                                                | Where                                                                                   |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Accounts, unlocks, match history, leaderboard                       | **PostgreSQL**                                                                          |
| Live match state (hp, chakra, cooldowns, pending signs)             | **Memory of the server instance hosting the match**; persisted to Postgres at match end |
| Matchmaking queue, online presence, sessions, cross-server messages | **Redis**                                                                               |
| Jutsu & fusion definitions                                          | **`shared/` JSON/TS**                                                                   |
| Calibration samples, settings                                       | **IndexedDB** (browser)                                                                 |
| Trained model                                                       | Static `.onnx` file served with the client                                              |

### 9.1 Schema (initial)

```sql
CREATE TYPE match_result AS ENUM ('win', 'loss', 'draw');

CREATE TABLE players (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  rating      INTEGER NOT NULL DEFAULT 1000,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE player_unlocks (
  player_id   BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  jutsu_id    TEXT NOT NULL,          -- matches id in shared/ definitions
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, jutsu_id)
);

CREATE TABLE matches (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),  -- generated by any server instance without coordination
  server_id   TEXT NOT NULL,          -- which instance hosted it (debugging)
  started_at  TIMESTAMPTZ NOT NULL,
  ended_at    TIMESTAMPTZ,
  winner_id   BIGINT REFERENCES players(id)
);

CREATE TABLE match_players (
  match_id    UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  player_id   BIGINT NOT NULL REFERENCES players(id),
  character_id TEXT NOT NULL,         -- matches id in shared/ characters
  result      match_result NOT NULL,
  jutsus_cast INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (match_id, player_id)
);

CREATE INDEX players_rating_idx ON players (rating DESC);   -- leaderboard
CREATE INDEX match_players_player_idx ON match_players (player_id);
```

- Migrations managed with **drizzle-kit**, committed to the repo.
- Use a connection pool per server instance; add **PgBouncer** when instance count grows.
- Rating updates at match end run in a **transaction** so two servers can't race on the same player.

---

## 10. Roadmap

| #   | Milestone                                             | Done when                                                                                                         |
| --- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | Webcam + MediaPipe overlay                            | Landmarks and hand bbox drawn live                                                                                |
| 2   | Calibration + landmark classifier                     | All 12 signs + `none` recognized from own samples, with keyboard fallback                                         |
| 3   | Data capture mode + first image model                 | ONNX model running in browser on hand crops                                                                       |
| 4   | Fusion of both models + lock-in                       | Reliable sign sequence on screen, incl. interlocked signs                                                         |
| 5   | Jutsu lookup + VFX                                    | Sequences cast jutsus with effects and sound                                                                      |
| 6   | Fusion system + Codex                                 | Combos discovered and saved                                                                                       |
| 7   | Dojo mode polish                                      | Playable sandbox                                                                                                  |
| 8   | Server + Postgres + accounts (Docker Compose for dev) | Unlocks persist across sessions                                                                                   |
| 9   | 1v1 Duel                                              | Two browsers fight over Socket.IO                                                                                 |
| 9b  | Horizontal scaling                                    | Redis adapter + matchmaking; two server instances behind a load balancer, players on different instances can duel |
| 10  | Training grounds / balance / polish                   | —                                                                                                                 |

**Riskiest part is recognition (milestones 2–4)** — build and validate it before investing in content.

---

## 11. Open Questions

- 2D (PixiJS) or 3D (Three.js) visual style?
- Use canonical jutsu names, or original names if the project is ever shared publicly?
- Does the player see themselves (webcam feed) during gameplay, or an avatar?
- Exact counter cycle and damage numbers — needs playtesting.
- Training hardware: local GPU or Colab?
