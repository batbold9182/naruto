import { webcam } from "../services";
import { useGame } from "../store/gameStore";

export function Header() {
  const online = useGame((s) => s.online);
  const cameraOn = useGame((s) => s.camera === "on");

  return (
    <header>
      <h1>Jutsu Dojo</h1>
      <div className="header-right">
        <button id="camera-toggle" type="button" onClick={() => webcam.toggle()}>
          {cameraOn ? "Camera off (Esc)" : "Camera on (Esc)"}
        </button>
        <span className={`status ${online ? "online" : "offline"}`}>{online ? "online" : "offline"}</span>
      </div>
    </header>
  );
}
