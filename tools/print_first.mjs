/**
 * Printing the first time: the paper is on the page before the press, so the first press of
 * "Print 3 souches" prints what the second one used to.
 *
 * The browser's print dialog cannot be driven from here, so the harness replaces `window.print`
 * and records what the page held at the moment it was called — how many sheets, and which paper
 * was asked for — then renders the print media to see what the printer would have taken.
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/print_first.mjs \
 *     "http://127.0.0.1:3000/" .work/print_first 1440 900
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/print_first";
const w = parseInt(process.argv[4] || "1440", 10);
const h = parseInt(process.argv[5] || "900", 10);

const browser = await puppeteer.launch({
  args: [...chromium.args, "--force-color-profile=srgb"],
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

/* the stub, installed before the app boots */
await page.evaluateOnNewDocument(() => {
  window.__prints = [];
  window.print = () => {
    const sheets = [...document.querySelectorAll(".print-sheet")];
    window.__prints.push({
      count: sheets.length,
      papers: sheets.map((sheet) => sheet.dataset.printMode),
      asked: document.body.dataset.print ?? "(none)",
    });
  };
});

const delay = (ms = 400) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await delay(250);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};

const prints = () => page.evaluate(() => window.__prints);

/** what the printer would take, read under the print media */
const paper = async () => {
  await page.emulateMediaType("print");
  const state = await page.evaluate(() => {
    const sheets = [...document.querySelectorAll(".print-sheet")];
    return {
      sheets: sheets.length,
      taken: sheets
        .filter((sheet) => getComputedStyle(sheet).display !== "none")
        .map((sheet) => sheet.dataset.printMode),
    };
  });
  await page.emulateMediaType(null);
  return state;
};

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// a visit with a medicine on it
await page.click("button::-p-text(My patients)");
await delay(350);
await page.click("main section ul li button");
await delay(450);
await page.click("button::-p-text(New consultation)");
await delay(400);
await page.click("#consultation-reason");
await delay(250);
await page.click('[role="listbox"] li::-p-text(Blood pressure check)');
await delay(250);
await page.click('[role="dialog"] button[type="submit"]');
await delay(700);
await page.click('[role="tab"]::-p-text(Prescription)');
await delay(400);
await page.select('[aria-label="Medicine"]', "1");
await delay(200);
await page.click('form button[type="submit"]');
await delay(500);

console.log("before any press", JSON.stringify(await paper()));
console.log(
  "sheets on the page",
  JSON.stringify(
    await page.evaluate(() =>
      [...document.querySelectorAll(".print-sheet")].map(
        (s) => s.dataset.printMode,
      ),
    ),
  ),
);

// the first press: three souches, and the sheets must already be there when print is called
await page.click('button[aria-label="Print the three souches"]');
await delay(600);
console.log("first press", JSON.stringify((await prints())[0]));
console.log("paper after first press", JSON.stringify(await paper()));
await page.emulateMediaType("print");
await page.screenshot({
  path: `${dir}/01-first-souches-press.png`,
  fullPage: false,
});
await page.emulateMediaType(null);
console.log("shot 01-first-souches-press");

// the pad, from the same window, with no press before it since the visit opened
await page.click("button::-p-text(Print)");
await delay(600);
console.log("plain press", JSON.stringify((await prints())[1]));
console.log("paper after plain press", JSON.stringify(await paper()));
await page.emulateMediaType("print");
await page.screenshot({ path: `${dir}/02-plain-press.png`, fullPage: false });
await page.emulateMediaType(null);
console.log("shot 02-plain-press");

await shot("03-back-on-screen");

// a second souches press still prints three
await page.click('button[aria-label="Print the three souches"]');
await delay(600);
console.log("second souches press", JSON.stringify((await prints())[2]));

// a fresh window: the very first press of souches again, on a visit that has never printed
await page.reload({ waitUntil: "networkidle0" });
await enterApp(page);
await page.click("button::-p-text(My patients)");
await delay(350);
const rows = await page.$$("main section ul li button[title]");
await rows[1].click();
await delay(450);
await page.click("button::-p-text(New consultation)");
await delay(400);
await page.click("#consultation-reason");
await delay(250);
await page.click('[role="listbox"] li::-p-text(Blood pressure check)');
await delay(250);
await page.click('[role="dialog"] button[type="submit"]');
await delay(700);
await page.click('[role="tab"]::-p-text(Prescription)');
await delay(400);
await page.select('[aria-label="Medicine"]', "2");
await delay(200);
await page.click('form button[type="submit"]');
await delay(500);
await page.click('button[aria-label="Print the three souches"]');
await delay(600);
console.log("fresh window, first press", JSON.stringify((await prints())[0]));

await browser.close();
console.log("done");
