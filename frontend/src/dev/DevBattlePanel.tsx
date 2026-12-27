// Dev only: one-click casts for the current character, cheats, and skipping the battle.
import { jutsusFor } from "@naruto/shared";
import { useMemo } from "react";
import { story } from "../services";
import { activeCharacter } from "../game/activeCharacter";
import { useGame } from "../store/gameStore";
import { DevCheats } from "./DevCheats";
import { HandSignsPanel } from "./HandSignsPanel";
import { HOTKEY_LABELS, devCaster } from "./tools";

export default function DevBattlePanel() {
  const character = useGame(activeCharacter);
  const jutsus = useMemo(() => (character ? jutsusFor(character) : []), [character]);

  return (
    <section className="dev-tools">
      <h2>Dev: cast</h2>
      <div className="dev-casts">
        {jutsus.map((j, i) => (
          <button
            key={j.id}
            type="button"
            onClick={() => devCaster.cast(j.id)}
            title={`Shift+${HOTKEY_LABELS[i] ?? "?"}`}
          >
            ▶ {j.name}
            {HOTKEY_LABELS[i] && <small> ⇧{HOTKEY_LABELS[i]}</small>}
          </button>
        ))}
      </div>
      <HandSignsPanel />
      <DevCheats />
      <h2>Dev: skip battle</h2>
      <button type="button" onClick={() => story.finishBattle(true)}>
        Win
      </button>
      <button type="button" onClick={() => story.finishBattle(false)}>
        Lose
      </button>
    </section>
  );
}
