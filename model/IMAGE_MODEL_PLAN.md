# Stage B: image model plan

Status: planned, nothing built yet (written 2026-12-22). Stage 0 results are in [README.md](README.md).

## Goal

Recognize the signs landmarks can't. When the hands clasp, MediaPipe often finds only one hand and guesses the
hidden fingers. The picture still shows the difference, so a small image classifier looks at a crop of the hands
and its answer is combined with the landmark classifier's.

| Sign   | Landmarks only (stage 0) | Main mistake                                     |
| ------ | -----------------------: | ------------------------------------------------ |
| snake  |                      67% | → tiger                                          |
| ram    |                      68% | → tiger                                          |
| bird   |                      81% | → snake                                          |
| dragon |                      82% | → hare                                           |
| none   |                      50% | → boar, tiger, bird                              |
| others |                  98–100% | (rat, ox, tiger, hare, horse, monkey, dog, boar) |

**Done when**, on a recording session the model never saw (see [Test set](#test-set)):

1. snake, ram, bird and dragon each reach **90%** with both models combined;
2. none of the other eight signs drops by more than 2 points;
3. `none` reaches 80%, and one minute of idle hands locks at most 1 false sign;
4. on the dev laptop, cropping plus the model takes **30 ms or less** per run and the arena stays smooth;
5. it cost **$0** (see [Budget](#budget-0)).

If 1 fails, more varied data is the first fix, not a bigger model.

## Budget: $0

Nothing in this project is bought: no paid plans, compute units, storage, licences or datasets.

| Need                 | Free option                              | Limit to plan around                                    |
| -------------------- | ---------------------------------------- | ------------------------------------------------------- |
| GPU                  | Google Colab, free tier                  | GPU not guaranteed; idle sessions end; 12 hours at most |
| Storage              | the laptop, plus free Google Drive space | upload one zip of crops, not raw frames                 |
| Public photos        | Roboflow set (CC BY 4.0)                 | needs credit; only use a free account                   |
| Training and runtime | PyTorch, ONNX Runtime Web                | none, both open source                                  |

If a free limit is reached, wait or train on the laptop's processor. **Never add a payment method** to get past it. Using
several Google accounts to get around limits is against Colab's rules.

## Decisions

| Question  | Choice                                                                              | Why                                                                                                                                                       |
| --------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task      | Classify a crop (not detect in the full frame)                                      | MediaPipe already finds the hands. A crop hides the room and clothes, so less data is needed.                                                             |
| Model     | MobileNetV3-Small, pretrained, fine-tuned with PyTorch / torchvision                | Small and fast in a browser.                                                                                                                              |
| Not using | Ultralytics YOLO                                                                    | Ultralytics says models trained with it are AGPL-3.0 too, unless you buy a licence. We won't buy one, and AGPL would limit how the game can be published. |
| Classes   | 13: `SIGNS` order from `shared/src/data/signs.ts`, then `none` (same as `LABELS`)   | One shared order for both classifiers.                                                                                                                    |
| Input     | 224 × 224 RGB, square crop around both hands                                        | Standard size for the pretrained weights.                                                                                                                 |
| Training  | **Google Colab, free tier.** Everything else (cropping, testing) runs on the laptop | The laptop has no NVIDIA GPU (Intel Iris Xe, 8 GB RAM).                                                                                                   |
| Runtime   | ONNX Runtime Web (MIT), WebGPU with a WASM fallback                                 | Runs in the browser, no server needed.                                                                                                                    |

## Data

### Source 1: Roboflow "Naruto hand sign" (training only)

- By **yylunxie**: <https://universe.roboflow.com/yylunxie/naruto-hand-sign-p8toe>, **CC BY 4.0**.
- 1,200 images, 12 signs, a box around the hands in each image. Use **version 2** (no augmentation applied) in
  **COCO JSON** format.
- **Credit is required.** Add the author, link, licence and "cropped and resized" to a `CREDITS.md`, and to the
  game's credits before publishing.

Handle these when importing:

| Problem                                                        | What to do                                                                                                 |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Images were **stretched** to 640 × 640, so hands are distorted | Resize back to the original proportions first. Work out which (likely 4:3 or 16:9) by eye on a few images. |
| The snake sign is called `serpent`                             | Rename to `snake`. Map every class **by name**, never by number.                                           |
| No `none` class                                                | Comes from our own captures.                                                                               |
| The previews show one person in one room                       | Never use it as the test set, including its own valid/test split.                                          |
| Signs may be made differently from ours                        | Look at every sign's images side by side with ours before training. Drop signs that don't match.           |
| Images may be mirrored                                         | Check against our raw (unmirrored) webcam frames.                                                          |

### Source 2: our own captures (training, validation and test)

The Hand Lab saves only landmarks today, so it needs a **"save images"** option:

- Save the full 640 × 480 frame as JPEG plus its landmarks. Full frames let us change the cropping later, and keep
  the frames where MediaPipe found no hands.
- Save about 5 frames a second. Neighbouring frames are nearly identical, so more adds size but not variety.
- Write straight to a folder chosen once (File System Access API, Chrome and Edge).
- Record the session, the person and the take with each image.

**These photos can show a face and a room.** The full frames never leave the laptop: they stay in `model/data/`
(git-ignored). Only the 224 × 224 hand crops are uploaded, to a private folder in your Google Drive. If someone else is
recorded, ask them first and tell them this.

How much to record:

| Session                                          | Used for                       | Takes                    |
| ------------------------------------------------ | ------------------------------ | ------------------------ |
| 1–3, different days, light, sleeves and distance | training                       | 4 per sign, 8 for `none` |
| 4                                                | validation (choosing settings) | 4 per sign, 8 for `none` |
| 5, new day; ideally a second person as well      | **test**                       | 4 per sign, 8 for `none` |

At 5 seconds a take (3 s countdown, 2 s recording), a session is 56 takes, or about 5 minutes of recording. That
gives roughly 40 images per sign per session, so about 120 for training plus Roboflow's roughly 100.

Vary `none`: idle hands, hands moving **between** signs, half-made signs, one hand, hands near the face, no hands.

### Test set

- Split by **session**, never by image. Random splits put near-identical frames on both sides and look far too good.
- Use the test session only for the final comparison. Choosing settings on it makes the result unreliable.

### Folders

```
model/
  data/                      git-ignored
    roboflow-v2/             the download, untouched
    own/<session>/<label>/   frames + landmarks
    crops/<split>/<label>/   224 × 224, made by crop.py
    crops.zip                train + val only, uploaded to Drive
  import_roboflow.py         laptop
  crop.py                    laptop
  train.ipynb                Colab: train and export to ONNX
  evaluate.py                laptop: runs the .onnx on the test session
  export/                    sign-image.onnx + labels.json, downloaded from Colab
```

## Cropping

Training and the game must crop **the same way**, or the model sees something in play that it never trained on.

1. Take all landmarks of all hands found and draw one box around them.
2. Make it square and grow it by 40%. When only one hand is found, the box can miss part of the other one.
3. Fill anything outside the frame with grey, then resize to 224 × 224.
4. No hands found: reuse the last box for up to 300 ms, then answer `none`.

For Roboflow, run MediaPipe on the image and crop the same way, and fall back to the dataset's own box when it finds
nothing. Shift and scale crops slightly at random in training, so an imperfect box doesn't matter.

## Training

1. Start from ImageNet weights. Train only the new last layer for a few epochs, then unfreeze the last blocks with a
   lower learning rate. Keep the epoch with the best validation score.
2. Augment: brightness, contrast, colour, blur, rotation up to 15°, small shifts and zoom.
3. Horizontal flip: a mirrored sign is still the same sign with the hands swapped, so it should be safe. Confirm by
   checking that no sign's mirror image looks like a different sign. It matters: with the hands swapped, the landmark
   classifier drops from about 100% to 0% on rat, ox, tiger and dog.
4. Balance the classes, so `none` doesn't dominate.
5. Fix the random seed and save the settings with each run.

### On Colab

1. On the laptop, zip the training and validation crops and upload the one file to Drive. Reading thousands of small
   files from Drive is slow and can fail.
2. Open `train.ipynb` in Colab and choose a GPU runtime. If none is available, try later, or run it without a GPU: the
   model is small.
3. Mount Drive, then unzip onto Colab's own disk and train from there.
4. **Save a checkpoint to Drive after every epoch**, and make the notebook continue from the last one. The machine is
   deleted when a session ends, with everything on it.
5. Export to ONNX in the notebook, then download the model and the training log.
6. Disconnect the runtime when finished, to save the free allowance.

The **test session is never uploaded**. It's checked on the laptop with the exported model, so it can't slip into
training, and it tests the same file the game will use.

Clear the notebook's output before committing it, since outputs can contain hand photos.

### Runs to compare

| Run | Training data            | Tells us                                        |
| --- | ------------------------ | ----------------------------------------------- |
| 0   | none (landmark KNN)      | the number to beat, on the **new** test session |
| 1   | Roboflow only, no `none` | how well public data transfers to our webcam    |
| 2   | our captures only        | how far our own data gets                       |
| 3   | both                     | whether Roboflow really helps                   |

Keep Roboflow only if run 3 beats run 2. If it does, it's worth the credit line. For every run, report accuracy per
sign, the confusion table, and results per person.

## Combining both models

`combine()` in `handtracking/src/combine.ts` exists, but needs changes before it fits:

- It only knows the 12 signs. It must handle `none` as a real answer, or idle hands get forced into a sign.
- The image model always gets at least half the weight, even when both hands are tracked perfectly. Eight signs are
  already at 98–100% with landmarks, so those must be protected.
- DESIGN.md says "models disagree → no lock", but the code can still return a sign when they disagree.

Starting point, to be tuned on the **validation** session:

| Situation                           | Decision                |
| ----------------------------------- | ----------------------- |
| Two hands found, landmarks sure     | landmarks decide        |
| One hand found, or landmarks unsure | the image model decides |
| Both sure, but different            | no sign this frame      |

Watch bird: it was read as snake **with both hands found**, so the first rule alone won't fix it. If it stays
under 90%, let the image model check bird and snake as well.

Write the expected results as tests first, then change the code.

## In the game

- Export to ONNX. Check that PyTorch and ONNX give the same answers on the test crops.
- Load it in `frontend/src/camera/`, next to `handTracker.ts`, with a dynamic import. It stays dev-only until the
  goals above are met.
- Run at about 15 times a second, not every frame, and never start a run before the last one finishes. If the arena
  stutters, move it to a Web Worker.
- Show both guesses in the dev panel, so a wrong sign can be traced to one model.
- If the model fails to load, landmarks and the keyboard keep working.
- `frontend/public/models/` is git-ignored, so decide how a deployed build gets the file (free: a GitHub release).

## Steps

Each step ends with something to check before the next one starts.

- [ ] **B0. Look before training.** Download Roboflow v2, view every sign next to our own, fix the stretching, write
      `CREDITS.md`. _Check: labels are right and the signs are made the same way._
- [ ] **B1. Capture.** Add "save images" to the Hand Lab and record sessions 1–4. _Check: crops look right,
      including the one-hand ones._
- [ ] **B2. Crop.** `import_roboflow.py` and `crop.py`. _Check: the Python and browser crops of one frame match._
- [ ] **B3. Train.** Write `train.ipynb`, do runs 1–3 on Colab. `requirements.txt` becomes laptop-only: `mediapipe`,
      `pillow`, `onnxruntime`. PyTorch and `onnxscript` are only needed on Colab. _Check: stopping and resuming works; compare
      runs on validation._
- [ ] **B4. Decide.** Record session 5 and compare all runs once. _Check: the goals at the top._ Write the results
      in README.md.
- [ ] **B5. Combine.** Tests, then the `combine()` changes, then tune on validation.
- [ ] **B6. Play.** ONNX in the browser, dev-only. _Check: speed, false locks, and a full story stage._

B0 is cheap and can end the Roboflow part early. If its signs don't match ours, carry on with our own captures.

## Risks

| Risk                                           | Answer                                                                            |
| ---------------------------------------------- | --------------------------------------------------------------------------------- |
| It learns the person or the room, not the sign | crops, varied sessions, a separate test session, a second person                  |
| It works for one player only                   | say so in the README until others have been tested                                |
| Crops miss a hand when MediaPipe finds one     | bigger box; if that's not enough, train a small hand detector on Roboflow's boxes |
| Colab has no free GPU, or the session ends     | checkpoints in Drive; try later, or train on a processor                          |
| Too slow on this laptop next to the arena      | fewer runs a second, a Web Worker, or a smaller input                             |

## Other data we looked at

- [Kaggle: Naruto Hand Sign Dataset](https://www.kaggle.com/datasets/vikranthkanumuru/naruto-hand-sign-dataset):
  2,245 files, licence listed as **"Unknown"**. Don't use it for anything we publish unless the author gives
  permission.
- [Kazuhito00/NARUTO-HandSignDetection](https://github.com/Kazuhito00/NARUTO-HandSignDetection): the photos are
  private, the trained models are public (MIT according to its README). Useful as a comparison on our test session.
  It was partly trained on the Kaggle set.

Colab's limits are from its [FAQ](https://research.google.com/colaboratory/faq.html), checked 2026-12-22. Google changes
them without notice.
