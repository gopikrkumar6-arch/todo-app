import { taskPatch } from "@/lib/types";
import { route } from "@/server/api";
import { deleteTask, updateTask } from "@/server/tasks";

type Params = { id: string };

export const PATCH = route<Params>(async ({ userId, params, body }) =>
  updateTask(userId, params.id, await body(taskPatch)),
);
export const DELETE = route<Params>(({ userId, params }) => deleteTask(userId, params.id));
