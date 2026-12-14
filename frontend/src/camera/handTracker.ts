// MediaPipe Hand Landmarker, served from our own /models (run `npm run models:hands` once). Used by the Hand Lab
// and the dev hand-sign input; loaded lazily (dynamic import), so it stays out of the main bundle.
import { FilesetResolver, HandLandmarker, type HandLandmarkerResult } from "@mediapipe/tasks-vision";
import type { Hand } from "@naruto/handtracking";

export const WASM_PATH = "/models/mediapipe/wasm";
export const MODEL_PATH = "/models/hand_landmarker.task";

/** Loads the tracker on the GPU, falling back to the CPU. */
export async function createTracker(): Promise<{ tracker: HandLandmarker; delegate: "GPU" | "CPU" }> {
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
  const create = (delegate: "GPU" | "CPU") =>
    HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_PATH, delegate },
      runningMode: "VIDEO",
      numHands: 2,
    });
  try {
    return { tracker: await create("GPU"), delegate: "GPU" };
  } catch {
    return { tracker: await create("CPU"), delegate: "CPU" };
  }
}

const round4 = (v: number) => Math.round(v * 1e4) / 1e4;

/**
 * MediaPipe result → our Hand type. x (and z, which uses x's scale) are multiplied by width/height so
 * distances are real; values are rounded to keep saved sample files small.
 */
export function toHands(result: HandLandmarkerResult, aspect: number): Hand[] {
  return result.landmarks.map((points, i) => {
    const category = result.handedness[i]?.[0];
    return {
      side: category?.categoryName === "Left" ? "left" : "right",
      score: round4(category?.score ?? 0),
      points: points.map((p) => ({ x: round4(p.x * aspect), y: round4(p.y), z: round4(p.z * aspect) })),
    };
  });
}

export const HAND_CONNECTIONS = HandLandmarker.HAND_CONNECTIONS;
