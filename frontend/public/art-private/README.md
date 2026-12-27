# art-private

Your own test images. **Everything in this folder except this README is git-ignored**, so images you
don't have the rights to share never get committed. Licensed or original art goes in `../art/` instead
(same layout, committed).

The battle arena looks here first, then in `../art/`, then falls back to the built-in placeholder
drawing — so any image you leave out just uses the next option.

## Layout

```
art-private/
  genin/            ← one folder per character id (genin, naruto, sasuke, kakashi, sakura, gaara, lee, itachi, jiraiya)
    idle.png        ← required for the character to show as an image
    cast.png        ← optional (falls back to idle) — shown while attacking
    hurt.png        ← optional (falls back to idle) — shown when hit
    ko.png          ← optional — shown when knocked out, already lying down (without it, idle tips over)
    run.png         ← optional (falls back to idle) — shown while running at the target and back
    jump.png        ← optional (falls back to idle) — shown in Rock Lee's leaps and spins
  dummy/            ← the training dummy (stage 1)
    idle.png
    hurt.png
  backgrounds/      ← optional arena backgrounds, ideally 1360×560 (any 17:7 image works); each battle
    ruins.png       ←   picks one at random from BACKGROUNDS in src/arena/sprites.ts (leaf-village,
                        valley-falls, rain-village, ruins)
    academy.png     ← the Academy: its banner and practice fights (never picked at random)
  signs/            ← how to hold your hands, one square picture per sign, shown in the Academy and in fights
    tiger.png       ← rat, ox, tiger, hare, dragon, snake, horse, ram, monkey, bird, dog, boar
  fx/               ← optional effect images, named after the jutsu's `effect` key
    kunai.png       ← Kunai Throw
    shuriken.png    ← Shuriken Barrage (spins while flying)
    fireball.png    ← Fireball … (any jutsu: see `effect` in shared/src/data/)
```

Effect images: transparent PNG, **pointing right** (the opponent's are mirrored), any size — they're scaled
to ~36 px tall. Without one, the effect is drawn in code in its element's color.

## Rules for character images

1. **Transparent background** PNG (not a JPG on white).
2. **Same canvas size** for every state of one character (e.g. all 512×512), so swapping doesn't jump.
3. **Feet at the bottom center** of the canvas — that's where the arena anchors the character.
4. **Facing right.** The opponent on the right side is mirrored automatically.
5. Any size works (it's scaled to the same on-screen height), but ~512 px tall is plenty — huge images waste GPU memory.

After adding or replacing images, reload the page.
