import { SIGN_ROMAJI, jutsusFor } from "@naruto/shared";
import { useMemo } from "react";
import { useGame } from "../store/gameStore";

export function JutsuList() {
  const character = useGame((s) => s.character);
  const jutsus = useMemo(() => (character ? jutsusFor(character) : []), [character]);

  if (!character) {
    return (
      <ul className="jutsus">
        <li>
          <small>Pick a character first.</small>
        </li>
      </ul>
    );
  }

  return (
    <ul className="jutsus">
      {jutsus.map((j) => (
        <li key={j.id} className={j.owner ? "signature" : undefined}>
          {j.name}
          {j.owner && (
            <>
              {" "}
              <span className="badge">signature</span>
            </>
          )}{" "}
          <small>
            ({j.element}, {j.chakraCost} chakra)
          </small>
          <br />
          <i>{j.romaji}</i>
          <br />
          <small>{j.signs.map((s) => SIGN_ROMAJI[s]).join(" → ")}</small>
        </li>
      ))}
    </ul>
  );
}
