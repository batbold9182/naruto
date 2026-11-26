import { CHARACTERS, ELEMENT_ROMAJI } from "@naruto/shared";
import { commands } from "../services";
import { useGame } from "../store/gameStore";

export function CharacterPicker() {
  const selectedId = useGame((s) => s.character?.id);

  return (
    <div className="characters">
      {CHARACTERS.map((c) => (
        <button
          key={c.id}
          type="button"
          className={c.id === selectedId ? "selected" : undefined}
          onClick={() => commands.selectCharacter(c)}
        >
          <strong>{c.name}</strong>
          <small>{c.natures.map((n) => ELEMENT_ROMAJI[n]).join(" · ")}</small>
          <small>
            {c.maxHp} HP · {c.maxChakra} chakra
          </small>
        </button>
      ))}
    </div>
  );
}
