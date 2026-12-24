import { route } from "@/server/api";
import { restoreTask } from "@/server/tasks";

export const POST = route<{ id: string }>(({ userId, params }) => restoreTask(userId, params.id));
