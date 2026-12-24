// npm run balance [fights]: how balanced is story mode? Prints every stage for each simulated player.
import { CHARACTER_BY_ID, STAGES, type Stage } from "@naruto/shared";
import { PROFILES, playerCharacter, simulateStage } from "./simulate";

const fights = Number(process.argv[2] ?? 500);
if (!Number.isInteger(fights) || fights < 1) {
  console.error("Usage: npm run balance [number of fights per stage, default 500]");
  process.exit(1);
}

const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;

function opponentName({ opponent: o }: Stage): string {
  return o.kind === "dummy" ? o.name : (CHARACTER_BY_ID.get(o.characterId)?.name ?? o.characterId);
}

for (const profile of PROFILES) {
  const { signMs, mistakeChance, smartness } = profile.ai;
  console.log(
    `\n${profile.name} player: ${signMs} ms per sign, ${percent(mistakeChance)} mistakes, ` +
      `best jutsu ${percent(smartness)} of the time. ${fights} fights per stage.`,
  );
  const rows = STAGES.map((stage) => {
    const s = simulateStage(stage, profile, fights);
    return [
      stage.id,
      {
        fight: `${playerCharacter(stage).name} vs ${opponentName(stage)}`,
        "win rate": percent(s.winRate),
        seconds: Number(s.seconds.toFixed(1)),
        "hits to win": Number(s.hitsToWin.toFixed(1)),
        "fusions (you / them)": `${s.playerFusions.toFixed(1)} / ${s.opponentFusions.toFixed(1)}`,
        "avoided (you / them)": `${percent(s.playerAvoided)} / ${percent(s.opponentAvoided)}`,
        unfinished: s.unfinished,
      },
    ] as const;
  });
  console.table(Object.fromEntries(rows));
}
console.log(
  "\nhits to win: attacks the winner landed. fusions: per fight. avoided: attacks blocked (at least partly) or dodged." +
    "\nunfinished: fights with no winner after 3 minutes.",
);
