import { chromium } from "playwright";
import { mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "screenshots");
const BASE = process.env.BASE_URL || "http://127.0.0.1:3457";

const VIEWS = [
  { tab: "bl", file: "blacklist", wait: 900 },
  { tab: "fr", file: "friends", wait: 900 },
  { tab: "st", file: "settings", wait: 900 },
];

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 1280, height: 900 },
  deviceScaleFactor: 2,
});

await page.goto(`${BASE}/index.html`, { waitUntil: "networkidle", timeout: 60000 });
await page.evaluate(() => {
  Object.keys(localStorage)
    .filter((k) => k.startsWith("pubg_scout"))
    .forEach((k) => localStorage.removeItem(k));
});
await page.reload({ waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(600);

for (const { tab, file, wait } of VIEWS) {
  if (tab !== "bl") {
    await page.click(`[data-tab="${tab}"]`, { timeout: 15000 });
    await page.waitForFunction(
      (t) => {
        const panel = document.getElementById(`panel-${t}`);
        return panel && !panel.hidden;
      },
      tab,
      { timeout: 15000 }
    );
  }
  await page.waitForTimeout(wait);
  const outFile = join(OUT, `${file}.png`);
  await page.screenshot({ path: outFile, fullPage: false });
  console.log("saved", outFile);
}

await browser.close();
