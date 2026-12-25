/** Drives the vitals card: every reading is painted against the range an adult is expected in. */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/vitals";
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
const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

const VITALS = [
  "Blood pressure",
  "Pulse",
  "Temperature",
  "Weight",
  "SpO₂",
  "Respiratory rate",
  "Height",
  "Blood glucose",
];

/** the card as a person reads it: the header, the line under the fields, and each field's ink */
const card = () =>
  page.evaluate(() => {
    const heading = [...document.querySelectorAll("p")].find(
      (p) => p.textContent.trim() === "Vitals",
    );
    const box = heading?.closest("div")?.parentElement;
    const header = heading?.parentElement;
    const word = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    return {
      header: word(header),
      dot: header
        ?.querySelector("span > span")
        ?.className.match(/bg-\[[^\]]+\]|bg-lime/)?.[0],
      summary: [...(box?.querySelectorAll("p") ?? [])]
        .map(word)
        .find((text) =>
          /(in|out)side? (its|the) range|outside the range/.test(text),
        ),
      fields: Object.fromEntries(
        [...(box?.querySelectorAll("input[aria-label]") ?? [])].map((input) => {
          const label = input.closest("label");
          const style = getComputedStyle(input);
          const flag = [...(label?.querySelectorAll("span") ?? [])].find(
            (span) => /^(high|low)$/i.test(span.textContent.trim()),
          );
          return [
            input.getAttribute("aria-label"),
            {
              value: input.value,
              ink: style.backgroundColor,
              ring: style.boxShadow.match(/rgb\([^)]*\)/)?.[0],
              colour: style.color,
              invalid: input.getAttribute("aria-invalid"),
              word: flag?.textContent.trim() ?? "",
              flagInk: flag ? getComputedStyle(flag).color : "",
              title: label?.getAttribute("title"),
            },
          ];
        }),
      ),
    };
  });

/** types a value into a vital, the way the doctor does: clear it, then type over it */
const type = async (label, value) => {
  await page.click(`[aria-label="${label}"]`);
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("Control");
  await page.keyboard.press("Backspace");
  if (value) await page.type(`[aria-label="${label}"]`, value);
  await delay(250);
};

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);
await delay(500);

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

// ---- a fresh visit: every reading the desk took is inside its range ---------------------------
console.log("opening", JSON.stringify(await card()));
await shot("01-in-range");

// ---- one of each: a reading just out (watch) and one well out (out) ---------------------------
await type("Blood pressure", "164/102");
await type("Pulse", "48");
await type("Temperature", "38.9");
await type("SpO₂", "93");
await type("Respiratory rate", "26");
await type("Blood glucose", "1,68");
const mixed = await card();
console.log("mixed", JSON.stringify(mixed));
console.log(
  "levels",
  JSON.stringify(
    Object.fromEntries(
      Object.entries(mixed.fields).map(([label, field]) => [
        label,
        `${field.value || "—"} | ${field.word || "in range"} | ink ${field.ink} | invalid ${field.invalid}`,
      ]),
    ),
  ),
);
await shot("02-out-of-range");

// the pressure names which half left the range, and by how much
await type("Blood pressure", "148/104");
console.log(
  "diastolic out",
  JSON.stringify((await card()).fields["Blood pressure"]),
);
await type("Blood pressure", "84/58");
console.log(
  "both low",
  JSON.stringify((await card()).fields["Blood pressure"]),
);

// a reading put back inside its range loses the tint, the word and the invalid flag
await type("Temperature", "37.2");
await type("Pulse", "72");
const quiet = await card();
console.log(
  "back in range",
  JSON.stringify({
    header: quiet.header,
    summary: quiet.summary,
    temperature: quiet.fields["Temperature"],
    pulse: quiet.fields["Pulse"],
  }),
);
await shot("03-back-in-range");

// ---- the BMI is computed, and coloured by the same bands -------------------------------------
await type("Weight", "96");
const heavy = await card();
console.log(
  "heavy",
  JSON.stringify({ header: heavy.header, summary: heavy.summary }),
);
await shot("04-bmi");
await type("Weight", "72");

// a field emptied says nothing at all rather than "0"
await type("Blood glucose", "");
const empty = await card();
console.log("emptied", JSON.stringify(empty.fields["Blood glucose"]));

// ---- the readings survive leaving the tab and coming back ------------------------------------
await page.click('[role="tab"]::-p-text(Imaging)');
await delay(350);
await page.click('[role="tab"]::-p-text(Consultation)');
await delay(350);
console.log("after the tabs", JSON.stringify(await card()));

// and the visit keeps them when it is closed and opened again from the record
await page.keyboard.press("Escape");
await delay(500);
await page.click(
  'main section ul li button[aria-label^="Open the consultation"]',
);
await delay(600);
console.log(
  "reopened",
  JSON.stringify((await card()).fields["Blood pressure"]),
);
await shot("05-reopened");

console.log(
  "labels",
  JSON.stringify(
    await page.evaluate(() =>
      [...document.querySelectorAll("input[aria-label]")].map((input) =>
        input.getAttribute("aria-label"),
      ),
    ),
  ),
  JSON.stringify(VITALS),
);
await browser.close();
