// Owns the MediaStream (which can't go in the store). The store only holds the status.
import type { GameStoreApi } from "../store/gameStore";

type StreamListener = (stream: MediaStream | null) => void;

export class Webcam {
  private stream: MediaStream | null = null;
  private starting = false;
  private readonly listeners = new Set<StreamListener>();

  constructor(private readonly store: GameStoreApi) {}

  /** Current stream, or null when off. */
  get current(): MediaStream | null {
    return this.stream;
  }

  /** Called whenever the stream changes. Returns an unsubscribe function. */
  subscribe(listener: StreamListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async start(): Promise<void> {
    if (this.stream || this.starting) return;
    this.starting = true;
    this.store.getState().setCamera("starting");
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: false,
      });
      this.store.getState().setCamera("on");
      this.notify();
    } catch (err) {
      this.store.getState().setCamera("error", (err as Error).message);
    } finally {
      this.starting = false;
    }
  }

  /** Stops every track, which releases the camera (the light turns off). */
  stop(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.store.getState().setCamera("off");
    this.notify();
  }

  toggle(): void {
    if (this.stream) this.stop();
    else void this.start();
  }

  private notify(): void {
    for (const listener of this.listeners) listener(this.stream);
  }
}
