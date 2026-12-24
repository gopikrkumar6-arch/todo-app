"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { toISODate } from "@/lib/dates";
import type { AppState, ProjectInput, Task, TaskCreate, TaskPatch } from "@/lib/types";

const KEY = ["state"];

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection.");
  }
  if (res.status === 401) window.location.assign("/sign-in");
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data;
}

export const useAppState = () => useQuery({ queryKey: KEY, queryFn: () => request<AppState>("state") });

const everyMinute = (notify: () => void) => {
  const timer = setInterval(notify, 60_000);
  return () => clearInterval(timer);
};

/** The user's local date. Updates when the day changes. */
export const useToday = () =>
  useSyncExternalStore(
    everyMinute,
    () => toISODate(new Date()),
    () => "1970-01-01",
  );

let pending = 0;

/** Changes show immediately, then roll back with a message if the server rejects them. */
export function useActions() {
  const client = useQueryClient();
  return useMemo(() => {
    async function change(apply: ((s: AppState) => AppState) | null, send: () => Promise<unknown>) {
      pending++;
      await client.cancelQueries({ queryKey: KEY });
      const before = client.getQueryData<AppState>(KEY);
      if (before && apply) client.setQueryData(KEY, apply(before));
      try {
        await send();
        return true;
      } catch (error) {
        if (before) client.setQueryData(KEY, before);
        toast.error(error instanceof Error ? error.message : "Something went wrong.");
        return false;
      } finally {
        // Wait for the last change so an older reply can't overwrite a newer edit.
        if (--pending === 0) void client.invalidateQueries({ queryKey: KEY });
      }
    }

    const addTask = (input: TaskCreate) => change(null, () => request("tasks", "POST", input));

    const updateTask = (task: Task, patch: Partial<Omit<Task, "id" | "createdAt" | "completedAt">>) => {
      const body: TaskPatch = { ...patch, today: toISODate(new Date()) };
      return change(
        (s) => ({
          ...s,
          tasks: s.tasks.map((t) =>
            t.id === task.id
              ? { ...t, ...patch, ...(patch.status === "done" && t.status !== "done" && { completedAt: Date.now() }) }
              : t,
          ),
        }),
        () => request(`tasks/${task.id}`, "PATCH", body),
      );
    };

    const restoreTask = (task: Task) =>
      change(
        (s) => ({ ...s, tasks: [...s.tasks, task] }),
        () => request(`tasks/${task.id}/restore`, "POST"),
      );

    const deleteTask = async (task: Task) => {
      const ok = await change(
        (s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== task.id) }),
        () => request(`tasks/${task.id}`, "DELETE"),
      );
      if (ok) toast("Task deleted", { duration: 8000, action: { label: "Undo", onClick: () => void restoreTask(task) } });
      return ok;
    };

    const toggleTask = async (task: Task) => {
      const done = task.status !== "done";
      const ok = await updateTask(task, { status: done ? "done" : "todo" });
      if (ok && done && task.recurrence !== "none") toast.success("Done. The next one is scheduled.");
    };

    const saveProject = (input: ProjectInput, id?: string) =>
      change(null, () => (id ? request(`projects/${id}`, "PATCH", input) : request("projects", "POST", input)));

    const deleteProject = (id: string) => change(null, () => request(`projects/${id}`, "DELETE"));

    return { addTask, updateTask, deleteTask, toggleTask, saveProject, deleteProject };
  }, [client]);
}
