// Plain countdowns for guards, fusions and incoming attacks. The data is in the store (combat, opponentGuards,
// incoming); the final look comes with the Figma design.
import { FUSION_WINDOW_MS, HIT_DELAY_MS, JUTSU_BY_ID, fusionOptions } from "@naruto/shared";
import type { GuardView } from "../game/combatView";
import { activeCharacter } from "../game/activeCharacter";
import { useGame } from "../store/gameStore";
import { useTimeLeft } from "./useTimeLeft";

/** One countdown: what it is, the seconds left, and a bar that empties. Shows nothing once it's over. */
function Timer({ label, endsAt, totalMs, kind }: { label: string; endsAt: number; totalMs: number; kind: string }) {
  const left = useTimeLeft(endsAt);
  if (left <= 0) return null;
  return (
    <div className={`timer ${kind}`}>
      <div className="timer-text">
        <span>{label}</span>
        <span>{(left / 1000).toFixed(1)} s</span>
      </div>
      <div className="timer-bar">
        <div style={{ width: `${Math.min(100, (left / totalMs) * 100)}%` }} />
      </div>
    </div>
  );
}

function guardLabel({ jutsuId, left }: GuardView): string {
  const jutsu = JUTSU_BY_ID.get(jutsuId);
  const name = jutsu?.name ?? jutsuId;
  if (left === null) return `${name}: ready to dodge`;
  const max = jutsu?.guard && jutsu.guard.kind !== "dodge" ? jutsu.guard.absorbs : left;
  return `${name}: blocks ${left} / ${max}`;
}

function Guards({ guards }: { guards: readonly GuardView[] }) {
  return guards.map((guard) => (
    <Timer
      key={guard.jutsuId}
      kind="guard"
      label={guardLabel(guard)}
      endsAt={guard.endsAt}
      totalMs={JUTSU_BY_ID.get(guard.jutsuId)?.guard?.durationMs ?? 1}
    />
  ));
}

/** The guards the opponent has up: worth baiting out with a cheap Kunai. */
export function OpponentGuards() {
  return <Guards guards={useGame((s) => s.opponentGuards)} />;
}

/** What you can use right now: an attack to react to, your guards, a stronger attack, a fusion. */
export function CombatTimers() {
  const { guards, fusion, boosted } = useGame((s) => s.combat);
  const incoming = useGame((s) => s.incoming);
  const character = useGame(activeCharacter);
  const first = fusion && JUTSU_BY_ID.get(fusion.jutsuId);
  const options = character && first ? fusionOptions(character, first) : [];

  return (
    <div className="timers">
      {incoming && (
        <Timer
          kind="incoming"
          label={`Incoming: ${JUTSU_BY_ID.get(incoming.jutsuId)?.name ?? incoming.jutsuId}!`}
          endsAt={incoming.endsAt}
          totalMs={HIT_DELAY_MS}
        />
      )}
      <Guards guards={guards} />
      {boosted && <div className="timer boosted">Dodged! Your next attack is stronger</div>}
      {fusion && options.length > 0 && (
        <Timer
          kind="fusion"
          label={`Fuse: ${options.map((o) => `${o.element} → ${o.jutsu.name} (${o.chakraCost} chakra)`).join(", ")}`}
          endsAt={fusion.endsAt}
          totalMs={FUSION_WINDOW_MS}
        />
      )}
    </div>
  );
}
