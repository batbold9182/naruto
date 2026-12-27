# scripts

Developer helpers that aren't part of the game build or CI.

## split-sprites.py

Splits a sheet of characters standing side by side into one arena sprite per character
(`frontend/public/art-private/<name>/<state>.png`, git-ignored). It handles both transparent sheets and
sheets on a white background, centers each canvas on the character's feet and scales to 512 px tall.

```
pip install pillow
python scripts/split-sprites.py frontend/public/art-private/_sheets/team7-gaara-kakashi.webp --names naruto,sakura,gaara,kakashi
```

- `--names`: character ids, left to right, as in `shared/src/data/characters/`.
- `--state`: `idle` (default), `cast`, `hurt`, `ko`, `run` or `jump`.
- `--force`: overwrite existing sprites (otherwise they're skipped).

The characters must not overlap horizontally; the script finds them by the empty columns between them.

**Grid sheets** (one character per row, one pose per column) use `--rows` and `--states` instead of
`--names`. All poses of one character get the same canvas size and scale, so switching pose doesn't jump
and a lying KO pose isn't blown up to full height. Ask for a plain white background, poses facing right,
with gaps between them and no effects drawn in (the game draws those).

```
python scripts/split-sprites.py frontend/public/art-private/_sheets/itachi-pain-jiraiya-madara-hashirama.webp --rows itachi,pain,jiraiya,madara,hashirama --states idle,run,jump,cast,hurt,ko
```

The arena uses all six: `run` for attacks up close (Rasengan, Chidori…) and `jump` for Rock Lee's moves.

## split-signs.py

Cuts one picture with all 12 hand signs (a 4 × 3 grid) into a square picture per sign
(`frontend/public/art-private/signs/<sign>.png`, git-ignored). The game shows them in the Academy and in fights.

```
python scripts/split-signs.py frontend/public/art-private/handsigns/12handsigns.jpg --bottom 0.853 --mirror
```

- `--bottom`: where each square ends, as a share of the cell's height. Leaves out a caption under the hands.
- `--mirror`: flips each picture. Use it when the hands are seen from the front, because the player's camera is a mirror.
- `--names`: the signs' order in the picture, if it isn't rat, ox, tiger, hare, dragon, snake, horse, ram, monkey, bird, dog, boar.
- `--force`: overwrite existing files.

## split-backgrounds.py

Splits a grid of arena backgrounds (panels separated by dark lines) into one background per panel
(`frontend/public/art-private/backgrounds/<name>.png`, git-ignored). Each one is cropped to the arena's
17:7 shape, keeping the bottom so the floor stays, and resized to 1360×560.

```
python scripts/split-backgrounds.py "frontend/public/art-private/_sheets/Naruto-Inspired Epic Battle Arenas.png" --names leaf-village,valley-falls,rain-village,ruins
```

- `--names`: one per panel, left to right, then top to bottom.
- `--force`: overwrite existing files.

The arena picks a random background from `BACKGROUNDS` in `frontend/src/arena/sprites.ts`, so a new name
must be added there too.
