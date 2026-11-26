import { bigint, index, integer, pgEnum, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const matchResult = pgEnum("match_result", ["win", "loss", "draw"]);

export const players = pgTable(
  "players",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    name: text("name").notNull().unique(),
    rating: integer("rating").notNull().default(1000),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("players_rating_idx").on(t.rating)],
);

export const playerUnlocks = pgTable(
  "player_unlocks",
  {
    playerId: bigint("player_id", { mode: "number" })
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    /** Matches a jutsu id in @naruto/shared. */
    jutsuId: text("jutsu_id").notNull(),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.jutsuId] })],
);

export const matches = pgTable("matches", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Which game-server instance hosted the match. */
  serverId: text("server_id").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  winnerId: bigint("winner_id", { mode: "number" }).references(() => players.id),
});

export const matchPlayers = pgTable(
  "match_players",
  {
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    playerId: bigint("player_id", { mode: "number" })
      .notNull()
      .references(() => players.id),
    /** Matches a character id in @naruto/shared. */
    characterId: text("character_id").notNull(),
    result: matchResult("result").notNull(),
    jutsusCast: integer("jutsus_cast").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.matchId, t.playerId] }), index("match_players_player_idx").on(t.playerId)],
);
