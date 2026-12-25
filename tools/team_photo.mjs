/**
 * A photo for a member of the team. The Team screen draws every member with their initials until
 * the clinic gives them a portrait off its own machine; this harness presses a portrait, hands the
 * picker a real JPEG, and follows the photo through the app — the row, the permissions dialog, the
 * rooms in Settings and the waiting board — then takes it off again.
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/team_photo.mjs \
 *     "http://127.0.0.1:3000/" .work/team_photo 1440 900
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/team_photo";
const photo = `${dir}/portrait.jpg`;

const browser = await puppeteer.launch({
  args: [...chromium.args, "--hide-scrollbars", "--force-color-profile=srgb"],
  executablePath: await chromium.executablePath(),
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror:", e.message));
page.on(
  "console",
  (m) => m.type() === "error" && console.log("console error:", m.text()),
);

const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await delay(350);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

/** the row of one member on the Team screen: the photo, its alt, the badge and the toast */
const row = (name) =>
  page.evaluate((name) => {
    const item = [...document.querySelectorAll("li")].find((li) =>
      li.innerText.includes(name),
    );
    if (!item) return null;
    const photo = item.querySelector("img");
    const upload = item.querySelector(
      'button[aria-label^="Upload a photo"], button[aria-label^="Replace the photo"]',
    );
    return {
      hasPhoto: Boolean(photo),
      src: photo?.getAttribute("src")?.slice(0, 30),
      alt: photo?.getAttribute("alt"),
      natural: photo ? [photo.naturalWidth, photo.naturalHeight] : null,
      shown: photo ? [photo.clientWidth, photo.clientHeight] : null,
      upload: upload?.getAttribute("aria-label"),
      remove: Boolean(
        item.querySelector('button[aria-label^="Remove the photo"]'),
      ),
      initials: item.innerText.replace(/\s+/g, " ").trim().slice(0, 40),
    };
  }, name);

const toast = () =>
  page.evaluate(() =>
    document
      .querySelector("div[aria-live='polite'] p")
      ?.textContent.trim()
      ?.slice(0, 80),
  );

await page.click("button::-p-text(Team)");
await delay(500);
await shot("01-team");
console.log("before", JSON.stringify(await row("Alexander Vance")));

// press the portrait: the picker opens, and a real JPEG is handed to it
await page.click(
  'button[aria-label="Upload a photo of Dr. Alexander Vance"], button[aria-label="Replace the photo of Dr. Alexander Vance"]',
);
await delay(400);
const input = await page.$('input[aria-label="Photo file"]');
console.log("picker", Boolean(input));
await input.uploadFile(photo);
await delay(900);
console.log(
  "file",
  JSON.stringify(
    await page.evaluate(() => {
      const input = document.querySelector('input[aria-label="Photo file"]');
      const file = input?.files?.[0];
      return file
        ? { name: file.name, type: file.type, size: file.size }
        : "no file on the input";
    }),
  ),
);
await shot("02-photo-set");
console.log("toast", JSON.stringify(await toast()));
console.log("after", JSON.stringify(await row("Alexander Vance")));
console.log("buddy untouched", JSON.stringify(await row("Olivia Bennett")));

// and the corner of the app is the doctor's own face once it is uploaded
console.log(
  "corner",
  JSON.stringify(
    await page.evaluate(() => {
      const img = document.querySelector(
        'button[aria-label^="Your profile"] img',
      );
      return {
        src: img?.getAttribute("src")?.slice(0, 24),
        own: Boolean(img?.getAttribute("src")?.startsWith("data:image/")),
      };
    }),
  ),
);

// the photo follows the member: the permissions dialog, the rooms in Settings, the board
await page.click(
  'li button[title^="Set the permissions of Dr. Alexander Vance"]',
);
await delay(600);
await shot("03-permissions");
console.log(
  "dialog",
  JSON.stringify(
    await page.evaluate(() => {
      const box = document.querySelector('[role="dialog"]');
      const photo = box?.querySelector("img");
      return {
        photo: Boolean(photo),
        alt: photo?.getAttribute("alt"),
        title: box?.querySelector("h2")?.innerText,
      };
    }),
  ),
);
await page.keyboard.press("Escape");
await delay(500);

await page.click("button::-p-text(Settings)");
await delay(600);
await page.click('[role="tab"]::-p-text(Hours & rooms)');
await delay(400);
await shot("04-rooms");
console.log(
  "rooms",
  JSON.stringify(
    await page.evaluate(() =>
      [...document.querySelectorAll("li")]
        .filter((li) => li.querySelector('input[aria-label^="Room for"]'))
        .map((li) => ({
          name: li.innerText.replace(/\s+/g, " ").trim().slice(0, 28),
          photo: Boolean(li.querySelector("img")),
        })),
    ),
  ),
);

await page.click("button::-p-text(Waiting)");
await delay(600);
await shot("05-waiting");
console.log(
  "board",
  JSON.stringify(
    await page.evaluate(() =>
      [...document.querySelectorAll("article")]
        .map((card) => ({
          name: card.innerText.replace(/\s+/g, " ").trim().slice(0, 30),
          photo: Boolean(card.querySelector("img")),
        }))
        .slice(0, 4),
    ),
  ),
);

// and the photo comes off again
await page.click("button::-p-text(Team)");
await delay(500);
await page.click(
  'button[aria-label="Remove the photo of Dr. Alexander Vance"]',
);
await delay(600);
await shot("06-removed");
console.log("removed", JSON.stringify(await row("Alexander Vance")));
console.log("toast", JSON.stringify(await toast()));

await browser.close();
console.log("done");
