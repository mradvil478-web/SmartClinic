/**
 * The user menu in the corner and the profile it opens: identity, lists and prescribing statistics.
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/profile";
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
const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();

/** The menu: who it is, the one profile it offers, and the two plain entries under it. */
const menu = () =>
  page.evaluate(() => {
    const panel = document.querySelector('[role="menu"]');
    return {
      label: panel?.getAttribute("aria-label"),
      items: [...(panel?.querySelectorAll('[role="menuitem"]') ?? [])].map(
        (item) => item.innerText.replace(/\s+/g, " ").trim(),
      ),
      expanded: document
        .querySelector('button[aria-haspopup="menu"]')
        ?.getAttribute("aria-expanded"),
    };
  });

/** The page: its name, the subjects it is cut into, and the panel underneath. */
const profile = () =>
  page.evaluate(() => {
    const section = document.querySelector("main section");
    const panel = section?.querySelector('[role="tabpanel"]');
    const rows = [...(panel?.querySelectorAll("div.border-b") ?? [])].map(
      (row) => row.textContent.replace(/\s+/g, " ").trim(),
    );
    return {
      name: section
        ?.querySelector("h2")
        ?.textContent.replace(/\s+/g, " ")
        .trim(),
      tabs: [...(section?.querySelectorAll('[role="tab"]') ?? [])].map(
        (tab) =>
          `${tab.textContent.replace(/\s+/g, " ").trim()}:${tab.getAttribute("aria-selected")}`,
      ),
      panel: panel?.id ?? null,
      rows,
      cards: [...(panel?.querySelectorAll("h3") ?? [])].map((h3) =>
        h3.textContent.trim(),
      ),
      lists: [...(panel?.querySelectorAll("ul > li") ?? [])]
        .map((li) => li.textContent.replace(/\s+/g, " ").trim())
        .slice(0, 6),
      bar: document
        .querySelector("main section div.bg-navy")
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

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// ---- the menu and the profile it opens --------------------------------------------------------
await page.click('button[aria-haspopup="menu"]');
await shot("01-menu");
console.log("menu", JSON.stringify(await menu()));

// Escape closes the menu and hands the focus back to the photo
await page.keyboard.press("Escape");
await delay(300);
console.log(
  "menu escaped",
  JSON.stringify(
    await page.evaluate(() => ({
      open: Boolean(document.querySelector('[role="menu"]')),
      focused: document.activeElement?.getAttribute("aria-haspopup") === "menu",
    })),
  ),
);

await page.click('button[aria-haspopup="menu"]');
await page.click('[role="menu"] [role="menuitem"]::-p-text(My profile)');
await shot("02-identity");
console.log("identity", JSON.stringify(await profile()));

// the keyboard walks the subjects
await page.focus("#profile-tab-identity");
await page.keyboard.press("ArrowRight");
await delay(250);
console.log(
  "walked",
  JSON.stringify(
    await page.evaluate(() => ({
      selected: document
        .querySelector('[role="tab"][aria-selected="true"]')
        ?.textContent.replace(/\s+/g, " ")
        .trim(),
      panel: document.querySelector('[role="tabpanel"]')?.id,
      focused: document.activeElement?.id,
    })),
  ),
);

// ---- Lists ------------------------------------------------------------------------------------
await page.click("#profile-tab-lists");
await shot("03-lists");
console.log("lists", JSON.stringify(await profile()));

await page.type(
  'input[aria-label="Add a reason to reasons for consultation"]',
  "Stent review",
);
await page.click("main form button::-p-text(Add)");
await delay(300);
console.log(
  "added",
  JSON.stringify(
    await page.evaluate(() => ({
      chips: [
        ...document.querySelectorAll(
          'button[aria-label^="Remove "][aria-label$="from reasons for consultation"]',
        ),
      ].map((b) => b.getAttribute("aria-label").replace(/^Remove /, "")),
      toast: document
        .querySelector("div[aria-live='polite'] p")
        ?.textContent.trim(),
    })),
  ),
);

await page.type(
  'input[aria-label="Add a reason to reasons for consultation"]',
  "Stent review",
);
await page.click("main form button::-p-text(Add)");
await delay(250);
console.log(
  "duplicate",
  JSON.stringify(
    await page.evaluate(() => ({
      problem: [...document.querySelectorAll("main p")]
        .map((p) => p.textContent.trim())
        .find((text) => text.includes("already on this list")),
    })),
  ),
);

await page.click(
  'button[aria-label="Remove Arrhythmia review from reasons for consultation"]',
);
await shot("04-removed");
console.log("removed", JSON.stringify((await profile()).bar));

// ---- Learning ----------------------------------------------------------------------------------
await page.click("#profile-tab-learning");
await delay(350);
console.log(
  "learning",
  JSON.stringify({
    panel: (await profile()).panel,
    card: (await profile()).cards,
    overflow: (await profile()).overflow,
  }),
);
await shot("12-learning");

await browser.close();
console.log("done");
