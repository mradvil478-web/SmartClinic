/**
 * Drives the add-patient flow: open the panel, open the dialog, submit empty, fill and save.
 *   node tools/add_patient.mjs [url] [out-dir] [width] [height]
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/patient";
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
const state = () =>
  page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const rows = [...document.querySelectorAll("li button[title]")].map((b) =>
      b.getAttribute("title"),
    );
    return {
      dialog: Boolean(dialog),
      focused: document.activeElement?.id || document.activeElement?.tagName,
      errors: [...document.querySelectorAll('[id^="err-"]')].map((e) =>
        e.textContent.trim(),
      ),
      rows,
      count: document.body.innerText.match(/(\d+) patients under care/)?.[0],
      toast: document
        .querySelector('[aria-live="polite"]')
        ?.textContent?.trim(),
      bodyScroll: [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ],
    };
  });

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// 1. the panel
await page.click("button::-p-text(My patients)");
await shot("01-panel");
console.log("panel", JSON.stringify(await state()));

// 2. open the dialog
await page.click("section button::-p-text(Add patient)");
await shot("02-dialog-open");
console.log("opened", JSON.stringify(await state()));

// 3. submit empty: inline errors, focus moves to the first bad field
await page.click('[role="dialog"] button[type="submit"]');
await shot("03-errors");
console.log("empty submit", JSON.stringify(await state()));

// 4. fill it in
await page.type("#firstName", "Nadia");
await page.type("#lastName", "Cherif");
await page.$eval("#dob", (el) => {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  ).set;
  setter.call(el, "1985-03-14");
  el.dispatchEvent(new Event("input", { bubbles: true }));
});
await page.select("#sex", "Female");
await page.type("#phone", "+213 661 22 33 44");
await page.type("#email", "nadia.cherif@mail.com");
await page.select("#condition", "Migraine");
await page.click('[role="dialog"] [role="radio"]::-p-text(Follow-up)');
await page.click('[role="dialog"] input[name="consent"]');
await shot("04-filled");
console.log("filled", JSON.stringify(await state()));

// 5. save
await page.click('[role="dialog"] button[type="submit"]');
await shot("05-added");
console.log("added", JSON.stringify(await state()));

// 6. Escape closes, focus returns to the trigger
await page.click("section button::-p-text(Add patient)");
await page.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 250));
console.log("escape", JSON.stringify(await state()));

// 7. the new record survives a tab switch away and back
await page.click("button::-p-text(Teleconsultation)");
await page.click("button::-p-text(My patients)");
await shot("06-persisted");
console.log("persisted", JSON.stringify(await state()));

// 8. the record the desk just filled in carries the birth date, sex, phone and email
await page.click('li button[title^="Open the record of Nadia Cherif"]');
await new Promise((r) => setTimeout(r, 300));
await shot("07-record");
console.log(
  "record",
  JSON.stringify(
    await page.evaluate(() => {
      const section = document.querySelector("main section");
      const boxes = [...(section?.querySelectorAll("dt") ?? [])].map((dt) =>
        [dt.innerText, dt.nextElementSibling?.innerText].join(" = "),
      );
      return {
        title: section?.querySelector("h2")?.innerText,
        subtitle: section?.querySelector("h2 + p")?.innerText,
        back: section?.querySelector("button")?.textContent.trim(),
        boxes,
        history: section
          ?.querySelector("section li")
          ?.innerText.replace(/\s+/g, " "),
      };
    }),
  ),
);
await page.keyboard.press("Escape");

await browser.close();
console.log("done");
