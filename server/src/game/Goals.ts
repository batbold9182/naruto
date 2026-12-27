// Counts what a player has done towards a practice fight's goals, from the hits that landed.
import type { Goal, GoalEvent, HitLanded } from "@naruto/shared";

function counts(on: GoalEvent, hit: HitLanded, playerId: string): boolean {
  const mine = hit.byPlayerId === playerId;
  switch (on.kind) {
    case "hit":
      return mine && !hit.dodged && hit.jutsuId === on.jutsuId;
    case "counter":
      return mine && hit.counter;
    case "dodge":
      return !mine && hit.dodged;
    case "block":
      return !mine && hit.absorbed > 0;
  }
}

export class Goals {
  /** How often each goal is done, at most its `times`. */
  readonly done: number[];

  constructor(
    private readonly goals: readonly Goal[],
    private readonly playerId: string,
  ) {
    this.done = goals.map(() => 0);
  }

  get complete(): boolean {
    return this.goals.every((goal, i) => this.done[i]! >= goal.times);
  }

  /** Count these hits. Returns whether any goal moved. */
  add(hits: readonly HitLanded[]): boolean {
    let changed = false;
    for (const hit of hits) {
      this.goals.forEach((goal, i) => {
        if (this.done[i]! >= goal.times || !counts(goal.on, hit, this.playerId)) return;
        this.done[i]!++;
        changed = true;
      });
    }
    return changed;
  }
}
