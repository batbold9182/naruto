// Human-readable log lines for server events. Pure, so they're easy to test and tweak.
import { JUTSU_BY_ID, type HitLanded, type ServerToClientEvents } from "@naruto/shared";

type Payload<E extends keyof ServerToClientEvents> = Parameters<ServerToClientEvents[E]>[0];

const nameOf = (jutsuId: string) => JUTSU_BY_ID.get(jutsuId)?.name ?? jutsuId;

/** " (counter!)", " (blocked 30)" or both. */
function hitTags(hit: HitLanded): string {
  return `${hit.counter ? " (counter!)" : ""}${hit.absorbed > 0 ? ` (blocked ${hit.absorbed})` : ""}`;
}

/**
 * @param otherName who cast it when it wasn't you ("Someone" in the dojo, the opponent's name in a battle)
 */
export function castResolvedMessage(
  p: Payload<"castResolved">,
  myPlayerId: string | undefined,
  otherName = "Someone",
): string {
  const j = JUTSU_BY_ID.get(p.jutsuId);
  const name = j ? `${j.romaji} (${j.name})` : p.jutsuId;
  const who = p.playerId === myPlayerId ? "You" : otherName;
  const kept = p.guardKept
    ? ` — no effect: ${who === "You" ? "your" : "their"} ${nameOf(p.guardKept)} is stronger`
    : "";
  const unfused = p.tooLittleToFuse ? " — not enough chakra to fuse" : "";
  const fused = p.fusedFrom ? ` (fusion: ${p.fusedFrom.map(nameOf).join(" + ")})` : "";
  return `${who} cast ${name}${fused}${p.boosted ? " — stronger after the dodge!" : ""}${kept}${unfused}`;
}

/** You hit someone, or someone hit you. */
export function hitLandedMessage(p: HitLanded, myPlayerId: string | undefined): string {
  const mine = p.byPlayerId === myPlayerId;
  if (p.dodged) return mine ? `Your ${nameOf(p.jutsuId)} was dodged` : `You dodged ${nameOf(p.jutsuId)}!`;
  if (p.damage === 0) {
    const what = `(${p.absorbed} damage)`;
    return mine ? `Your ${nameOf(p.jutsuId)} was blocked ${what}` : `You blocked ${nameOf(p.jutsuId)} ${what}`;
  }
  const hit = mine ? `Your ${nameOf(p.jutsuId)} hit` : `Hit by ${nameOf(p.jutsuId)}`;
  return `${hit}: -${p.damage} HP${hitTags(p)}${p.knockedOut ? " — knocked out!" : ""}`;
}

export function castRejectedMessage(p: Payload<"castRejected">): string {
  return `${nameOf(p.jutsuId)} failed: ${p.reason}`;
}

export function signRejectedMessage(p: Payload<"signRejected">): string {
  return `${p.sign} rejected: ${p.reason}`;
}
