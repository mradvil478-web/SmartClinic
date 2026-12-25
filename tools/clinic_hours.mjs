/**
 * Clinic hours in Settings, day by day, and the agenda that follows: each day its own span (Saturday
 * a morning), the week view pale outside a day's hours and hatched on the days it shuts, the
 * appointments the hours leave outside drawn in cream, and a reset back to the clinic's week.
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/hours";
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

const wait = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await wait(400);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};

/** the Settings card, read the way a person sees it */
const card = () =>
  page.evaluate(() => {
    const box = document.querySelector('[data-setting="clinic-hours"]');
    const rows = [...document.querySelectorAll("[data-day-row]")];
    return {
      present: Boolean(box),
      days: rows.map((row) => ({
        name: row.dataset.dayRow,
        lamp: row
          .querySelector("button[aria-pressed]")
          ?.getAttribute("aria-pressed"),
        opens:
          row.querySelector('select[aria-label$="opens at"]')?.value ?? null,
        closes:
          row.querySelector('select[aria-label$="closes at"]')?.value ?? null,
        text: row.innerText.replace(/\n/g, " · "),
      })),
      summary: box?.querySelector("p")?.textContent.trim(),
      reset: [...document.querySelectorAll("button")].some((button) =>
        button.textContent.includes("Back to the clinic default"),
      ),
    };
  });

/** the agenda, as the week view renders it */
const week = () =>
  page.evaluate(() => ({
    chip:
      document
        .querySelector('[aria-label^="Clinic hours"]')
        ?.textContent.trim() ?? null,
    days: [...document.querySelectorAll("[data-day]")].map((day) => ({
      date: day.dataset.day,
      shut: Boolean(day.dataset.closed),
      label: day.getAttribute("aria-label"),
    })),
    late: [...document.querySelectorAll("[data-late]")].map((chip) =>
      chip.getAttribute("aria-label"),
    ),
    slots: [
      ...document.querySelectorAll('[data-day] button[aria-haspopup="dialog"]'),
    ].map((chip) => chip.getAttribute("aria-label")),
    summary: document
      .querySelector("div.mt-auto")
      ?.innerText.replace(/\n/g, " · "),
    note: [...document.querySelectorAll("p")]
      .map((p) => p.textContent.trim())
      .find((text) => text.includes("outside the clinic's hours")),
  }));

const openSettings = async () => {
  await page.click("button::-p-text(Settings)");
  await wait(300);
  /* the settings are tabbed: the week lives under Hours & rooms */
  await page.click('[role="tab"]::-p-text(Hours & rooms)');
  await wait(300);
};
const openWeek = async () => {
  await page.click("button::-p-text(Schedule)");
  await wait(250);
  await page.click("button::-p-text(Week)");
  await wait(450);
};
/** the times a day's field offers, which is how an impossible day is kept out */
const times = (day, which) =>
  page.evaluate(
    (dayName, field) => {
      const row = document.querySelector(`[data-day-row="${dayName}"]`);
      const select = row?.querySelector(`select[aria-label$="${field} at"]`);
      return select ? [...select.options].map((option) => option.value) : [];
    },
    day,
    which,
  );

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// ---- Settings: Monday to Friday the whole day, Saturday a morning --------------------------
await openSettings();
await shot("01-default");
const defaults = await card();
console.log("default", JSON.stringify(defaults));
console.log(
  "saturday keeps an hour between its doors",
  JSON.stringify({
    opens: await times("Sat", "opens"),
    closes: await times("Sat", "closes"),
  }),
);

// the week view draws that week
await openWeek();
await shot("02-week");
console.log("week", JSON.stringify(await week()));

// ---- a day shut: hatched, and its appointment becomes an outside-hours one ----------------
await openSettings();
await page.click('button[aria-label="Saturday — open"]');
await wait(300);
console.log(
  "toast",
  JSON.stringify(
    await page.evaluate(
      () => document.querySelector("div[aria-live='polite'] p")?.textContent,
    ),
  ),
);
await openWeek();
await shot("03-saturday-shut");
console.log("week with saturday shut", JSON.stringify(await week()));

// ---- Saturday back on, as a shorter morning ------------------------------------------------
await openSettings();
await page.click('button[aria-label="Saturday — closed"]');
await wait(250);
await page.select(
  '[data-day-row="Sat"] select[aria-label="Saturday opens at"]',
  "10:00",
);
await wait(250);
await page.select(
  '[data-day-row="Sat"] select[aria-label="Saturday closes at"]',
  "13:00",
);
await wait(300);
await shot("04-saturday-morning");
console.log("saturday", JSON.stringify((await card()).days[5]));

// ---- a Wednesday that opens after its 09:30 and 10:15 slots --------------------------------
await page.select(
  '[data-day-row="Wed"] select[aria-label="Wednesday opens at"]',
  "11:00",
);
await wait(300);
console.log("wednesday", JSON.stringify((await card()).days[2]));
console.log("summary", JSON.stringify((await card()).summary));
await shot("05-changed");

await openWeek();
await shot("06-week-changed");
console.log("week changed", JSON.stringify(await week()));

// the stranded chip still opens, so it can be moved into the hours
await page.click('[data-day="2026-10-24"] [data-late]');
await wait(400);
console.log(
  "stranded opens",
  JSON.stringify(
    await page.evaluate(() => {
      const sheet = document.querySelector(
        '[role="dialog"][aria-modal="true"]',
      );
      return {
        sheet: Boolean(sheet),
        title: sheet?.querySelector("h2, h3")?.textContent.trim(),
        moves: [
          ...sheet.querySelectorAll('[aria-label^="Move the appointment"]'),
        ]
          .slice(0, 3)
          .map((b) => b.getAttribute("aria-label")),
      };
    }),
  ),
);
await shot("07-stranded");
await page.keyboard.press("Escape");
await wait(300);

// ---- the day view only offers slots inside the day's hours ---------------------------------
await page.click("button::-p-text(Day)");
await wait(400);
await shot("08-day");
console.log(
  "day",
  JSON.stringify(
    await page.evaluate(() => ({
      rows: [...document.querySelectorAll("ul li button")].map((row) =>
        row.innerText.replace(/\n/g, " · "),
      ),
      summary: document
        .querySelector("div.mt-auto")
        ?.innerText.replace(/\n/g, " · "),
    })),
  ),
);

// ---- no working day at all, then the clinic default ----------------------------------------
await openSettings();
for (const day of [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]) {
  await page.click(`button[aria-label^="${day} — open"]`);
  await wait(120);
}
await shot("09-no-days");
console.log("no days", JSON.stringify((await card()).summary));

await page.click("button::-p-text(Back to the clinic default)");
await wait(350);
await shot("10-reset");
const reset = await card();
console.log(
  "reset",
  JSON.stringify({
    summary: reset.summary,
    days: reset.days.map(
      (day) => `${day.name}:${day.opens}-${day.closes}:${day.lamp}`,
    ),
    reset: reset.reset,
  }),
);
await openWeek();
console.log("week after reset", JSON.stringify(await week()));

await browser.close();
console.log("done");
