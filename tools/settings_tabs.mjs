/**
 * Settings in principal tabs: the four tabs and what each one holds, the length of an appointment
 * (Settings -> Hours & rooms -> Appointment slots) and the room each doctor sits in, followed out to
 * the agenda and the waiting board where they are read.
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/settings-tabs";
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

/** The tab bar: what the tabs are, which one is on, and what the open panel says it is for. */
const tabs = () =>
  page.evaluate(() => {
    const bar = document.querySelector(
      '[role="tablist"][aria-label="Settings"]',
    );
    const on = bar?.querySelector('[aria-selected="true"]');
    const panel = document.querySelector(
      `#settings-panel-${on?.id?.replace("settings-tab-", "")}`,
    );
    return {
      tabs: [...(bar?.querySelectorAll('[role="tab"]') ?? [])].map((tab) => ({
        label: tab.textContent.trim(),
        on: tab.getAttribute("aria-selected") === "true",
      })),
      panel: on?.getAttribute("aria-controls"),
      note: panel?.querySelector(":scope > p")?.textContent.trim(),
      /* what the open panel holds, in the words on it */
      text: panel?.innerText.replace(/\s+/g, " ").trim().slice(0, 240),
      switches: panel?.querySelectorAll('[role="switch"]').length ?? 0,
      fields: panel?.querySelectorAll("input").length ?? 0,
      plan: [...document.querySelectorAll("div.bg-navy")]
        .pop()
        ?.innerText.replace(/\s+/g, " ")
        .trim(),
      overflow: [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ],
    };
  });

/** The appointment slots card: which length is on, and the line under it. */
const slots = () =>
  page.evaluate(() => {
    const group = document.querySelector('[aria-label="Appointment slot"]');
    return {
      choices: [...(group?.querySelectorAll("button") ?? [])].map((b) => ({
        label: b.textContent.trim(),
        on: b.getAttribute("aria-pressed") === "true",
      })),
      note: [...document.querySelectorAll("p")]
        .find((p) => p.textContent.includes("A visit takes"))
        ?.textContent.trim(),
    };
  });

/** The rooms card: who is in which room, and the line under it. */
const rooms = () =>
  page.evaluate(() => ({
    rows: [
      ...document.querySelectorAll('input[aria-label^="Room for Dr."]'),
    ].map((input) => ({
      doctor: input.getAttribute("aria-label").replace("Room for ", ""),
      room: input.value,
    })),
    note: [...document.querySelectorAll("p")]
      .map((p) => p.textContent.trim())
      .find(
        (text) => text.includes("called to the desk") || text.includes("share"),
      ),
  }));

/** The waiting board's doctors lane: the room each card names, and the board's call line. */
const board = () =>
  page.evaluate(() => ({
    cards: [
      ...(document
        .querySelector('[aria-label="Doctors on duty"]')
        ?.querySelectorAll("li") ?? []),
    ].map((li) => li.textContent.replace(/\s+/g, " ").trim()),
    bar: [...document.querySelectorAll("div.bg-navy")]
      .pop()
      ?.innerText.replace(/\s+/g, " ")
      .trim(),
  }));

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// ---- the four principal tabs --------------------------------------------------------------
await page.click("button::-p-text(Settings)");
await shot("01-practice");
console.log("practice", JSON.stringify(await tabs()));

await page.click('[role="tab"]::-p-text(Hours & rooms)');
await shot("02-hours");
console.log("hours", JSON.stringify(await tabs()));
console.log("slots", JSON.stringify(await slots()));
console.log("rooms", JSON.stringify(await rooms()));

await page.click('[role="tab"]::-p-text(Prescriptions)');
await shot("03-prescriptions");
console.log("prescriptions", JSON.stringify(await tabs()));

await page.click('[role="tab"]::-p-text(Notifications)');
await shot("04-notifications");
console.log("notifications", JSON.stringify(await tabs()));

// the arrow keys walk the bar
await page.focus('[role="tab"][aria-selected="true"]');
await page.keyboard.press("ArrowRight");
await wait(250);
console.log(
  "arrow",
  JSON.stringify(
    await page.evaluate(() => ({
      on: document
        .querySelector('[role="tab"][aria-selected="true"]')
        ?.textContent.trim(),
      focus: document.activeElement?.textContent.trim(),
    })),
  ),
);

// ---- an appointment is 30 minutes, not 15 -------------------------------------------------
await page.click('[role="tab"]::-p-text(Hours & rooms)');
await wait(300);
await page.click('button[aria-label="30 minute appointments"]');
await shot("05-thirty");
console.log("thirty", JSON.stringify(await slots()));

// the agenda reads it: the day lane says the length, and the sheet prints it
await page.click("button::-p-text(Schedule)");
await wait(500);
await shot("06-agenda");
console.log(
  "agenda",
  JSON.stringify(
    await page.evaluate(() => ({
      intro: [...document.querySelectorAll("main p")]
        .map((p) => p.textContent.replace(/\s+/g, " ").trim())
        .find((text) => text.includes("booked")),
      lanes: [...document.querySelectorAll("main ul li")].map((li) =>
        li.textContent.replace(/\s+/g, " ").trim(),
      ),
      summary: [...document.querySelectorAll("div.bg-navy")]
        .pop()
        ?.innerText.replace(/\s+/g, " ")
        .trim(),
    })),
  ),
);
await page.click('[aria-label="Schedule view"] button::-p-text(Week)');
await wait(450);
await page.click(
  'button[aria-label^="Amira Haddad · Wed 21 Oct · 09:30 AM"][aria-label$="adjust the appointment"]',
);
await wait(400);
await shot("07-sheet");
console.log(
  "sheet",
  JSON.stringify(
    await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]');
      return {
        facts: [...(dialog?.querySelectorAll("dt") ?? [])].map(
          (dt) =>
            `${dt.textContent.trim()}: ${dt.nextElementSibling?.textContent.trim()}`,
        ),
        text: dialog?.innerText.replace(/\s+/g, " ").trim().slice(0, 400),
      };
    }),
  ),
);
await page.keyboard.press("Escape");
await wait(300);

// ---- Room 1 for Dr. Alexander Vance, and the board calls into it ---------------------------
await page.click("button::-p-text(Settings)");
await wait(400);
await page.click('[role="tab"]::-p-text(Hours & rooms)');
await wait(350);
await page.click('input[aria-label="Room for Dr. Alexander Vance"]', {
  clickCount: 1,
});
await page.keyboard.down("Control");
await page.keyboard.press("KeyA");
await page.keyboard.up("Control");
await page.type('input[aria-label="Room for Dr. Alexander Vance"]', "Room 1");
await shot("08-room");
console.log("room typed", JSON.stringify(await rooms()));

await page.click("button::-p-text(Waiting)");
await wait(500);
await shot("09-board");
console.log("board", JSON.stringify(await board()));

// a patient called out lands in Room 1
await page.click("button::-p-text(Call next)");
await wait(500);
console.log(
  "called",
  JSON.stringify(
    await page.evaluate(() => ({
      toast: document
        .querySelector("[aria-live='polite']")
        ?.textContent.replace(/\s+/g, " ")
        .trim(),
      bar: [...document.querySelectorAll("div.bg-navy")]
        .pop()
        ?.innerText.replace(/\s+/g, " ")
        .trim(),
    })),
  ),
);

// ---- two doctors in one room is said out loud ---------------------------------------------
await page.click("button::-p-text(Settings)");
await wait(400);
await page.click('[role="tab"]::-p-text(Hours & rooms)');
await wait(350);
await page.click('input[aria-label="Room for Dr. Olivia Bennett"]');
await page.keyboard.down("Control");
await page.keyboard.press("KeyA");
await page.keyboard.up("Control");
await page.type('input[aria-label="Room for Dr. Olivia Bennett"]', "Room 1");
await shot("10-clash");
console.log("clash", JSON.stringify(await rooms()));

// the rooms go back to the practice's own
await page.click("button::-p-text(Reset the rooms)");
await wait(350);
console.log("reset", JSON.stringify(await rooms()));

await browser.close();
console.log("done");
