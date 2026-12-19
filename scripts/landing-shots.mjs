// Takes the product shots used on the landing page, from the running app.
// Start the app first (`npm run dev`), then: `npm run landing-shots`.
// Each image is a real capture of one part of the app at 2x; nothing is edited by hand.
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:5173";
const OUT = "apps/web/public/landing/shots";

const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL,
  executablePath: process.env.PW_EXECUTABLE_PATH,
});

async function demoPage(viewport = { width: 1440, height: 900 }, theme = "light") {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });
  await context.addInitScript((t) => localStorage.setItem("fullstack-tasks-theme", t), theme);
  const page = await context.newPage();
  await page.goto(BASE);
  await page.getByRole("button", { name: "Try the demo" }).first().click();
  await page.locator(".task").first().waitFor();
  await page.mouse.move(0, 0);
  return page;
}

const shot = (locator, name) => locator.screenshot({ path: `${OUT}/${name}.png` });

// The Up next card: the pick and the reason for it.
const today = await demoPage();
await shot(today.locator(".rail .panel.next"), "up-next");

// The command menu, searching.
await today.keyboard.press("ControlOrMeta+k");
await today.getByRole("combobox", { name: "Search tasks or type a command" }).fill("re");
await shot(today.locator(".palette").first(), "command-menu");
await today.keyboard.press("Escape");

// The focus timer, with the music field.
await today
  .getByRole("button", { name: /Focus on suggested task/ })
  .first()
  .click();
await shot(today.locator(".focus-timer"), "focus-timer");

// The week as a grid of day columns.
const week = await demoPage();
await week
  .getByRole("navigation", { name: "Views" })
  .getByRole("button", { name: "Next 7 days" })
  .click();
await week.getByRole("button", { name: "Grid" }).click();
await week.locator(".week-col").first().waitFor();
await shot(week.locator(".week-grid"), "week-grid");

// The composer: a suggested area, a date and a time, before saving.
await week.getByRole("button", { name: "List" }).click();
await week.getByLabel("Task title").click();
await week.getByLabel("Task title").fill("Pay the electricity bill");
await week.locator(".composer").getByRole("button", { name: "Tomorrow" }).click();
await week.getByLabel("Time").fill("08:15");
await week.getByLabel("Task title").click();
await shot(week.locator(".composer"), "composer");

// "Connect an AI agent": the MCP setup dialog.
const agents = await demoPage();
await agents.getByRole("button", { name: /Account menu for/ }).click();
await agents.getByRole("button", { name: "Connect an AI agent" }).click();
await shot(agents.locator(".agent-dialog"), "agent-dialog");

// Phone versions of the composer and the week, so the landing page does not
// shrink the wide desktop shots on a 360 px screen.
const small = await demoPage({ width: 360, height: 780 });
await small.getByLabel("Task title").click();
await small.getByLabel("Task title").fill("Pay the electricity bill");
await small.locator(".composer").getByRole("button", { name: "Tomorrow" }).click();
await small.getByLabel("Time").fill("08:15");
await small.getByLabel("Task title").click();
await shot(small.locator(".composer"), "composer-phone");
await small.getByLabel("Task title").fill("");
await small.keyboard.press("ControlOrMeta+k");
await small.getByRole("combobox", { name: "Search tasks or type a command" }).fill("Go to Next 7");
await small.getByRole("option", { name: /Go to Next 7 days/ }).click();
await small.getByRole("button", { name: "Grid" }).click();
await small.locator(".week-col").nth(2).waitFor();
// The first three days are enough to show the idea; the rest would make the image too tall.
const grid = await small.locator(".week-grid").boundingBox();
const third = await small.locator(".week-col").nth(2).boundingBox();
await small.screenshot({
  path: `${OUT}/week-grid-phone.png`,
  fullPage: true,
  clip: { x: grid.x, y: grid.y, width: grid.width, height: third.y + third.height - grid.y },
});

// The phone layout, dark theme, at 360 px.
const phone = await demoPage({ width: 360, height: 780 }, "dark");
await phone.screenshot({ path: `${OUT}/phone-dark.png` });

await browser.close();
console.log(`Saved landing shots to ${OUT}/`);
