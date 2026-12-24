import { describe, expect, it } from "vitest";
import { addDays, addMonths, nextDueDate } from "@/lib/dates";
import { positionAt, selectTasks, type Filters } from "@/lib/tasks";
import { taskCreate, taskPatch, type Task } from "@/lib/types";

const today = "2026-12-24";
const none: Filters = { q: "", priority: null, tag: "", sort: "manual" };
let n = 0;
const make = (t: Partial<Task>): Task => ({
  id: `t${++n}`,
  title: "Task",
  notes: "",
  status: "todo",
  priority: 0,
  dueDate: null,
  recurrence: "none",
  projectId: null,
  position: n,
  tags: [],
  subtasks: [],
  completedAt: null,
  createdAt: n,
  ...t,
});

describe("dates", () => {
  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
  });
  it("uses the last day of short months", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
  });
  it("schedules the next repeat after today, keeping the weekday", () => {
    expect(nextDueDate("2026-12-24", "daily", today)).toBe("2026-12-25");
    expect(nextDueDate("2026-12-01", "daily", today)).toBe("2026-12-25");
    expect(nextDueDate("2026-12-01", "weekly", today)).toBe("2026-12-29");
    expect(nextDueDate("2026-12-30", "weekly", today)).toBe("2027-01-06");
    expect(nextDueDate("2026-10-24", "monthly", today)).toBe("2027-01-24");
  });
});

describe("selectTasks", () => {
  const late = make({ title: "Late", dueDate: "2026-12-20" });
  const now = make({ title: "Now", dueDate: today, tags: ["home"] });
  const soon = make({ title: "Soon", dueDate: "2026-12-26", priority: 3 });
  const free = make({ title: "Free", projectId: "p1", notes: "Buy MILK" });
  const done = make({ title: "Done", status: "done", dueDate: today, completedAt: 5 });
  const all = [late, now, soon, free, done];
  const titles = (...args: [view: Parameters<typeof selectTasks>[1], f?: Partial<Filters>, p?: string]) =>
    selectTasks(all, args[0], { ...none, ...args[1] }, today, args[2]).map((t) => t.title);

  it("splits tasks into views", () => {
    expect(titles("today")).toEqual(["Late", "Now"]);
    expect(titles("upcoming")).toEqual(["Soon"]);
    expect(titles("completed")).toEqual(["Done"]);
    expect(titles("project", {}, "p1")).toEqual(["Free"]);
    expect(titles("all")).toEqual(["Late", "Now", "Soon", "Free"]);
    expect(titles("board")).toHaveLength(5);
  });
  it("filters and sorts", () => {
    expect(titles("all", { q: " milk " })).toEqual(["Free"]);
    expect(titles("all", { tag: "home" })).toEqual(["Now"]);
    expect(titles("all", { priority: 3 })).toEqual(["Soon"]);
    expect(titles("all", { sort: "priority" })[0]).toBe("Soon");
    expect(titles("all", { sort: "due" }).at(-1)).toBe("Free");
  });
});

describe("positionAt", () => {
  const list = [10, 20, 30].map((position) => make({ position }));
  const [a, , c] = list as [Task, Task, Task];
  it("places a task between its neighbours or at either end", () => {
    expect(positionAt(list, a.id, 1)).toBe(25);
    expect(positionAt(list, a.id, 2)).toBeGreaterThan(30);
    expect(positionAt(list, c.id, 0)).toBeLessThan(10);
    expect(positionAt([], a.id, 0)).toBe(1024);
  });
});

describe("validation", () => {
  it("cleans input and rejects bad values", () => {
    expect(taskCreate.parse({ title: " Hi ", tags: ["Home", "home "] })).toEqual({ title: "Hi", tags: ["home"] });
    expect(taskCreate.safeParse({ title: "  " }).success).toBe(false);
    expect(taskCreate.safeParse({ title: "x", dueDate: "2026-02-30" }).success).toBe(false);
    expect(taskPatch.safeParse({ priority: 9 }).success).toBe(false);
    expect(taskPatch.parse({ userId: "someone-else" })).toEqual({});
  });
});
