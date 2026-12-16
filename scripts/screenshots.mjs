// Takes the README screenshots from the running app, so they always match it.
// Start the app first (`npm run dev`), then: `npm run screenshots`.
// Every image is a real capture of the dev server; nothing is edited by hand.
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:5173";
const OUT = "docs/screenshots";
const desktop = { width: 1440, height: 900 };

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });

async function newPage(viewport, theme = "light", scale = 1) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: scale,
    reducedMotion: "reduce",
  });
  await context.addInitScript((t) => localStorage.setItem("fullstack-tasks-theme", t), theme);
  return context.newPage();
}

/** The demo account: it has tasks with real due dates, the same on every run. */
async function openDemo(page) {
  await page.goto(BASE);
  await page.getByRole("button", { name: "Try the demo" }).first().click();
  await page.locator(".task").first().waitFor();
  await page.mouse.move(0, 0);
}

const landing = await newPage(desktop);
await landing.goto(BASE);
await landing.waitForTimeout(1000);
await landing.screenshot({ path: `${OUT}/landing.png` });

const login = await newPage(desktop);
await login.goto(`${BASE}/#signin`);
await login.screenshot({ path: `${OUT}/login.png` });

for (const theme of ["light", "dark"]) {
  const page = await newPage(desktop, theme);
  await openDemo(page);
  await page.screenshot({ path: `${OUT}/today-${theme}.png` });
  if (theme === "light") {
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Search tasks or type a command" }).fill("re");
    await page.screenshot({ path: `${OUT}/command-menu.png` });
    await page.keyboard.press("Escape");
    await page
      .getByRole("button", { name: /Focus on suggested task/ })
      .first()
      .click();
    await page.screenshot({ path: `${OUT}/focus-timer.png` });
  }
  const phone = await newPage({ width: 390, height: 844 }, theme, 2);
  await openDemo(phone);
  await phone.screenshot({ path: `${OUT}/mobile-${theme}.png` });
}

await browser.close();
console.log(`Saved screenshots to ${OUT}/`);
