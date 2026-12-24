// Hōsenka: five small shots fanned out and staggered. Resolves when the first one lands, so the hit lands with it.
import { volleyShots, VOLLEY_COUNT } from "../geometry";
import { WINDUP_MS, type Motion } from "./kit";

export const volley: Motion = {
  contactMs: (vfx) => WINDUP_MS + vfx.travelMs, // the first shot
  async run(kit, vfx, caster, target) {
    await kit.windUp(caster);
    const from = caster.handPoint();
    const flights = volleyShots(VOLLEY_COUNT, target.center()).map(async (shot) => {
      await kit.wait(shot.delayMs);
      await kit.flyTo(vfx, caster.facing, from, shot.to, 0.6);
    });
    await flights[0];
  },
};
