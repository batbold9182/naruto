# Database plan

Status: planned, nothing built yet (written 2026-12-29). See [Steps](#steps).

Player accounts, progress and matches move into a real database, with a daily backup on your own PC. Everything here
costs $0.

## Decided

| Topic       | Decision                                                                                             |
| ----------- | ---------------------------------------------------------------------------------------------------- |
| Database    | PostgreSQL 18, hosted on Neon's free plan. In development: Docker on your PC                         |
| Login       | Optional: Google or Discord, through Better Auth. Playing without an account stays possible          |
| Ranked      | Needs an account. Built after 1v1 duels exist                                                        |
| Backup      | Every 24 hours on your PC, only if something changed                                                 |
| Cache       | A full copy of the live database in Docker on your PC, refilled from each new backup                 |
| Backup tool | PostgreSQL's command line tools (`pg_dump`), installed on the PC, so backups work with Docker closed |

Why version 18: it's Neon's default, and the database, Docker and `pg_dump` should all be the same version.

## Rules

- **The game never waits for the database.** Fights live in the server's memory, and saving happens afterwards.
- **The game works without it.** No `DATABASE_URL`, or Neon is down: you can still play, but nothing is saved and
  nobody can sign in.
- **Jutsus, characters and stages stay in `shared/`.** The database only stores their ids, so an id is never renamed
  once the game is live.
- **Cheats are never saved.** A match with dev cheats on doesn't count for anything.
- **As little personal data as possible.** No passwords, and a player's real name is never shown to others.

## Tables

### Login (made by Better Auth)

`user`, `session`, `account` and `verification`. Better Auth's own tool generates them, so we don't write them by hand.
Google and Discord tokens are stored encrypted (`encryptOAuthTokens`).

### `players`: one per account

| Column                     | What                                                                     |
| -------------------------- | ------------------------------------------------------------------------ |
| `id`                       | Our own number, used by all tables below                                 |
| `user_id`                  | The login it belongs to, unique                                          |
| `name`                     | Shown in the game. 3–16 characters, unique ignoring upper and lower case |
| `imported_at`              | When the progress from the browser was taken over (happens once)         |
| `created_at`, `updated_at` |                                                                          |

A new player gets a made-up name like `Genin-4821` and can change it. We don't use the name from Google or Discord,
because that can be a real name.

### `stage_clears` and `lessons_read`: progress

| Table          | Columns                               | Replaces in the browser        |
| -------------- | ------------------------------------- | ------------------------------ |
| `stage_clears` | `player_id`, `stage_id`, `cleared_at` | `jutsu-dojo:story-progress:v1` |
| `lessons_read` | `player_id`, `lesson_id`, `read_at`   | `jutsu-dojo:academy-read:v1`   |

Unlocked characters aren't stored: `unlockedCharacterIds()` already works them out from the cleared stages.

### `matches`: one per finished fight

| Column                      | What                                                                              |
| --------------------------- | --------------------------------------------------------------------------------- |
| `id`                        | Made by the game server when the fight starts, so saving twice can't duplicate it |
| `mode`                      | `story`, `duel` or `ranked`                                                       |
| `stage_id`                  | Story only                                                                        |
| `balance_version`           | Which version of the game's numbers was used                                      |
| `ended_by`                  | `knockout`, `left` or `disconnected`                                              |
| `server_id`                 | Which server hosted it                                                            |
| `started_at`, `duration_ms` |                                                                                   |

### `match_fighters`: two per match

| Column                                                                | What                                                    |
| --------------------------------------------------------------------- | ------------------------------------------------------- |
| `match_id`, `side`                                                    | Side 0 or 1                                             |
| `player_id`                                                           | Empty for a bot, a guest or a deleted account           |
| `is_bot`, `character_id`                                              |                                                         |
| `result`                                                              | `win`, `loss` or `draw`                                 |
| `input`                                                               | `keyboard`, `webcam` or `mixed`; empty for a bot        |
| `hp_left`, `casts`, `fusions`, `hits`, `avoided`, `damage`, `sign_ms` | Totals. `sign_ms` is the average time between two signs |

### `match_logs`: the details, for balancing

`match_id` and `events`: every cast and hit as JSON, with what [COMBAT_PLAN.md](COMBAT_PLAN.md) asks for. It's a
separate table because it's the biggest part and can be cleaned up without losing the match.

In 540 simulated fights a match had about 16 casts and 12 hits, or 2.4 KB of JSON. With everything around it, count on
about 5 KB per match, so 1 GB holds roughly 200,000 matches.

### Later, with ranked

- `seasons`: name, start and end.
- `ratings`: one row per player per season, with rating (starts at 1000), wins, losses and draws.
- `match_fighters` gets `rating_before` and `rating_after`.

A result and both ratings are saved in one transaction: all of it or nothing. If the server crashes in the middle of a
fight, that match was never saved, so nobody loses points.

### What changes in today's schema

- `player_unlocks` goes away: it stores jutsus, but the game unlocks characters through stages.
- `players.rating` moves to `ratings`.
- `match_players` becomes `match_fighters`, because today a bot or a guest can't be saved.

## Saving a match

1. The battle reports the start, signs, casts, hits and the end to a `MatchRecorder`. It only collects and knows
   nothing about the database, so it's easy to test.
2. When the fight ends, the finished record goes into a `SaveQueue`.
3. The queue saves it in one transaction. If that fails, it tries again later, with at most 500 matches waiting.

- **Saved:** story fights, also from guests, and including the ones you retreat from.
- **Not saved:** the Dojo, Academy practice fights (only their ✓) and anything with cheats on.
- **Input:** the server can't see whether a sign came from the keyboard or the webcam, so the browser has to say so in
  `signLocked`. That's fine for balancing, but it's no protection against cheating.
- **`BALANCE_VERSION`** is a number in `shared/`. A test fails when HP, damage, chakra or stage numbers change without
  raising it, so old and new matches never get mixed.

## Login and progress

- **Not signed in:** everything works as today, in localStorage.
- **First sign-in:** the browser's progress is copied to the account, once. The server keeps only stages and lessons
  that exist, and only stages whose required stages are cleared too.
- **After that:** only wins that the server saw count. The server also checks unlocks in `selectCharacter` and
  `startBattle`, which it can't do today.
- **Connection:** the socket reads the login cookie when it connects and remembers the player. In a fight, players keep
  using the socket's id, so the game rules don't change.
- **Delete my account:** removes the login, name and progress. Matches stay, without a player.

The one-time copy can be faked by someone who edits their browser's storage. That only skips their own story, so it's
fine, as long as ranked doesn't depend on it.

⚠ `server/src/net/io.ts` accepts connections from every website (`origin: true`). Once there are login cookies, it must
only accept our own address.

## Backup

### What happens every 24 hours

Windows' version of a cron job is **Task Scheduler**. If the PC was off at that time, it runs when the PC is back on.

1. **Look for changes.** Ask Neon for the number of rows and the newest date in each table, and compare them with
   `state.json` from last time.
2. **Nothing changed?** Write "checked, no changes" in the log and stop.
3. **Changed?** Download everything with `pg_dump` into a file ending in `.partial`.
4. **Check the file:** `pg_restore --list` must be able to read it and find every table. Only then does it get its real
   name, like `2026-12-30_2000.dump`.
5. **Update the cache:** load the file into a new Docker database, compare the row counts, and only then swap it with
   the old copy, `dojo_copy`. Your development database, `naruto`, is never touched.
6. **Remember it:** write `state.json`, last, so a run that failed halfway is simply done again.
7. **Clean up:** keep the newest 14 files, plus one per month for 6 months.

### What makes it safe

| Problem                                   | Answer                                                                                         |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------- |
| The check misses a change                 | If the newest backup is over 7 days old, it makes one anyway                                   |
| Docker is closed                          | The backup is still made. The copy catches up on the next run, even if nothing changed by then |
| Data was deleted by accident on Neon      | If players or matches shrink by more than 20%, it warns you and deletes no old files           |
| Nothing changes for months                | Files are kept by number, not by age, so the last good ones stay                               |
| It fails and nobody notices               | It leaves `BACKUP-FAILED.txt` on your desktop, and removes it after the next good run          |
| You're on a Git branch without the script | The scheduled task runs its own copy from the backup folder, not from the project              |
| The script has a bug, or the PC is hacked | It signs in to Neon with a **read-only** user, so it can't change or delete live data          |
| Someone gets a backup file                | `session` and `verification` rows are left out, so a file can't be used to sign in as a player |

### Commands

| Command                        | What                                                                     |
| ------------------------------ | ------------------------------------------------------------------------ |
| `npm run db:backup`            | Check, and back up if something changed                                  |
| `npm run db:backup -- --force` | Back up even if nothing changed                                          |
| `npm run db:backup:status`     | Last check, last backup, last copy, number of files and their size       |
| `npm run db:backup:schedule`   | Install or update the daily task                                         |
| `npm run db:restore -- <file>` | Load a backup into Docker. It refuses any database that isn't on your PC |

Files go to `C:\Users\<you>\jutsu-dojo-backups`, outside the project so Git never sees them.

### Documentation: `database/BACKUP.md`

Written together with the script, and tested by following it from the first line to the last:

1. **Set up once:** install the tools, make the read-only user, fill in the settings, schedule it.
2. **Run it by hand**, and how to see whether it's working.
3. **Use the local copy**, with a few example questions, like the win rate per stage.
4. **Restore on your PC.**
5. **Emergency: the live data is lost.** Load the backup into a **new** Neon branch, check it, then switch the server
   over. Never overwrite the old one, since something may still be saved from it.
6. **Common errors** and what to do.
7. **Once a month:** do one practice restore.

## Staying inside Neon's free plan

| Limit per month   | What uses it                                                                | If it gets close                                             |
| ----------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 100 compute hours | About 400 hours awake at the smallest size. It sleeps after 5 quiet minutes | Save matches in batches every 15 minutes                     |
| 1 GB storage      | Mostly `match_logs`                                                         | Delete logs older than 90 days that are already in a backup  |
| 5 GB download     | Mostly the backups                                                          | The script warns at 2.5 GB in 30 days; then switch to weekly |

When the hours or the download run out, Neon pauses the database until the next month. The free plan has no card on
file, so there's never a bill. The daily check itself costs less than 1 compute hour a month.

## Steps

Each step is its own branch and pull request, and the game keeps working after each one.

### Step 1: tables

- ⬜ Update `drizzle-orm` and `drizzle-kit` (Better Auth needs at least 0.45.2 and 0.31.4; we have 0.38.4 and 0.30.6).
- ⬜ PostgreSQL 18 in `docker-compose.yml`. It needs a new volume and a new folder (`/var/lib/postgresql`). Look at what's
  in the old volume before removing it.
- ⬜ New schema and the first migration, committed. `db:push` refuses any database that isn't on your PC.
- ⬜ Tests on PGlite, a Postgres that runs inside the tests, so CI and contributors don't need Docker.

**Done when** the tests save and read a player and a match.

### Step 2: save story matches

- ⬜ `BALANCE_VERSION` and its test.
- ⬜ `MatchRecorder`, `SaveQueue`, and `input` in `signLocked`.

**Done when** a story fight shows up in the local database, and the game still runs without one.

### Step 3: Neon

- ⬜ **You:** create a free Neon account and a project with PostgreSQL 18, in the region closest to the game server.
- ⬜ A read-only user for backups, and a command that runs the migrations on Neon on purpose, never by accident.

**Done when** the tables exist on Neon and a match from your PC is saved there.

### Step 4: backup

- ⬜ **You:** install PostgreSQL 18's command line tools.
- ⬜ The script, with tests for the decisions: did it change, which files to delete, did too much disappear.
- ⬜ Docker's Postgres only reachable from your own PC (`127.0.0.1:5432:5432`). Today anyone on your Wi-Fi could try it,
  with the simple password from `docker-compose.yml`, and the copy will hold real players' data.
- ⬜ The local copy, the daily task and `database/BACKUP.md`.

**Done when** a backup made by the daily task has been restored by following only the documentation.

### Step 5: login and progress

- ⬜ **You:** register the game at Google and Discord (free) to get their keys.
- ⬜ Better Auth, `players`, progress on the server, and unlock checks.
- ⬜ Only accept connections from our own address.
- ⬜ Sign in, change name, delete account, and a short privacy note.

**Done when** the same progress shows up in two browsers.

### Step 6: ranked (after 1v1 duels)

- ✅ A placeholder screen in the menu (`frontend/src/screens/RankedScreen.tsx`), with a disabled "Find match".
- ⬜ `seasons` and `ratings`, Elo, the queue and the leaderboard.

Matches come before login because they work without accounts: balance data starts coming in earlier, and the backup is
already running when the first real player signs up.

## Still open

- **When should the backup run?** Suggestion: 20:00, or whenever your PC is usually on.
- **Is your drive encrypted?** Backups contain email addresses. Check in Windows under Privacy & security → Device
  encryption.
- **Where will the game server run?** Needed for step 5, because Google and Discord want its address.
- **Ranked: does everyone get all characters**, or only the ones they unlocked? All is fairer and can't be faked.
