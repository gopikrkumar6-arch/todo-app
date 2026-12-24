import { route } from "@/server/api";
import { getState } from "@/server/tasks";

export const GET = route(({ userId }) => getState(userId));
