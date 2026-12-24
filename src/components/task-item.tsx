"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarDays, Check, Flag, GripVertical, ListChecks, Repeat, Trash2 } from "lucide-react";
import { formatDue } from "@/lib/dates";
import { PRIORITIES, type Project, type Task } from "@/lib/types";
import { useActions, useToday } from "./use-app";

type Props = { task: Task; project?: Project; onOpen: (task: Task) => void; draggable: boolean };

const PRIORITY_COLOR = ["", "text-muted", "text-warn", "text-danger"];

export function TaskItem({ task, project, onOpen, draggable }: Props) {
  const { toggleTask, deleteTask } = useActions();
  const today = useToday();
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !draggable,
  });
  const done = task.status === "done";
  const late = !done && task.dueDate !== null && task.dueDate < today;
  const finished = task.subtasks.filter((s) => s.done).length;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex items-start gap-1 rounded-lg border border-line bg-panel p-1.5 ${isDragging ? "relative z-10 shadow-lg" : ""}`}
    >
      {draggable && (
        <button
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Move ${task.title}`}
          className="flex h-9 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted hover:text-ink"
        >
          <GripVertical size={16} />
        </button>
      )}
      <button
        role="checkbox"
        aria-checked={done}
        aria-label={`Complete ${task.title}`}
        onClick={() => void toggleTask(task)}
        className="group flex size-9 shrink-0 items-center justify-center rounded-lg"
      >
        <span
          className={`flex size-5 items-center justify-center rounded-full border-2 ${done ? "border-accent bg-accent text-on-accent" : "border-muted group-hover:border-accent"}`}
        >
          {done && <Check size={13} strokeWidth={3} />}
        </span>
      </button>
      <button onClick={() => onOpen(task)} className="min-w-0 flex-1 rounded px-1 py-1.5 text-left">
        <span className={`block text-[0.9375rem] leading-6 break-words ${done ? "text-muted line-through" : ""}`}>{task.title}</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {task.dueDate && (
            <span className={`inline-flex items-center gap-1 ${late ? "font-medium text-danger" : ""}`}>
              <CalendarDays size={13} />
              {late && <span className="sr-only">Overdue:</span>}
              {formatDue(task.dueDate, today)}
            </span>
          )}
          {task.recurrence !== "none" && (
            <span className="inline-flex items-center gap-1">
              <Repeat size={13} />
              {task.recurrence[0]!.toUpperCase() + task.recurrence.slice(1)}
            </span>
          )}
          {task.priority > 0 && (
            <span className={`inline-flex items-center gap-1 ${PRIORITY_COLOR[task.priority]}`}>
              <Flag size={13} />
              {PRIORITIES[task.priority]}
              <span className="sr-only">priority</span>
            </span>
          )}
          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <ListChecks size={13} />
              {finished}/{task.subtasks.length}
              <span className="sr-only">subtasks done</span>
            </span>
          )}
          {project && (
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ backgroundColor: project.color }} />
              {project.name}
            </span>
          )}
          {task.tags.map((t) => (
            <span key={t}>#{t}</span>
          ))}
        </span>
      </button>
      <button className="icon-btn" aria-label={`Delete ${task.title}`} onClick={() => void deleteTask(task)}>
        <Trash2 size={16} />
      </button>
    </li>
  );
}
