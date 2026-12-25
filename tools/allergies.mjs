/**
 * Allergies and pathologies on the patient record: the two Add buttons open a sheet of their own,
 * the sheet files what it is told, the record shows it, keeps it, and gives it back.
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/allergies.mjs \
 *     "http://127.0.0.1:3000/" .work/allergies 1440 900
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/allergies";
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

/** the allergies block on the record: its chips, its count, and what sits under the heading */
const block = () =>
  page.evaluate(() => {
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const heading = [...document.querySelectorAll("h3")].find(
      (h3) => clean(h3) === "Allergies",
    );
    const row = heading?.parentElement;
    const next = row?.nextElementSibling;
    return {
      count: clean(row?.querySelector("span")),
      chips: [...(next?.querySelectorAll("li") ?? [])].map(clean),
      empty: next?.tagName === "P" ? clean(next) : null,
      add: [...(row?.querySelectorAll("button") ?? [])]
        .map((button) => button.getAttribute("aria-label"))
        .find((label) => label?.startsWith("Add an allergy to")),
      field: Boolean(document.querySelector("#record-allergy")),
    };
  });

/** the pathologies card: how many are active, who is on it, and its Add */
const pathologies = () =>
  page.evaluate(() => {
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const heading = [...document.querySelectorAll("h3")].find(
      (h3) => clean(h3) === "Pathologies",
    );
    const row = heading?.parentElement;
    const next = row?.nextElementSibling;
    return {
      count: clean(row?.querySelector("span")),
      chips: [...(next?.querySelectorAll("li") ?? [])].map(clean),
      empty: next?.tagName === "P" ? clean(next) : null,
      add: [...(row?.querySelectorAll("button") ?? [])]
        .map((button) => button.getAttribute("aria-label"))
        .find((label) => label?.startsWith("Record a pathology")),
    };
  });

/** the sheet on top of the record: what it asks, what it offers, what it refuses */
const sheet = () =>
  page.evaluate(() => {
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog) return { open: false };
    return {
      open: true,
      title: clean(dialog.querySelector("h2")),
      subtitle: clean(dialog.querySelector("h2")?.nextElementSibling),
      labels: [...dialog.querySelectorAll("label")].map(clean),
      suggestions: [...dialog.querySelectorAll("ul button")].map(clean),
      onFile: clean(
        [...dialog.querySelectorAll("p")].find((p) =>
          clean(p)?.startsWith("On file already"),
        ),
      ),
      errors: [...dialog.querySelectorAll("p[id^='err-']")].map(clean),
      footer: clean(dialog.querySelector("form > div:last-child")),
    };
  });

const toast = () =>
  page.evaluate(() =>
    document
      .querySelector("[aria-live='polite'] p")
      ?.textContent.replace(/\s+/g, " ")
      .trim(),
  );

const openPatient = async (index) => {
  await page.click("button::-p-text(My patients)");
  await delay(400);
  const rows = await page.$$("main section ul li button[title]");
  await rows[index].click();
  await delay(550);
};

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// Amira Haddad opens with one allergy and one active pathology on file
await openPatient(0);
await shot("01-record");
console.log("record", JSON.stringify(await block()));
console.log("pathologies", JSON.stringify(await pathologies()));

// the Add button opens a sheet: the allergen, its kind, the day, the reaction
await page.click('button[aria-label^="Add an allergy to"]');
await delay(400);
await shot("02-sheet");
console.log("sheet", JSON.stringify(await sheet()));

// the usual suspects offer what is not on the file yet, narrowed by what is typed
await page.type("#allergen-name", "late");
await delay(250);
await shot("03-filtered");
console.log(
  "filtered",
  JSON.stringify(
    await page.evaluate(() => ({
      suggestions: [
        ...document.querySelectorAll('[role="dialog"] ul button'),
      ].map((button) => button.textContent.trim()),
    })),
  ),
);
await page.click('[role="dialog"] ul button::-p-text(Latex)');
await delay(200);
console.log(
  "chosen",
  JSON.stringify(
    await page.evaluate(() => ({
      field: document.querySelector("#allergen-name")?.value,
      kind: [
        ...document.querySelectorAll('[role="dialog"] [role="radio"]'),
      ].map(
        (radio) =>
          `${radio.textContent.trim()}:${radio.getAttribute("aria-checked")}`,
      ),
      day: document.querySelector("#allergen-since")?.value,
    })),
  ),
);

// an intolerance with a reaction, saved whole
await page.click('[role="dialog"] [role="radio"]::-p-text(Intolerance)');
await page.click("#allergen-reaction");
await page.type("#allergen-reaction", "Blotches on the hands");
await shot("04-filled");
await page.click(
  '[role="dialog"] button[type="submit"]::-p-text(Add the allergy)',
);
await delay(500);
await shot("05-added");
console.log(
  "added",
  JSON.stringify({ toast: await toast(), block: await block() }),
);

// a free-typed one, and the same one refused by name inside the sheet
await page.click('button[aria-label^="Add an allergy to"]');
await delay(350);
await page.type("#allergen-name", "Strawberries");
await page.click(
  '[role="dialog"] button[type="submit"]::-p-text(Add the allergy)',
);
await delay(400);
console.log("typed", JSON.stringify({ toast: await toast() }));
await page.click('button[aria-label^="Add an allergy to"]');
await delay(350);
await page.type("#allergen-name", "latex");
await page.click(
  '[role="dialog"] button[type="submit"]::-p-text(Add the allergy)',
);
await delay(300);
await shot("06-refused");
console.log(
  "duplicate",
  JSON.stringify({
    errors: (await sheet()).errors,
    stillOpen: (await sheet()).open,
    count: (await block()).count,
  }),
);

// Escape closes the sheet without touching the record
await page.keyboard.press("Escape");
await delay(400);
console.log(
  "escaped",
  JSON.stringify({
    open: (await sheet()).open,
    record: Boolean(
      await page.$("#record-allergy, button[aria-label^='Add an allergy to']"),
    ),
    count: (await block()).count,
  }),
);

// a pathology: the sheet records it as diagnosed, signed, on the day given
await page.click('button[aria-label^="Record a pathology on"]');
await delay(400);
await shot("07-pathology");
console.log("pathology sheet", JSON.stringify(await sheet()));
await page.type("#pathology-name", "Gastritis");
await page.click("#pathology-note");
await page.type(
  "#pathology-note",
  "Burning on an empty stomach, NSAIDs for a month",
);
await shot("08-pathology-filled");
await page.click(
  '[role="dialog"] button[type="submit"]::-p-text(Record the pathology)',
);
await delay(500);
await shot("09-pathology-recorded");
console.log(
  "pathology recorded",
  JSON.stringify({ toast: await toast(), pathologies: await pathologies() }),
);

// the same one is refused by name, cured or not
await page.click('button[aria-label^="Record a pathology on"]');
await delay(350);
await page.type("#pathology-name", "hypertension");
await page.click(
  '[role="dialog"] button[type="submit"]::-p-text(Record the pathology)',
);
await delay(300);
console.log("pathology duplicate", JSON.stringify((await sheet()).errors));

// another patient, another record: both empty states, and one of each typed in
await page.keyboard.press("Escape");
await delay(300);
await page.click('nav[aria-label="Primary"] button::-p-text(My patients)');
await delay(400);
await openPatient(1);
console.log(
  "second record",
  JSON.stringify({ block: await block(), pathologies: await pathologies() }),
);
await page.click('button[aria-label^="Add an allergy to"]');
await delay(350);
await page.type("#allergen-name", "Aspirin");
await page.click(
  '[role="dialog"] button[type="submit"]::-p-text(Add the allergy)',
);
await delay(450);
await shot("10-second-record");
console.log("second record after", JSON.stringify(await block()));

// the lists survive leaving the record and coming back
await page.click('nav[aria-label="Primary"] button::-p-text(My patients)');
await delay(400);
await openPatient(0);
await delay(300);
await shot("11-persisted");
console.log(
  "persisted",
  JSON.stringify({ block: await block(), pathologies: await pathologies() }),
);

await browser.close();
