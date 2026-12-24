import { z } from "zod";
import { auth } from "./auth";
import { allowRequest } from "./rate-limit";
import { ApiError } from "./tasks";

type Args<P> = { userId: string; params: P; body: <T extends z.ZodType>(schema: T) => Promise<z.output<T>> };

const fail = (status: number, error: string, headers?: HeadersInit) => Response.json({ error }, { status, headers });

async function readBody<T extends z.ZodType>(req: Request, schema: T) {
  const text = await req.text();
  if (text.length > 100_000) throw new ApiError(413, "That is too much data.");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ApiError(400, "Invalid JSON.");
  }
  return schema.parse(json);
}

/** Wraps an API route with sign-in, cross-site, rate limit and error handling. */
export function route<P = object>(run: (args: Args<P>) => Promise<unknown>) {
  return async (req: Request, context: { params: Promise<P> }) => {
    try {
      const writing = req.method !== "GET";
      const site = req.headers.get("sec-fetch-site");
      if (writing && site && site !== "same-origin") return fail(403, "Cross-site requests are not allowed.");

      const session = await auth.api.getSession({ headers: req.headers });
      if (!session) return fail(401, "Please sign in.");
      const userId = session.user.id;
      if (writing && !(await allowRequest(userId, 120))) {
        return fail(429, "Too many changes at once. Try again in a minute.", { "Retry-After": "60" });
      }

      const result = await run({ userId, params: await context.params, body: (schema) => readBody(req, schema) });
      return Response.json(result ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      if (error instanceof ApiError) return fail(error.status, error.message);
      if (error instanceof z.ZodError) return fail(400, error.issues[0]?.message ?? "Invalid input.");
      console.error(error);
      return fail(500, "Something went wrong. Please try again.");
    }
  };
}
