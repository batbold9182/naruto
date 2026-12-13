// Dev only: server-side test switches. The server answers only if it was started with --cheats
// (npm run dev:server:cheats); otherwise the toggles stay hidden and a hint says how to turn them on.
import type { DevCheats as Cheats } from "@naruto/shared";
import { useEffect, useState } from "react";
import { socket } from "../services";

const LABELS: Readonly<Record<keyof Cheats, string>> = {
  godMode: "God mode",
  freeChakra: "Free chakra",
  noCooldowns: "No cooldowns",
  passiveOpponent: "Passive opponent",
  undyingOpponent: "Undying opponent",
};

export function DevCheats() {
  const [cheats, setCheats] = useState<Cheats | null>(null);

  useEffect(() => {
    socket.on("devCheatsState", setCheats);
    socket.emit("devCheats", {}); // ask for the current state (no reply = cheats are off on the server)
    return () => {
      socket.off("devCheatsState", setCheats);
    };
  }, []);

  return (
    <>
      <h2>Dev: cheats</h2>
      {cheats ? (
        <div className="dev-cheats">
          {(Object.keys(LABELS) as (keyof Cheats)[]).map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={cheats[key]}
                onChange={(e) => socket.emit("devCheats", { [key]: e.target.checked })}
              />{" "}
              {LABELS[key]}
            </label>
          ))}
        </div>
      ) : (
        <small className="hint">
          Off. Start the server with <code>npm run dev:server:cheats</code> to use them.
        </small>
      )}
    </>
  );
}
