/**
 * The cabinet and its principal: one cabinet, every patient shared, and one doctor who runs it —
 * the clinic, the team and the permissions. The principal's own list is shown, never ticked.
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/principal.mjs \
 *     "http://127.0.0.1:3000/" .work/principal 1440 900
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/principal";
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
  await delay(280);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};

const text = (selector) =>
  page.evaluate((selector) => {
    const node = document.querySelector(selector);
    return node?.textContent.replace(/\s+/g, " ").trim() ?? null;
  }, selector);

/** the roster: who is on it, who is the principal, and what each holds */
const roster = () =>
  page.evaluate(() =>
    [...document.querySelectorAll("main section ul li")].map((row) => {
      const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
      return {
        name: clean(row.querySelector("span.block.truncate")),
        principal: clean(row)?.includes("Principal") ?? false,
        perms: clean(row)?.match(/\d+ perms/)?.[0],
        role: (clean(row) ?? "").match(/Doctor|Assistant/)?.[0],
      };
    }),
  );

const toast = () =>
  page.evaluate(() =>
    document
      .querySelector("[aria-live='polite'] p")
      ?.textContent.replace(/\s+/g, " ")
      .trim(),
  );

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// the team page: the cabinet, and the doctor who runs it
await page.click("button::-p-text(Team)");
await delay(600);
await shot("01-team");
console.log(
  "cabinet strip",
  JSON.stringify(
    await page.evaluate(() => {
      const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
      const strip = [...document.querySelectorAll("main section div")].find(
        (node) => clean(node)?.startsWith("One cabinet"),
      );
      return clean(strip);
    }),
  ),
);
console.log("roster", JSON.stringify(await roster()));

// the principal's permissions: shown, and not the desk's to change
await page.click("button[title^='Set the permissions of Dr. Alexander Vance']");
await delay(500);
await shot("02-principal-permissions");
console.log(
  "principal dialog",
  JSON.stringify(
    await page.evaluate(() => {
      const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
      const dialog = document.querySelector('[role="dialog"]');
      const boxes = [...dialog.querySelectorAll("input[type=checkbox]")];
      return {
        head: clean(dialog).slice(0, 220),
        count: boxes.length,
        ticked: boxes.filter((box) => box.checked).length,
        locked: boxes.every((box) => box.disabled),
        save: Boolean(
          [...dialog.querySelectorAll("button")].find(
            (button) => clean(button) === "Save permissions",
          ),
        ),
      };
    }),
  ),
);
await page.click('[role="dialog"] button::-p-text(Close)');
await delay(400);

// a nurse: not the principal, so the list is still the desk's to tick
await page.click("button[title^='Set the permissions of Karim Belkacem']");
await delay(500);
await shot("03-nurse-permissions");
console.log(
  "nurse dialog",
  JSON.stringify(
    await page.evaluate(() => {
      const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
      const dialog = document.querySelector('[role="dialog"]');
      const boxes = [...dialog.querySelectorAll("input[type=checkbox]")];
      return {
        head: clean(dialog).slice(0, 200),
        ticked: boxes.filter((box) => box.checked).length,
        locked: boxes.every((box) => box.disabled),
        save: Boolean(
          [...dialog.querySelectorAll("button")].find(
            (button) => clean(button) === "Save permissions",
          ),
        ),
      };
    }),
  ),
);
await page.keyboard.press("Escape");
await delay(400);

// the clinic: the principal is the one who changes it
await page.click("button::-p-text(Settings)");
await delay(500);
await shot("04-settings");
console.log(
  "cabinet card",
  JSON.stringify(
    await page.evaluate(() => {
      const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
      const card = [...document.querySelectorAll("span, div")].find((node) =>
        clean(node)?.startsWith("Données du cabinet"),
      );
      return clean(card?.parentElement?.parentElement).slice(0, 260);
    }),
  ),
);

// and the menu says who is signed in
await page.click('button[aria-label^="Your profile"]');
await delay(400);
await shot("05-menu");
console.log(
  "menu",
  JSON.stringify((await text("[role='menu']"))?.slice(0, 120)),
);
await page.keyboard.press("Escape");

await browser.close();
console.log("done");
