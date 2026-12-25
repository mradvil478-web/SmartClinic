/** Screenshots the shared UI pieces: search field, pagination and tooltips, hovered and focused.

    Tooltip states are captured full-frame rather than with a clip: the bubble lives in a portal on
    <body>, and Chromium's clipped captures re-lay out the page underneath, so a clipped shot can
    miss it. Cropping afterwards is safe because it does not touch the render. */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/ui";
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
const tooltipText = () =>
  page.evaluate(() => {
    const tips = [...document.querySelectorAll('[role="tooltip"]')];
    const visible = tips.find((t) => getComputedStyle(t).opacity === "1");
    return visible?.textContent.trim();
  });

/* Layout can still be settling after a click (filtered lists change height), so let the frame land
   before asking the pointer at a fixed point; otherwise the mouse ends up beside the target. */
const hover = async (selector) => {
  await new Promise((r) => setTimeout(r, 250));
  await page.hover(selector);
};

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// header tooltips
await hover('button[aria-label^="Notifications"]');
await shot("01-header-tooltip");
console.log("header tooltip:", await tooltipText());

await hover('button[aria-label="Search"]');
await shot("02-search-tooltip");
console.log("search tooltip:", await tooltipText());

// patients: badge tooltips, search field, pagination
await page.click("button::-p-text(My patients)");
await hover("li button[title] .rounded-full.bg-lime");
await shot("03-badge-tooltip");
console.log("badge tooltip:", await tooltipText());

await page.type('input[aria-label="Search patients"]', "dia");
await shot("04-search-field");
await page.click('button[aria-label="Clear patient search"]');

await hover('button[aria-label="Next page"]');
await shot("05-pagination-tooltip");
console.log("pagination tooltip:", await tooltipText());

await shot("06-pagination");

// La vue globale Documents est retirée ; les pièces restent contextuelles au dossier.
console.log("documents navigation removed", await page.$("button::-p-text(Documents)") === null);

// team: status tooltip
await page.click("button::-p-text(Team)");
await hover("li .bg-lime");
await shot("09-team-tooltip");
console.log("team tooltip:", await tooltipText());

await browser.close();
console.log("done");
