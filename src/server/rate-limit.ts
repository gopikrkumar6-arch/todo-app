import { sql } from "drizzle-orm";
import { db } from "./db";
import { rateLimit } from "./schema";

/** Counts a request in a fixed window. Returns false once the limit is passed. */
export async function allowRequest(name: string, max: number, windowMs = 60_000, now = Date.now()) {
  const key = `app:${name}`;
  const expired = sql`${rateLimit.lastRequest} <= ${now - windowMs}`;
  const [row] = await db
    .insert(rateLimit)
    .values({ id: key, key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${expired} then 1 else ${rateLimit.count} + 1 end`,
        lastRequest: sql`case when ${expired} then ${now} else ${rateLimit.lastRequest} end`,
      },
    })
    .returning({ count: rateLimit.count });
  return row!.count <= max;
}
