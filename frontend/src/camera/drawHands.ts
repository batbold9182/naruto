// Draws the tracked hands over the video. Coordinates are MediaPipe's normalized 0..1 (not aspect-corrected).
import type { HandLandmarkerResult } from "@mediapipe/tasks-vision";
import { HAND_CONNECTIONS } from "./handTracker";

const COLORS = { Left: "#f08a3c", Right: "#4aa8ff" } as const;

export function drawHands(ctx: CanvasRenderingContext2D, result: HandLandmarkerResult | null): void {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  if (!result) return;
  result.landmarks.forEach((points, i) => {
    const name = result.handedness[i]?.[0]?.categoryName === "Left" ? "Left" : "Right";
    ctx.strokeStyle = COLORS[name];
    ctx.fillStyle = COLORS[name];
    ctx.lineWidth = 2;
    for (const { start, end } of HAND_CONNECTIONS) {
      const a = points[start];
      const b = points[end];
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
      ctx.stroke();
    }
    for (const p of points) {
      ctx.beginPath();
      ctx.arc(p.x * width, p.y * height, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}
