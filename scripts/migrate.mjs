// Applies pending database migrations. Safe to run repeatedly.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

try {
  process.loadEnvFile(".env");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const url = process.env.DATABASE_URL || "file:./data/todo.db";
const local = url.startsWith("file:");
if (local) mkdirSync(dirname(url.slice(5)), { recursive: true });

const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
if (local) await client.execute("PRAGMA journal_mode = WAL");
await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
client.close();
console.log("Database is up to date.");
