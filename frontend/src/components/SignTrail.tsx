import { SIGN_ROMAJI } from "@naruto/shared";
import { useGame } from "../store/gameStore";

export function SignTrail() {
  const sequence = useGame((s) => s.sequence);
  return (
    <ol className="sequence">
      {sequence.map((sign, i) => (
        <li key={i} title={sign}>
          {SIGN_ROMAJI[sign]}
        </li>
      ))}
    </ol>
  );
}
