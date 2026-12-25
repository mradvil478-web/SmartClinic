/**
 * The board's two new habits: the arrivals lane checks a patient into the room with one press, and
 * the room calls its emergencies first.
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/triage";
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

const delay = (ms = 380) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await delay(420);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};
const toastText = () =>
  page.evaluate(
    () =>
      document
        .querySelector(".fixed.inset-x-0.bottom-6 p")
        ?.textContent.replace(/\s+/g, " ")
        .trim() ?? null,
  );

const board = () =>
  page.evaluate(() => {
    const panel = (label) =>
      [...document.querySelectorAll('[role="group"]')].find(
        (el) => el.getAttribute("aria-label") === label,
      );
    const rows = (label) =>
      [...(panel(label)?.querySelectorAll("li") ?? [])].map((li) =>
        li.textContent.replace(/\s+/g, " ").trim(),
      );
    return {
      arriving: rows("Arriving"),
      arrivingHead: panel("Arriving")
        ?.querySelector("h3 + span")
        ?.textContent.trim(),
      room: rows("Waiting room"),
      roomHead: panel("Waiting room")
        ?.querySelector("h3 + span")
        ?.textContent.trim(),
      footers: [...document.querySelectorAll('[role="group"] p')].map((p) =>
        p.textContent.replace(/\s+/g, " ").trim(),
      ),
      bar: [...document.querySelectorAll("div.bg-navy")]
        .pop()
        ?.innerText.replace(/\n/g, " | "),
      overflow: [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ],
    };
  });

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);
await page.click("button::-p-text(Waiting)");
await delay(500);
const before = await board();
console.log("board", JSON.stringify(before));
await shot("01-arriving");

// 1 — the emergency is first in the room, ahead of two who have waited longer
console.log(
  "order",
  JSON.stringify(
    await page.evaluate(() =>
      [
        ...document
          .querySelectorAll('[aria-label="Waiting room"] li button[data-call]')
          .values(),
      ].map((b) => b.textContent.replace(/\s+/g, " ").trim()),
    ),
  ),
);

// 2 — the desk checks the 10:10 patient in: the row leaves the lane and lands in the room
await page.click(
  '[aria-label="Arriving"] li:first-child button::-p-text(Check in)',
);
await delay(450);
console.log("toast", await toastText());
const after = await board();
console.log("after check-in", JSON.stringify(after));
await shot("02-checked-in");

// 3 — the checked-in patient can be called like any other
await page.click('[aria-label="Waiting room"] li:last-child button');
await delay(450);
console.log("called toast", await toastText());
console.log(
  "room after call",
  JSON.stringify(
    await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          '[aria-label="Waiting room"] li button[data-call]',
        ),
      ].map((b) => b.textContent.replace(/\s+/g, " ").trim()),
    ),
  ),
);
await shot("03-called");

// 4 — clear the room the way the desk does, then start the morning over
for (let i = 0; i < 6; i += 1) {
  const left = await page.$$eval(
    '[aria-label="Waiting room"] li button[data-call]',
    (rows) => rows.length,
  );
  if (left === 0) break;
  await page.click("div.bg-navy button::-p-text(Call next)");
  await delay(320);
}
await page.click("button::-p-text(Reset the board)");
await delay(450);
console.log("after reset", JSON.stringify(await board()));

await browser.close();
