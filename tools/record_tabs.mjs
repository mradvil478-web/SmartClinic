/**
 * The record is two subjects now: the history of the patient, and the account behind them. This
 * drives the pair — the tabs, the money the Billing pane reads from the ledger, the keyboard walk
 * between them, the door into Finances, and the nurse who gets neither the tab nor a dirham.
 *
 *   1  Amira Haddad opens on History: 6 filed · 2 prescriptions, the three acts, the next visit
 *   2  Billing: 2 760 billed, 2 760 paid, 0 owed, two invoice lines and 2 invoices · nothing overdue
 *   3  ArrowLeft walks back to History — the bar is a real tablist, not two buttons
 *   4  Open in Finances lands on the ledger, with the record closed behind it
 *   5  Farid Meziane owes 1 440: the figure turns, the invoice says Pending
 *   6  Aicha Khemis has no invoice: three zeros and the line that explains the next one
 *   7  Karim Belkacem (nurse) opens the same record: no tablist, no money — billing.view is the desk's
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/record-tabs";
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
  await delay(420);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};

/** sign in as one member, from the account list the card opens */
const signInAs = async (name) => {
  await page.waitForSelector('form[aria-label="Sign in"]');
  await page.click("#login-account");
  await delay(200);
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("Control");
  await page.keyboard.press("Backspace");
  await page.type("#login-account", name);
  await delay(240);
  await page.keyboard.press("Enter");
  await delay(240);
  await page.click('form[aria-label="Sign in"] button[type="submit"]');
  await page.waitForSelector('nav[aria-label="Primary"]');
  await delay(420);
};

const signOut = async () => {
  await page.click('[aria-label^="Your profile"]');
  await delay(240);
  await page.click('[role="menu"] button::-p-text(Sign out)');
  await page.waitForSelector('form[aria-label="Sign in"]');
  await delay(320);
};

/** the record of one patient, reached through the panel's own search */
const openRecord = async (name) => {
  await page.click('nav[aria-label="Primary"] button::-p-text(My patients)');
  await delay(420);
  await page.click('input[placeholder^="Search name"]');
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("Control");
  await page.keyboard.press("Backspace");
  await page.type('input[placeholder^="Search name"]', name);
  await delay(420);
  await page.evaluate((who) => {
    const row = [
      ...document.querySelectorAll("li button[title^='Open the record of']"),
    ].find((button) => button.getAttribute("title").includes(who));
    row?.click();
  }, name);
  await delay(520);
};

/** what the record shows: the tabs, and what the account pane holds */
const read = () =>
  page.evaluate(() => {
    const section = document.querySelector("main section");
    const text = (el) => el?.innerText.replace(/\s+/g, " ").trim() ?? null;
    const bar = section?.querySelector('[role="tablist"]');
    const held = section?.querySelector("#record-panel-billing");
    /* the pane is mounted either way: only what is drawn is read */
    const panel = held && held.getClientRects().length > 0 ? held : null;
    const figures = panel
      ? [...panel.querySelectorAll("div > span > span")].map((s) => text(s))
      : [];
    return {
      title: text(section?.querySelector("h2")),
      tabs: bar
        ? [...bar.querySelectorAll('[role="tab"]')].map((tab) => ({
            label: text(tab),
            on: tab.getAttribute("aria-selected") === "true",
          }))
        : null,
      panel: panel ? text(panel) : null,
      figures,
      rows: panel ? panel.querySelectorAll("ul > li > button").length : 0,
      money: / DA\b/.test(text(section) ?? ""),
    };
  });

const clickTab = async (id) => {
  await page.evaluate((tabId) => {
    document.querySelector(`#record-tab-${tabId}`)?.click();
  }, id);
  await delay(450);
};

await page.goto(url, { waitUntil: "networkidle2" });
await signInAs("Alexander Vance");

/* 1 · the record lands on History */
await openRecord("Amira Haddad");
console.log("history", JSON.stringify(await read()));
await shot("01-history");

/* 2 · the account, priced at the patient's share */
await clickTab("billing");
console.log("billing", JSON.stringify(await read()));
await shot("02-billing");

/* 3 · the bar is a tablist: the arrow keys walk it */
await page.focus("#record-tab-billing");
await page.keyboard.press("ArrowLeft");
await delay(400);
console.log("arrow back", JSON.stringify(await read()));
await shot("03-arrows");

/* 4 · the door into the ledger */
await clickTab("billing");
await page.click("button::-p-text(Open in Finances)");
await delay(500);
console.log(
  "finances",
  JSON.stringify(
    await page.evaluate(() => ({
      nav:
        document
          .querySelector('nav[aria-label="Primary"] [aria-current="page"]')
          ?.textContent.replace(/\s+/g, " ")
          .trim() ?? null,
      record: Boolean(document.querySelector("#record-panel-billing")),
    })),
  ),
);
await shot("04-finances");

/* 5 · a patient who owes */
await openRecord("Farid Meziane");
await clickTab("billing");
console.log("owed", JSON.stringify(await read()));
await shot("05-owed");

/* 6 · a patient with nothing on the books */
await openRecord("Aicha Khemis");
await clickTab("billing");
console.log("no invoice", JSON.stringify(await read()));
await shot("06-no-invoice");

/* 7 · the nurse: the record without the account */
await signOut();
await signInAs("Karim Belkacem");
await openRecord("Amira Haddad");
console.log("nurse", JSON.stringify(await read()));
await shot("07-nurse-record");

await browser.close();
