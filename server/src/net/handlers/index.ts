// One file per client → server event. To add an event: define it in
// shared/src/protocol/events.ts, write a register function here (listen with safeOn), and add it to the list.
import { registerCastRequest } from "./castRequest";
import { registerEnterDojo } from "./enterDojo";
import { registerLeaveBattle } from "./leaveBattle";
import { registerLeaveDojo } from "./leaveDojo";
import { registerSelectCharacter } from "./selectCharacter";
import { registerSignLocked } from "./signLocked";
import { registerStartBattle } from "./startBattle";
import type { HandlerContext } from "./types";

const handlers = [
  registerSelectCharacter,
  registerSignLocked,
  registerCastRequest,
  registerStartBattle,
  registerLeaveBattle,
  registerEnterDojo,
  registerLeaveDojo,
];

export function registerHandlers(ctx: HandlerContext): void {
  for (const register of handlers) register(ctx);
}

export type { HandlerContext, SharedRooms } from "./types";
