# Jutsu Dojo

Hand-sign webcam game: weave signs, cast jutsus, fuse them.

- [DESIGN.md](DESIGN.md) — game design
- [ARCHITECTURE.md](ARCHITECTURE.md) — how the code is organized, how to add jutsus/characters/events, life of a sign
- [REFACTOR.md](REFACTOR.md) — history of the restructuring

## Folders

| Folder          | What                                                                    |
| --------------- | ----------------------------------------------------------------------- |
| `shared/`       | Signs, elements, jutsus, characters, fusions, rules, socket event types |
| `handtracking/` | Recognition logic: model fusion + time-based sign lock-in               |
| `database/`     | Postgres schema (Drizzle) and DB client                                 |
| `server/`       | Socket.IO game server (authoritative), rooms, optional Redis adapter    |
| `frontend/`     | React + Zustand web client: webcam, sign input, UI                      |
| `model/`        | Python training for the sign recognition model                          |
| `sound/`        | Audio assets                                                            |

## Run

```powershell
npm install
npm run infra:up        # Postgres + Redis in Docker
npm run db:push         # create tables
npm run dev:server      # http://localhost:3001
npm run dev:frontend    # http://localhost:5173
```

Until recognition is built, use the keyboard: `1`–`9`, `0`, `-`, `=` are the 12 signs.
Pick a character, then try Clone Jutsu: `8` `6` `3` (ram → snake → tiger).

## Before committing

```powershell
npm run check   # format check + lint + typecheck + tests
```

## CI (Jenkins)

The [Jenkinsfile](Jenkinsfile) runs on every push:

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
