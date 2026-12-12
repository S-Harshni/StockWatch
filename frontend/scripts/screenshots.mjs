// End-to-end smoke run + README screenshots.
// Needs the backend and `vite` dev server already running, e.g.
//   APP_URL=http://localhost:5101 npm run screenshots
// Exercises: guest login, both tabs, add/remove ticker, detail dialog
// (focus trap + Escape), at 375 / 768 / 1280 px, and fails on console errors.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const APP_URL = process.env.APP_URL || "http://localhost:5173";
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/screenshots");
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "mobile", width: 375, height: 812 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 860 },
];

const errors = [];
const check = (cond, msg) => {
  if (!cond) throw new Error(`Check failed: ${msg}`);
  console.log(`  ok  ${msg}`);
};

const browser = await chromium.launch();
try {
  for (const vp of VIEWPORTS) {
    console.log(`\n[${vp.name} ${vp.width}x${vp.height}]`);
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, reducedMotion: "reduce" });
    const page = await context.newPage();
    page.on("console", (msg) => msg.type() === "error" && errors.push(`${vp.name}: ${msg.text()}`));
    page.on("pageerror", (err) => errors.push(`${vp.name}: ${err.message}`));

    await page.goto(APP_URL);
    await page.getByText("API online").waitFor({ timeout: 15000 });
    check(true, "login page shows API status");
    await page.screenshot({ path: `${OUT}/login-${vp.name}.png`, fullPage: true });

    const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
    check(scrollW <= vp.width, `no horizontal scroll on login (${scrollW}px)`);

    await page.getByRole("button", { name: "Try it as a guest" }).click();
    await page.getByRole("tab", { name: /All Stocks/ }).waitFor();
    check(await page.getByText("Guest", { exact: true }).isVisible(), "guest session is labelled");
    await page.getByText("Top attention").waitFor();

    // Wait for a second backend poll so sparklines have >= 2 points.
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/all-stocks-${vp.name}.png`, fullPage: vp.name !== "desktop" });

    const dashW = await page.evaluate(() => document.documentElement.scrollWidth);
    check(dashW <= vp.width, `no horizontal scroll on dashboard (${dashW}px)`);

    // Watchlist tab: add + remove a ticker.
    await page.getByRole("tab", { name: /My Watchlist/ }).click();
    await page.getByLabel("Ticker symbol to add").fill("AMD");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("button", { name: "Remove AMD from watchlist" }).first().waitFor();
    check(true, "added AMD to the watchlist");
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/watchlist-${vp.name}.png`, fullPage: vp.name !== "desktop" });

    await page.getByLabel("Ticker symbol to add").fill("BAD TICKER");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.locator("#add-error").waitFor();
    check(true, "invalid ticker shows an inline error");

    await page.getByRole("button", { name: "Remove AMD from watchlist" }).first().click();
    await page.getByRole("button", { name: "Remove AMD from watchlist" }).waitFor({ state: "detached" });
    check(true, "removed AMD from the watchlist");

    // Detail dialog.
    await page.getByRole("button", { name: "AAPL: open details" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByText("Related Companies").waitFor();
    check(await dialog.getByText("Apple Inc").first().isVisible(), "detail dialog shows company profile");
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/stock-detail-${vp.name}.png` });
    for (let i = 0; i < 25; i++) await page.keyboard.press("Tab");
    check(await dialog.evaluate((d) => d.contains(document.activeElement)), "focus stays trapped inside the dialog");
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    check(true, "Escape closes the dialog");

    if (vp.name === "desktop") {
      await page.getByRole("button", { name: "Switch to light mode" }).click();
      await page.getByRole("tab", { name: /All Stocks/ }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/all-stocks-light-desktop.png` });
      await page.getByRole("button", { name: "Switch to dark mode" }).click();
    }

    await page.getByRole("button", { name: "Log out" }).click();
    await page.getByRole("button", { name: "Try it as a guest" }).waitFor();
    check(true, "log out returns to the login page");
    await context.close();
  }
} finally {
  await browser.close();
}

if (errors.length) {
  console.error("\nConsole errors:\n" + errors.join("\n"));
  process.exit(1);
}
console.log(`\nAll journeys passed with no console errors. Screenshots in ${OUT}`);
