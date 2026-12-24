import { useGame } from "../store/gameStore";

const LOW_HP_RATIO = 0.3;

/** A labelled bar. HpBar/ChakraBar wire it to the store; the battle screen also uses it for the opponent. */
export function StatBar({
  label,
  value,
  max,
  fillClass,
}: {
  label: string;
  value: number;
  max: number;
  fillClass: string;
}) {
  const width = max > 0 ? `${(value / max) * 100}%` : "0%";
  return (
    <>
      <h2>
        {label} <span className="bar-text">{max > 0 ? `${value} / ${max}` : ""}</span>
      </h2>
      <div className="bar">
        <div className={`fill ${fillClass}`} style={{ width }} />
      </div>
    </>
  );
}

export function HpBar() {
  const hp = useGame((s) => s.snapshot?.hp ?? 0);
  const maxHp = useGame((s) => s.snapshot?.maxHp ?? 0);
  const low = maxHp > 0 && hp / maxHp < LOW_HP_RATIO;
  return <StatBar label="HP" value={hp} max={maxHp} fillClass={low ? "hp low" : "hp"} />;
}

export function ChakraBar() {
  const chakra = useGame((s) => s.snapshot?.chakra ?? 0);
  const maxChakra = useGame((s) => s.snapshot?.maxChakra ?? 0);
  return <StatBar label="Chakra" value={chakra} max={maxChakra} fillClass="chakra" />;
}
