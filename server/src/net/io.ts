import type { Server as HttpServer } from "node:http";
import { createAdapter } from "@socket.io/redis-adapter";
import { createClient } from "redis";
import { Server } from "socket.io";
import type { GameServer } from "./types";

/** Socket.IO server, with the Redis adapter when `redisUrl` is set and reachable. */
export async function createIo(
  httpServer: HttpServer,
  opts: { serverId: string; redisUrl: string | undefined },
): Promise<GameServer> {
  const io: GameServer = new Server(httpServer, { cors: { origin: true } });

  if (opts.redisUrl) {
    try {
      const pub = createClient({ url: opts.redisUrl });
      const sub = pub.duplicate();
      await Promise.all([pub.connect(), sub.connect()]);
      io.adapter(createAdapter(pub, sub));
      console.log(`[${opts.serverId}] redis adapter connected`);
    } catch (err) {
      const reason = (err as Error)?.message || (err as { code?: string })?.code || String(err);
      console.warn(`[${opts.serverId}] redis unavailable (${reason}), running single-instance`);
    }
  }
  return io;
}
