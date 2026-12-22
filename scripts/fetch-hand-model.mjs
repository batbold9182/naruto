// Sets up MediaPipe's hand tracking files in frontend/public/models/ (git-ignored):
//   mediapipe/wasm/            copied from the installed @mediapipe/tasks-vision package
//   hand_landmarker.task       Google's hand landmark model (Apache-2.0), downloaded once (~7.5 MB)
// Served from our own site instead of a CDN, so the game works offline and loads nothing from third parties.
//
// Usage: npm run models:hands        (add --force to download the model again)
import { cp, mkdir, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "frontend", "public", "models");
const force = process.argv.includes("--force");

const exists = (path) =>
  stat(path).then(
    () => true,
    () => false,
  );

// 1. WebAssembly runtime: always copied, so it matches the installed package version.
const require = createRequire(join(root, "frontend", "package.json"));
// The package doesn't export its package.json; its main file sits at the package root instead.
const pkgDir = dirname(require.resolve("@mediapipe/tasks-vision"));
await mkdir(join(out, "mediapipe"), { recursive: true });
await cp(join(pkgDir, "wasm"), join(out, "mediapipe", "wasm"), { recursive: true });
console.log("✓ copied MediaPipe wasm → frontend/public/models/mediapipe/wasm");

// 2. The model file.
const modelPath = join(out, "hand_landmarker.task");
if ((await exists(modelPath)) && !force) {
  console.log("✓ hand_landmarker.task already there (use --force to download again)");
} else {
  console.log(`↓ downloading ${MODEL_URL}`);
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`download failed: HTTP ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  await writeFile(modelPath, bytes);
  console.log(`✓ saved hand_landmarker.task (${(bytes.length / 1e6).toFixed(1)} MB)`);
}
