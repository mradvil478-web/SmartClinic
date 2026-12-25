/** Drives the team page: role filters, add-member dialog, validation, save. */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/team";
const w = parseInt(process.argv[4] || "1440", 10);
const h = parseInt(process.argv[5] || "900", 10);

const browser = await puppeteer.launch({
  args: [...chromium.args, "--hide-scrollbars", "--force-color-profile=srgb"],
  executablePath: await chromium.executablePath(),
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror:", e.message));
page.on(
  "console",
  (m) => m.type() === "error" && console.log("console error:", m.text()),
);

const shot = async (name) => {
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};
const read = () =>
  page.evaluate(() => ({
    filter: document
      .querySelector('[aria-label="Filtrer par rôle"] [aria-pressed="true"]')
      ?.textContent.trim(),
    role: document
      .querySelector('[role="dialog"] [role="radio"][aria-checked="true"]')
      ?.textContent.trim(),
    unitLabel: [...document.querySelectorAll('[role="dialog"] label')].map(
      (l) => l.textContent.trim(),
    ),
    dialog: Boolean(document.querySelector('[role="dialog"]')),
    focused: document.activeElement?.id,
    rows: [...document.querySelectorAll("li button[title]")].map(
      (b) => b.getAttribute("title").split(" ·")[0],
    ),
    errors: [...document.querySelectorAll('[id^="err-"]')].map((e) =>
      e.textContent.trim(),
    ),
    bar: [...document.querySelectorAll("div.bg-navy")]
      .pop()
      ?.innerText.replace(/\n/g, " | "),
    toast: document.querySelector('[aria-live="polite"]')?.textContent.trim(),
    overflow: [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ],
  }));

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);
await page.click("button::-p-text(Équipe)");
await shot("01-team");
console.log("team", JSON.stringify(await read()));

// the roster has two jobs, and the pills say so
console.log(
  "roles",
  JSON.stringify(
    await page.$$eval('[aria-label="Filtrer par rôle"] button', (list) =>
      list.map((b) => b.textContent.replace(/\s+/g, " ").trim()),
    ),
  ),
);
await page.click('[aria-label="Filtrer par rôle"] button::-p-text(Infirmiers)');
await shot("02-nurses");
console.log("nurses", JSON.stringify(await read()));

await page.click('[aria-label="Filtrer par rôle"] button::-p-text(Tout le monde)');
await page.click("section button::-p-text(Ajouter membre)");
await shot("03-dialog");
console.log("dialog", JSON.stringify(await read()));

await page.click('[role="dialog"] button[type="submit"]');
await shot("04-errors");
console.log("errors", JSON.stringify(await read()));

await page.click('[role="dialog"] [role="radio"]::-p-text(Infirmier)');
await page.type("#memberFirstName", "Samir");
await page.type("#memberLastName", "Ould");
await page.type("#memberRole", "Soins infirmiers");
await page.type("#memberEmail", "s.ould@healthcover.co");
await page.type("#memberPhone", "+213 662 10 20 30");
await shot("05-filled");
console.log("filled", JSON.stringify(await read()));

await page.click('[role="dialog"] button[type="submit"]');
await shot("06-added");
console.log("added", JSON.stringify(await read()));

await page.keyboard.press("Escape");
await shot("07-persisted");
console.log("done");
await browser.close();
