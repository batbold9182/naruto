import { fileURLToPath } from "node:url";

export interface ServerConfig {
  port: number;
  /** Identifies this instance when several run behind a load balancer. */
  serverId: string;
  /** Optional: enables the Socket.IO Redis adapter for multi-instance broadcast. */
  redisUrl: string | undefined;
  /** How often HP/chakra changes are pushed to clients. */
  syncIntervalMs: number;
}

/** Reads the repo-root .env (if present) and the environment. */
export function loadConfig(): ServerConfig {
  try {
    process.loadEnvFile(fileURLToPath(new URL("../../.env", import.meta.url)));
  } catch {
    // no .env file — use defaults / real environment
  }
  return {
    port: Number(process.env.PORT ?? 3001),
    serverId: process.env.SERVER_ID ?? "game-1",
    redisUrl: process.env.REDIS_URL || undefined,
    syncIntervalMs: Number(process.env.SYNC_INTERVAL_MS ?? 250),
  };
}
