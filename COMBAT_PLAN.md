# Combat rework plan

Status: in progress, see [Order](#order) (written 2026-12-22). How combat works today is described in the code:
`shared/src/rules/`, `shared/src/config.ts` and `server/src/game/`.

All new numbers here are **starting points**. They get tuned with the balance tool (step 5) and by playing.

## Goals

| What                         | Now                                    | Target                                        |
| ---------------------------- | -------------------------------------- | --------------------------------------------- |
| Hits to win                  | 1–3 in most fights                     | **6–8** (decided)                             |
| Fight length                 | 4–12 s in most fights                  | 25–40 s; if this and the hits clash, hits win |
| Fusions                      | 0 in about 2,400 simulated fights      | possible by webcam, used by later bosses      |
| Hits dodged or blocked       | 5–16%                                  | 25–35%                                        |
| Guards per fighter per fight | not measured                           | 2–4                                           |
| Player's win rate by stage   | jumps: 70, 70, 99, 54, 86, 65, 80, 45% | falls smoothly from about 90% to 50%          |

"Now" comes from bot-vs-bot simulations: 300 fights for each of stages 2–9, with the player's side weaving a sign
every 400 ms, 5% mistakes and smartness 0.7, using the character unlocked just before. Bots don't play like people, so
treat the numbers as a guide.

## What's wrong today

- **HP is too low for the damage.** Rasenshuriken (110) beats Sasuke (100 HP) in one hit.
- **Signs and damage don't match.** Fireball needs 6 signs for 40 damage, Chidori 3 signs for 60.
- **The fusion window is too short.** The whole second jutsu must be woven within 1.5 s. The shortest common elemental
  jutsu has 4 signs, about 1.6 s by webcam.
- **Guards can't be a reaction.** Damage is applied the moment a cast succeeds; the projectile is only an animation.
  Substitution needs 5 signs (about 2 s by webcam) and lasts 1.2 s.
- **Guards can backfire.** Clone replaces a stronger Earth Wall, and a wall's element opens you to a counter.
- **Bots mostly pick the highest power.** They don't react to the player's signs.

## Step 1: Fusion

The **first sign** of the second jutsu must come within 1.5 s (`FUSION_WINDOW_MS`) of the first cast. After that it can
be finished at normal speed (the 2 s limit between signs still applies).

- Everything else stays: order doesn't matter, and a fused jutsu can't fuse again.
- Only the signs that belong to the jutsu count. A leftover wrong sign before them isn't the start.
- Files: `server/src/game/SignBuffer.ts`, `castJutsu.ts`, `Player.ts`.
- Tests: starting in time and finishing slowly fuses; starting late doesn't; a leftover sign doesn't count.

## Step 2: Hits land after a delay

An attack lands **0.8 s after it's cast**, when the arena shows it hitting. A guard cast during the flight counts.

> **Decided:** 0.8 s (`HIT_DELAY_MS` in `shared/src/config.ts`), to be tuned by playing.

- The server announces the cast at once, then the hit when it lands. Counters and guards are worked out **on landing**.
- If a fighter is knocked out, their attacks still in the air are cancelled. The first hit to land wins.
- Leaving or ending a battle, or leaving the dojo, cancels pending hits.
- The arena's travel times must match the delay. `hpDirector.ts`, which held HP until the
  impact, isn't needed any more and was removed.
- Files: `FlyingHits.ts`, `StoryBattle.ts`, `DojoRoom.ts`, `shared/src/protocol/events.ts`, `bindSocket.ts`,
  the arena's `VfxPlayer.ts` and `vfx/motions/`.
- Tests: a guard cast mid-flight works; a guard that ends before landing doesn't; a KO cancels hits in the air.

## Step 3: Guards with their own jobs

| Jutsu        | Signs     | New effect                                                                      | Best for                     |
| ------------ | --------- | ------------------------------------------------------------------------------- | ---------------------------- |
| Substitution | 5 → **2** | Dodges **one** hit within 1.5 s; your next attack does +25%. Cooldown about 8 s | A last-second reaction       |
| Clone        | 3         | Takes the next hit, up to 30 damage; waits up to 8 s                            | Cheap preparation            |
| Earth Wall   | 4         | Shield that absorbs 70 damage, for 5 s                                          | Surviving several hits       |
| Water Wall   | 4         | Shield that absorbs 50 damage, for 5 s; counts double against fire              | Fire users (Itachi, Jiraiya) |

Rules:

- A weaker guard never replaces a stronger one. Substitution has its own place next to a wall or Clone and is used first,
  so casting one never wastes the other.
- Cooldowns are longer than the guard lasts, so nobody is protected all the time.
- Any hit uses up Substitution or Clone, so a cheap Kunai can bait them out.
- Damage above what a guard absorbs goes through to HP.
- Casting a wall no longer opens you to a counter, but it still starts a fusion (Earth Wall, then fire → Lava Burst).
- Substitution's new signs are Dog → Monkey (`-` `9`): both read 100% by webcam. They must stay unambiguous for every character (`shared/src/data/data.test.ts` checks this).

**Decided while building:** dodging Amaterasu avoids its burn. Walls and Clone take the first second, but don't stop the
fire. Until step 6 raises HP, guards are strong compared to 100 HP.

## Step 4: Timers for the UI

A new `combatState` event, sent after each cast and reset (and when a guard is used up), with the **time left** on:

- each cooldown
- the active guard and the shield it has left, for you and the opponent
- the fusion window and its element

It sends time left rather than clock times, because the player's clock may differ from the server's. The client counts
down by itself, so nothing extra is sent every tick. Plain timers first; the Figma styling comes later.

Decided while building it: you see the opponent's guards, but not their cooldowns or fusion window. If a weaker guard
has no effect because a stronger one is up, the log says so.

For the Figma design:

- a cooldown on each jutsu
- a shield bar on the HP bar, and an icon while Substitution or Clone is active, for both fighters
- the fusion window, its element, and a hint of what it can become
- an "incoming attack" warning during the flight
- "Dodged!", "Blocked 40" and "Shield broken" messages
- HP bars with room for three digits, up to about 350

## Step 5: Balance tool

`npm run balance` simulates every stage and prints win rate, fight length, hits to win, fusions, and hits blocked.

- It runs the real rules and the real `Bot`, with a keyboard-speed and a webcam-speed player.
- It uses a fixed random seed, so the same numbers always give the same result.
- It's a tool, not a CI check: balance is a judgement, and shouldn't block a merge.

It's built before the numbers change, so every change can be measured.

How the simulated player works: it plays each stage with the character unlocked last, picks jutsus like the bot does,
and weaves at a human pace (casts with the last sign, no rest afterwards). 800 ms per webcam sign is a guess. It doesn't
dodge on purpose yet; that comes with `reads` in step 7.

**Before step 6** (500 fights per stage):

| Stage | Fight                   | Keyboard wins | Webcam wins | Hits to win (keyboard) |
| ----- | ----------------------- | ------------: | ----------: | ---------------------: |
| 1     | Academy Ninja vs dummy  |          100% |        100% |                    3.8 |
| 2     | Academy Ninja vs Sakura |           99% |         71% |                    8.0 |
| 3     | Sakura vs Naruto        |           97% |         71% |                    3.6 |
| 4     | Naruto vs Sasuke        |          100% |         92% |                    1.4 |
| 5     | Sasuke vs Gaara         |           89% |         25% |                    3.5 |
| 6     | Gaara vs Kakashi        |           97% |         38% |                    2.2 |
| 7     | Kakashi vs Rock Lee     |           96% |         45% |                    4.0 |
| 8     | Rock Lee vs Itachi      |           95% |         20% |                    2.2 |
| 9     | Itachi vs Jiraiya       |           88% |         28% |                    2.6 |

Most fights end in 2–4 hits, far below the 6–8 we want. Webcam players mostly lose from stage 5 on. Stage 4 is too easy.

## Step 6: HP and damage

**HP × 2.5** for every character, with regen unchanged:

| Character     | HP now | New HP |
| ------------- | -----: | -----: |
| Academy Ninja |    100 |    250 |
| Naruto        |    120 |    300 |
| Sasuke        |    100 |    250 |
| Kakashi       |    100 |    250 |
| Sakura        |    100 |    250 |
| Gaara         |    140 |    350 |
| Rock Lee      |    130 |    325 |
| Itachi        |     90 |    225 |
| Jiraiya       |    120 |    300 |

**Damage follows the number of signs:**

| Signs | Common jutsu | Signature jutsu |
| ----: | -----------: | --------------: |
|     2 |           15 |               – |
|     3 |           25 |              40 |
|     4 |           40 |              60 |
|     5 |           55 |              80 |
|     6 |           75 |             100 |

- Fusions do **100–130**, because they take two casts.
- Jutsus with a special effect (Amaterasu's burn, Kage Bunshin) are set by hand.
- Chakra costs and cooldowns are adjusted to match, so a stronger jutsu isn't always the best choice.
- The first stages get weaker opponents, because the Academy Ninja only has basic jutsus and those fights would drag.
- `×1.5` for counters stays.

## Step 7: Smarter bots

`StageAi` keeps `signMs`, `mistakeChance` and `smartness`, and gains two skills from 0 to 1:

- **`reads`**: how often it notices a dangerous jutsu in your signs or in flight, and guards against it.
- **`fuses`**: how often it sets up a fusion on purpose.

`smartness` also gets better at choosing. It weighs damage against weaving time, chakra, counters, your active guard, and
finishing you off. Smart bots use a Kunai to bait out Substitution or Clone before a big attack.

| Stages | Opponents       | Behaviour                                |
| ------ | --------------- | ---------------------------------------- |
| 1      | Training Dummy  | Never attacks                            |
| 2–3    | Sakura, Naruto  | Slow, make mistakes, don't read or fuse  |
| 4–5    | Sasuke, Gaara   | Start using counters and guards          |
| 6      | Kakashi         | Chapter boss: reads you often, and fuses |
| 7      | Rock Lee        | Fast and reckless, never guards          |
| 8–9    | Itachi, Jiraiya | Read, counter and fuse                   |

Bots still play by the player's rules: same signs, chakra and cooldowns, and they only see what the player could see.

**Check:** against Itachi and Jiraiya, a player who guards well clearly beats one who only attacks.

## Order

- [x] 1. Fusion
- [x] 2. Delayed hits (the biggest change: server and arena)
- [x] 3. New guards
- [x] 4. Timers for the UI
- [x] 5. Balance tool
- [ ] 6. HP and damage
- [ ] 7. Smarter bots
- [ ] Play every stage by keyboard and by webcam, then update `DESIGN.md` (5.3–5.7 and 6.1) and the README

Each step starts with failing tests and ends with `npm run check`. The work happens on the `combat` branch.
