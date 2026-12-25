/**
 * The traitement chronique is the cabinet's, not one doctor's: any doctor signed in may renew, stop
 * or change a line, the action is signed with the one who took it, and the timeline keeps the names.
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/chronic_cabinet.mjs \
 *     "http://127.0.0.1:3000/" .work/chronic_cabinet 1440 900
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/chronic_cabinet";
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

const delay = (ms = 400) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await delay(280);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};

/** the window: its header line, the treatment card, and every line of the timeline */
const windowState = () =>
  page.evaluate(() => {
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const head = clean(document.querySelector("main section > section > div"));
    const cards = [
      ...document.querySelectorAll("main section div.rounded-\\[10px\\]"),
    ];
    const timeline = cards
      .find((card) => clean(card).startsWith("Timeline"))
      ?.querySelector("ol");
    return {
      head,
      treatment: clean(
        cards.find((card) => clean(card)?.startsWith("The treatment")),
      ).slice(0, 260),
      actions: timeline ? clean(timeline.parentElement) : null,
      lines: timeline
        ? [...timeline.querySelectorAll("li")].map((li) => clean(li))
        : [],
    };
  });

const toast = () =>
  page.evaluate(() =>
    document
      .querySelector("[aria-live='polite'] p")
      ?.textContent.replace(/\s+/g, " ")
      .trim(),
  );

const openPatient = async (name) => {
  await page.click("button::-p-text(My patients)");
  await delay(450);
  const rows = await page.$$("main section ul li button[title]");
  for (const row of rows) {
    const text = await row.evaluate((node) => node.textContent);
    if (text.includes(name)) {
      await row.click();
      await delay(600);
      return;
    }
  }
  throw new Error(`no patient row for ${name}`);
};

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// Sofia Rossi: her treatment was written by Dr. Sophie Bennett, who follows her
await openPatient("Sofia Rossi");
await shot("01-record");
console.log(
  "record row",
  JSON.stringify(
    await page.evaluate(() =>
      [...document.querySelectorAll("main section ul li")]
        .map((row) => row.textContent.replace(/\s+/g, " ").trim())
        .find((text) => text.startsWith("Rx")),
    ),
  ),
);

await page.click('button[aria-label^="Open the traitement chronique"]');
await delay(650);
await shot("02-window");
console.log("before", JSON.stringify(await windowState()));

// the signed-in doctor takes the next action on another doctor's treatment
await page.click("button[aria-label='Renew Ventoline 100 µg spray']");
await delay(600);
await shot("03-renewed");
console.log("toast", JSON.stringify(await toast()));
console.log("after", JSON.stringify(await windowState()));

// the record says who moved it, and the row reopens on the same timeline
await page.click("button::-p-text(Patient record)");
await delay(600);
console.log(
  "record row after",
  JSON.stringify(
    await page.evaluate(() =>
      [...document.querySelectorAll("main section ul li")]
        .map((row) => row.textContent.replace(/\s+/g, " ").trim())
        .find((text) => text.startsWith("Rx")),
    ),
  ),
);

// and Amira's treatment already carries two doctors of the cabinet
await openPatient("Amira Haddad");
await page.click('button[aria-label^="Open the traitement chronique"]');
await delay(650);
await shot("04-two-doctors");
console.log(
  "amira timeline",
  JSON.stringify(
    await page.evaluate(() =>
      [...document.querySelectorAll("ol > li")].map((li) =>
        li.textContent.replace(/\s+/g, " ").trim(),
      ),
    ),
  ),
);
console.log(
  "amira heading",
  JSON.stringify(
    await page.evaluate(() => {
      const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
      const card = [...document.querySelectorAll("main section div")].find(
        (node) => clean(node)?.startsWith("Timeline"),
      );
      return clean(card)?.slice(0, 120);
    }),
  ),
);

await browser.close();
console.log("done");
