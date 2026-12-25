/** Drives the week of appointments: read it, move one, book a free slot, cancel one. */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/schedule";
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
  await new Promise((r) => setTimeout(r, 420));
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};
const wait = (ms = 260) => new Promise((r) => setTimeout(r, ms));

/** The screen: the day cards, the week columns, the bar and the toast. */
const read = () =>
  page.evaluate(() => {
    const active = document.querySelector(
      '[aria-label="Schedule view"] [aria-pressed="true"]',
    );
    return {
      view: active?.textContent.trim(),
      /* the Day tab is today's agenda — a list of the patients in, and of the slots still free */
      cards: [...document.querySelectorAll("ol li button")].map((b) => ({
        text: b.innerText.replace(/\s+/g, " ").trim(),
        label: b.getAttribute("aria-label"),
      })),
      days: [...document.querySelectorAll("[data-day]")].map((day) =>
        [
          day.querySelector("span")?.textContent.trim(),
          ...[...day.querySelectorAll("button")].map((b) =>
            b.innerText.replace(/\s+/g, " ").trim(),
          ),
        ].join(": "),
      ),
      bar: [...document.querySelectorAll("div.bg-navy")]
        .pop()
        ?.innerText.replace(/\n/g, " | "),
      toast: document
        .querySelector("div[aria-live='polite'] p")
        ?.textContent.trim(),
      overflow: [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ],
    };
  });

/** The appointment sheet. */
const sheet = () =>
  page.evaluate(() => {
    const box = document.querySelector('[role="dialog"][aria-modal="true"]');
    if (!box) return { open: false };
    return {
      open: true,
      title: box.querySelector("h2")?.innerText,
      subtitle: box.querySelector("h2 + p")?.innerText,
      facts: [...box.querySelectorAll("dt")].map((dt) =>
        [dt.innerText, dt.nextElementSibling?.innerText].join(" = "),
      ),
      doctor: box
        .querySelector('select[aria-label="Doctor for the appointment"]')
        ?.selectedOptions[0]?.textContent.trim(),
      doctors: [
        ...(box.querySelector('select[aria-label="Doctor for the appointment"]')
          ?.options ?? []),
      ].map((option) => option.textContent.trim()),
      roomNote: box
        .querySelector('select[aria-label="Doctor for the appointment"]')
        ?.closest("div")
        ?.parentElement?.querySelector("p")
        ?.innerText.trim(),
      moves: [
        ...box.querySelectorAll("button[aria-label^='Move the appointment']"),
      ].map((b) => b.innerText.replace(/\s+/g, " ").trim()),
      actions: [...box.querySelectorAll("button")].map((b) =>
        b.textContent.trim(),
      ),
      picked: box
        .querySelector("select")
        ?.selectedOptions[0]?.textContent.trim(),
      focus: document.activeElement?.id || document.activeElement?.tagName,
      overflow: [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ],
    };
  });

/** The searchable patient field: the text, the open list and its rows. */
const picker = () =>
  page.evaluate(() => {
    const input = document.querySelector("#appointment-patient");
    const list = document.querySelector("[role='listbox']");
    return {
      text: input?.value,
      expanded: input?.getAttribute("aria-expanded"),
      active: document
        .getElementById(input?.getAttribute("aria-activedescendant") ?? "")
        ?.innerText.replace(/\s+/g, " ")
        .trim(),
      options: list
        ? [...list.querySelectorAll("[role='option']")].map((li) =>
            li.innerText.replace(/\s+/g, " ").trim(),
          )
        : [],
      empty: list?.querySelector("li:not([role])")?.textContent.trim(),
      sheetOpen: Boolean(document.querySelector('[role="dialog"]')),
    };
  });

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);
await page.click("button::-p-text(Schedule)");
await shot("01-day");
console.log("day", JSON.stringify(await read()));

await page.click('[aria-label="Schedule view"] button::-p-text(Week)');
await shot("02-week");
console.log("week", JSON.stringify(await read()));

// an appointment opens with the free slots of its doctor
await page.click(
  'button[aria-label^="Amira Haddad · Wed 21 Oct · 09:30 AM"][aria-label$="adjust the appointment"]',
);
await shot("03-appointment");
console.log("appointment", JSON.stringify(await sheet()));

// move it to Thursday
await page.click(
  'button[aria-label="Move the appointment to Tue 20 Oct · 11:30 AM"]',
);
await wait();
await shot("04-moved");
console.log("moved", JSON.stringify(await read()));

// a free slot books a patient of the panel
await page.click(
  'button[aria-label="Book Mon 19 Oct · 02:30 PM with Dr. Alexander Vance"]',
);
await shot("05-new");
console.log("new", JSON.stringify(await sheet()));
// the patient field is a searchable select: the list opens on focus and filters as you type
await page.click("#appointment-patient");
await new Promise((r) => setTimeout(r, 250));
await shot("05b-picker");
console.log("picker open", JSON.stringify(await picker()));

await page.type("#appointment-patient", "ecze");
await new Promise((r) => setTimeout(r, 200));
console.log("picker filtered", JSON.stringify(await picker()));

// nothing matches: the list says so, and Escape closes the list without closing the sheet
await page.evaluate(() => {
  const input = document.querySelector("#appointment-patient");
  input.value = "";
});
await page.type("#appointment-patient", "zzz");
await new Promise((r) => setTimeout(r, 200));
console.log("picker empty", JSON.stringify(await picker()));
await page.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 200));
console.log("picker escaped", JSON.stringify(await picker()));

// typing narrows to one patient, Enter takes it
await page.click("#appointment-patient");
await page.keyboard.down("Control");
await page.keyboard.press("KeyA");
await page.keyboard.up("Control");
await page.type("#appointment-patient", "yasmine");
await new Promise((r) => setTimeout(r, 200));
await page.keyboard.press("Enter");
await new Promise((r) => setTimeout(r, 200));
console.log("picker chosen", JSON.stringify(await picker()));
// the doctor is the desk's choice, not the slot's: hand it to another of the clinic's doctors
await page.select('select[aria-label="Doctor for the appointment"]', "m-2");
await new Promise((r) => setTimeout(r, 250));
await shot("05c-doctor");
console.log("doctor chosen", JSON.stringify(await sheet()));
await page.click("button::-p-text(Book appointment)");
await wait();
await shot("06-booked");
console.log("booked", JSON.stringify(await read()));

// and the same sheet cancels an appointment
await page.click(
  'button[aria-label^="Yasmine Kaci · Mon 19 Oct · 02:30 PM"][aria-label$="adjust the appointment"]',
);
await wait();
// an appointment handed to another doctor keeps its hour and takes the other doctor's room
await page.select('select[aria-label="Doctor for the appointment"]', "m-2");
await new Promise((r) => setTimeout(r, 300));
console.log(
  "handed toast",
  JSON.stringify(
    await page.evaluate(() =>
      document.querySelector("[aria-live='polite'] p")?.textContent.trim(),
    ),
  ),
);
await shot("06b-handed-over");
console.log("handed over", JSON.stringify(await sheet()));
await page.click("button::-p-text(Cancel appointment)");
await wait();
await shot("07-cancelled");
console.log("cancelled", JSON.stringify(await read()));

// the day list follows the week: the panel's next visits too
await page.click('[aria-label="Schedule view"] button::-p-text(Day)');
await shot("08-day-after");
console.log("day after", JSON.stringify(await read()));
// a patient in the day list opens their appointment, the same sheet the grid opens
await page.click(
  'ol li button[aria-label^="Paul Mercier · Mon 19 Oct · 08:30 AM"]',
);
await wait();
await shot("08b-day-appointment");
console.log("day appointment", JSON.stringify(await sheet()));
await page.keyboard.press("Escape");
await wait();

await page.click("button::-p-text(My patients)");
await wait();
console.log(
  "panel",
  JSON.stringify(
    await page.evaluate(() =>
      [...document.querySelectorAll("li button[title]")]
        .map((b) => b.innerText.replace(/\s+/g, " ").trim())
        .filter((row) => /Amira|Yasmine/.test(row)),
    ),
  ),
);
await shot("09-panel");

await browser.close();
console.log("done");
