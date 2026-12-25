/** Drives the Finances page: periods, status filters, the invoice sheet, recording a payment. */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/finances";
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

/** The screen: pills, tiles, the rows, the two side cards, the bar and the toast. */
const read = () =>
  page.evaluate(() => {
    const text = (el) => el?.textContent.replace(/\s+/g, " ").trim();
    const section = document.querySelector("section");
    const bar = [...document.querySelectorAll("div.bg-navy")].pop();
    const list = section?.querySelector("ul.no-scrollbar");
    const listBox = list?.getBoundingClientRect();
    const barBox = bar?.getBoundingClientRect();
    return {
      period: text(
        document.querySelector(
          '[aria-label="Ledger period"] [aria-pressed="true"]',
        ),
      ),
      status: text(
        document.querySelector(
          '[aria-label="Invoice status"] [aria-pressed="true"]',
        ),
      ),
      tiles: [...section.querySelectorAll("li.rounded-\\[9px\\]")]
        .slice(0, 4)
        .map((li) => text(li)),
      acts: [...section.querySelectorAll("ul.mt-\\[9px\\] li")].map((li) =>
        text(li),
      ),
      chase: [...section.querySelectorAll("li.flex.items-center.gap-\\[6px\\]")]
        .map((li) => text(li))
        .slice(0, 4),
      rows: [...section.querySelectorAll("ul.no-scrollbar > li > button")].map(
        (b) => text(b),
      ),
      showing: text(section.querySelector("p.font-text.text-\\[9px\\]")),
      bar: text(bar),
      toast: text(document.querySelector('[aria-live="polite"]')),
      /* the list has to stop above the summary bar, never run under it */
      listBottom: listBox ? Math.round(listBox.bottom) : null,
      barTop: barBox ? Math.round(barBox.top) : null,
      overflow: [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ],
    };
  });

/** The open sheet: title, fields and buttons. */
const sheet = () =>
  page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog) return null;
    const text = (el) => el?.textContent.replace(/\s+/g, " ").trim();
    return {
      title: text(dialog.querySelector("h2")),
      subtitle: text(dialog.querySelector("p")),
      facts: [...dialog.querySelectorAll("dl > div")].map((d) => text(d)),
      lines: [...dialog.querySelectorAll("div.rounded-\\[8px\\] div")]
        .map((d) => text(d))
        .slice(0, 4),
      buttons: [...dialog.querySelectorAll("button")].map((b) => text(b)),
      invoice: dialog.querySelector("#payment-invoice")?.value,
      amount: dialog.querySelector("#payment-amount")?.value,
      method: text(
        dialog.querySelector(
          '[aria-label="Payment method"] [aria-pressed="true"]',
        ),
      ),
    };
  });

const open = async () => {
  await page.goto(url, { waitUntil: "networkidle0" });
  await enterApp(page);
  await page.click("button::-p-text(Finances)");
  await new Promise((r) => setTimeout(r, 250));
};

await open();
await shot("01-month");
console.log("month", JSON.stringify(await read()));

// the side card can group the money by act or by doctor
await page.click('[aria-label="Group the money by"] button::-p-text(Doctor)');
await shot("01b-by-doctor");
console.log(
  "by-doctor",
  JSON.stringify(
    await page.evaluate(() =>
      [...document.querySelectorAll("ul.mt-\\[9px\\] li")].map((li) =>
        li.textContent.replace(/\s+/g, " ").trim(),
      ),
    ),
  ),
);
await page.click('[aria-label="Group the money by"] button::-p-text(Act)');

await page.click('[aria-label="Ledger period"] button::-p-text(Today)');
await shot("02-today");
console.log("today", JSON.stringify(await read()));

await page.click('[aria-label="Ledger period"] button::-p-text(This year)');
await shot("03-year");
console.log("year", JSON.stringify(await read()));

// status filter over the year
await page.click('[aria-label="Invoice status"] button::-p-text(Overdue)');
await shot("04-overdue");
console.log("overdue", JSON.stringify(await read()));

// what is still owed across the year, worst first: open the oldest one
await page.click("ul.no-scrollbar > li > button");
await shot("05-invoice");
console.log("invoice", JSON.stringify(await sheet()));

// record a part-payment against it
await page.click('[role="dialog"] button::-p-text(Record payment)');
await shot("06-payment");
console.log("payment", JSON.stringify(await sheet()));

const amount = await page.$("#payment-amount");
await amount.click();
await page.keyboard.down("Control");
await page.keyboard.press("KeyA");
await page.keyboard.up("Control");
await page.type("#payment-amount", "500");
await page.click('[aria-label="Payment method"] button::-p-text(Cash)');
await shot("07-part-payment");
await page.click('[role="dialog"] button[type="submit"]');
await new Promise((r) => setTimeout(r, 300));
await shot("08-after-payment");
console.log(
  "settled",
  JSON.stringify(
    await page.evaluate(() => {
      const text = (el) => el?.textContent.replace(/\s+/g, " ").trim();
      const section = document.querySelector("section");
      return {
        dialog: Boolean(document.querySelector('[role="dialog"]')),
        rows: [
          ...section.querySelectorAll("ul.no-scrollbar > li > button"),
        ].map((b) => text(b)),
        tiles: [...section.querySelectorAll("li.rounded-\\[9px\\]")]
          .slice(0, 4)
          .map((li) => text(li)),
        toast: text(document.querySelector('[aria-live="polite"]')),
      };
    }),
  ),
);

// the payment sheet reached from the header, then searched by patient
await page.click("button::-p-text(Record payment)");
await shot("09-payment-from-header");
const field = await page.$("#payment-invoice");
await field.click();
await page.type("#payment-invoice", "sofia");
await new Promise((r) => setTimeout(r, 300));
await shot("10-payment-search");
console.log(
  "payment-search",
  JSON.stringify(
    await page.evaluate(() => {
      const list = document.querySelector("[role='listbox']");
      return {
        text: document.querySelector("#payment-invoice")?.value,
        options: list
          ? [...list.querySelectorAll("[role='option']")].map((li) =>
              li.innerText.replace(/\s+/g, " ").trim(),
            )
          : [],
      };
    }),
  ),
);
await page.keyboard.press("ArrowDown");
await page.keyboard.press("Enter");
await new Promise((r) => setTimeout(r, 250));
console.log("payment-picked", JSON.stringify(await sheet()));
await page.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 250));
console.log(
  "escaped",
  JSON.stringify(
    await page.evaluate(() => ({
      dialog: Boolean(document.querySelector('[role="dialog"]')),
    })),
  ),
);

// the ledger search
await page.click('[aria-label="Ledger period"] button::-p-text(This month)');
await page.click('[aria-label="Invoice status"] button::-p-text(Everything)');
const search = await page.$('input[aria-label="Search the ledger"]');
await search.click();
await page.type('input[aria-label="Search the ledger"]', "knee");
await shot("11-search");
console.log("search", JSON.stringify(await read()));

await search.click();
await page.keyboard.down("Control");
await page.keyboard.press("KeyA");
await page.keyboard.up("Control");
await page.type('input[aria-label="Search the ledger"]', "zzz");
await shot("12-search-empty");
console.log(
  "search-empty",
  JSON.stringify(
    await page.evaluate(() => ({
      empty: [...document.querySelectorAll("section p")]
        .map((p) => p.textContent.replace(/\s+/g, " ").trim())
        .find((t) => t.startsWith("No invoice matches")),
    })),
  ),
);
await page.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 250));

// the chase list sends a reminder
await shot("13-chase");
/* the side cards only exist on wide screens; skip the click when they are collapsed */
const chase = await page.$$(
  "section li.flex.items-center.gap-\\[6px\\] button",
);
const reachable = [];
for (const button of chase)
  if (await button.boundingBox()) reachable.push(button);
if (reachable.length) await reachable[0].click();
await new Promise((r) => setTimeout(r, 250));
await shot("14-reminded");
console.log(
  "reminded",
  JSON.stringify(
    await page.evaluate(() => ({
      toast: document
        .querySelector('[aria-live="polite"]')
        ?.textContent.replace(/\s+/g, " ")
        .trim(),
    })),
  ),
);

// the bar chases everything overdue
await page.click('[aria-label="Ledger period"] button::-p-text(This month)');
const barButton = await page.$("div.bg-navy button");
await barButton.click();
await new Promise((r) => setTimeout(r, 300));
await shot("15-remind-all");
console.log("remind-all", JSON.stringify(await read()));

console.log("sizes", JSON.stringify(await read()));

// the money a patient owes shows up on their dossier, and the strip leads back here
await page.click('[aria-label="Invoice status"] button::-p-text(Overdue)');
await new Promise((r) => setTimeout(r, 250));
await page.click("ul.no-scrollbar > li > button");
await page.click('[role="dialog"] button::-p-text(Patient record)');
await new Promise((r) => setTimeout(r, 400));
await shot("16-dossier-history");
console.log(
  "dossier",
  JSON.stringify(
    await page.evaluate(() => {
      const section = document.querySelector("main section");
      const text = (el) => el?.textContent.replace(/\s+/g, " ").trim();
      /* the record's account is the Billing tab, not a strip under the columns */
      const account = section?.querySelector("#record-panel-billing");
      return {
        title: text(section?.querySelector("h2")),
        back: text(section?.querySelector("button")),
        tabs: [...(section?.querySelectorAll('[role="tab"]') ?? [])].map(
          (tab) => tab.textContent.trim(),
        ),
        account: text(account),
        sheets: document.querySelectorAll('[role="dialog"]').length,
        fits: section ? section.scrollWidth <= section.clientWidth : null,
      };
    }),
  ),
);
/* the account is behind the record's second tab */
await page.click("#record-tab-billing");
await new Promise((r) => setTimeout(r, 400));
await shot("16b-dossier-account");
console.log(
  "record billing",
  JSON.stringify(
    await page.evaluate(() => {
      const panel = document.querySelector("#record-panel-billing");
      return panel?.textContent.replace(/\s+/g, " ").trim() ?? null;
    }),
  ),
);
await page.click("main section button::-p-text(Open in Finances)");
await new Promise((r) => setTimeout(r, 350));
await shot("17-back-in-finances");
console.log(
  "back",
  JSON.stringify(
    await page.evaluate(() => ({
      nav: document
        .querySelector(
          "header nav [aria-current='page'], nav [aria-current='page']",
        )
        ?.textContent.trim(),
      title: document.querySelector("section h2")?.textContent.trim(),
    })),
  ),
);

await browser.close();
console.log("done");
