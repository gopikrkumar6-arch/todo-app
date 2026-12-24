"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { PRIORITIES, RECURRENCES, STATUS_LABELS, STATUSES, type Project, type Task } from "@/lib/types";
import { Modal } from "./modal";
import { useActions } from "./use-app";

const REPEAT_LABELS = { none: "Never", daily: "Every day", weekly: "Every week", monthly: "Every month" };

export function TaskEditor({ task, projects, onClose }: { task: Task; projects: Project[]; onClose: () => void }) {
  const { updateTask, deleteTask } = useActions();
  const [form, setForm] = useState({ ...task, tags: task.tags.join(", ") });
  const [subtasks, setSubtasks] = useState(() => task.subtasks.map((s) => ({ ...s, key: crypto.randomUUID() })));
  const [step, setStep] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  function addStep() {
    if (!step.trim()) return;
    setSubtasks((all) => [...all, { title: step.trim(), done: false, key: crypto.randomUUID() }]);
    setStep("");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const unsaved = step.trim() ? [{ title: step.trim(), done: false }] : [];
    const ok = await updateTask(task, {
      title: form.title,
      notes: form.notes,
      status: form.status,
      priority: form.priority,
      dueDate: form.dueDate,
      recurrence: form.dueDate ? form.recurrence : "none",
      projectId: form.projectId,
      tags: form.tags
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      subtasks: [...subtasks, ...unsaved].filter((s) => s.title.trim()).map(({ title, done }) => ({ title, done })),
    });
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <Modal title="Edit task" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <label className="block">
          <span className="label">Title</span>
          <input className="field" value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} required />
        </label>
        <label className="block">
          <span className="label">Notes</span>
          <textarea className="field py-2" rows={3} maxLength={5000} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="label">Status</span>
            <select className="field" value={form.status} onChange={(e) => set({ status: e.target.value as Task["status"] })}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Priority</span>
            <select className="field" value={form.priority} onChange={(e) => set({ priority: Number(e.target.value) })}>
              {PRIORITIES.map((p, i) => (
                <option key={p} value={i}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Due date</span>
            <input type="date" className="field" value={form.dueDate ?? ""} onChange={(e) => set({ dueDate: e.target.value || null })} />
          </label>
          <label>
            <span className="label">Repeat{form.dueDate ? "" : " (needs a due date)"}</span>
            <select
              className="field disabled:opacity-60"
              disabled={!form.dueDate}
              value={form.dueDate ? form.recurrence : "none"}
              onChange={(e) => set({ recurrence: e.target.value as Task["recurrence"] })}
            >
              {RECURRENCES.map((r) => (
                <option key={r} value={r}>
                  {REPEAT_LABELS[r]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Project</span>
            <select className="field" value={form.projectId ?? ""} onChange={(e) => set({ projectId: e.target.value || null })}>
              <option value="">No project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Tags</span>
            <input className="field" placeholder="home, errands" value={form.tags} onChange={(e) => set({ tags: e.target.value })} />
          </label>
        </div>
        <fieldset>
          <legend className="label">Subtasks</legend>
          <ul className="space-y-2">
            {subtasks.map((s) => {
              const edit = (patch: Partial<typeof s>) =>
                setSubtasks((all) => all.map((x) => (x.key === s.key ? { ...x, ...patch } : x)));
              return (
                <li key={s.key} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-accent"
                    aria-label={`${s.title} done`}
                    checked={s.done}
                    onChange={(e) => edit({ done: e.target.checked })}
                  />
                  <input className="field" aria-label="Subtask title" maxLength={200} value={s.title} onChange={(e) => edit({ title: e.target.value })} />
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Remove ${s.title}`}
                    onClick={() => setSubtasks((all) => all.filter((x) => x.key !== s.key))}
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex gap-2">
            <input
              className="field"
              aria-label="New subtask"
              placeholder="Add a subtask"
              maxLength={200}
              value={step}
              onChange={(e) => setStep(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                e.preventDefault();
                addStep();
              }}
            />
            <button type="button" className="icon-btn" aria-label="Add subtask" onClick={addStep}>
              <Plus size={18} />
            </button>
          </div>
        </fieldset>
        <div className="flex justify-between gap-2 pt-2">
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              onClose();
              void deleteTask(task);
            }}
          >
            Delete
          </button>
          <button className="btn btn-primary" disabled={busy}>
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}
