/**
 * Ordonnance express: a prescription filed for a patient without a consultation behind it. The
 * sheet is the act — signed, numbered, on the record — and nothing else is opened.
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/express.mjs \
 *     "http://127.0.0.1:3000/" .work/express 1440 900
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/express";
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

const toast = () =>
  page.evaluate(() =>
    document
      .querySelector("[aria-live='polite'] p")
      ?.textContent.replace(/\s+/g, " ")
      .trim(),
  );

/** the window: who it is for, the safety band, the pad, the prescriber and the reason */
const sheet = () =>
  page.evaluate(() => {
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const body = document.querySelector("main section");
    return {
      heading: clean(body?.querySelector("h2")),
      title: [...(body?.querySelectorAll("span") ?? [])]
        .map(clean)
        .find((text) => text?.startsWith("Ordonnance express")),
      onPad: [...(body?.querySelectorAll("ol li") ?? [])].map(clean),
      count: [...(body?.querySelectorAll("p,span") ?? [])]
        .map(clean)
        .find((text) => /^\d+ medicines? · N°\d+$/.test(text)),
      doctor: document.querySelector('[aria-label="Signed by"]')?.value,
      reasons: [...document.querySelectorAll('[role="radio"]')].map(
        (radio) =>
          `${radio.textContent.trim()}:${radio.getAttribute("aria-checked")}`,
      ),
      running: [...(body?.querySelectorAll("ul li") ?? [])]
        .map(clean)
        .filter((text) => text?.includes("—")),
      models: [
        ...document.querySelectorAll("button[aria-label^='Use the']"),
      ].map((button) => button.getAttribute("aria-label")),
      file: [...(body?.querySelectorAll("button") ?? [])]
        .map(clean)
        .find((text) => text === "File the prescription"),
      fileDisabled: [...(body?.querySelectorAll("button") ?? [])].find(
        (text) => clean(text) === "File the prescription",
      )?.disabled,
      over: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

const openPatient = async (index) => {
  await page.click("button::-p-text(My patients)");
  await delay(400);
  const rows = await page.$$("main section ul li button[title]");
  await rows[index].click();
  await delay(550);
};

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);
await openPatient(0);
await shot("01-record");
console.log(
  "entry",
  JSON.stringify(
    await page.evaluate(() => {
      const button = [...document.querySelectorAll("button")].find((item) =>
        item.textContent.includes("Ordonnance express"),
      );
      return {
        present: !!button,
        disabled: button?.getAttribute("aria-disabled"),
        title: button?.getAttribute("title"),
      };
    }),
  ),
);

// the sheet opens on the record's place, with the patient, their allergies and their treatment
await page.click("button::-p-text(Ordonnance express)");
await delay(500);
await shot("02-sheet");
console.log("sheet", JSON.stringify(await sheet()));

// nothing on it: nothing to file
await page.click("button::-p-text(File the prescription)");
await delay(300);
console.log(
  "empty submit",
  JSON.stringify({
    toast: await toast(),
    stillHere: (await sheet()).heading,
  }),
);

// the running treatment, in one press
await page.click("button::-p-text(Bring the 2 lines onto the sheet)");
await delay(450);
console.log(
  "running",
  JSON.stringify({ toast: await toast(), sheet: await sheet() }),
);

// a model of the prescriber's own, at the dose it carries
await page.click('button[aria-label^="Use the Gastrite"]');
await delay(450);
console.log(
  "model",
  JSON.stringify({ toast: await toast(), pad: (await sheet()).onPad }),
);

// one medicine typed in, and the same one refused
await page.select('[aria-label="Medicine"]', "11");
await page.click('[aria-label="Posology"]');
await page.type('[aria-label="Posology"]', "1 gél 3 fois par jour");
await page.click("button::-p-text(Add)");
await delay(400);
await page.select('[aria-label="Medicine"]', "11");
await page.click("button::-p-text(Add)");
await delay(300);
console.log(
  "typed",
  JSON.stringify({
    error: await page.evaluate(() =>
      document
        .querySelector("form [role=alert]")
        ?.textContent.replace(/\s+/g, " ")
        .trim(),
    ),
    pad: (await sheet()).onPad,
  }),
);

// another doctor signs it, and the reason says why it was issued
await page.select('[aria-label="Signed by"]', "m-2");
await page.click('[role="radio"]::-p-text(Repeat)');
await page.click('[aria-label="Printed under the sheet"]');
await page.type(
  '[aria-label="Printed under the sheet"]',
  "Renouvellement à distance, traitement stable depuis six mois",
);
await shot("03-filled");
console.log("filled", JSON.stringify(await sheet()));

// the printer takes the practice's own pad, numbered with this sheet's number
await page.click("button::-p-text(Print)");
await delay(600);
await page.emulateMediaType("print");
await delay(500);
await shot("03b-print");
console.log(
  "print",
  JSON.stringify(
    await page.evaluate(() => {
      const sheet = document.querySelector(".print-sheet");
      const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
      return {
        present: Boolean(sheet),
        name: clean(sheet)?.includes("HADDAD Amira"),
        number: [...(sheet?.querySelectorAll("*") ?? [])]
          .map(clean)
          .find((text) => text?.startsWith("ORDONNANCE")),
        lines: [...(sheet?.querySelectorAll("ol li") ?? [])].length,
        mode: sheet?.getAttribute("data-print-mode"),
      };
    }),
  ),
);
await page.emulateMediaType("screen");
await delay(300);
await shot("03c-after-print");

// filed: the record takes it, the window closes
await page.click("button::-p-text(File the prescription)");
await delay(700);
await shot("04-filed");
console.log(
  "filed",
  JSON.stringify({
    toast: await toast(),
    back: await page.evaluate(() => ({
      record: [...document.querySelectorAll("h2")].map((h2) =>
        h2.textContent.trim(),
      ),
      first: document
        .querySelector("section ol li, section ul li")
        ?.textContent.replace(/\s+/g, " ")
        .trim()
        .slice(0, 90),
      prescription: [...document.querySelectorAll("button,li,div")]
        .map((node) => node.textContent?.replace(/\s+/g, " ").trim())
        .find((text) => text?.startsWith("Ordonnance express · repeat")),
    })),
  }),
);

// no consultation was opened by it
console.log(
  "no visit",
  JSON.stringify(
    await page.evaluate(() => ({
      consultTab: [...document.querySelectorAll('[role="tab"]')].map((tab) =>
        tab.textContent.trim(),
      ),
      recordTabs: document.querySelectorAll('[role="tablist"] [role="tab"]')
        .length,
      appointments: document.body.textContent.includes("started"),
    })),
  ),
);

// the same sheet again from the record, with the counter moved on
await page.click("button::-p-text(Ordonnance express)");
await delay(500);
console.log(
  "second sheet",
  JSON.stringify({
    serial: (await sheet()).count,
    pad: (await sheet()).onPad,
  }),
);
await page.click("button::-p-text(Cancel)");
await delay(400);
console.log(
  "cancelled",
  JSON.stringify(
    await page.evaluate(() => ({
      record: Boolean(
        document.querySelector('button[aria-label^="Add an allergy to"]'),
      ),
    })),
  ),
);

await browser.close();
