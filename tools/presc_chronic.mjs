/**
 * The traitement chronique among the previous prescriptions: it reads as the newest ordonnance on
 * file, opens to what is running and what was done to it, and puts its medicines back on the pad.
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/presc_chronic.mjs \
 *     "http://127.0.0.1:3000/" .work/presc_chronic 1440 900
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/presc_chronic";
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
  await delay(300);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};

/** the Previous prescriptions card: its count, its rows, and what the open one holds */
const panel = () =>
  page.evaluate(() => {
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const heading = [...document.querySelectorAll("p")].find(
      (node) => clean(node) === "Previous prescriptions",
    );
    const card = heading?.parentElement?.parentElement;
    if (!card) return null;
    const rows = [...card.querySelectorAll("ul > li")];
    return {
      count: clean(heading.parentElement.querySelector("span")),
      rows: rows.map((row) => clean(row)),
      lines: [...card.querySelectorAll("ul ul li")].map((li) => clean(li)),
      renew: clean(
        [...card.querySelectorAll("button")].find((button) =>
          clean(button).startsWith("Renew all"),
        ),
      ),
      onPrescription: clean(
        [...document.querySelectorAll("p")].find(
          (node) => clean(node) === "On the prescription",
        )?.parentElement,
      ),
    };
  });

const toast = () =>
  page.evaluate(() =>
    document
      .querySelector("[aria-live='polite'] p")
      ?.textContent.replace(/\s+/g, " ")
      .trim(),
  );

/** a visit on the patient at `index` in My patients, with the prescription tab open */
const openPrescriptions = async (index) => {
  await page.click("button::-p-text(My patients)");
  await delay(400);
  const rows = await page.$$("main section ul li button[title]");
  await rows[index].click();
  await delay(550);
  await page.click("button::-p-text(New consultation)");
  await delay(400);
  await page.click("#consultation-reason");
  await delay(250);
  await page.click('[role="listbox"] li::-p-text(Blood pressure check)');
  await delay(250);
  await page.click('[role="dialog"] button[type="submit"]');
  await delay(700);
  /* the visit opens with the prescription beside it: one press on its tab */
  await page.click('[role="tab"]::-p-text(Prescription)');
  await delay(400);
};

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

await openPrescriptions(0);
await shot("01-panel");
console.log("panel", JSON.stringify(await panel()));

await page.click(
  'button[aria-label^="Open the ordonnance of the traitement chronique"]',
);
await delay(450);
await shot("02-open");
console.log("open", JSON.stringify(await panel()));

await page.click("button::-p-text(Renew all 2 on this prescription)");
await delay(500);
await shot("03-renewed");
console.log(
  "renewed",
  JSON.stringify({ toast: await toast(), panel: await panel() }),
);

// a treatment whose medicines have all been stopped still reads, without a Renew
await page.reload({ waitUntil: "networkidle0" });
await enterApp(page);
await page.click("button::-p-text(My patients)");
await delay(400);
const rows = await page.$$("main section ul li button[title]");
await rows[0].click();
await delay(550);
await page.click('button[aria-label^="Open the traitement chronique"]');
await delay(600);
await page.click('button[aria-label="Stop Amlor 5 mg gél"]');
await delay(400);
await page.click('button[aria-label="Stop Metformin 1 g tabl"]');
await delay(400);
await page.click("button::-p-text(Patient record)");
await delay(500);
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
await page.click(
  'button[aria-label^="Open the ordonnance of the traitement chronique"]',
);
await delay(450);
await shot("05-stopped");
console.log("stopped", JSON.stringify(await panel()));

// a patient with no treatment of their own: the list is the prescriptions alone
await page.reload({ waitUntil: "networkidle0" });
await enterApp(page);
await openPrescriptions(1);
await shot("04-no-treatment");
console.log("second patient", JSON.stringify(await panel()));

await browser.close();
console.log("done");
