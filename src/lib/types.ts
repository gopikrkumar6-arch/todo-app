import { z } from "zod";

export const STATUSES = ["todo", "in_progress", "done"] as const;
export const STATUS_LABELS = { todo: "To do", in_progress: "In progress", done: "Done" } as const;
export const RECURRENCES = ["none", "daily", "weekly", "monthly"] as const;
export const COLORS = ["#c2410c", "#a16207", "#15803d", "#0e7490", "#4f46e5", "#a21caf"] as const;
export const PRIORITIES = ["None", "Low", "Medium", "High"] as const;

export type Status = (typeof STATUSES)[number];
export type Recurrence = (typeof RECURRENCES)[number];

const isoDate = z.iso.date().refine((d) => d >= "1970-01-01" && d <= "2999-12-31", "Choose a valid date");

const taskFields = z.object({
  title: z.string().trim().min(1, "Enter a title").max(200),
  notes: z.string().max(5000),
  status: z.enum(STATUSES),
  priority: z.int().min(0).max(3),
  dueDate: isoDate.nullable(),
  recurrence: z.enum(RECURRENCES),
  projectId: z.string().max(64).nullable(),
  position: z.number(),
  tags: z
    .array(z.string().trim().toLowerCase().min(1).max(30))
    .max(10, "Use up to 10 tags")
    .transform((tags) => [...new Set(tags)]),
  subtasks: z
    .array(z.object({ title: z.string().trim().min(1).max(200), done: z.boolean() }))
    .max(50, "Use up to 50 subtasks"),
});

export const taskCreate = taskFields.omit({ position: true, status: true }).partial().required({ title: true });
/** `today` is the user's local date, needed to schedule the next repeat. */
export const taskPatch = taskFields.partial().extend({ today: isoDate.optional() });
export const projectInput = z.object({
  name: z.string().trim().min(1, "Enter a name").max(60),
  color: z.enum(COLORS),
});

export type TaskCreate = z.input<typeof taskCreate>;
export type TaskPatch = z.input<typeof taskPatch>;
export type ProjectInput = z.input<typeof projectInput>;

export type Task = {
  id: string;
  title: string;
  notes: string;
  status: Status;
  priority: number;
  dueDate: string | null;
  recurrence: Recurrence;
  projectId: string | null;
  position: number;
  tags: string[];
  subtasks: { title: string; done: boolean }[];
  completedAt: number | null;
  createdAt: number;
};
export type Project = { id: string; name: string; color: string };
export type AppState = { tasks: Task[]; projects: Project[] };
