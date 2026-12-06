import { bigint, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

// Aggregated pairing counters (e.g. "pair_success", "pair_failed"). No personal data.
export const statCounters = pgTable("stat_counters", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: bigint("value", { mode: "number" }).notNull().default(0),
});

// Unique website visitors, stored only as a SHA-256 hash of a random browser id.
export const visitors = pgTable("visitors", {
  idHash: varchar("id_hash", { length: 64 }).primaryKey(),
  firstSeen: timestamp("first_seen").defaultNow().notNull(),
});
