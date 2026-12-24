import { projectInput } from "@/lib/types";
import { route } from "@/server/api";
import { deleteProject, updateProject } from "@/server/tasks";

type Params = { id: string };

export const PATCH = route<Params>(async ({ userId, params, body }) =>
  updateProject(userId, params.id, await body(projectInput)),
);
export const DELETE = route<Params>(({ userId, params }) => deleteProject(userId, params.id));
