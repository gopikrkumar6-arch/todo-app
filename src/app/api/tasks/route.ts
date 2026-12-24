import { taskCreate } from "@/lib/types";
import { route } from "@/server/api";
import { createTask } from "@/server/tasks";

export const POST = route(async ({ userId, body }) => createTask(userId, await body(taskCreate)));
