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
- A wall that completes a fusion becomes the attack and doesn't go up. The first wall stays. Before this, Water Wall then
  Earth Wall gave Mud Flow and a fresh Earth Wall, and Fireball then Earth Wall gave Lava Burst and a wall.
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

## Step 6: HP, chakra and damage

Status: built 2026-12-24 with the numbers below, opponent speeds included.

### Characters

HP × 2.5, chakra regen about × 0.75, and HP regen at most 1 per second. Max chakra stays.

| Character     |        HP | Max chakra | Chakra regen/s | HP regen/s |
| ------------- | --------: | ---------: | -------------: | ---------: |
| Academy Ninja | 100 → 250 |         80 |         12 → 9 |    1.5 → 1 |
| Naruto        | 120 → 300 |        150 |         12 → 9 |      2 → 1 |
| Sasuke        | 100 → 250 |        100 |       10 → 7.5 |          1 |
| Kakashi       | 100 → 250 |         80 |          8 → 6 |          1 |
| Sakura        | 100 → 250 |         90 |        15 → 11 |    2.5 → 1 |
| Gaara         | 140 → 350 |        130 |       10 → 7.5 |        0.5 |
| Rock Lee      | 130 → 325 |         70 |      14 → 10.5 |    1.5 → 1 |
| Itachi        |  90 → 225 |         95 |          9 → 7 |          1 |
| Jiraiya       | 120 → 300 |        110 |       10 → 7.5 |    1.5 → 1 |

- **Chakra regen goes down** because it's so fast today that a webcam player gets most of a jutsu's cost back while
  weaving the next one. Costs don't matter until this changes.
- **HP regen is capped** because fights get longer: Sakura would heal more than her whole HP bar in the longest ones.

### Jutsus

More signs, more damage. Chakra is a bit more than half the damage, less for cheap basics.

| Jutsu            | Signs |    Damage |  Chakra | Cooldown (s) |
| ---------------- | ----: | --------: | ------: | -----------: |
| Kunai Throw      |     2 |        15 |       5 |            1 |
| Shuriken Barrage |     3 |        25 | 15 → 12 |          2.5 |
| Wind Blade       |     4 |   25 → 40 |      20 |        2 → 3 |
| Lightning Spear  |     4 |   30 → 40 | 25 → 20 |      2.5 → 3 |
| Fireball         |     6 |   40 → 75 | 30 → 40 |        3 → 5 |
| Rasengan         |     3 |   55 → 45 | 35 → 25 |            4 |
| Kage Bunshin     |     3 |   20 → 35 | 25 → 18 |            3 |
| Rasenshuriken    |     5 | 110 → 100 |      60 |        8 → 9 |
| Chidori          |     3 |   60 → 45 | 35 → 25 |            4 |
| Hōsenka          |     6 |   45 → 85 | 30 → 45 |        3 → 6 |
| Raikiri          |     4 |   75 → 60 | 45 → 35 |            5 |
| Tsuiga           |     5 |   50 → 80 | 35 → 45 |        4 → 6 |
| Ōka Shōten       |     3 |   60 → 45 | 30 → 25 |            4 |
| Sabaku Kyū       |     3 |   45 → 40 | 30 → 22 |            3 |
| Sabaku Sōsō      |     5 |   95 → 90 |      55 |        7 → 8 |
| Konoha Senpū     |     3 |   35 → 40 | 15 → 18 |        2 → 3 |
| Omote Renge      |     4 |   75 → 70 |      40 |            6 |
| Ryūka            |     5 |   50 → 75 | 30 → 40 |      3.5 → 5 |
| Amaterasu        |     4 |  100 burn | 70 → 60 |        8 → 9 |
| Tsukuyomi        |     4 |        65 | 50 → 40 |            7 |
| Gamayu Endan     |     5 |   75 → 80 |      45 |        5 → 6 |
| Ranjishigami     |     4 |   50 → 55 | 35 → 32 |            4 |

Guards stay as they are.

### Fusions

**Damage 120–150** (decided):

| Fusion     | Damage   |
| ---------- | -------- |
| Firestorm  | 90 → 150 |
| Lava Burst | 85 → 140 |
| Shock Wave | 80 → 135 |
| Ice Storm  | 75 → 130 |
| Mud Flow   | 60 → 120 |

**The two casts together cost 70–85% of your max chakra** (decided). Fast regen means a higher share:

| Character | Full chakra in | Share | Chakra in total |
| --------- | -------------: | ----: | --------------: |
| Sakura    |            8 s |   84% |              76 |
| Kakashi   |           13 s |   72% |              57 |
| Itachi    |           14 s |   71% |              68 |
| Jiraiya   |           15 s |   70% |              77 |

- One formula, so new characters get a share automatically: 85% if chakra refills in 8 s or less, down to 70% at 14 s or more.
- The first jutsu costs its normal price. The second one pays the rest of the share, but never less than its own price.
- Not enough chakra for the rest? The second jutsu is cast normally: you lose the fusion, not the jutsu.
- The fusion hint shows the chakra still needed.
- A fizzle costs nothing extra.
- **Proposed: fusions get no ×1.5 counter bonus.** Otherwise a countering Firestorm does 225, exactly Itachi's full HP.
  The +25% after a dodge stays.

### What the balance tool says

Tried on a copy of the game, 200 fights per stage, averages over stages 2–9:

| Version                              | Webcam             | Keyboard            |
| ------------------------------------ | ------------------ | ------------------- |
| Today (100 fights)                   | 3.3 hits, 13 s     | 3.4 hits, 6 s       |
| New numbers, chakra regen unchanged  | 7.3 hits, 28 s     | 9.8 hits, 15 s      |
| **New numbers, regen × 0.75 (plan)** | **7.7 hits, 30 s** | **10.6 hits, 16 s** |
| New numbers, regen × 0.6             | 8.2 hits, 32 s     | 11.5 hits, 18 s     |

Blocked hits count as hits. The webcam reaches the targets of 6–8 hits and 25–40 s.

These numbers don't fix difficulty: webcam players still win only 20–30% against Gaara, Itachi and Jiraiya, and keyboard
players almost always win before Jiraiya. That's tuned last, per stage.

**The full plan, stage by stage** (400 fights each, webcam 800 ms per sign, Sakura with 150 HP in stage 2):

| Stage | Fight                   | Win rate today | With the plan | Opponent's ms per sign | Win rate with that speed | Hits, seconds |
| ----- | ----------------------- | -------------: | ------------: | ---------------------: | -----------------------: | ------------: |
| 2     | Academy Ninja vs Sakura |            73% |           99% |              700 → 550 |                      94% |      13.9, 48 |
| 3     | Sakura vs Naruto        |            72% |           96% |              600 → 450 |                      88% |       7.1, 29 |
| 4     | Naruto vs Sasuke        |            92% |           78% |                    500 |                      78% |       5.1, 21 |
| 5     | Sasuke vs Gaara         |            26% |           31% |              550 → 750 |                      73% |       5.5, 30 |
| 6     | Gaara vs Kakashi        |            36% |           62% |              400 → 650 |                      62% |       5.1, 24 |
| 7     | Kakashi vs Rock Lee     |            45% |           63% |                    400 |                      63% |       7.4, 32 |
| 8     | Rock Lee vs Itachi      |            18% |           21% |              400 → 650 |                      58% |       5.1, 21 |
| 9     | Itachi vs Jiraiya       |            28% |           24% |              500 → 620 |                      56% |       3.7, 18 |

- Win rates then fall smoothly, close to the 90% → 50% target. Jiraiya's fight is still short.
- **Everything depends on the player's speed.** With these speeds a 600 ms webcam player wins 64–99%, a 1000 ms player
  21–86%, and a keyboard player (300 ms) 94–100%. Measure real webcam speed before finishing the tuning.
- Kakashi isn't harder when he's faster (62% at 400 ms, 38% at 550 ms). The bot picks jutsus badly, so tune him again
  after step 7.

### Building it

1. Characters and jutsus (data only), with a test that fusions do more damage than any single jutsu.
2. Fusion cost: `fusionCost(character)` in `shared/src/rules/`, used by `Player.cast` and the hint in `CombatTimers.tsx`.
3. No counter bonus on fusions: `shared/src/rules/damage.ts`.
4. First stages: about 100 HP for the dummy and a weaker Sakura (that fight takes 72 s by webcam), with an HP override per stage.
5. Tune each stage's `signMs` and `mistakeChance` with `npm run balance`, for webcam win rates falling from about 90% to 50%.

### Later: balance with real matches

Decided: once the database is connected, save every match and tune from real data instead of the 800 ms guess. Useful per
match: characters, stage, winner, length, keyboard or webcam, time between signs, each cast (jutsu, fusion or not), each hit
(damage, blocked, dodged) and a version number for the balance, so matches from before and after a change aren't mixed.

## Step 7: Smarter bots

Status: built 2026-12-26. Not played by webcam yet: the simulated player is a guess.

### What's wrong today

- **The "smartest" opponents guard the least.** Itachi and Jiraiya avoid 4–5% of attacks, Sakura 31% (by luck: she picks
  at random).
- **They repeat themselves.** 53% of Jiraiya's casts are Gamayu Endan, 33% of Gaara's are Sabaku Sōsō.
- **They look at power only**, not at how long a jutsu takes, your guards, or your HP.
- **They ignore your signs**, so weaving in front of them is never risky.

### 7a. Choose better (`smartness`)

Score each jutsu by **damage per second of weaving** instead of plain power:

- the real damage: counter bonus, or the fused jutsu if it would fuse and there's enough chakra
- minus what your guard will still absorb when it lands; against Substitution or Clone, a cheap Kunai scores best
- a big bonus if it finishes you off
- walls and Clone only if none is up, worth more below half HP

`1 - smartness` stays the chance of a random pick.

### 7b. Read the player (`reads`)

- The opponent watches your signs (from the second one) and attacks in the air. For each new attack it notices with chance
  `reads`, then works out when it will land.
- It stops weaving and guards only if that's **in time and worth it**: the damage stopped has to beat the signs it gives up.
- Substitution for big hits (cast at most 1.5 s before landing), walls for the rest. Guards are cast with the last sign,
  without the usual pause.
- It can be fooled: change your jutsu halfway, or bait a guard with a Kunai.

### 7c. Fuse on purpose (`fuses`)

With chance `fuses`, it looks for the best pair of jutsus it has chakra for, casts the first and goes straight on to the
second within the fusion window. Having to guard cancels the plan.

### 7d. Difficulty per stage

| Stage | Opponent | ms per sign | Smartness | `reads` | `fuses` | Attack-only player wins | Player who guards wins |
| ----- | -------- | ----------: | --------: | ------: | ------: | ----------------------: | ---------------------: |
| 2     | Sakura   |         550 |       0.2 |       0 |       0 |                     95% |                    95% |
| 3     | Naruto   |   450 → 550 |      0.35 |       0 |       0 |                     93% |                    95% |
| 4     | Sasuke   |         500 |       0.5 |     0.3 |       0 |                     64% |                    84% |
| 5     | Gaara    |   750 → 800 |       0.6 |     0.4 |       0 |                     65% |                    86% |
| 6     | Kakashi  |   650 → 800 |       0.8 |     0.6 |     0.4 |                     61% |                    77% |
| 7     | Rock Lee |   400 → 430 |       0.3 |       0 |       0 |                     80% |                    90% |
| 8     | Itachi   |   650 → 800 |       0.9 |     0.7 |     0.3 |                     52% |                    75% |
| 9     | Jiraiya  |   620 → 950 |      0.85 |     0.6 |     0.5 |                     51% |                    65% |

Webcam speed (800 ms per sign), 500 fights each, from `npm run balance`. Mistakes stay as they were. Measured again after a
wall that completes a fusion stopped going up: the simulated player now sees that such a wall is an attack and fuses more
often, which makes stages 3 (as Sakura) and 7 (as Kakashi) easier.

- **The goal is met:** guarding well beats attacking only, by 23 points against Itachi and 14 against Jiraiya.
- The real bots fuse more reliably than the ones in the planning test, so `fuses` ended up lower than planned.
- **Bosses are slower but sharper**, which also makes their signs easier to read. Itachi's story text changed to match: his
  eyes are the danger, not his speed.
- Keyboard players still win 96–100%. That needs its own answer (a hard mode, or matching the opponent's speed to the
  player's).

### Building it

1. **Balance tool first:** add a player who guards, so every change shows both win rates.
2. **What the bot may see** (`BotView`): your signs and when they were made, attacks in the air, your guards, HP, chakra and last jutsu. Never your cooldowns, because the player can't see the bot's either.
3. 7a, 7b and 7c, each with failing tests first and its own commit. `Bot.ts` gets split: `choose.ts` (which jutsu),
   `read.ts` (what's coming and which guard), `Bot.ts` (weaving and timing).
4. 7d: `reads` and `fuses` in `StageAi` and the stage data, then `npm run balance`.
5. Play stages 6, 8 and 9 by webcam.

Files: `server/src/ai/`, `server/src/rooms/StoryBattle.ts`, `server/src/balance/`, `shared/src/types.ts`,
`shared/src/data/story/chapter1.ts`.

## Order

- [x] 1. Fusion
- [x] 2. Delayed hits (the biggest change: server and arena)
- [x] 3. New guards
- [x] 4. Timers for the UI
- [x] 5. Balance tool
- [x] 6. HP, chakra and damage
- [x] 7. Smarter bots
- [ ] Play every stage by keyboard and by webcam, then update `DESIGN.md` (5.3–5.7 and 6.1) and the README

Each step starts with failing tests and ends with `npm run check`. Steps 1–6 were built on the `combat` branch, step 7 on `bot`.
