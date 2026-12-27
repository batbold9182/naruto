import { SIGN_ROMAJI, opponentMaxHp, opponentName, type Stage } from "@naruto/shared";
import { useGame } from "../store/gameStore";
import { OpponentGuards } from "./CombatTimers";
import { LastElement } from "./LastElement";
import { StatBar } from "./StatBars";

const LOW_HP_RATIO = 0.3;

/** The computer opponent: name, HP/chakra, and the signs it's weaving (read them to see the attack coming). */
export function OpponentPanel({ stage }: { stage: Stage }) {
  const hp = useGame((s) => s.opponent?.hp ?? opponentMaxHp(stage));
  const maxHp = useGame((s) => s.opponent?.maxHp ?? opponentMaxHp(stage));
  const chakra = useGame((s) => s.opponent?.chakra ?? 0);
  const maxChakra = useGame((s) => s.opponent?.maxChakra ?? 0);
  const started = useGame((s) => s.opponent !== null);
  const signs = useGame((s) => s.opponentSequence);
  const low = maxHp > 0 && hp / maxHp < LOW_HP_RATIO;

  return (
    <section className="opponent">
      <h2>Opponent</h2>
      <strong>{opponentName(stage)}</strong>
      {!started && <p className="hint">Waiting for the battle to start…</p>}
      <StatBar label="HP" value={hp} max={maxHp} fillClass={low ? "hp low" : "hp"} />
      {maxChakra > 0 && <StatBar label="Chakra" value={chakra} max={maxChakra} fillClass="chakra" />}
      <LastElement element={useGame((s) => s.opponent?.lastElement)} />
      <OpponentGuards />
      <h2>Their signs</h2>
      <ol className="sequence opponent-signs">
        {signs.map((sign, i) => (
          <li key={i} title={sign}>
            {SIGN_ROMAJI[sign]}
          </li>
        ))}
      </ol>
      {stage.ai.passive && <p className="hint">It won't fight back.</p>}
    </section>
  );
}
