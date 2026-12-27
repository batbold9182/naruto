// Dev only: turn webcam hand signs on/off, see what the recognizer sees, reload the samples.
import { useEffect, useRef, useSyncExternalStore } from "react";
import { drawHands } from "../camera/drawHands";
import type { HandSignView } from "../camera/handSignInput";
import { handSigns } from "../services";

const STATUS_TEXT: Record<HandSignView["status"], string> = {
  off: "Off",
  "no-data": "No training data: teach your signs in the Academy, or record them in the Hand Lab (/handlab.html)",
  loading: "Loading the hand tracker…",
  "no-camera": "Waiting for the webcam",
  on: "On",
  error: "Error",
};

export function HandSignsPanel() {
  const view = useSyncExternalStore(
    (cb) => handSigns.subscribe(cb),
    () => handSigns.current,
  );
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    return handSigns.onFrame((result) => drawHands(ctx, result));
  }, []);

  return (
    <div className="dev-hand-signs">
      <h2>Dev: hand signs</h2>
      <label>
        <input
          type="checkbox"
          checked={view.status !== "off"}
          onChange={(e) => handSigns.setEnabled(e.target.checked)}
        />{" "}
        Webcam signs · {STATUS_TEXT[view.status]}
        {view.error && <small> ({view.error})</small>}
      </label>
      <canvas ref={canvasRef} width={160} height={120} />
      <p>
        Hands: <b>{view.hands}</b> · guess: <b>{view.guess ?? "—"}</b>{" "}
        {view.guess && `${Math.round(view.confidence * 100)}%`} · last locked: <b>{view.lastSign ?? "—"}</b>
      </p>
      <p>
        <small>{view.samples} training frames.</small>{" "}
        <button type="button" onClick={() => handSigns.reloadSamples()}>
          Reload samples
        </button>
      </p>
    </div>
  );
}
