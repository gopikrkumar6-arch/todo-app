import { createHash, randomUUID } from "node:crypto";
import { and, asc, eq, isNotNull, isNull, lt, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { z } from "zod";
import { nextDueDate, toISODate } from "@/lib/dates";
import type { AppState, projectInput, Task, taskCreate, taskPatch } from "@/lib/types";
import { db } from "./db";
import { project, subtask, task, taskTag } from "./schema";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Op = BatchItem<"sqlite">;
const TRASH_MS = 30 * 86_400_000;

const nextPosition = (userId: string) =>
  sql<number>`(select coalesce(max(position), 0) + 1024 from task where user_id = ${userId})`;

const tagOps = (taskId: string, tags: string[]): Op[] =>
  tags.length
    ? [
        db
          .insert(taskTag)
          .values(tags.map((name) => ({ taskId, name })))
          .onConflictDoNothing(),
      ]
    : [];

const subtaskOps = (taskId: string, items: Task["subtasks"]): Op[] =>
  items.length
    ? [
        db
          .insert(subtask)
          .values(items.map((s, position) => ({ ...s, taskId, position })))
          .onConflictDoNothing(),
      ]
    : [];

export async function getState(userId: string): Promise<AppState> {
  const mine = and(eq(task.userId, userId), isNull(task.deletedAt));
  const [tasks, tags, subtasks, projects] = await db.batch([
    db.select().from(task).where(mine),
    db
      .select({ taskId: taskTag.taskId, name: taskTag.name })
      .from(taskTag)
      .innerJoin(task, eq(task.id, taskTag.taskId))
      .where(mine)
      .orderBy(asc(taskTag.name)),
    db
      .select({ taskId: subtask.taskId, title: subtask.title, done: subtask.done })
      .from(subtask)
      .innerJoin(task, eq(task.id, subtask.taskId))
      .where(mine)
      .orderBy(asc(subtask.position)),
    db
      .select({ id: project.id, name: project.name, color: project.color })
      .from(project)
      .where(eq(project.userId, userId))
      .orderBy(asc(project.createdAt)),
  ]);

  const byId = new Map<string, Task>();
  for (const t of tasks) {
    byId.set(t.id, {
      id: t.id,
      title: t.title,
      notes: t.notes,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate,
      recurrence: t.recurrence,
      projectId: t.projectId,
      position: t.position,
      tags: [],
      subtasks: [],
      completedAt: t.completedAt?.getTime() ?? null,
      createdAt: t.createdAt.getTime(),
    });
  }
  for (const t of tags) byId.get(t.taskId)?.tags.push(t.name);
  for (const s of subtasks) byId.get(s.taskId)?.subtasks.push({ title: s.title, done: s.done });
  return { tasks: [...byId.values()], projects };
}

async function checkProject(userId: string, projectId: string | null | undefined) {
  if (!projectId) return;
  const found = await db
    .select({ id: project.id })
    .from(project)
    .where(and(eq(project.id, projectId), eq(project.userId, userId)));
  if (!found.length) throw new ApiError(400, "That project no longer exists.");
}

function checkRecurrence(recurrence: string, dueDate: string | null | undefined) {
  if (recurrence !== "none" && !dueDate) throw new ApiError(400, "Repeating tasks need a due date.");
}

export async function createTask(userId: string, input: z.output<typeof taskCreate>) {
  const { tags = [], subtasks = [], ...fields } = input;
  checkRecurrence(fields.recurrence ?? "none", fields.dueDate);
  await checkProject(userId, fields.projectId);
  const id = randomUUID();
  await db.batch([
    db.insert(task).values({ ...fields, id, userId, position: nextPosition(userId) }),
    ...tagOps(id, tags),
    ...subtaskOps(id, subtasks),
  ]);
  return { id };
}

export async function updateTask(userId: string, id: string, patch: z.output<typeof taskPatch>) {
  const { tags, subtasks, today = toISODate(new Date()), ...fields } = patch;
  const mine = and(eq(task.id, id), eq(task.userId, userId), isNull(task.deletedAt));
  const [current] = await db.select().from(task).where(mine);
  if (!current) throw new ApiError(404, "Task not found.");

  const merged = { ...current, ...fields };
  checkRecurrence(merged.recurrence, merged.dueDate);
  await checkProject(userId, fields.projectId);

  const completing = merged.status === "done" && current.status !== "done";
  const reopening = merged.status !== "done" && current.status === "done";
  const ops: [Op, ...Op[]] = [
    db
      .update(task)
      .set({
        ...fields,
        updatedAt: new Date(),
        ...(completing && { completedAt: new Date() }),
        ...(reopening && { completedAt: null }),
      })
      .where(mine),
  ];
  if (tags) ops.push(db.delete(taskTag).where(eq(taskTag.taskId, id)), ...tagOps(id, tags));
  if (subtasks) ops.push(db.delete(subtask).where(eq(subtask.taskId, id)), ...subtaskOps(id, subtasks));

  if (completing && merged.recurrence !== "none" && merged.dueDate) {
    const dueDate = nextDueDate(merged.dueDate, merged.recurrence, today);
    // A predictable id means a double click or retry cannot create the repeat twice.
    const nextId = createHash("sha256").update(`${id}:${dueDate}`).digest("hex").slice(0, 32);
    const [oldTags, oldSubtasks] = await db.batch([
      db.select({ name: taskTag.name }).from(taskTag).where(eq(taskTag.taskId, id)),
      db.select({ title: subtask.title }).from(subtask).where(eq(subtask.taskId, id)).orderBy(asc(subtask.position)),
    ]);
    ops.push(
      // The repeat moves to the new task, so reopening this one doesn't schedule another.
      db.update(task).set({ recurrence: "none" }).where(mine),
      db
        .insert(task)
        .values({
          id: nextId,
          userId,
          title: merged.title,
          notes: merged.notes,
          priority: merged.priority,
          projectId: merged.projectId,
          recurrence: merged.recurrence,
          dueDate,
          position: merged.position,
        })
        .onConflictDoNothing(),
      ...tagOps(nextId, tags ?? oldTags.map((t) => t.name)),
      ...subtaskOps(
        nextId,
        (subtasks ?? oldSubtasks).map((s) => ({ title: s.title, done: false })),
      ),
    );
  }
  await db.batch(ops);
  return { id };
}

/** Moves a task to the trash so it can be restored. Trash older than 30 days is erased. */
export async function deleteTask(userId: string, id: string) {
  const now = new Date();
  const [deleted] = await db.batch([
    db
      .update(task)
      .set({ deletedAt: now })
      .where(and(eq(task.id, id), eq(task.userId, userId), isNull(task.deletedAt)))
      .returning({ id: task.id }),
    db.delete(task).where(and(eq(task.userId, userId), lt(task.deletedAt, new Date(now.getTime() - TRASH_MS)))),
  ]);
  if (!deleted.length) throw new ApiError(404, "Task not found.");
}

export async function restoreTask(userId: string, id: string) {
  const restored = await db
    .update(task)
    .set({ deletedAt: null })
    .where(and(eq(task.id, id), eq(task.userId, userId), isNotNull(task.deletedAt)))
    .returning({ id: task.id });
  if (!restored.length) throw new ApiError(404, "Task not found.");
}

export async function createProject(userId: string, input: z.output<typeof projectInput>) {
  const id = randomUUID();
  await db.insert(project).values({ ...input, id, userId });
  return { id };
}

const ownProject = (userId: string, id: string) => and(eq(project.id, id), eq(project.userId, userId));

export async function updateProject(userId: string, id: string, input: z.output<typeof projectInput>) {
  const rows = await db.update(project).set(input).where(ownProject(userId, id)).returning({ id: project.id });
  if (!rows.length) throw new ApiError(404, "Project not found.");
}

/** Deletes a project. Its tasks are kept without a project. */
export async function deleteProject(userId: string, id: string) {
  const rows = await db.delete(project).where(ownProject(userId, id)).returning({ id: project.id });
  if (!rows.length) throw new ApiError(404, "Project not found.");
}
