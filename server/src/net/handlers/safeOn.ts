import type { ClientToServerEvents } from "@naruto/shared";
import type { GameSocket } from "../types";

/** What a client really sent: any field may be missing or have the wrong type, so handlers must check each one. */
type Untrusted<T> = { [K in keyof T]?: unknown };

type PayloadOf<E extends keyof ClientToServerEvents> = Untrusted<NonNullable<Parameters<ClientToServerEvents[E]>[0]>>;

/**
 * Listen for a client event without letting a bad message crash the server (an error thrown in a socket
 * handler would stop the whole process, for every player). A payload that isn't an object arrives as `{}`,
 * and anything the handler throws is logged. Use this instead of `socket.on` for every client event.
 */
export function safeOn<E extends keyof ClientToServerEvents>(
  socket: GameSocket,
  event: E,
  handler: (payload: PayloadOf<E>) => void,
): void {
  const listener = (payload?: unknown): void => {
    try {
      handler((typeof payload === "object" && payload !== null ? payload : {}) as PayloadOf<E>);
    } catch (err) {
      console.error(`Handler for "${event}" failed (socket ${socket.id}):`, err);
    }
  };
  // The listener accepts anything, so it fits every event; TypeScript can't work that out for a generic E.
  (socket.on as (event: string, listener: (payload?: unknown) => void) => unknown).call(socket, event, listener);
}
