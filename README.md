# Jutsu Dojo

Hand-sign webcam game: weave signs, cast jutsus, fuse them.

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
