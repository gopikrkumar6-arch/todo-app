import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { env } from "./env";
import * as schema from "./schema";

// `next build` loads this file but must not need, or touch, the real database.
const building = process.env.NEXT_PHASE === "phase-production-build";
const client = building
  ? createClient({ url: ":memory:" })
  : createClient({ url: env.DATABASE_URL, authToken: env.DATABASE_AUTH_TOKEN });

// Use db.batch() for atomic writes. Interactive transactions on a local SQLite
// file can block each other inside a single Node process.
export const db = drizzle(client, { schema });
