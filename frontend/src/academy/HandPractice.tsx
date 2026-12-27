// The webcam side of the hand signs lesson: teaches the game what the player's own signs look like (one short
// recording each), then lets them try. Loaded only when it's opened, because it brings the hand tracker along.
import { SIGNS, SIGN_ROMAJI, type Sign } from "@naruto/shared";
import type { Label } from "@naruto/handtracking";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { drawHands } from "../camera/drawHands";
import { isComplete, loadPlayerSigns, missingSigns, replaceSign, savePlayerSigns } from "../camera/playerSigns";
import { SignRecorder, type RecorderView } from "../camera/signRecorder";
import { CameraView } from "../components/CameraView";
import { SignPicture } from "../components/SignPicture";
import { handSigns, webcam } from "../services";
import { gameStore, useGame } from "../store/gameStore";
import { isPlayScreen } from "../store/screens";

/** The tracked frames arrive ~30–60 times a second; the text only needs this. */
const VIEW_EVERY_MS = 100;

const isSign = (label: Label): label is Sign => label !== "none";
const nameOf = (label: Label) => (isSign(label) ? `${label} (${SIGN_ROMAJI[label]})` : "resting hands");

export default function HandPractice() {
  const camera = useGame((s) => s.camera);
  const seen = useSyncExternalStore(
    (cb) => handSigns.subscribe(cb),
    () => handSigns.current,
  );
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [recorder] = useState(() => new SignRecorder());
  const [samples, setSamples] = useState(loadPlayerSigns);
  /** Signs left to record in this run; the first one is being recorded. */
  const [queue, setQueue] = useState<readonly Label[]>([]);
  const [view, setView] = useState<RecorderView | null>(null);
  const [note, setNote] = useState("");

  const missing = missingSigns(samples);
  const done = missing.length === 0;
  const current = queue[0];

  // The camera runs while this is open, and stays on only for a fight.
  useEffect(() => {
    void webcam.start();
    handSigns.setWatching(true);
    return () => {
      handSigns.setWatching(false);
      if (!isPlayScreen(gameStore.getState().screen)) webcam.stop();
    };
  }, []);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    return ctx ? handSigns.onFrame((result) => drawHands(ctx, result)) : undefined;
  }, []);

  useEffect(() => {
    if (!current) {
      recorder.stop();
      setView(null);
      return;
    }
    recorder.start(current, performance.now());
    let lastView = -Infinity;
    return handSigns.onHands((hands, now) => {
      const take = recorder.update(hands, now);
      if (take && !take.ok) {
        setNote(`I couldn't see your hands for ${nameOf(take.label)}. Let's try it again.`);
        recorder.start(take.label, now);
      } else if (take) {
        setNote("");
        setSamples((all) => replaceSign(all, take.label, take.samples));
        setQueue((left) => left.slice(1));
      }
      if (now - lastView >= VIEW_EVERY_MS) {
        lastView = now;
        setView(recorder.view(now));
      }
    });
  }, [current, recorder]);

  // Save every change. The recognizer switches to the player's signs once all of them are there.
  const saved = useRef(samples);
  useEffect(() => {
    if (samples === saved.current) return;
    saved.current = samples;
    if (!savePlayerSigns(samples)) setNote("Your browser didn't save this, so it only lasts until you close the page.");
    if (isComplete(samples)) handSigns.reloadSamples();
  }, [samples]);

  const teach = (labels: readonly Label[]) => {
    setNote("");
    setQueue(labels);
  };

  /** The sign the camera sees now, once the game knows the player's hands. */
  const guess = done && !current && seen.status === "on" && seen.guess && isSign(seen.guess) ? seen.guess : null;
  const shown = current ?? guess;

  const status = (): string => {
    if (camera === "error") return "Allow the camera in your browser, then try again.";
    if (camera !== "on") return "Waiting for the camera.";
    if (seen.status === "error") return `Hand tracking didn't load: ${seen.error ?? "unknown error"}`;
    if (seen.status === "loading") return "Loading hand tracking…";
    if (current && view) {
      const seconds = Math.ceil(view.msLeft / 1000);
      return view.phase === "ready" ? `Get ready: ${seconds}` : "Hold it…";
    }
    if (done) return guess ? `${Math.round(seen.confidence * 100)}% sure` : "Make any sign to test it.";
    return seen.hands > 0 ? "I can see your hands." : "Hold both hands in front of the camera.";
  };

  return (
    <div className="hand-practice">
      <p>
        {done
          ? "The game knows your signs. They work in every fight, together with the keyboard. If one is often missed, teach it again."
          : "Everyone's hands look different, so first show the game yours. Copy each sign and hold it until the next one appears. Keep the same hand on top every time. It takes about a minute and a half."}
      </p>

      <div className="hand-stage">
        <div className="hand-camera">
          <CameraView />
          <canvas ref={canvasRef} width={320} height={240} />
        </div>
        <div className={`hand-now${view?.phase === "recording" ? " recording" : ""}`} aria-live="polite">
          {shown && isSign(shown) && <SignPicture key={shown} sign={shown} />}
          {shown && <strong>{nameOf(shown)}</strong>}
          {current === "none" && <small>Relax. Move your hands, or take them out of view.</small>}
          <span>{status()}</span>
          {note && <small className="hand-note">{note}</small>}
          {camera === "error" ? (
            <button type="button" className="primary" onClick={() => void webcam.start()}>
              Try again
            </button>
          ) : current ? (
            <button type="button" onClick={() => teach([])}>
              Stop
            </button>
          ) : (
            <button
              type="button"
              className="primary"
              disabled={camera !== "on"}
              onClick={() => teach(done ? [...SIGNS, "none"] : missing)}
            >
              {done ? "Teach all again" : missing.length <= SIGNS.length ? "Continue" : "Start"}
            </button>
          )}
        </div>
      </div>

      <ul className="sign-cards">
        {[...SIGNS, "none" as const].map((label) => {
          const taught = !missing.includes(label);
          const classes = [taught && "taught", label === shown && "current"].filter(Boolean).join(" ");
          return (
            <li key={label}>
              <button
                type="button"
                className={classes || undefined}
                disabled={camera !== "on"}
                title={`Teach ${nameOf(label)}${taught ? " again" : ""}`}
                onClick={() => teach([label])}
              >
                {isSign(label) && <SignPicture sign={label} />}
                <span>
                  {isSign(label) ? label : "Resting"}
                  {taught && " ✓"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="hint">The video stays in your browser and is never saved. Only the position of your fingers is.</p>
    </div>
  );
}
