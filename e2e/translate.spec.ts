import { expect, type Page, test } from "@playwright/test";

/**
 * Chrome's "Translate this page" swaps each text node for <font><font>…</font></font>
 * and keeps doing it as the page changes. React still points to the old text
 * nodes, so a text that sits next to other children can crash the app
 * ("removeChild … not a child") or stay stale. This stand-in does the same swap
 * and keeps the English words, so the usual locators still work.
 */
function fakeTranslator() {
  const skip = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "FONT"]);
  const swap = (root: Node) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    while (walker.nextNode()) {
      const text = walker.currentNode as Text;
      const parent = text.parentElement;
      if (parent && !skip.has(parent.tagName) && text.data.trim()) texts.push(text);
    }
    for (const text of texts) {
      const outer = document.createElement("font");
      const inner = document.createElement("font");
      inner.textContent = text.data;
      outer.appendChild(inner);
      text.parentNode?.replaceChild(outer, text);
    }
  };
  let queued = false;
  const run = () => {
    queued = false;
    const root = document.getElementById("root");
    if (root) swap(root);
  };
  new MutationObserver(() => {
    if (!queued) {
      queued = true;
      setTimeout(run, 30);
    }
  }).observe(document, { childList: true, subtree: true, characterData: true });
}

async function translated(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(fakeTranslator);
  return errors;
}

/** Waits for the fake translator to catch up with the last change. */
const settle = (page: Page) => page.waitForTimeout(120);

/** Fails the test if the stand-in translator never ran, so a pass means something. */
const expectTranslated = (page: Page) =>
  expect(page.locator("#root font font").first()).toBeAttached();

test("sign-in screen keeps the right words when switching modes under a translator", async ({
  page,
}) => {
  const errors = await translated(page);
  await page.goto("/#signin");
  const submit = page.locator(".auth-submit");
  const foot = page.locator(".auth-foot");
  await expect(submit).toHaveText("Log in");
  await settle(page);
  await expectTranslated(page);

  await page.getByRole("button", { name: "Create one" }).click();
  await settle(page);
  await expect(submit).toHaveText("Create account");
  await expect(foot).toHaveText("Already have an account? Log in");

  await foot.getByRole("button", { name: "Log in" }).click();
  await settle(page);
  await expect(submit).toHaveText("Log in");
  await expect(foot).toHaveText("No account yet? Create one");
  expect(errors).toEqual([]);
});

test("the app keeps working under a translator", async ({ page, isMobile }) => {
  const errors = await translated(page);
  await page.goto("/");
  await settle(page);
  await page.getByRole("button", { name: "Try the demo" }).first().click();
  await expect(page.locator(".task").first()).toBeVisible();
  await settle(page);
  await expectTranslated(page);

  const title = `Translated ${Date.now()}`;
  await page.getByLabel("Task title").click();
  await settle(page);
  await page.getByLabel("Task title").fill(title);
  await page.getByRole("button", { name: "High" }).click();
  await page.getByLabel("Task title").press("Enter");
  const row = page.locator(".task", { hasText: title });
  await expect(row).toBeVisible();
  await settle(page);

  await row.getByRole("checkbox").click();
  await settle(page);
  await expect(page.getByRole("region", { name: "Done today" })).toContainText(title);

  if (!isMobile) {
    const nav = page.getByRole("navigation", { name: "Views" });
    for (const view of ["Next 7 days", "Overdue", "Today"]) {
      await nav.getByRole("button", { name: view }).click();
      await settle(page);
    }
    await nav.getByRole("button", { name: "Next 7 days" }).click();
    await page.getByRole("button", { name: "Grid" }).click();
    await settle(page);
    await page.getByRole("button", { name: "List" }).click();
    await settle(page);
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Search tasks or type a command" }).fill("re");
    await settle(page);
    await page.keyboard.press("Escape");
    await settle(page);
  }

  if (!isMobile) {
    await page
      .getByRole("button", { name: /Focus on suggested task/ })
      .first()
      .click();
    await settle(page);
    const mute = page.getByRole("button", { name: "Mute timer sound" });
    await expect(mute).toHaveText("Sound on");
    await mute.click();
    await settle(page);
    await expect(page.getByRole("button", { name: "Unmute timer sound" })).toHaveText("Sound off");
  }

  await expect(page.locator("#root")).not.toBeEmpty();
  expect(errors).toEqual([]);
});
