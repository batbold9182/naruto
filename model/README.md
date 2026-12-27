# model — sign recognition training

Python side: data capture, fine-tuning. Stage 0 (below) runs in the browser and needs no Python.

## Stage 0: Hand Lab (are landmarks enough?)

A dev-only page that answers one question before any model training: can MediaPipe's hand landmarks alone
tell the 12 signs apart? If yes, stage A uses landmarks only; if not, stage B adds an image model.

**Run it**

```powershell
npm run models:hands
```

```powershell
npm run dev:frontend
```

Then open http://localhost:5173/handlab.html in Chrome or Edge and allow the camera.
`models:hands` copies MediaPipe's WebAssembly files from `node_modules` and downloads `hand_landmarker.task`
(Google, Apache-2.0, ~7.5 MB) into `frontend/public/models/` (git-ignored). Run it once, and again after
upgrading `@mediapipe/tasks-vision`.

**Capture**

1. Pick **round 1**, pick a label, press **Space**: 3 s to get ready, then 2 s of recording.
2. Record every sign and **none** about twice (for `none`: idle hands, hands moving between signs, no hands).
3. Later, ideally in different light, do the same in **round 2**.
4. **Save JSON** to keep the samples (landmarks only, never images; they also autosave in the browser).

**Evaluate** trains a KNN on round 1 and tests on round 2 (frames from one recording are near-duplicates,
so testing on the same round would look far better than reality). It shows accuracy per sign, how often
both hands were found, a confusion table and the decision:

| Signs passing (≥ 90% accuracy and both hands found ≥ 90%) | Next                                  |
| --------------------------------------------------------- | ------------------------------------- |
| 11–12                                                     | stage A with landmarks only           |
| 8–10                                                      | stage A plus fixes for the weak signs |
| 7 or fewer                                                | plan stage B (image model)            |

The logic is plain TypeScript in `handtracking/src/` (`features.ts`, `knn.ts`, `evaluate.ts`, tested);
the page is `frontend/handlab.html` + `frontend/src/dev/handlab/`. It isn't part of the production build.

**Play with it.** The game also reads hand signs from the webcam. Players teach it their own signs in the
Academy (Hand signs → Webcam); until then it uses the samples the Hand Lab saved in the same browser (dev).
Both train the same KNN. The battle screen's dev panel
("Dev: hand signs") has the on/off switch, the live guess and a hand preview; click **Reload samples** after
recording more. The keyboard keeps working alongside. Code: `handtracking/src/recognizer.ts` and
`frontend/src/camera/handSignInput.ts`.

### Stage 0 results

**Run 1 (2026-12-14).** One person, one webcam, same room. Round 1: about 2 takes per sign (1,891–2,404
frames after re-recording weak takes). Round 2: 1 take per sign, recorded later (4,234 frames in total). KNN, k = 5.

| Sign   | Tested | Accuracy | Both hands found | Accuracy ≥ 90% | Main confusion                     |
| ------ | -----: | -------: | ---------------: | :------------: | ---------------------------------- |
| rat    |    112 |     100% |             100% |       ✓        |                                    |
| ox     |     61 |      98% |              27% |       ✓        |                                    |
| tiger  |    113 |      98% |               2% |       ✓        |                                    |
| hare   |    131 |      99% |             100% |       ✓        |                                    |
| dragon |    135 |      82% |              84% |       ✗        | → hare (20)                        |
| snake  |    126 |      67% |              67% |       ✗        | → tiger (42)                       |
| horse  |    130 |     100% |             100% |       ✓        |                                    |
| ram    |    126 |      68% |              19% |       ✗        | → tiger (40)                       |
| monkey |    128 |     100% |             100% |       ✓        |                                    |
| bird   |    144 |      81% |             100% |       ✗        | → snake (27)                       |
| dog    |    135 |     100% |             100% |       ✓        |                                    |
| boar   |    102 |     100% |              30% |       ✓        |                                    |
| none   |    271 |      50% |                — |       ✗        | → boar (54), tiger (32), bird (22) |

Overall accuracy 84%. **8 of 12 signs pass on accuracy alone** (5 with the strict "both hands ≥ 90%" rule,
which fails ox, tiger and boar despite ≥ 98% accuracy).

**Findings**

- Almost every miss is a frame where MediaPipe found only **one hand**. Interlocked signs merge into one blob,
  the hidden fingers are guessed, and the shape lands on tiger or hare (tiger itself is seen as one hand 98% of
  the time, so it "owns" that shape). Signs seen consistently, as one hand or two, are recognized.
- Bird → snake is the only real two-hand confusion.
- `none` is weak because idle hands between signs look like half-made signs; the lock-in's hold time should
  absorb most of this in play.
- Before re-recording, tiger and ram were swapped in round 1 (both one-hand, interlocked, fingers up). More takes
  didn't separate them.

**Decision:** stage A with landmarks, plus the **image model (stage B) for the one-hand / clasped cases**:
`combine()` trusts landmarks when both hands are clearly seen and leans on the image model when only one is.

**Caveats:** one person, one camera, one room; round 2 had a single take per sign, and ox's round 2 had a dead
take (101 of 162 frames with no hands). Worth repeating with a second person and in other light before stage B
data collection.

**Next:** the image model, planned in [IMAGE_MODEL_PLAN.md](IMAGE_MODEL_PLAN.md).

## Setup

```powershell
cd model
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

## Layout (planned)

```
model/
  data/          captured images, one folder per sign + none/   (git-ignored)
  runs/          training outputs                                (git-ignored)
  export/        final .onnx copied to frontend/public/models/
```

Class order must match `SIGNS` in `shared/src/data/signs.ts`, plus `none`.
