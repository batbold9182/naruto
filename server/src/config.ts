import { fileURLToPath } from "node:url";

export interface ServerConfig {
  port: number;
  /** Identifies this instance when several run behind a load balancer. */
  serverId: string;
  /** Optional: enables the Socket.IO Redis adapter for multi-instance broadcast. */
  redisUrl: string | undefined;
  /** How often HP/chakra changes are pushed to clients. */
  syncIntervalMs: number;
  /** Dev cheats on (started with --cheats, never in production). See server/src/dev/cheats.ts. */
  devCheats: boolean;
}

/** Cheats need the --cheats flag (npm run dev:server:cheats) and are refused when NODE_ENV is production. */
export function cheatsEnabled(argv: readonly string[], nodeEnv: string | undefined): boolean {
  return argv.includes("--cheats") && nodeEnv !== "production";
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
    devCheats: cheatsEnabled(process.argv, process.env.NODE_ENV),
  };
}
