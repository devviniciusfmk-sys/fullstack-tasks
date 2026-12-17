import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

async function register(page: Page): Promise<void> {
  await page.goto("/#signin");
  await page.getByRole("button", { name: "Create one" }).click();
  await page
    .getByLabel("Email")
    .fill(`e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`);
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
}

test("a new account adds a task, finishes it and sees it under Done today", async ({ page }) => {
  await register(page);
  await expect(page.getByText("Nothing to do. Add a task above.")).toBeVisible();

  await page.getByLabel("Task title").click();
  await page.getByLabel("Task title").fill("Send the invoice");
  await page.getByRole("button", { name: "High" }).click();
  await page.getByLabel("Task title").press("Enter");

  const row = page.locator(".task", { hasText: "Send the invoice" });
  await expect(row).toBeVisible();
  await expect(page.getByRole("region", { name: "Due today" })).toContainText("Send the invoice");

  // click, not check: the row moves to another group right away.
  await row.getByRole("checkbox").click();
  await expect(page.getByRole("region", { name: "Done today" })).toContainText("Send the invoice");
});

test("the command menu adds a task and jumps to it", async ({ page, isMobile }) => {
  await register(page);
  if (isMobile) {
    await page.getByRole("button", { name: "Search or run a command" }).click();
  } else {
    await page.keyboard.press("ControlOrMeta+k");
  }
  const box = page.getByRole("combobox", { name: "Search tasks or type a command" });
  await box.fill("Book the flight");
  await box.press("Enter");
  await expect(page.locator(".task", { hasText: "Book the flight" })).toBeVisible();

  // Search it again and pick it: the list switches to All tasks.
  if (isMobile) {
    await page.getByRole("button", { name: "Search or run a command" }).click();
  } else {
    await page.keyboard.press("ControlOrMeta+k");
  }
  await box.fill("flight");
  await page.getByRole("option", { name: "Book the flight" }).click();
  await expect(page.getByRole("heading", { name: "All tasks", level: 1 })).toBeVisible();
});

test("the demo account opens with a suggestion for what to do next", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Shared demo account" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Up next" }).first()).toBeVisible();
});

test("the landing page leads to the sign-in form", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("the one task to do now");
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/#signin$/);
  await expect(page.getByLabel("Email")).toBeVisible();
});

test("an AI agent token adds a task through the API", async ({ page, request, isMobile }) => {
  test.skip(isMobile, "The account menu flow is the same; one run is enough.");
  await register(page);
  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("button", { name: "Connect an AI agent" }).click();
  const dialog = page.getByRole("dialog", { name: "Connect an AI agent" });
  await dialog.getByRole("button", { name: "Create token" }).click();
  const snippet = await dialog.getByLabel("MCP config").inputValue();
  const token = JSON.parse(snippet).mcpServers.nextup.env.NEXTUP_TOKEN as string;
  expect(token).toMatch(/^nxt_/);
  const axe = await new AxeBuilder({ page }).include(".agent-dialog").analyze();
  expect(axe.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""))).toEqual(
    [],
  );

  // What the MCP server does when Claude calls add_task.
  const res = await request.post("http://localhost:3001/api/tasks", {
    headers: { Authorization: `Bearer ${token}` },
    data: { title: "Added by Claude" },
  });
  expect(res.status()).toBe(201);

  await page.keyboard.press("Escape");
  await page.reload();
  // No due date, so it shows under All tasks, not Today.
  await page.getByRole("button", { name: /^All tasks/ }).click();
  await expect(page.locator(".task", { hasText: "Added by Claude" })).toBeVisible();
});

test("a photo becomes task drafts that the user reviews before saving", async ({ page }) => {
  // The vision model is outside the test: the API answer is stubbed, the
  // rest (upload, resize, review, save) is the real app and API.
  await page.route("**/api/features", (route) => route.fulfill({ json: { photoImport: true } }));
  await page.route("**/api/tasks/from-photo", (route) =>
    route.fulfill({
      json: {
        drafts: [
          {
            title: "Dentist appointment",
            dueDate: null,
            priority: "high",
            notes: "14:30",
            area: "health",
          },
          { title: "Bring the X-ray", dueDate: null, priority: "medium", notes: null, area: null },
        ],
      },
    }),
  );
  await register(page);
  await page.getByRole("button", { name: "Add tasks from a photo" }).click();
  const dialog = page.getByRole("dialog", { name: "Tasks from a photo" });
  await dialog.getByLabel("Photo").setInputFiles("apps/web/public/pwa-192.png");
  await expect(dialog.getByRole("list", { name: "Suggested tasks" })).toBeVisible();

  const axe = await new AxeBuilder({ page }).include(".agent-dialog").analyze();
  expect(axe.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""))).toEqual(
    [],
  );

  await dialog.getByRole("checkbox", { name: 'Add "Dentist appointment"' }).check();
  await dialog.getByRole("button", { name: "Add 1 task" }).click();
  await expect(dialog).toBeHidden();
  // Undated tasks are not in Today; the empty state links to All tasks.
  await page.getByRole("button", { name: "Open All tasks" }).click();
  const dentist = page.locator(".task", { hasText: "Dentist appointment" });
  await expect(dentist).toBeVisible();
  // The area the model suggested was kept when the draft was ticked.
  await expect(dentist.getByText("Health")).toBeVisible();
  await expect(page.locator(".task", { hasText: "Bring the X-ray" })).toHaveCount(0);
});

test("landing, login and workspace have no serious accessibility problems", async ({ page }) => {
  await page.goto("/");
  // Scroll once so every section has faded in before axe reads the colors.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1200);
  const landing = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(
    landing.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
  ).toEqual([]);

  await page.goto("/#signin");
  const login = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(login.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual(
    [],
  );

  await register(page);
  const app = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(app.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual(
    [],
  );
});

test("a new account can switch Next 7 days to the grid", async ({ page }) => {
  await register(page);
  const nav = page.getByRole("navigation", { name: "Views" });
  if (await nav.isVisible()) {
    await nav.getByRole("button", { name: "Next 7 days" }).click();
  } else {
    await page.getByRole("button", { name: "Open menu" }).click();
    await page
      .getByRole("dialog", { name: "Menu" })
      .getByRole("button", { name: "Next 7 days" })
      .click();
  }
  await page.getByRole("button", { name: "Grid" }).click();
  await expect(page.getByRole("region", { name: /^Week of/ })).toBeVisible();
});

test("a suggested area is saved on tap, and Next 7 days shows as a grid", async ({
  page,
  isMobile,
}) => {
  await register(page);
  await page.getByLabel("Task title").click();
  await page.getByLabel("Task title").fill("Pay the rent");
  await page.getByRole("button", { name: "Use the suggested area: Money" }).click();
  await page.getByRole("button", { name: "Tomorrow" }).click();
  await page.getByLabel("Task title").press("Enter");

  await page.getByRole("button", { name: "Open All tasks" }).click();
  await expect(page.locator(".task", { hasText: "Pay the rent" }).getByText("Money")).toBeVisible();

  if (isMobile) {
    await page.getByRole("button", { name: "Search or run a command" }).click();
  } else {
    await page.keyboard.press("ControlOrMeta+k");
  }
  await page.getByRole("combobox", { name: "Search tasks or type a command" }).fill("Next 7");
  await page.getByRole("option", { name: "Go to Next 7 days" }).click();
  // List/Grid plus the filters must fit on a phone: nothing scrolls sideways.
  const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(pageWidth).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  await page.getByRole("button", { name: "Grid" }).click();
  const grid = page.getByRole("region", { name: /^Week of/ });
  await expect(grid.getByRole("listitem", { name: /: 1 task$/ })).toContainText("Pay the rent");

  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""))).toEqual(
    [],
  );
});

test("a task with a time comes first in its day, and shows the time", async ({ page }) => {
  await register(page);
  const form = page.getByRole("form", { name: "Add a task" });
  const title = page.getByLabel("Task title");
  await title.click();
  await title.fill("Buy groceries");
  await page.getByRole("button", { name: "High" }).click();
  // The Today view starts new tasks on today.
  await expect(form.getByRole("button", { name: "Today" })).toHaveAttribute("aria-pressed", "true");
  await title.press("Enter");
  await expect(page.locator(".task", { hasText: "Buy groceries" })).toBeVisible();

  await title.click();
  await title.fill("Dentist");
  await page.getByLabel("Time").fill("14:30");
  await title.press("Enter");

  const today = page.getByRole("region", { name: "Due today" });
  await expect(today.locator(".task").first()).toContainText("Dentist");
  await expect(today.locator(".task").first()).toContainText("2:30 PM");
  await expect(today.locator(".task").nth(1)).toContainText("Buy groceries");

  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""))).toEqual(
    [],
  );
});
