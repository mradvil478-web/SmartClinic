/** Drives the permissions of the team: open a member, read the role defaults, change, save, reset. */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/permissions";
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
const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));

/** The roster, as the cards show it: name, role and the permission count. */
const roster = () =>
  page.evaluate(() =>
    [
      ...document.querySelectorAll("li > button[title^='Set the permissions']"),
    ].map((b) =>
      (b.closest("li")?.textContent ?? "").replace(/\s+/g, " ").trim(),
    ),
  );

/** The dialog: what is ticked, in what group, and where the keyboard is. */
const dialog = () =>
  page.evaluate(() => {
    const box = document.querySelector('[role="dialog"][aria-modal="true"]');
    if (!box) return { open: false };
    const boxes = [...box.querySelectorAll("input[type='checkbox']")];
    const group = (input) =>
      input.closest("section")?.getAttribute("aria-label");
    const row = (input) =>
      input
        .closest("label")
        ?.querySelector("span.min-w-0 > span")
        ?.textContent.trim();
    const rect = box.getBoundingClientRect();
    return {
      open: true,
      title: box.querySelector("h2")?.innerText,
      subtitle: box.querySelector("h2 + p")?.innerText,
      count: box.querySelector("[aria-live='polite']")?.textContent.trim(),
      groups: [...box.querySelectorAll("section")].map((s) =>
        [
          s.getAttribute("aria-label"),
          s.querySelector("span.tabular-nums")?.textContent.trim(),
        ].join(" "),
      ),
      checked: boxes
        .filter((i) => i.checked)
        .map((i) => `${group(i)}/${row(i)}`),
      unchecked: boxes
        .filter((i) => !i.checked)
        .map((i) => `${group(i)}/${row(i)}`),
      /* the tag is uppercase in CSS, so compare on the text, not innerText */
      roleTags: boxes.filter((i) =>
        [...(i.closest("label")?.querySelectorAll("span") ?? [])].some((span) =>
          /^role$/i.test(span.textContent.trim()),
        ),
      ).length,
      saveDisabled: [...box.querySelectorAll("button")].find(
        (b) => b.textContent.trim() === "Save permissions",
      )?.disabled,
      focus:
        document.activeElement?.tagName === "INPUT"
          ? `checkbox: ${
              document.activeElement
                .closest("label")
                ?.querySelector("span.min-w-0 > span")
                ?.textContent.trim() ?? ""
            }`
          : (document.activeElement?.textContent?.trim().slice(0, 24) ?? ""),
      box: [Math.round(rect.width), Math.round(rect.height)],
      overflow: [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ],
    };
  });

const toast = () =>
  page.evaluate(() =>
    document.querySelector("div[aria-live='polite'] p")?.textContent.trim(),
  );

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);
await page.click("button::-p-text(Team)");
await shot("01-team");
console.log("roster", JSON.stringify(await roster()));

// a doctor's permissions — not the principal's, whose list is the cabinet's and cannot be ticked:
// the role defaults, with "role" beside each one
await page.click("button[title='Set the permissions of Dr. Olivia Bennett']");
await shot("02-doctor");
console.log("doctor", JSON.stringify(await dialog()));

// take one away and save it
await page.click("label ::-p-text(Sign results off)");
await wait();
console.log("draft", JSON.stringify(await dialog()));
await page.click("button::-p-text(Save permissions)");
await wait();
console.log("saved", JSON.stringify({ toast: await toast() }));
await shot("03-saved");
console.log("roster after save", JSON.stringify(await roster()));

// it stayed off, and the reset brings the role defaults back
await page.click("button[title='Set the permissions of Dr. Olivia Bennett']");
await wait();
console.log("reopen", JSON.stringify(await dialog()));
await page.click("button::-p-text(Reset to doctor defaults)");
await wait();
console.log("reset", JSON.stringify(await dialog()));
await page.click("button::-p-text(Save permissions)");
await wait();
console.log("after reset", JSON.stringify(await roster()));

// a tick is discarded when the dialog is closed without saving
await page.click("button[title='Set the permissions of Dr. Olivia Bennett']");
await wait();
await page.click("label ::-p-text(See billing)");
await wait();
await page.keyboard.press("Escape");
await wait();
await page.click("button[title='Set the permissions of Dr. Olivia Bennett']");
await wait();
console.log("discarded", JSON.stringify(await dialog()));
await page.keyboard.press("Escape");

// a nurse's defaults are not a doctor's
await page.click("button::-p-text(Nurses)");
await wait();
await page.click("button[title='Set the permissions of Inès Rahmani']");
await shot("04-nurse");
console.log("nurse", JSON.stringify(await dialog()));

// the keyboard can tick a permission without a mouse
await page.focus("input[type='checkbox']");
await page.keyboard.press("Space");
await wait();
console.log("keyboard", JSON.stringify(await dialog()));

await browser.close();
console.log("done");
