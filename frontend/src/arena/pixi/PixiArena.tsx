// Mounts the PixiJS ArenaScene and feeds it from the store. React renders this once per battle;
// everything per-frame happens inside the scene.
import { opponentMaxHp, opponentName, type Stage } from "@naruto/shared";
import { useEffect, useRef } from "react";
import { isSequenceExpired } from "../../game/sequence";
import { activeCharacter } from "../../game/activeCharacter";
import { gameStore, useGame } from "../../store/gameStore";
import { ArenaScene, SCENE_HEIGHT, SCENE_WIDTH } from "./ArenaScene";

export function PixiArena({ stage }: { stage: Stage }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerCharacterId = useGame((s) => activeCharacter(s)?.id ?? null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let scene: ArenaScene | null = null;
    let unsubscribe: (() => void) | null = null;
    let disposed = false;
    const played = new Set<number>();

    const sync = () => {
      if (!scene) return;
      const state = gameStore.getState();
      const fresh = state.effects.filter((e) => !played.has(e.id));
      for (const effect of fresh) {
        played.add(effect.id);
        scene.playEffect(effect);
      }
      for (const effect of fresh) state.removeEffect(effect.id);
    };

    const fallbackHp = opponentMaxHp(stage);
    const opponentHp = () => gameStore.getState().opponent?.hp ?? fallbackHp;
    const opponentMax = () => gameStore.getState().opponent?.maxHp ?? fallbackHp;
    let lastOpponentHp = opponentHp();
    let lastOpponentMax = opponentMax();

    void ArenaScene.create(host, {
      playerCharacterId,
      opponentArtId: stage.opponent.kind === "dummy" ? "dummy" : stage.opponent.characterId,
      opponentName: opponentName(stage),
      opponentIsDummy: stage.opponent.kind === "dummy",
      background: stage.background,
      // "Start!": switches battlePhase → "fighting", which starts the server battle (battleLifecycle).
      onStart: () => {
        if (!disposed) gameStore.getState().startFighting();
      },
    }).then((created) => {
      if (disposed) {
        created.destroy(); // unmounted while the renderer was starting (e.g. StrictMode)
        return;
      }
      scene = created;
      scene.setOpponentHp(lastOpponentHp, lastOpponentMax);
      sync();
      let lastPlayerHp = gameStore.getState().snapshot?.hp;
      // Flames follow the server's `burning` flag on each side.
      let lastBurning = { me: false, opponent: false };
      const syncBurning = () => {
        const state = gameStore.getState();
        const now = { me: state.snapshot?.burning ?? false, opponent: state.opponent?.burning ?? false };
        if (now.me !== lastBurning.me) scene?.setBurning("me", now.me);
        if (now.opponent !== lastBurning.opponent) scene?.setBurning("opponent", now.opponent);
        lastBurning = now;
      };
      syncBurning();
      // Same for the guards that are up. Compared as text: every snapshot brings a new array.
      const lastGuards = { me: "", opponent: "" };
      const syncGuards = () => {
        const state = gameStore.getState();
        for (const side of ["me", "opponent"] as const) {
          const guards = (side === "me" ? state.snapshot : state.opponent)?.guards ?? [];
          const key = guards.join();
          if (key === lastGuards[side]) continue;
          lastGuards[side] = key;
          scene?.setGuards(side, guards);
        }
      };
      let {
        sequence: lastSequence,
        castSigns: lastCastSigns,
        opponentSequence: lastOpponentSigns,
      } = gameStore.getState();
      unsubscribe = gameStore.subscribe((state) => {
        // Sign bubbles: the player's final sign only shows up in castSigns (the sequence is cleared on a match).
        if (state.castSigns !== lastCastSigns) {
          lastCastSigns = state.castSigns;
          lastSequence = state.sequence;
          scene?.releaseSigns("me", state.castSigns);
        } else if (state.sequence !== lastSequence) {
          lastSequence = state.sequence;
          scene?.setSigns("me", state.sequence, "fade");
        }
        if (state.opponentSequence !== lastOpponentSigns) {
          lastOpponentSigns = state.opponentSequence;
          // Cleared by their cast → release; cleared by the timeout → fade.
          const timedOut = isSequenceExpired(state.opponentLastSignAt, performance.now());
          scene?.setSigns("opponent", state.opponentSequence, timedOut ? "fade" : "release");
        }
        const hp = opponentHp();
        const max = opponentMax();
        if (hp !== lastOpponentHp || max !== lastOpponentMax) {
          lastOpponentHp = hp;
          lastOpponentMax = max;
          scene?.setOpponentHp(hp, max);
        }
        if (state.snapshot && state.snapshot.hp !== lastPlayerHp) {
          lastPlayerHp = state.snapshot.hp;
          scene?.setPlayerHp(state.snapshot.hp, state.snapshot.maxHp);
        }
        syncBurning();
        syncGuards();
        if (state.effects.some((e) => !played.has(e.id))) sync();
      });
    });

    return () => {
      disposed = true;
      unsubscribe?.();
      scene?.destroy();
    };
  }, [stage, playerCharacterId]);

  return (
    <div
      ref={hostRef}
      className="pixi-arena"
      role="img"
      aria-label={`Battle arena: you vs ${opponentName(stage)}`}
      style={{ aspectRatio: `${SCENE_WIDTH} / ${SCENE_HEIGHT}` }}
    />
  );
}
