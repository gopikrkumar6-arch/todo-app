import { z } from "zod";

const optional = z
  .string()
  .optional()
  .transform((v) => v || undefined);
// `next build` loads server modules without needing real secrets.
const strict = process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";

const schema = z
  .object({
    DATABASE_URL: optional.transform((v) => v ?? "file:./data/todo.db"),
    DATABASE_AUTH_TOKEN: optional,
    BETTER_AUTH_SECRET: strict
      ? z.string().min(32, "must be at least 32 characters")
      : optional.transform((v) => v ?? "development-only-secret-do-not-use-in-production"),
    BETTER_AUTH_URL: strict
      ? z.preprocess((v) => v || process.env.RENDER_EXTERNAL_URL, z.url())
      : optional.transform((v) => v ?? "http://localhost:3000"),
    SMTP_URL: optional,
    EMAIL_FROM: optional,
  })
  .refine((e) => !e.SMTP_URL || e.EMAIL_FROM, { path: ["EMAIL_FROM"], message: "is required with SMTP_URL" });

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
