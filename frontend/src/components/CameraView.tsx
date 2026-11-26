import { useEffect, useRef } from "react";
import { webcam } from "../services";
import { useGame, type CameraStatus } from "../store/gameStore";

function cameraMessage(status: CameraStatus, error: string | null): string {
  switch (status) {
    case "starting":
      return "Starting webcam…";
    case "off":
      return "Webcam off — press Esc or the button to turn it on.";
    case "error":
      return `Webcam unavailable: ${error ?? "unknown error"}. Use the keyboard fallback.`;
    case "on":
      return "";
  }
}

export function CameraView() {
  const status = useGame((s) => s.camera);
  const error = useGame((s) => s.cameraError);
  const knockedOut = useGame((s) => s.snapshot?.knockedOut ?? false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // The stream lives in the Webcam service, not in React state.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = webcam.current;
    return webcam.subscribe((stream) => {
      video.srcObject = stream;
    });
  }, []);

  return (
    <section className={`stage${knockedOut ? " knocked-out" : ""}`}>
      <video id="webcam" ref={videoRef} autoPlay playsInline muted />
      <p className="camera-msg" hidden={status === "on"}>
        {cameraMessage(status, error)}
      </p>
    </section>
  );
}
