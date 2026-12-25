/**
 * Drives the dashboard's interactions and screenshots each state.
 *   node tools/interact.mjs <url> <out-dir> [width] [height]
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/interact";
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
page.on("console", (m) => {
  if (m.type() === "error") console.log("console error:", m.text());
});

const shot = async (name) => {
  await new Promise((r) => setTimeout(r, 450));
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);
await page.evaluate(() => document.fonts.ready);
await new Promise((r) => setTimeout(r, 600));

// the app opens on the dashboard — the clinic's morning; the call screen is Teleconsultation
await shot("00-dashboard");
await page.click('nav[aria-label="Primary"] button::-p-text(Teleconsultation)');
await new Promise((r) => setTimeout(r, 500));
await shot("01-initial");

// the clock is running
const t1 = await page.$eval("#t-timer", (el) => el.textContent);
await new Promise((r) => setTimeout(r, 2200));
const t2 = await page.$eval("#t-timer", (el) => el.textContent);
console.log("timer", t1, "->", t2, t1 !== t2 ? "TICKS" : "STATIC");

// mute + camera off
await page.click('button[aria-label="Unmute microphone"]');
await page.click('button[aria-label="Camera"]');
await shot("02-muted-camera-off");

// completed tab
await page.click('[role="tab"]:nth-of-type(2)');
await shot("03-completed-tab");

// back to planned, pick a row
await page.click('[role="tab"]:nth-of-type(1)');
const rows = await page.$$('[role="listitem"] button[aria-pressed]');
await rows[1].click();
await shot("04-row-selected");

// search
await page.click('button[aria-label="Search"]');
await page.type('input[type="search"]', "derm");
await shot("05-search");
await page.keyboard.press("Escape");

// notifications
await page.click('button[aria-label^="Notifications"]');
await shot("06-notifications");
await page.keyboard.press("Escape");
await page.click('button[aria-label^="Notifications"]');

// end the call, then call back
await page.click('button[aria-label="End call"]');
await shot("07-call-ended");
await page.click("button::-p-text(Call back)");
await shot("08-called-back");

// promo purchase
await page.click("button::-p-text(Buy for $100.00)");
await shot("09-purchased");

// header nav: the other sections are mock screens, the back link returns to the dashboard
await page.click("button::-p-text(Schedule)");
await shot("10-nav-schedule");
await page.click("button::-p-text(Back to Teleconsultation)");
await shot("11-back-to-dashboard");
console.log(
  "back lands on",
  await page.evaluate(() =>
    document.querySelector("main section h2")?.textContent.trim(),
  ),
);

// patient panel: open the add-patient dialog
await page.click("button::-p-text(My patients)");
await shot("12-patients");
await page.click("section button::-p-text(Add patient)");
await shot("13-add-patient");
await page.keyboard.press("Escape");
await shot("14-back-to-panel");

// La vue globale Documents est retirée ; le dossier patient garde ses pièces.
console.log("documents navigation removed", await page.$("button::-p-text(Documents)") === null);

// team roster
await page.click("button::-p-text(Team)");
await shot("17-team");
await page.click('[aria-label="Filter by role"] button::-p-text(Nurses)');
await shot("18-team-nurses");

// the waiting board: call the next patient through
await page.click("button::-p-text(Waiting)");
await shot("19-waiting");
await page.click("button::-p-text(Call next)");
await shot("20-waiting-called");

await browser.close();
console.log("done");
