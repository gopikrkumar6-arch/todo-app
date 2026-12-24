import { mkdtempSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, expect, it, vi } from "vitest";

// A minimal mail server that keeps what it receives.
const mails: string[] = [];
const smtp = createServer((socket) => {
  let buffer = "";
  let inData = false;
  socket.on("error", () => {});
  socket.write("220 test\r\n");
  socket.on("data", (chunk) => {
    buffer += chunk;
    for (;;) {
      const end = inData ? "\r\n.\r\n" : "\r\n";
      const at = buffer.indexOf(end);
      if (at < 0) return;
      const text = buffer.slice(0, at);
      buffer = buffer.slice(at + end.length);
      if (inData) {
        mails.push(text.replace(/=\r\n/g, "").replace(/=3D/g, "="));
        inData = false;
        socket.write("250 ok\r\n");
      } else if (/^DATA/i.test(text)) {
        inData = true;
        socket.write("354 go\r\n");
      } else if (/^QUIT/i.test(text)) {
        socket.end("221 bye\r\n");
      } else socket.write("250 ok\r\n");
    }
  });
});
await new Promise<void>((resolve) => smtp.listen(0, "127.0.0.1", resolve));

const dir = mkdtempSync(join(tmpdir(), "todo-auth-test-"));
process.env.DATABASE_URL = `file:${join(dir, "test.db").replaceAll("\\", "/")}`;
process.env.SMTP_URL = `smtp://127.0.0.1:${(smtp.address() as AddressInfo).port}`;
process.env.EMAIL_FROM = "todo@example.com";
const client = createClient({ url: process.env.DATABASE_URL });
await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
client.close();
const { auth } = await import("@/server/auth");

afterAll(() => void smtp.close());

const origin = "http://localhost:3000";
const post = (path: string, body: object) =>
  auth.handler(
    new Request(`${origin}/api/auth${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify(body),
    }),
  );
async function nextLink() {
  await vi.waitFor(() => expect(mails.length).toBeGreaterThan(0), 5000);
  return mails.pop()!.match(/https?:\/\/\S+/)![0];
}

it("confirms the email, then resets the password with a single-use link", async () => {
  const email = "cara@example.com";
  const signIn = async (password: string) => (await post("/sign-in/email", { email, password })).status;

  await post("/sign-up/email", { name: "Cara", email, password: "first-password" });
  const confirmLink = await nextLink();
  expect(await signIn("first-password")).toBe(403);
  await nextLink(); // signing in unconfirmed sends another link
  await auth.handler(new Request(confirmLink));
  expect(await signIn("first-password")).toBe(200);

  await post("/request-password-reset", { email, redirectTo: "/reset-password" });
  const redirect = await auth.handler(new Request(await nextLink()));
  const target = new URL(redirect.headers.get("location")!, origin);
  expect(target.pathname).toBe("/reset-password");
  const token = target.searchParams.get("token");

  expect((await post("/reset-password", { newPassword: "second-password", token })).status).toBe(200);
  expect(await signIn("first-password")).toBe(401);
  expect(await signIn("second-password")).toBe(200);
  expect((await post("/reset-password", { newPassword: "third-password", token })).status).toBe(400);
});