import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db";
import { sendEmail } from "./email";
import { env } from "./env";
import * as schema from "./schema";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  telemetry: { enabled: false },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    requireEmailVerification: Boolean(env.SMTP_URL),
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: ({ user, url }) =>
      sendEmail(user.email, "Reset your password", "Use this link to choose a new password:", url),
  },
  emailVerification: {
    sendOnSignUp: Boolean(env.SMTP_URL),
    sendOnSignIn: Boolean(env.SMTP_URL),
    autoSignInAfterVerification: true,
    sendVerificationEmail: ({ user, url }) =>
      sendEmail(user.email, "Confirm your email", "Use this link to confirm your email address:", url),
  },
  user: { deleteUser: { enabled: true } },
  rateLimit: {
    enabled: process.env.NODE_ENV === "production",
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 10 },
      "/sign-up/email": { window: 60, max: 10 },
      "/request-password-reset": { window: 60, max: 3 },
    },
  },
});
