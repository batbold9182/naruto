// Hand signs from the webcam (stage A, landmarks only): MediaPipe → KNN → SignRecognizer (threshold + lock-in) →
// the same onSign the keyboard uses. Reuses the game's webcam stream. It learns from the signs the player taught in
// the Academy (playerSigns.ts), or from the Hand Lab's samples; without either it stays idle and costs nothing.
import type { HandLandmarker, HandLandmarkerResult } from "@mediapipe/tasks-vision";
import { Knn, SignRecognizer, examplesFrom, type Hand, type Label } from "@naruto/handtracking";
import type { Sign } from "@naruto/shared";
import type { SignSource } from "../input/SignSource";
import { loadSaved } from "./handSamples";
// Type only (erased): the tracker itself is loaded with a dynamic import.
import type { toHands } from "./handTracker";
import { loadPlayerSigns, trainingSamples } from "./playerSigns";
import type { Webcam } from "./webcam";

export type HandSignStatus = "off" | "no-data" | "loading" | "no-camera" | "on" | "error";

export interface HandSignView {
  status: HandSignStatus;
  error: string | null;
  /** Frames it learned from. */
  samples: number;
  hands: number;
  guess: Label | null;
  confidence: number;
  /** The last sign that locked in. */
  lastSign: string | null;
}

const ENABLED_KEY = "dev:handSigns";
const VIEW_EVERY_MS = 100;
const NOTHING_SEEN = { guess: null, confidence: 0, locked: null };

export class HandSignInput implements SignSource {
  private view: HandSignView = {
    status: "off",
    error: null,
    samples: 0,
    hands: 0,
    guess: null,
    confidence: 0,
    lastSign: null,
  };
  private readonly viewListeners = new Set<(view: HandSignView) => void>();
  private readonly frameListeners = new Set<(result: HandLandmarkerResult | null) => void>();
  private readonly handsListeners = new Set<(hands: readonly Hand[], now: number) => void>();
  private recognizer: SignRecognizer | null = null;
  private watching = false;
  private tracker: HandLandmarker | null = null;
  private toHands: typeof toHands | null = null;
  private loading = false;
  private enabledFlag = localStorage.getItem(ENABLED_KEY) !== "off";

  constructor(private readonly webcam: Webcam) {}

  get current(): HandSignView {
    return this.view;
  }

  get enabled(): boolean {
    return this.enabledFlag;
  }

  setEnabled(on: boolean): void {
    this.enabledFlag = on;
    localStorage.setItem(ENABLED_KEY, on ? "on" : "off");
    if (!on) this.publishFrame(null);
    this.setView({ status: on ? "loading" : "off" });
  }

  /** Learn again from what's saved (after teaching or recording more). */
  reloadSamples(): void {
    const samples = trainingSamples(loadPlayerSigns(), loadSaved());
    this.recognizer = samples.length ? new SignRecognizer(new Knn(examplesFrom(samples))) : null;
    this.setView({ samples: samples.length });
  }

  subscribe(listener: (view: HandSignView) => void): () => void {
    this.viewListeners.add(listener);
    return () => this.viewListeners.delete(listener);
  }

  /** Each tracked frame (for drawing the hands). */
  onFrame(listener: (result: HandLandmarkerResult | null) => void): () => void {
    this.frameListeners.add(listener);
    return () => this.frameListeners.delete(listener);
  }

  /** Track hands even before any sign is known (the Academy's webcam lesson, which teaches them). */
  setWatching(on: boolean): void {
    this.watching = on;
  }

  /** The hands found in each frame, for recording them. */
  onHands(listener: (hands: readonly Hand[], now: number) => void): () => void {
    this.handsListeners.add(listener);
    return () => this.handsListeners.delete(listener);
  }

  start(onSign: (sign: Sign) => void): () => void {
    this.reloadSamples();
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    const attach = (stream: MediaStream | null) => {
      video.srcObject = stream;
      if (stream) void video.play().catch(() => {});
    };
    attach(this.webcam.current);
    const unsubscribe = this.webcam.subscribe(attach);

    let raf = 0;
    let lastVideoTime = -1;
    let lastView = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const now = performance.now();
      if (!this.enabledFlag && !this.watching) return;
      if (!this.recognizer && !this.watching) return this.setView({ status: "no-data" });
      // Lazy: MediaPipe's code and model load only once hand signs are actually used.
      if (!this.tracker || !this.toHands) return this.loadTracker();
      if (!video.srcObject || video.readyState < 2) return this.setView({ status: "no-camera", hands: 0, guess: null });
      if (video.currentTime === lastVideoTime) return;
      lastVideoTime = video.currentTime;

      const result = this.tracker.detectForVideo(video, now);
      const hands = this.toHands(result, video.videoWidth / video.videoHeight);
      const { guess, confidence, locked } = this.recognizer?.update(hands, now) ?? NOTHING_SEEN;
      if (locked) {
        onSign(locked);
        this.setView({ lastSign: locked });
      }
      this.publishFrame(result);
      for (const listener of this.handsListeners) listener(hands, now);
      if (now - lastView >= VIEW_EVERY_MS) {
        lastView = now;
        this.setView({ status: "on", hands: hands.length, guess, confidence });
      }
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      unsubscribe();
      video.srcObject = null;
      this.tracker?.close();
      this.tracker = null;
    };
  }

  private loadTracker(): void {
    if (this.loading || this.view.status === "error") return;
    this.loading = true;
    this.setView({ status: "loading" });
    void import("./handTracker")
      .then(async (m) => {
        this.toHands = m.toHands;
        this.tracker = (await m.createTracker()).tracker;
      })
      .catch((err: Error) =>
        this.setView({ status: "error", error: `${err.message}. Run "npm run models:hands" once.` }),
      )
      .finally(() => {
        this.loading = false;
      });
  }

  private publishFrame(result: HandLandmarkerResult | null): void {
    for (const listener of this.frameListeners) listener(result);
  }

  /** Publishes only when something changed (the loop already throttles live updates to ~10 a second). */
  private setView(change: Partial<HandSignView>): void {
    const next = { ...this.view, ...change };
    if ((Object.keys(next) as (keyof HandSignView)[]).every((k) => next[k] === this.view[k])) return;
    this.view = next;
    for (const listener of this.viewListeners) listener(next);
  }
}
