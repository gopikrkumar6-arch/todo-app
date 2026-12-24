"use client";

import { Pencil, Plus, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { addDays, formatDue } from "@/lib/dates";
import { selectTasks, type Filters, type Sort, type View } from "@/lib/tasks";
import { PRIORITIES, type Project, type Task } from "@/lib/types";
import { ProjectDialog } from "./project-dialog";
import { TaskEditor } from "./task-editor";
import { Board, TaskList } from "./task-lists";
import { useActions, useAppState, useToday } from "./use-app";

const TITLES: Record<View, string> = {
  today: "Today",
  upcoming: "Upcoming",
  all: "All tasks",
  board: "Board",
  completed: "Completed",
  project: "Project",
};
const EMPTY: Record<View, string> = {
  today: "Nothing due today. Add a task above, or check Upcoming.",
  upcoming: "Nothing planned after today.",
  all: "No open tasks. Add your first one above.",
  board: "",
  completed: "Tasks you complete will appear here.",
  project: "No open tasks in this project.",
};

function QuickAdd({ view, projectId, projects }: { view: View; projectId?: string; projects: Project[] }) {
  const { addTask } = useActions();
  const today = useToday();
  const defaultDue = view === "today" ? today : view === "upcoming" ? addDays(today, 1) : "";
  const [title, setTitle] = useState("");
  const [due, setDue] = useState<string | null>(null); // null until the user picks a date
  const [priority, setPriority] = useState(0);
  const [project, setProject] = useState(projectId ?? "");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    const ok = await addTask({ title, priority, dueDate: (due ?? defaultDue) || null, projectId: project || null });
    setBusy(false);
    if (!ok) return;
    setTitle("");
    setDue(null);
    setPriority(0);
  }

  return (
    <form onSubmit={submit} className="mb-6 rounded-xl border border-line bg-panel p-2">
      <div className="flex gap-2">
        <input
          id="quick-add"
          className="field border-transparent"
          aria-label="New task"
          placeholder="Add a task"
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button className="btn btn-primary" disabled={busy}>
          <Plus size={16} /> Add
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <input type="date" aria-label="Due date" className="field w-auto" value={due ?? defaultDue} onChange={(e) => setDue(e.target.value)} />
        <select aria-label="Priority" className="field w-auto" value={priority} onChange={(e) => setPriority(Number(e.target.value))}>
          {PRIORITIES.map((p, i) => (
            <option key={p} value={i}>
              {i ? `${p} priority` : "No priority"}
            </option>
          ))}
        </select>
        <select aria-label="Project" className="field w-auto max-w-44" value={project} onChange={(e) => setProject(e.target.value)}>
          <option value="">No project</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
    </form>
  );
}

function groupByDate(tasks: Task[]) {
  const groups = new Map<string, Task[]>();
  for (const t of tasks) groups.set(t.dueDate!, [...(groups.get(t.dueDate!) ?? []), t]);
  return [...groups];
}

export function TaskView({ view, projectId }: { view: View; projectId?: string }) {
  const { data, error, refetch } = useAppState();
  const today = useToday();
  const [filters, setFilters] = useState<Filters>({
    q: "",
    priority: null,
    tag: "",
    sort: view === "upcoming" ? "due" : "manual",
  });
  const [openTask, setOpenTask] = useState<Task | null>(null);
  const [editingProject, setEditingProject] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      const target = e.key === "/" ? searchRef.current : e.key === "n" ? document.getElementById("quick-add") : null;
      if (!target) return;
      e.preventDefault();
      target.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!data) {
    if (!error) {
      return (
        <p role="status" className="text-muted">
          Loading your tasks…
        </p>
      );
    }
    return (
      <div role="alert">
        <p className="mb-3">{error.message}</p>
        <button className="btn" onClick={() => void refetch()}>
          Try again
        </button>
      </div>
    );
  }

  const project = data.projects.find((p) => p.id === projectId);
  if (view === "project" && !project) return <p>This project doesn’t exist or was deleted.</p>;

  const tasks = selectTasks(data.tasks, view, filters, today, projectId);
  const tags = [...new Set(data.tasks.flatMap((t) => t.tags))].sort();
  const filtering = Boolean(filters.q.trim() || filters.priority !== null || filters.tag);
  const list = {
    projects: view === "project" ? [] : data.projects,
    onOpen: setOpenTask,
    draggable: filters.sort === "manual" && view !== "completed",
  };

  return (
    <div className={view === "board" ? "max-w-6xl" : "max-w-3xl"}>
      <div className="mb-5 flex items-center gap-2">
        <h1 className="min-w-0 text-2xl font-semibold break-words">{project?.name ?? TITLES[view]}</h1>
        {project && (
          <button className="icon-btn" aria-label="Edit project" onClick={() => setEditingProject(true)}>
            <Pencil size={16} />
          </button>
        )}
      </div>

      {view !== "completed" && <QuickAdd view={view} projectId={projectId} projects={data.projects} />}

      <div role="search" className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-48 flex-1">
          <Search size={16} className="pointer-events-none absolute top-3 left-3 text-muted" />
          <input
            ref={searchRef}
            type="search"
            className="field pl-9"
            aria-label="Search tasks"
            placeholder="Search"
            value={filters.q}
            onChange={(e) => set({ q: e.target.value })}
          />
        </div>
        <select
          aria-label="Filter by priority"
          className="field w-auto"
          value={filters.priority ?? ""}
          onChange={(e) => set({ priority: e.target.value === "" ? null : Number(e.target.value) })}
        >
          <option value="">Any priority</option>
          {PRIORITIES.map((p, i) => (
            <option key={p} value={i}>
              {p}
            </option>
          ))}
        </select>
        {tags.length > 0 && (
          <select aria-label="Filter by tag" className="field w-auto max-w-40" value={filters.tag} onChange={(e) => set({ tag: e.target.value })}>
            <option value="">Any tag</option>
            {tags.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        )}
        {view !== "completed" && (
          <select aria-label="Sort by" className="field w-auto" value={filters.sort} onChange={(e) => set({ sort: e.target.value as Sort })}>
            <option value="manual">My order</option>
            <option value="due">Due date</option>
            <option value="priority">Priority</option>
            <option value="title">Title</option>
          </select>
        )}
      </div>

      {view === "board" ? (
        <Board {...list} tasks={tasks} />
      ) : tasks.length === 0 ? (
        <p className="py-10 text-center text-muted">{filtering ? "No tasks match your search or filters." : EMPTY[view]}</p>
      ) : view === "upcoming" && filters.sort === "due" ? (
        <div className="space-y-6">
          {groupByDate(tasks).map(([date, group]) => (
            <section key={date}>
              <h2 className="mb-2 text-sm font-semibold">{formatDue(date, today)}</h2>
              <TaskList {...list} tasks={group} />
            </section>
          ))}
        </div>
      ) : (
        <TaskList {...list} tasks={tasks} />
      )}

      {openTask && <TaskEditor key={openTask.id} task={openTask} projects={data.projects} onClose={() => setOpenTask(null)} />}
      {editingProject && project && <ProjectDialog project={project} onClose={() => setEditingProject(false)} />}
    </div>
  );
}
