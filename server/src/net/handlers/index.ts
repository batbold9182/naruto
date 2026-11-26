// One file per client → server event. To add an event: define it in
// shared/src/protocol/events.ts, write a register function here, and add it to the list.
import { registerCastRequest } from "./castRequest";
import { registerSelectCharacter } from "./selectCharacter";
import { registerSignLocked } from "./signLocked";
import type { HandlerContext } from "./types";

const handlers = [registerSelectCharacter, registerSignLocked, registerCastRequest];

export function registerHandlers(ctx: HandlerContext): void {
  for (const register of handlers) register(ctx);
}

export type { HandlerContext } from "./types";
