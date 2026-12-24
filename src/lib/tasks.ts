import type { Task } from "./types";

export const VIEWS = ["today", "upcoming", "all", "board", "completed"] as const;
export type View = (typeof VIEWS)[number] | "project";
export type Sort = "manual" | "due" | "priority" | "title";
export type Filters = { q: string; priority: number | null; tag: string; sort: Sort };

const byPosition = (a: Task, b: Task) => a.position - b.position || a.createdAt - b.createdAt;
const byDue = (a: Task, b: Task) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");

function inView(t: Task, view: View, today: string, projectId?: string) {
  if (view === "board") return true;
  if (view === "completed") return t.status === "done";
  if (t.status === "done") return false;
  if (view === "today") return t.dueDate !== null && t.dueDate <= today;
  if (view === "upcoming") return t.dueDate !== null && t.dueDate > today;
  if (view === "project") return t.projectId === projectId;
  return true;
}

function matches(t: Task, q: string) {
  return [t.title, t.notes, ...t.tags, ...t.subtasks.map((s) => s.title)].some((s) => s.toLowerCase().includes(q));
}

export function selectTasks(tasks: Task[], view: View, filters: Filters, today: string, projectId?: string) {
  const q = filters.q.trim().toLowerCase();
  return tasks
    .filter(
      (t) =>
        inView(t, view, today, projectId) &&
        (filters.priority === null || t.priority === filters.priority) &&
        (!filters.tag || t.tags.includes(filters.tag)) &&
        (!q || matches(t, q)),
    )
    .sort((a, b) => {
      if (view === "completed") return (b.completedAt ?? 0) - (a.completedAt ?? 0);
      if (filters.sort === "due") return byDue(a, b) || byPosition(a, b);
      if (filters.sort === "priority") return b.priority - a.priority || byPosition(a, b);
      if (filters.sort === "title") return a.title.localeCompare(b.title);
      return byPosition(a, b);
    });
}

/** Position that places `id` at `index` of `list`, between its new neighbours. */
export function positionAt(list: Task[], id: string, index: number) {
  const rest = list.filter((t) => t.id !== id);
  const prev = rest[index - 1]?.position;
  const next = rest[index]?.position;
  if (prev !== undefined && next !== undefined) return (prev + next) / 2;
  if (prev !== undefined) return prev + 1024;
  if (next !== undefined) return next - 1024;
  return 1024;
}
