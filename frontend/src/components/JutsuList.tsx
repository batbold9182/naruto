import { SIGN_ROMAJI, jutsusFor, type Jutsu } from "@naruto/shared";
import { useMemo } from "react";
import { activeCharacter } from "../game/activeCharacter";
import { useGame } from "../store/gameStore";
import { useTimeLeft } from "./useTimeLeft";

/** One jutsu; dimmed with the seconds left while it's on cooldown. */
function JutsuRow({ jutsu: j }: { jutsu: Jutsu }) {
  const cooldown = useTimeLeft(useGame((s) => s.combat.cooldowns[j.id]));
  const classes = [j.owner && "signature", cooldown > 0 && "cooling"].filter(Boolean).join(" ");

  return (
    <li className={classes || undefined}>
      {cooldown > 0 && <span className="cooldown">{(cooldown / 1000).toFixed(1)} s</span>}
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
  );
}

export function JutsuList() {
  const character = useGame(activeCharacter);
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
        <JutsuRow key={j.id} jutsu={j} />
      ))}
    </ul>
  );
}
