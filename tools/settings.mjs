/** Drives Settings → Rows per page, and checks the paged lists follow it across the app. */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/settings";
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
  await new Promise((r) => setTimeout(r, 450));
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};

/** The settings card: which size is on, and what it promises the lists will show. */
const setting = () =>
  page.evaluate(() => {
    const group = document.querySelector('[aria-label="Rows per page"]');
    return {
      sizes: [...(group?.querySelectorAll("button") ?? [])].map((b) => ({
        size: b.textContent.trim(),
        on: b.getAttribute("aria-pressed") === "true",
        label: b.getAttribute("aria-label"),
      })),
      note: document
        .querySelector('[aria-live="polite"]')
        ?.textContent.replace(/\s+/g, " ")
        .trim(),
    };
  });

/** A paged list: its summary line, the current page, how many rows and how many pages. */
const list = (label) =>
  page.evaluate((name) => {
    const nav = document.querySelector(`nav[aria-label="${name}"]`);
    return {
      summary: nav?.querySelector("p")?.textContent.replace(/\s+/g, " ").trim(),
      page: nav?.querySelector('[aria-current="page"]')?.textContent.trim(),
      pages: nav
        ? [...nav.querySelectorAll('[aria-label^="Page "]')].length
        : 0,
      rows: document.querySelectorAll("main li").length,
      overflow: [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ],
    };
  }, label);

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);
await page.click("button::-p-text(Settings)");
await shot("01-settings");
console.log("settings", JSON.stringify(await setting()));

// the default page size holds the panels at eight rows
await page.click("button::-p-text(My patients)");
await shot("02-patients-eight");
console.log(
  "patients eight",
  JSON.stringify(await list("Patients pagination")),
);

// on page two, then change the size from Settings: the list comes back to page one
await page.click(
  'nav[aria-label="Patients pagination"] button[aria-label="Page 2"]',
);
await shot("03-patients-page-two");
console.log(
  "patients page two",
  JSON.stringify(await list("Patients pagination")),
);

await page.click("button::-p-text(Settings)");
await page.click('button[aria-label="6 rows per page"]');
await shot("04-settings-six");
console.log("settings six", JSON.stringify(await setting()));

await page.click("button::-p-text(My patients)");
await shot("05-patients-six");
console.log("patients six", JSON.stringify(await list("Patients pagination")));

console.log("documents navigation removed", await page.$("button::-p-text(Documents)") === null);

// a bigger page holds more rows than fit a short window: the rows scroll, the browser stays put
await page.click("button::-p-text(Settings)");
await page.click('button[aria-label="20 rows per page"]');
await shot("07-settings-twenty");
console.log("settings twenty", JSON.stringify(await setting()));

await page.click("button::-p-text(My patients)");
await shot("08-patients-twenty");
console.log(
  "patients twenty",
  JSON.stringify({
    ...(await list("Patients pagination")),
    rowsFit: await page.evaluate(() => {
      const box = document.querySelector("main ul")?.parentElement;
      return box ? [box.scrollHeight, box.clientHeight] : null;
    }),
  }),
);

console.log("documents navigation still removed", await page.$("button::-p-text(Documents)") === null);

/* the three Settings rows are switches: a lit lamp when on, a grey one when off */
const switches = () =>
  page.evaluate(() => ({
    rows: [...document.querySelectorAll('[role="switch"]')].map((b) => ({
      name: b.getAttribute("aria-label"),
      on: b.getAttribute("aria-checked") === "true",
      text: b.innerText.replace(/\s+/g, " ").trim(),
    })),
    toast: document
      .querySelector("div[aria-live='polite'] p")
      ?.textContent.replace(/\s+/g, " ")
      .trim(),
  }));

await page.click("button::-p-text(Settings)");
await page.click('[role="tab"]::-p-text(Notifications)');
await new Promise((r) => setTimeout(r, 300));
await shot("11-switches-on");
console.log("switches on", JSON.stringify(await switches()));

// clicking the row — not a slider, the whole setting — turns the lamp off
await page.click('[role="switch"][aria-label^="Share records with doctors"]');
await shot("12-records-off");
console.log("records off", JSON.stringify(await switches()));

// it survives a trip to another section and back
await page.click("button::-p-text(My patients)");
await page.click("button::-p-text(Settings)");
await page.click('[role="tab"]::-p-text(Notifications)');
await new Promise((r) => setTimeout(r, 300));
console.log(
  "records off after nav",
  JSON.stringify(
    await page.evaluate(() => ({
      checked: document
        .querySelector('[role="switch"][aria-label^="Share records"]')
        ?.getAttribute("aria-checked"),
      lamp: document
        .querySelector('[role="switch"][aria-label^="Share records"]')
        ?.innerText.replace(/\s+/g, " ")
        .trim(),
    })),
  ),
);

// the keyboard reaches it too: focus, then Space
await page.evaluate(() =>
  document
    .querySelector('[role="switch"][aria-label^="Share records"]')
    .focus(),
);
await page.keyboard.press("Space");
await new Promise((r) => setTimeout(r, 250));
console.log("records back on", JSON.stringify(await switches()));

// back to the default, so the board is left as it was found
await page.click('[role="tab"]::-p-text(Practice)');
await new Promise((r) => setTimeout(r, 250));
await page.click('button[aria-label="8 rows per page"]');
await shot("10-settings-reset");
console.log("settings reset", JSON.stringify(await setting()));

await browser.close();
console.log("done");
