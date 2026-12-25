/** Drives the patient panel: search, paging, empty state, and a new record landing on page one. */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/patients";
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
    rows: [...document.querySelectorAll("li button[title]")].map(
      (b) => b.getAttribute("title").split(" ·")[0],
    ),
    count: document.body.textContent.match(
      /(\d+) of (\d+) patients match[^”]*”([^”]*)”/,
    )?.[0],
    total: document.body.textContent.match(/(\d+) patients(?! under)/)?.[0],
    showing: [
      ...document.querySelectorAll("nav[aria-label='Patients pagination'] p"),
    ][0]?.textContent.trim(),
    current: document
      .querySelector(
        'nav[aria-label="Patients pagination"] [aria-current="page"]',
      )
      ?.textContent.trim(),
    pages: [
      ...document.querySelectorAll(
        'nav[aria-label="Patients pagination"] button[aria-label^="Page"]',
      ),
    ].map((b) => b.textContent.trim()),
    prevDisabled: document.querySelector('button[aria-label="Previous page"]')
      ?.disabled,
    nextDisabled: document.querySelector('button[aria-label="Next page"]')
      ?.disabled,
    bar: [...document.querySelectorAll("div.bg-navy")]
      .pop()
      ?.innerText.replace(/\n/g, " | "),
  }));

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);
await page.click("button::-p-text(My patients)");
await shot("01-page-one");
console.log("page 1", JSON.stringify(await read()));

await page.click('button[aria-label="Next page"]');
await shot("02-page-two");
console.log("page 2", JSON.stringify(await read()));

await page.type('input[aria-label="Search patients"]', "diab");
await shot("03-search");
console.log("search diab", JSON.stringify(await read()));

await page.type('input[aria-label="Search patients"]', "zzz");
await shot("04-no-match");
console.log("no match", JSON.stringify(await read()));

await page.click("button::-p-text(Clear search)");
/* the last page, whatever the rows-per-page setting makes it */
const last = await page.evaluate(() =>
  [...document.querySelectorAll('nav[aria-label="Patients pagination"] button')]
    .map((b) => b.getAttribute("aria-label"))
    .filter((label) => label?.startsWith("Page "))
    .pop(),
);
await page.click(`button[aria-label="${last}"]`);
await shot("05-last-page");
console.log("last page", JSON.stringify(await read()));

// a new record lands on page one
await page.click("section button::-p-text(Add patient)");
await page.type("#firstName", "Zineb");
await page.type("#lastName", "Ferhat");
await page.$eval("#dob", (el) => {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  ).set;
  setter.call(el, "1990-06-02");
  el.dispatchEvent(new Event("input", { bubbles: true }));
});
await page.select("#sex", "Female");
await page.type("#phone", "+213 661 12 34 56");
await page.select("#condition", "Migraine");
await page.click('[role="dialog"] input[name="consent"]');
await page.click('[role="dialog"] button[type="submit"]');
await shot("06-added");
console.log("added", JSON.stringify(await read()));

await browser.close();
console.log("done");
