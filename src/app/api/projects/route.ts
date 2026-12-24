import { projectInput } from "@/lib/types";
import { route } from "@/server/api";
import { createProject } from "@/server/tasks";

export const POST = route(async ({ userId, body }) => createProject(userId, await body(projectInput)));
