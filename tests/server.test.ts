import { rmSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, expect, it } from "vitest";

// Runs the real queries and migrations against a temporary database.
const dir = mkdtempSync(join(tmpdir(), "todo-test-"));
process.env.DATABASE_URL = `file:${join(dir, "test.db").replaceAll("\\", "/")}`;

const { db } = await import("@/server/db");
const { user, task, subtask } = await import("@/server/schema");
const api = await import("@/server/tasks");
const { allowRequest } = await import("@/server/rate-limit");

beforeAll(async () => {
  const client = createClient({ url: process.env.DATABASE_URL! });
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  client.close();
  await db.insert(user).values(["ann", "bob"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
});
afterAll(() => {
  db.$client.close();
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // Windows can keep the file locked briefly; the system temp folder is fine.
  }
});

const find = async (userId: string, id: string) => (await api.getState(userId)).tasks.find((t) => t.id === id);

it("creates and edits a task with tags and subtasks", async () => {
  const { id } = await api.createTask("ann", {
    title: "Pack",
    tags: ["trip"],
    subtasks: [{ title: "Socks", done: false }],
  });
  expect(await find("ann", id)).toMatchObject({ title: "Pack", tags: ["trip"], status: "todo", priority: 0 });
  await api.updateTask("ann", id, { tags: ["b", "a"], subtasks: [], notes: "Soon" });
  expect(await find("ann", id)).toMatchObject({ title: "Pack", tags: ["a", "b"], subtasks: [], notes: "Soon" });
});

it("puts new tasks last", async () => {
  const a = await api.createTask("ann", { title: "First" });
  const b = await api.createTask("ann", { title: "Second" });
  expect((await find("ann", b.id))!.position).toBeGreaterThan((await find("ann", a.id))!.position);
});

it("keeps users apart", async () => {
  const { id } = await api.createTask("ann", { title: "Private" });
  const p = await api.createProject("ann", { name: "Secret", color: "#c2410c" });
  expect(await api.getState("bob")).toEqual({ tasks: [], projects: [] });
  await expect(api.updateTask("bob", id, { title: "Hacked" })).rejects.toMatchObject({ status: 404 });
  await expect(api.deleteTask("bob", id)).rejects.toMatchObject({ status: 404 });
  await expect(api.deleteProject("bob", p.id)).rejects.toMatchObject({ status: 404 });
  await expect(api.createTask("bob", { title: "x", projectId: p.id })).rejects.toMatchObject({ status: 400 });
  expect((await find("ann", id))!.title).toBe("Private");
});

it("creates exactly one repeat, even when completed twice at once", async () => {
  const { id } = await api.createTask("ann", {
    title: "Water plants",
    dueDate: "2026-12-24",
    recurrence: "weekly",
    tags: ["home"],
    subtasks: [{ title: "Fern", done: true }],
  });
  const complete = () => api.updateTask("ann", id, { status: "done", today: "2026-12-24" });
  await Promise.all([complete(), complete()]);
  await api.updateTask("ann", id, { status: "todo" });
  await complete();
  const copies = (await api.getState("ann")).tasks.filter((t) => t.title === "Water plants" && t.id !== id);
  expect(copies).toHaveLength(1);
  expect(copies[0]).toMatchObject({
    status: "todo",
    dueDate: "2026-12-31",
    recurrence: "weekly",
    tags: ["home"],
    subtasks: [{ title: "Fern", done: false }],
  });
  expect(await find("ann", id)).toMatchObject({ status: "done", recurrence: "none" });
});

it("requires a due date for repeating tasks", async () => {
  await expect(api.createTask("ann", { title: "x", recurrence: "daily" })).rejects.toMatchObject({ status: 400 });
});

it("deletes, restores, and erases old trash with its subtasks", async () => {
  const { id } = await api.createTask("ann", { title: "Bin", subtasks: [{ title: "s", done: false }] });
  await api.deleteTask("ann", id);
  expect(await find("ann", id)).toBeUndefined();
  await api.restoreTask("ann", id);
  expect(await find("ann", id)).toMatchObject({ subtasks: [{ title: "s", done: false }] });

  await db.update(task).set({ deletedAt: new Date(Date.now() - 31 * 86_400_000) }).where(eq(task.id, id));
  const other = await api.createTask("ann", { title: "Other" });
  await api.deleteTask("ann", other.id);
  await expect(api.restoreTask("ann", id)).rejects.toMatchObject({ status: 404 });
  expect(await db.select().from(subtask).where(eq(subtask.taskId, id))).toEqual([]);
});

it("keeps tasks when their project is deleted", async () => {
  const p = await api.createProject("ann", { name: "Trip", color: "#15803d" });
  const { id } = await api.createTask("ann", { title: "Book", projectId: p.id });
  await api.deleteProject("ann", p.id);
  expect(await find("ann", id)).toMatchObject({ projectId: null });
});

it("limits requests and resets after the window", async () => {
  const hit = (now: number) => allowRequest("limit-test", 2, 1000, now);
  expect([await hit(0), await hit(1), await hit(2), await hit(1000)]).toEqual([true, true, false, true]);
});
