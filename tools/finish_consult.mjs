/**
 * A visit that is started and then finished.
 *
 * "Start consultation" opens the visit with both of its tabs already there — Consultation and
 * Prescription — so the doctor never has to add the pad by hand. "Finish consultation" closes it:
 * the visit is stamped with the minute it ended, the record keeps it as a finished visit instead of
 * one in progress, and a visit with nothing in it asks once before it files an empty row.
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/finish_consult.mjs \
 *     "http://127.0.0.1:3000/" .work/finish_consult 1440 900
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/finish_consult";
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

const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await delay(350);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};

/** the window's tabs, its status pill, and the finish control */
const view = () =>
  page.evaluate(() => ({
    tabs: [...document.querySelectorAll('[role="tab"]')].map(
      (tab) => `${tab.textContent.trim()}:${tab.getAttribute("aria-selected")}`,
    ),
    pill: document
      .querySelector('[role="tablist"][aria-label="Consultation tabs"]')
      ?.parentElement?.parentElement?.querySelector("span.ml-auto")
      ?.innerText.replace(/\s+/g, " ")
      .trim(),
    overflow: [document.documentElement.scrollWidth, window.innerWidth],
    finish: [...document.querySelectorAll("button")]
      .map((b) => b.innerText.replace(/\s+/g, " ").trim())
      .filter((text) => /Finish|Keep going/.test(text)),
  }));

/** the record's row for the visit */
const row = () =>
  page.evaluate(() =>
    [...document.querySelectorAll("li button")]
      .map((b) => b.innerText.replace(/\s+/g, " ").trim())
      .find((text) => /Blood pressure check/.test(text)),
  );

const toast = () =>
  page.evaluate(() =>
    document
      .querySelector("div[aria-live='polite'] p")
      ?.textContent.trim()
      ?.slice(0, 120),
  );

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

await page.click("button::-p-text(My patients)");
await delay(400);
await page.click("main section ul li button");
await delay(500);
await page.click("button::-p-text(New consultation)");
await delay(400);
await page.click("#consultation-reason");
await delay(300);
await page.click('[role="listbox"] li::-p-text(Blood pressure check)');
await delay(250);
await page.click('[role="dialog"] button[type="submit"]');
await delay(700);

// both tabs, from the first minute
await shot("01-started");
console.log("started", JSON.stringify(await view()));

// an empty visit asks before it files anything
await page.click("button::-p-text(Finish consultation)");
await delay(400);
await shot("02-empty-confirm");
console.log("empty", JSON.stringify(await view()));
await page.click("button::-p-text(Keep going)");
await delay(300);
console.log("kept", JSON.stringify(await view()));

// put something on the visit, then finish it
await page.click("#consultation-diagnosis");
await page.type("#consultation-diagnosis", "hyper");
await delay(300);
await page.click('[role="listbox"] li::-p-text(Essential hypertension)');
await delay(300);
await page.keyboard.press("Escape");
await delay(250);
await shot("03-recorded");
console.log("recorded", JSON.stringify(await view()));

await page.click("button::-p-text(Finish consultation)");
await delay(700);
await shot("04-finished");
console.log("toast", JSON.stringify(await toast()));
console.log("record", JSON.stringify(await row()));

// the visit opens again with its finished stamp on it
await page.click("li button::-p-text(Blood pressure check)");
await delay(600);
await shot("05-reopened");
console.log("reopened", JSON.stringify(await view()));
await page.keyboard.press("Escape");
await delay(400);

await browser.close();
console.log("done");
