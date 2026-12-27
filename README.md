# Jutsu Dojo

Hand-sign webcam game: weave signs, cast jutsus, fuse them. Fight through a story mode against computer opponents,
unlock characters by beating them, or practise with other players in the dojo.

An unofficial, non-commercial fan project. Want to help? See [CONTRIBUTING.md](CONTRIBUTING.md).

## Folders

| Folder          | What                                                                 |
| --------------- | -------------------------------------------------------------------- |
| `shared/`       | Signs, jutsus, characters, story stages, combat rules, socket events |
| `handtracking/` | Recognition logic: model fusion + time-based sign lock-in            |
| `database/`     | Postgres schema (Drizzle) and DB client                              |
| `server/`       | Socket.IO game server (authoritative), dojo + story battles, AI      |
| `frontend/`     | React + Zustand web client: screens, sign input, PixiJS battle arena |
| `model/`        | Python training for the sign recognition model                       |
| `sound/`        | Audio assets                                                         |

## Run

```powershell
npm install
npm run infra:up        # Postgres + Redis in Docker
npm run db:push         # create tables
npm run dev:server      # http://localhost:3001
npm run dev:frontend    # http://localhost:5173
```

`infra:up` / `db:push` are only needed for database work — the game itself runs without them.

## Play

| Mode        | What                                                                                                     |
| ----------- | -------------------------------------------------------------------------------------------------------- |
| **Academy** | For new players: signs, chakra, guards, elements, fusions and characters, with four practice fights      |
| **Story**   | Chapter 1: nine stages vs computer opponents (training dummy → Jiraiya). Beat a character to unlock them |
| **Dojo**    | Free-for-all practice with everyone in the dojo                                                          |

- New players start as the **Academy Ninja** (no element, basic jutsus only: Kunai, Shuriken, Substitution, Clone).
- Every story fight opens with a **3 · 2 · 1 · Start!** countdown; signs count from "Start!".
- Story progress is saved in your browser.

### Controls

**Webcam:** run `npm run models:hands` once, then open Academy → Hand signs → Webcam and show the game your signs (about a minute and a half). After that they work in every fight.

**Keyboard:** always works too:

| Key | Sign  | Key | Sign   | Key | Sign   | Key | Sign |
| --- | ----- | --- | ------ | --- | ------ | --- | ---- |
| `1` | Rat   | `4` | Hare   | `7` | Horse  | `0` | Bird |
| `2` | Ox    | `5` | Dragon | `8` | Ram    | `-` | Dog  |
| `3` | Tiger | `6` | Snake  | `9` | Monkey | `=` | Boar |

`Esc` toggles the camera. Try Kunai Throw: `3` `=` (tiger → boar), or Clone Jutsu: `8` `6` `3`.

### Combat in short

- **Counters:** an element that beats the opponent's last-used element hits ×1.5 (Fire → Wind → Lightning → Earth → Water → Fire).
- **Guards:** attacks take 0.8 s to land, so you can still react. **Substitution** (`-` `9`) dodges one hit and makes your
  next attack 25% stronger, **Clone** takes one hit (up to 30), **Earth Wall** absorbs 70 damage and **Water Wall** 50
  (twice as much against fire).
- **Burns:** Itachi's Amaterasu sets the target on fire: 20 damage per second for 5 seconds. Counters and guards only change the first second.
- **Fusions:** start a second jutsu within 1.5 s of the first, and fusing elements become a stronger jutsu (Fire + Wind → Firestorm). Both casts together cost 70–85% of your max chakra.
- **Read the opponent:** their signs appear as they weave — see the attack coming.

## Art

The battle arena (PixiJS) uses placeholder drawings until you add PNGs:

- `frontend/public/art-private/` — **git-ignored**, for your own test images.
- `frontend/public/art/` — committed, licensed or original art only.

Layout: `<character-id>/idle.png` (plus optional `cast.png`, `hurt.png`, `ko.png`), `dummy/idle.png`, and
`backgrounds/dojo.png`. Images must be transparent PNGs, facing right, feet at the bottom center. Full rules:
[frontend/public/art-private/README.md](frontend/public/art-private/README.md).

## Before committing

```powershell
npm run check   # format check + lint + typecheck + tests
npm run balance # simulate every story fight: win rates, fight length, hits to win (npm run balance 2000 for more fights)
```

How changes get merged, and recipes for adding characters, jutsus and effects: [CONTRIBUTING.md](CONTRIBUTING.md).

## CI

### GitHub Actions

[.github/workflows/ci.yml](.github/workflows/ci.yml) runs on every push and pull request:

```
format    ─┐
lint       ├─ in parallel ─► build
typecheck  │
test      ─┘
```

Each job is its own check (✓/✗) on commits and pull requests; results are in the **Actions** tab. The JUnit report and
the built frontend are attached to each run as artifacts. Start a run by hand with **Actions → CI → Run workflow**.
Every job uses the shared setup in [.github/actions/setup](.github/actions/setup/action.yml) (Node 26 + cached `npm ci`).

[.github/dependabot.yml](.github/dependabot.yml) opens weekly pull requests to update npm packages (minor/patch grouped
into one PR, majors separately) and the GitHub Actions versions.

### Jenkins (optional, self-hosted)

The [Jenkinsfile](Jenkinsfile) runs the same checks on a Jenkins server:

| Stage         | Command                                                           |
| ------------- | ----------------------------------------------------------------- |
| Install       | `npm ci`                                                          |
| Static checks | `format:check`, `lint`, `typecheck` (in parallel)                 |
| Test          | `npm run test:ci` → JUnit report in Jenkins (`reports/junit.xml`) |
| Build         | `npm run build` → `frontend/dist` archived as a build artifact    |

Setup:

1. Jenkins plugins: **Pipeline**, **Git**, **Docker Pipeline**, **JUnit**, **Timestamper**, **Workspace Cleanup**.
2. An agent with Docker installed (builds run in `node:26-bookworm-slim`).
3. New item → **Multibranch Pipeline** → point it at this repository. Jenkins finds the `Jenkinsfile` on each branch.
