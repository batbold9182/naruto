// One human vs the stage's computer opponent. Created when the client sends startBattle;
// the human moves here from the lobby and goes back when their client sends leaveBattle (retreat, or the result screen).
import { BOT_PLAYER_ID, CHARACTER_BY_ID, type Character, type Stage } from "@naruto/shared";
import { Bot, type BotEvent } from "../ai/Bot";
import { FlyingHits } from "../game/FlyingHits";
import { Player } from "../game/Player";
import type { CastSuccess } from "../game/types";
import { CombatSync } from "./combatSync";
import { syncMember, type Member, type Room } from "./Room";

/** How often hits land, the opponent thinks and HP/chakra are pushed. */
export const BATTLE_TICK_MS = 50;

/** The opponent as a Character: a roster character, or a stand-in for dummies. */
export function opponentCharacter(stage: Stage): Character {
  const o = stage.opponent;
  if (o.kind === "character") {
    const c = CHARACTER_BY_ID.get(o.characterId);
    if (c) return o.maxHp ? { ...c, maxHp: o.maxHp } : c;
  }
  const name = o.kind === "dummy" ? o.name : o.characterId;
  const maxHp = o.kind === "dummy" ? o.maxHp : 100;
  return { id: "dummy", name, natures: [], maxHp, hpRegenPerSec: 0, maxChakra: 0, chakraRegenPerSec: 0 };
}

export interface StoryBattleOptions {
  now?: number;
  rng?: () => number;
  tickMs?: number;
}

export class StoryBattle implements Room {
  readonly id: string;
  readonly opponent = new Player(BOT_PLAYER_ID);
  private readonly bot: Bot;
  private readonly hits = new FlyingHits();
  private readonly tickMs: number;
  private human: Member | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private lastOpponentState = "";
  private readonly opponentCombat = new CombatSync(true);
  private finished = false;

  constructor(
    readonly stage: Stage,
    private readonly humanSocketId: string,
    opts: StoryBattleOptions = {},
  ) {
    const now = opts.now ?? Date.now();
    this.id = `battle:${humanSocketId}`;
    this.tickMs = opts.tickMs ?? BATTLE_TICK_MS;
    this.opponent.useCharacter(opponentCharacter(stage), now);
    this.bot = new Bot(this.opponent, stage.ai, now, opts.rng);
  }

  get isFinished(): boolean {
    return this.finished;
  }

  add(member: Member, now = Date.now()): void {
    if (member.socket.id !== this.humanSocketId) return;
    this.human = member;
    member.player.reset(now);
    member.lastSent = "";
    member.socket.emit("battleStarted", { stageId: this.stage.id, opponent: this.opponent.snapshot(now) });
    this.sync(member, true);
  }

  remove(member: Member): void {
    if (member !== this.human) return;
    this.human = null;
    this.hits.clear();
    this.stop();
  }

  sync(member: Member, force = false): void {
    syncMember(member, force);
  }

  /** The human cast: it flies at the opponent. */
  onCast(caster: Member, cast: CastSuccess, now = Date.now()): void {
    if (this.finished) return;
    this.launch(caster, caster.player, this.opponent, cast, now);
    this.pushOpponentState(true, now);
  }

  /** Land the hits that are due, let the opponent act, push state, and end the battle if someone is down. */
  tick(now = Date.now()): void {
    const human = this.human;
    if (this.finished || !human) return;

    this.applyOpponentCheats(human); // before anything that can take the opponent's HP (hits, burn)
    this.landHits(human, now);
    if (this.finished) return;

    const self = this.opponent.snapshot(now);
    // Dev cheat: a passive opponent doesn't think (no signs, no casts), like the training dummy.
    const passive = human.player.cheats.passiveOpponent;
    const events = passive
      ? []
      : this.bot.tick(now, {
          opponentLastElement: human.player.lastElement,
          selfHpRatio: self.maxHp > 0 ? self.hp / self.maxHp : 1,
        });
    for (const event of events) this.handleBotEvent(human, event, now);

    syncMember(human, false, now);
    this.pushOpponentState(false, now);
    this.checkEnd(now);
  }

  start(): void {
    this.stop();
    this.timer = setInterval(() => this.tick(), this.tickMs);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  /** Dev cheat: copy the human's "undying opponent" switch onto the opponent (it can change any time). */
  private applyOpponentCheats(human: Member): void {
    this.opponent.setUndying(human.player.cheats.undyingOpponent);
  }

  private handleBotEvent(human: Member, event: BotEvent, now: number): void {
    if (event.type === "sign") {
      human.socket.emit("opponentSign", { sign: event.sign });
      return;
    }
    const { result } = event;
    if (!result.ok) return; // e.g. a fumbled sequence — nothing happens
    this.launch(human, this.opponent, human.player, result, now);
    this.pushOpponentState(true, now);
  }

  /** Announce a cast to the human and send it on its way; `landHits` applies it. */
  private launch(human: Member, caster: Player, target: Player, cast: CastSuccess, now: number): void {
    human.socket.emit("castResolved", {
      playerId: caster.id,
      jutsuId: cast.jutsu.id,
      fusedFrom: cast.fusedFrom,
      boosted: cast.boosted,
      guardKept: cast.guardKept,
      tooLittleToFuse: cast.tooLittleToFuse,
      serverTs: now,
    });
    this.hits.launch(caster, target, cast, now);
  }

  private landHits(human: Member, now: number): void {
    const landed = this.hits.land(now);
    if (landed.length === 0) return;
    for (const hit of landed) human.socket.emit("hitLanded", hit);
    this.pushOpponentState(true, now);
    syncMember(human, true, now);
    this.checkEnd(now);
  }

  private pushOpponentState(force: boolean, now: number): void {
    const human = this.human;
    if (!human) return;
    const snap = this.opponent.snapshot(now);
    this.opponentCombat.send(human.socket, this.opponent, now);
    const key = JSON.stringify(snap);
    if (!force && key === this.lastOpponentState) return;
    this.lastOpponentState = key;
    human.socket.emit("opponentState", snap);
  }

  private checkEnd(now: number): void {
    const human = this.human;
    if (this.finished || !human) return;
    const humanDown = human.player.snapshot(now).hp <= 0;
    const opponentDown = this.opponent.snapshot(now).hp <= 0;
    if (opponentDown) this.finish(human, true);
    else if (humanDown) this.finish(human, false);
  }

  /**
   * Announce the result and freeze the fight. The human stays here, with the HP they ended on, while their
   * client plays the final hit; leaveBattle then takes them back to the lobby and heals them.
   */
  private finish(human: Member, won: boolean): void {
    this.finished = true;
    this.hits.clear();
    this.stop();
    human.socket.emit("battleEnded", { stageId: this.stage.id, won });
  }
}
