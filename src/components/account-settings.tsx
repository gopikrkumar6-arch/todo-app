"use client";

import { useState } from "react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { useAppState } from "./use-app";

export function AccountSettings({ email }: { email: string }) {
  const { data } = useAppState();
  const [busy, setBusy] = useState(false);

  async function changePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    const { error } = await authClient.changePassword({
      currentPassword: String(values.get("current")),
      newPassword: String(values.get("new")),
      revokeOtherSessions: true,
    });
    setBusy(false);
    if (error) return void toast.error(error.message ?? "Couldn’t change the password.");
    form.reset();
    toast.success("Password changed. Other devices were signed out.");
  }

  function exportData() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "todo-export.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function deleteAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password"));
    setBusy(true);
    const { error } = await authClient.deleteUser({ password });
    setBusy(false);
    if (error) return void toast.error(error.message ?? "Couldn’t delete the account.");
    window.location.assign("/sign-in");
  }

  return (
    <div className="max-w-md space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Account</h1>
        <p className="mt-1 break-words text-muted">{email}</p>
      </div>
      <form method="post" onSubmit={changePassword} className="space-y-4">
        <h2 className="text-lg font-semibold">Change password</h2>
        <label className="block">
          <span className="label">Current password</span>
          <input name="current" type="password" className="field" autoComplete="current-password" required />
        </label>
        <label className="block">
          <span className="label">New password (at least 10 characters)</span>
          <input name="new" type="password" className="field" autoComplete="new-password" minLength={10} maxLength={128} required />
        </label>
        <button className="btn btn-primary" disabled={busy}>
          Change password
        </button>
      </form>
      <section>
        <h2 className="mb-2 text-lg font-semibold">Export</h2>
        <p className="mb-3 text-sm text-muted">Download your tasks and projects as a JSON file.</p>
        <button className="btn" onClick={exportData} disabled={!data}>
          Download my data
        </button>
      </section>
      <details>
        <summary className="cursor-pointer text-lg font-semibold">Delete account</summary>
        <form method="post" onSubmit={deleteAccount} className="mt-3 space-y-4">
          <p className="text-sm">This permanently deletes your account, tasks and projects. It can’t be undone.</p>
          <label className="block">
            <span className="label">Your password</span>
            <input name="password" type="password" className="field" autoComplete="current-password" required />
          </label>
          <button className="btn btn-danger" disabled={busy}>
            Delete my account
          </button>
        </form>
      </details>
    </div>
  );
}
