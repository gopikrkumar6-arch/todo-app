"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

type Mode = "sign-in" | "sign-up" | "forgot" | "reset";

const COPY: Record<Mode, { title: string; submit: string }> = {
  "sign-in": { title: "Sign in", submit: "Sign in" },
  "sign-up": { title: "Create your account", submit: "Create account" },
  forgot: { title: "Reset your password", submit: "Email me a link" },
  reset: { title: "Choose a new password", submit: "Save password" },
};

export function AuthForm({ mode, token, canReset }: { mode: Mode; token?: string; canReset?: boolean }) {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");
    const email = value("email").trim();
    const password = value("password");
    setError("");
    setBusy(true);
    try {
      if (mode === "sign-in") {
        const { error } = await authClient.signIn.email({ email, password });
        if (error?.code === "EMAIL_NOT_VERIFIED") return setNotice("Confirm your email first. We’ve sent you a new link.");
        if (error) return setError(error.message ?? "Couldn’t sign in.");
        return window.location.assign("/today");
      }
      if (mode === "sign-up") {
        const result = await authClient.signUp.email({ name: value("name").trim(), email, password, callbackURL: "/today" });
        if (result.error) return setError(result.error.message ?? "Couldn’t create the account.");
        if (!result.data.token) return setNotice("Check your email for a link to confirm your address.");
        return window.location.assign("/today");
      }
      if (mode === "forgot") {
        const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
        if (error) return setError(error.message ?? "Couldn’t send the link.");
        return setNotice("If that email has an account, a reset link is on its way.");
      }
      const { error } = await authClient.resetPassword({ newPassword: password, token });
      if (error) return setError(error.message ?? "Couldn’t save the password.");
      setNotice("Your password is changed. You can sign in now.");
    } catch {
      setError("Can’t reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const { title, submit: submitLabel } = COPY[mode];
  const badLink = mode === "reset" && !token;

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
      {notice || badLink ? (
        <p role="status">{notice || "This reset link is invalid or has expired."}</p>
      ) : (
        // method="post" keeps passwords out of the address bar if the form is sent before scripts load
        <form method="post" onSubmit={submit} className="space-y-4">
          {mode === "sign-up" && (
            <label className="block">
              <span className="label">Name</span>
              <input name="name" className="field" autoComplete="name" maxLength={80} required />
            </label>
          )}
          {mode !== "reset" && (
            <label className="block">
              <span className="label">Email</span>
              <input name="email" type="email" className="field" autoComplete="email" required />
            </label>
          )}
          {mode !== "forgot" && (
            <label className="block">
              <span className="label">Password{mode === "sign-in" ? "" : " (at least 10 characters)"}</span>
              <input
                name="password"
                type="password"
                className="field"
                autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                minLength={mode === "sign-in" ? undefined : 10}
                maxLength={128}
                required
              />
            </label>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <button className="btn btn-primary w-full" disabled={busy}>
            {submitLabel}
          </button>
        </form>
      )}
      <p className="mt-6 flex flex-wrap justify-between gap-2 text-sm">
        {mode === "sign-in" ? (
          <>
            <Link href="/sign-up" className="underline">
              Create an account
            </Link>
            {canReset && (
              <Link href="/forgot-password" className="underline">
                Forgot password?
              </Link>
            )}
          </>
        ) : (
          <Link href="/sign-in" className="underline">
            Go to sign in
          </Link>
        )}
      </p>
    </>
  );
}
