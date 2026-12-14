// Hand Lab (stage 0): see the tracked hands, capture labelled frames in two rounds, try a KNN live,
// and evaluate round 2 against round 1. Answers: are landmarks alone good enough for the 12 signs?
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import {
  Knn,
  LABELS,
  decide,
  evaluate,
  examplesFrom,
  passes,
  toFeatures,
  type Evaluation,
  type Hand,
  type Label,
  type Sample,
} from "@naruto/handtracking";
import { useEffect, useMemo, useRef, useState } from "react";
import { drawHands } from "../../camera/drawHands";
import { download, loadSaved, parseSamples, saveLocal } from "../../camera/handSamples";
import { createTracker, toHands } from "../../camera/handTracker";

const COUNTDOWN_MS = 3000;
const RECORD_MS = 2000;
const UI_EVERY_MS = 150;

interface Recording {
  label: Label;
  round: number;
  phase: "countdown" | "recording";
  phaseEnds: number;
  frames: Sample[];
}

interface LiveView {
  fps: number;
  ms: number;
  hands: number;
  recording: { label: Label; phase: Recording["phase"]; secondsLeft: number } | null;
  top: { label: Label; p: number }[];
}

const DECISION_TEXT = {
  landmarks: "Landmarks are enough: go to stage A with landmarks only.",
  "landmarks-with-fixes": "Mostly there: stage A with landmarks, plus fixes for the weak signs.",
  "image-model": "Landmarks aren't enough: plan stage B (the image model).",
} as const;

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function HandLab() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const recordingRef = useRef<Recording | null>(null);
  const knnRef = useRef(new Knn([]));
  const [status, setStatus] = useState("Starting…");
  const [samples, setSamples] = useState<Sample[]>(loadSaved);
  const [round, setRound] = useState(1);
  const [label, setLabel] = useState<Label>("rat");
  const [live, setLive] = useState<LiveView>({ fps: 0, ms: 0, hands: 0, recording: null, top: [] });
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  /** The most recent recording (its frames are the last `count` samples), for Undo. */
  const [lastTake, setLastTake] = useState<{ label: Label; round: number; count: number } | null>(null);

  // The live classifier uses everything captured so far; samples are autosaved.
  useEffect(() => {
    knnRef.current = new Knn(examplesFrom(samples));
    saveLocal(samples);
  }, [samples]);

  useEffect(() => {
    let stopped = false;
    let raf = 0;
    let stream: MediaStream | null = null;
    let tracker: HandLandmarker | null = null;

    void (async () => {
      const video = videoRef.current!;
      const canvas = canvasRef.current!;
      // Tracker first, then the camera, so the status says which one failed.
      setStatus("Loading the hand tracker…");
      let delegate: string;
      try {
        const created = await createTracker();
        tracker = created.tracker;
        delegate = created.delegate;
      } catch (err) {
        setStatus(`Hand tracker didn't load. Run "npm run models:hands" once. (${(err as Error).message})`);
        return;
      }
      if (stopped) return;

      setStatus(`Tracker ready (${delegate}). Starting the camera…`);
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
      } catch (err) {
        setStatus(`Tracker ready (${delegate}), but the camera is unavailable: ${(err as Error).message}`);
        return;
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      video.srcObject = stream;
      await video.play();
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      setStatus(`Tracking on the ${delegate}`);

      const ctx = canvas.getContext("2d")!;
      let lastVideoTime = -1;
      let frames = 0;
      let fpsSince = performance.now();
      let fps = 0;
      let lastUi = 0;

      const loop = () => {
        raf = requestAnimationFrame(loop);
        if (!tracker || video.readyState < 2 || video.currentTime === lastVideoTime) return;
        lastVideoTime = video.currentTime;

        const now = performance.now();
        const result = tracker.detectForVideo(video, now);
        const ms = performance.now() - now;
        const hands: Hand[] = toHands(result, video.videoWidth / video.videoHeight);
        drawHands(ctx, result);

        frames += 1;
        if (now - fpsSince >= 1000) {
          fps = (frames * 1000) / (now - fpsSince);
          frames = 0;
          fpsSince = now;
        }

        const rec = recordingRef.current;
        if (rec?.phase === "countdown" && now >= rec.phaseEnds) {
          rec.phase = "recording";
          rec.phaseEnds = now + RECORD_MS;
        } else if (rec?.phase === "recording") {
          rec.frames.push({ label: rec.label, round: rec.round, hands });
          if (now >= rec.phaseEnds) {
            recordingRef.current = null;
            setSamples((s) => [...s, ...rec.frames]);
            setLastTake({ label: rec.label, round: rec.round, count: rec.frames.length });
          }
        }

        if (now - lastUi >= UI_EVERY_MS) {
          lastUi = now;
          const knn = knnRef.current;
          const probs = knn.size && hands.length ? knn.predict(toFeatures(hands)) : [];
          const top = probs
            .map((p, i) => ({ label: LABELS[i]!, p }))
            .filter((x) => x.p > 0)
            .sort((a, b) => b.p - a.p)
            .slice(0, 3);
          const r = recordingRef.current;
          setLive({
            fps,
            ms,
            hands: hands.length,
            recording: r
              ? { label: r.label, phase: r.phase, secondsLeft: Math.max(0, (r.phaseEnds - now) / 1000) }
              : null,
            top,
          });
        }
      };
      loop();
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      tracker?.close();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startRecording = () => {
    if (recordingRef.current) return;
    recordingRef.current = {
      label,
      round,
      phase: "countdown",
      phaseEnds: performance.now() + COUNTDOWN_MS,
      frames: [],
    };
  };

  // Space starts a recording, so you don't have to reach for the mouse with your hands up.
  const startRef = useRef(startRecording);
  startRef.current = startRecording;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        startRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const counts = useMemo(() => {
    const c = new Map<string, number>();
    for (const s of samples) c.set(`${s.label}:${s.round}`, (c.get(`${s.label}:${s.round}`) ?? 0) + 1);
    return c;
  }, [samples]);

  const [fileNote, setFileNote] = useState("");
  const loadFile = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    // Reset the picker, so choosing the same file again still triggers a load.
    input.value = "";
    if (!file) return;
    try {
      const loaded = parseSamples(await file.text());
      setSamples(loaded);
      setLastTake(null);
      setEvaluation(null);
      setFileNote(`Loaded ${loaded.length} frames from ${file.name}.`);
    } catch (err) {
      setFileNote(`Couldn't load ${file.name}: ${(err as Error).message}`);
    }
  };

  /** Remove the most recent recording (it's always at the end of the list). */
  const undoLastTake = () => {
    if (!lastTake) return;
    setSamples((s) => s.slice(0, s.length - lastTake.count));
    setLastTake(null);
    setEvaluation(null);
  };

  /** Remove every frame of the selected label in the selected round. */
  const selectedCount = counts.get(`${label}:${round}`) ?? 0;
  const deleteSelected = () => {
    if (!confirm(`Delete all ${selectedCount} frames of “${label}” in round ${round}?`)) return;
    setSamples((s) => s.filter((x) => !(x.label === label && x.round === round)));
    // Undo still works if the last take was a different label/round: its frames stay at the end.
    if (lastTake?.label === label && lastTake.round === round) setLastTake(null);
    setEvaluation(null);
  };

  const verdict = evaluation ? decide(evaluation) : null;

  return (
    <main className="handlab">
      <h1>Hand Lab</h1>
      <p className="muted">
        Stage 0 of hand tracking: can landmarks alone tell the 12 signs apart? Nothing leaves this browser; samples are
        landmarks only.
      </p>
      <p className="status">
        {status} · {live.fps.toFixed(0)} fps · {live.ms.toFixed(1)} ms/frame · hands found: <b>{live.hands}</b>
      </p>

      <div className="stage">
        <div className="mirror">
          <video ref={videoRef} playsInline muted />
          <canvas ref={canvasRef} />
        </div>
        {live.recording && (
          <div className={`rec ${live.recording.phase}`}>
            {live.recording.phase === "countdown"
              ? `Get ready: ${live.recording.label} in ${Math.ceil(live.recording.secondsLeft)}`
              : `● Recording ${live.recording.label}… ${live.recording.secondsLeft.toFixed(1)} s`}
          </div>
        )}
        <div className="guess">
          <h2>Live guess</h2>
          {knnRef.current.size === 0 ? (
            <small className="muted">Capture some signs first.</small>
          ) : live.top.length === 0 ? (
            <small className="muted">No hands.</small>
          ) : (
            live.top.map((t) => (
              <div key={t.label} className="bar">
                <span>{t.label}</span>
                <i style={{ width: pct(t.p) }} />
                <small>{pct(t.p)}</small>
              </div>
            ))
          )}
        </div>
      </div>

      <section>
        <h2>Capture</h2>
        <div className="row">
          Round:
          {[1, 2].map((r) => (
            <button key={r} type="button" className={round === r ? "on" : ""} onClick={() => setRound(r)}>
              {r} {r === 1 ? "(train)" : "(test)"}
            </button>
          ))}
        </div>
        <div className="labels">
          {LABELS.map((l) => (
            <button key={l} type="button" className={label === l ? "on" : ""} onClick={() => setLabel(l)}>
              <b>{l}</b>
              <small>
                {counts.get(`${l}:1`) ?? 0} / {counts.get(`${l}:2`) ?? 0}
              </small>
            </button>
          ))}
        </div>
        <div className="row">
          <button type="button" className="primary" onClick={startRecording} disabled={!!live.recording}>
            Record “{label}” (round {round}) · Space
          </button>
          <button type="button" onClick={undoLastTake} disabled={!lastTake || !!live.recording}>
            {lastTake ? `Undo last take (“${lastTake.label}”, round ${lastTake.round})` : "Undo last take"}
          </button>
          <button type="button" onClick={deleteSelected} disabled={!selectedCount || !!live.recording}>
            Delete “{label}” (round {round})
          </button>
          <button type="button" onClick={() => download(samples)} disabled={!samples.length}>
            Save JSON
          </button>
          <label className="file">
            Load JSON
            <input type="file" accept="application/json" onChange={(e) => void loadFile(e.currentTarget)} />
          </label>
          <button
            type="button"
            onClick={() => {
              if (confirm(`Delete all ${samples.length} captured frames?`)) {
                setSamples([]);
                setLastTake(null);
                setEvaluation(null);
              }
            }}
            disabled={!samples.length}
          >
            Clear
          </button>
        </div>
        {fileNote && <p className="status">{fileNote}</p>}
        <small className="muted">
          Numbers under each label: frames in round 1 / round 2. Record each label about twice per round. For “none”,
          record idle hands, hands moving between signs, and no hands at all. Do round 2 later, ideally in other light.
        </small>
      </section>

      <section>
        <h2>Evaluate</h2>
        <button type="button" className="primary" onClick={() => setEvaluation(evaluate(samples))}>
          Train on round 1, test on round 2
        </button>
        {evaluation && verdict && (
          <>
            <p className={`verdict ${verdict.decision}`}>
              {verdict.passed} / 12 signs pass (≥ 90% accuracy and both hands found ≥ 90%).{" "}
              {DECISION_TEXT[verdict.decision]} Overall accuracy {pct(evaluation.accuracy)}.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Label</th>
                  <th>Tested</th>
                  <th>Accuracy</th>
                  <th>Both hands</th>
                  <th>Pass</th>
                </tr>
              </thead>
              <tbody>
                {evaluation.perLabel.map((s) => (
                  <tr key={s.label}>
                    <td>{s.label}</td>
                    <td>{s.tested}</td>
                    <td>{pct(s.accuracy)}</td>
                    <td>{s.label === "none" ? "—" : pct(s.bothHandsRate)}</td>
                    <td>{passes(s) ? "✓" : "✗"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3>Confusion (row = real sign, column = guess)</h3>
            <table className="confusion">
              <thead>
                <tr>
                  <th />
                  {LABELS.map((l) => (
                    <th key={l}>{l.slice(0, 3)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {evaluation.confusion.map((row, i) => (
                  <tr key={LABELS[i]}>
                    <th>{LABELS[i]}</th>
                    {row.map((n, j) => (
                      <td key={j} className={n === 0 ? "zero" : i === j ? "hit" : "miss"}>
                        {n || ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>
    </main>
  );
}
