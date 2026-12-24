import { randomUUID } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";

const password = "correct-horse-battery";

async function signUp(page: Page) {
  const email = `${randomUUID()}@example.com`;
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Test User");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
  return email;
}

async function add(page: Page, title: string) {
  await page.getByLabel("New task", { exact: true }).fill(title);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: `Complete ${title}` })).toBeVisible();
}

// Any script error or blocked resource fails the test.
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("pageerror", (e) => problems.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error" && !m.text().includes("Failed to load resource")) problems.push(m.text());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

test("signing in, out, and access control", async ({ page, request }) => {
  await page.goto("/today");
  await expect(page).toHaveURL(/sign-in/);
  expect((await request.get("/api/state")).status()).toBe(401);

  const email = await signUp(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /invalid/i })).toBeVisible();
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
});

test("requests from other sites are rejected", async ({ page }) => {
  await signUp(page);
  // page.request sends the signed-in user's cookies
  const signIn = await page.request.post("/api/auth/sign-in/email", {
    headers: { Origin: "https://evil.example" },
    data: { email: "a@example.com", password: "whatever-long" },
  });
  expect(signIn.status()).toBe(403);
  const create = await page.request.post("/api/tasks", {
    headers: { Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site" },
    data: { title: "Forged" },
  });
  expect(create.status()).toBe(403);
});

test("adding, editing, completing, deleting and undoing", async ({ page }) => {
  await signUp(page);
  await add(page, "Buy milk");
  await page.getByRole("button", { name: /^Buy milk/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title", { exact: true }).fill("Buy oat milk");
  await dialog.getByLabel("Priority").selectOption("High");
  await dialog.getByLabel("Repeat").selectOption("weekly");
  await dialog.getByLabel("Tags").fill("Errands, home");
  await dialog.getByLabel("New subtask").fill("Check fridge");
  await dialog.getByLabel("New subtask").press("Enter");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Buy oat milk.*Weekly.*High.*0\/1.*#errands.*#home/ })).toBeVisible();

  await page.getByRole("button", { name: "Delete Buy oat milk" }).click();
  await expect(page.getByText("Nothing due today")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("checkbox", { name: "Complete Buy oat milk" }).click();
  await expect(page.getByText("Nothing due today")).toBeVisible();

  await page.getByRole("link", { name: "Upcoming" }).click();
  await expect(page.getByRole("checkbox", { name: "Complete Buy oat milk" })).not.toBeChecked();
  await page.getByRole("link", { name: "Completed" }).click();
  await expect(page.getByRole("checkbox", { name: "Complete Buy oat milk" })).toBeChecked();
});

test("projects, search and reordering", async ({ page }) => {
  await signUp(page);
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Garden");
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("link", { name: "Garden" }).click();
  await expect(page.getByRole("heading", { name: "Garden" })).toBeVisible();
  for (const title of ["Alpha", "Beta", "Gamma"]) await add(page, title);

  await page.getByLabel("Search tasks").fill("bet");
  await expect(page.getByRole("checkbox")).toHaveCount(1);
  await page.getByLabel("Search tasks").fill("");

  const order = () => page.getByRole("checkbox").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  const saved = page.waitForResponse((r) => r.request().method() === "PATCH");
  await page.getByRole("button", { name: "Move Gamma" }).hover();
  await page.mouse.down();
  const target = (await page.getByRole("button", { name: "Move Alpha" }).boundingBox())!;
  await page.mouse.move(target.x + 5, target.y + 5, { steps: 12 });
  await page.mouse.up();
  expect((await saved).ok()).toBe(true);
  await page.reload();
  await expect.poll(order).toEqual(["Complete Gamma", "Complete Alpha", "Complete Beta"]);

  await page.getByRole("button", { name: "Edit project" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete project" }).click();
  await expect(page.getByRole("heading", { name: "All tasks" })).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(3);
});

test("moving a card across the board", async ({ page }) => {
  await signUp(page);
  await page.getByRole("link", { name: "Board" }).click();
  await add(page, "Ship it");
  const doing = page.getByRole("region", { name: "In progress" });
  const saved = page.waitForResponse((r) => r.request().method() === "PATCH");
  await page.getByRole("button", { name: "Move Ship it" }).hover();
  await page.mouse.down();
  const box = (await doing.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 70, { steps: 15 });
  await page.mouse.up();
  expect((await saved).ok()).toBe(true);
  await page.reload();
  await expect(doing.getByRole("checkbox", { name: "Complete Ship it" })).toBeVisible();
});

test("works on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signUp(page);
  await add(page, "A fairly long task title that has to wrap on a narrow phone screen");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Board" }).click();
  await expect(page.getByRole("heading", { name: "Board" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("changing the password and deleting the account", async ({ page }) => {
  await signUp(page);
  await page.getByRole("link", { name: "Account" }).click();
  await page.getByLabel("Current password").fill(password);
  await page.getByLabel("New password").fill("another-long-password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Password changed")).toBeVisible();
  await page.getByText("Delete account", { exact: true }).click();
  await page.getByLabel("Your password").fill("another-long-password");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/sign-in/);
});
