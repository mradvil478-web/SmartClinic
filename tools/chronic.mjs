/**
 * Traitement chronique: the button beside New consultation, the row it files in the history, and
 * the window with the timeline behind it.
 *
 * The record's history carries one already (Amira Haddad's two medicines since February); pressing
 * it opens the window with every action on the treatment in order. Renewing a line writes another
 * action at the app's clock. The button builds a new treatment — a medicine, its dose, its
 * duration — and filing it puts the ordonnance in the history, dated by its last action.
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/chronic.mjs \
 *     "http://127.0.0.1:3000/" .work/chronic 1440 900
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/chronic";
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
  await delay(350);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};

const text = (node) => node?.textContent.replace(/\s+/g, " ").trim();

/** the history list of the record, and the two buttons over it */
const recordView = () =>
  page.evaluate(() => {
    const section = document.querySelector("main section");
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    /* the record's header is the tablist now; a member without billing still gets the heading */
    const historyHead =
      section.querySelector('[role="tablist"]')?.parentElement ??
      [...section.querySelectorAll("h3")].find((h3) => clean(h3) === "History")
        ?.parentElement;
    return {
      head: clean(historyHead)?.slice(0, 80),
      buttons: [...(historyHead?.querySelectorAll("button") ?? [])].map(
        (button) => clean(button),
      ),
      rows: [...section.querySelectorAll("li")].map((li) => clean(li)),
      overflow: [document.documentElement.scrollWidth, window.innerWidth],
    };
  });

/** the window: the lines that are running and the timeline, entry by entry */
const windowView = () =>
  page.evaluate(() => {
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const section = document.querySelector("main section");
    const card = (label) =>
      [...section.querySelectorAll("p")]
        .find((p) => clean(p) === label)
        ?.closest("div")?.parentElement;
    return {
      head: clean(section.firstElementChild)?.slice(0, 220),
      lines: [...(card("The treatment")?.querySelectorAll("li") ?? [])].map(
        (li) => clean(li),
      ),
      timeline: [...(card("Timeline")?.querySelectorAll("li") ?? [])].map(
        (li) => clean(li),
      ),
      empty: clean(card("Timeline"))?.includes("The timeline is empty"),
      actions: [...section.querySelectorAll("button")].map(
        (b) => b.getAttribute("aria-label") ?? clean(b),
      ),
      overflow: [document.documentElement.scrollWidth, window.innerWidth],
    };
  });

const toast = () =>
  page.evaluate(() =>
    document
      .querySelector("[aria-live='polite'] p")
      ?.textContent.replace(/\s+/g, " ")
      .trim(),
  );

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// the record, with the button beside New consultation and the treatment already on file
await page.click("button::-p-text(My patients)");
await delay(400);
await page.click("main section ul li button");
await delay(600);
await shot("01-record");
console.log("record", JSON.stringify(await recordView()));

// the treatment on file opens on its timeline
await page.click('button[aria-label^="Open the traitement chronique"]');
await delay(600);
await shot("02-timeline");
console.log("window", JSON.stringify(await windowView()));

// a renewal is one more action, stamped at the app's clock
await page.click('button[aria-label="Renew Amlor 5 mg gél"]');
await delay(500);
await shot("03-renewed");
console.log("renewed", JSON.stringify({ toast: await toast() }));
console.log(
  "after renew",
  JSON.stringify((await windowView()).timeline.slice(-2)),
);

// the dose and the course of a running line are rewritten on the line itself
await page.click(
  'button[aria-label="Adjust the dose or the course of Amlor 5 mg gél"]',
);
await delay(400);
await shot("03b-adjust");
console.log(
  "adjust field",
  JSON.stringify(
    await page.evaluate(() => {
      const form = document.querySelector('form[aria-label^="Adjust"]');
      if (!form) return null;
      return {
        posology: form.querySelector('input[aria-label^="Posology"]')?.value,
        duration: form.querySelector('input[aria-label^="Duration"]')?.value,
        courses: [...form.querySelectorAll('[role="group"] button')].map(
          (b) => [b.textContent.trim(), b.getAttribute("aria-pressed")],
        ),
      };
    }),
  ),
);

// saving what is already there is refused
await page.click("form[aria-label^='Adjust'] button::-p-text(Save the change)");
await delay(300);
console.log(
  "unchanged",
  JSON.stringify(
    await page.evaluate(() =>
      document.querySelector('[role="alert"]')?.textContent.trim(),
    ),
  ),
);

// a new dose and a course that moves with it
await page.click('input[aria-label^="Posology of"]');
await page.keyboard.down("Control");
await page.keyboard.press("KeyA");
await page.keyboard.up("Control");
await page.type('input[aria-label^="Posology of"]', "1 cp le soir");
await page.click(
  '[role="group"][aria-label="Usual courses"] button::-p-text(12 months)',
);
await delay(200);
await page.click("form[aria-label^='Adjust'] button::-p-text(Save the change)");
await delay(600);
console.log("adjusted", JSON.stringify({ toast: await toast() }));
console.log(
  "after adjust",
  JSON.stringify((await windowView()).timeline.slice(-1)),
);
console.log("lines after adjust", JSON.stringify((await windowView()).lines));
await shot("03c-adjusted");

// the course alone: the dose stays, the act is its own
await page.click(
  'button[aria-label="Adjust the dose or the course of Amlor 5 mg gél"]',
);
await delay(350);
await page.click(
  '[role="group"][aria-label="Usual courses"] button::-p-text(3 months)',
);
await delay(200);
await page.click("form[aria-label^='Adjust'] button::-p-text(Save the change)");
await delay(500);
console.log("course only", JSON.stringify({ toast: await toast() }));
console.log(
  "after course",
  JSON.stringify((await windowView()).timeline.slice(-1)),
);

// Escape closes the editor before it closes the window
await page.click(
  'button[aria-label="Adjust the dose or the course of Amlor 5 mg gél"]',
);
await delay(300);
await page.keyboard.press("Escape");
await delay(300);
console.log(
  "escape",
  JSON.stringify(
    await page.evaluate(() => ({
      form: Boolean(document.querySelector('form[aria-label^="Adjust"]')),
      window: Boolean(document.querySelector("main section")),
      closed: !document.querySelector(
        'button[aria-label="Adjust the dose or the course of Amlor 5 mg gél"][aria-expanded="true"]',
      ),
    })),
  ),
);

// a stop closes the line
await page.click('button[aria-label="Stop Metformin 1 g tabl"]');
await delay(500);
console.log("stopped", JSON.stringify({ toast: await toast() }));
console.log(
  "lines after stop",
  JSON.stringify((await windowView()).lines.slice(0, 3)),
);

// back to the record: the row is dated by the action just taken
await page.keyboard.press("Escape");
await delay(500);
await shot("04-record-after-actions");
console.log(
  "record after",
  JSON.stringify((await recordView()).rows.slice(1, 4)),
);

// the button builds a new treatment
await page.click('button[aria-label^="Start a traitement chronique"]');
await delay(600);
await shot("05-empty");
console.log("empty", JSON.stringify(await windowView()));

await page.select("#chronic-medicine", "3");
await page.type('input[aria-label="Posology"]', "1 sachet le matin");
await page.click('input[aria-label="Duration"]');
await page.keyboard.down("Control");
await page.keyboard.press("KeyA");
await page.keyboard.up("Control");
await page.type('input[aria-label="Duration"]', "6 months");
await page.click("button::-p-text(Add to the treatment)");
await delay(400);
await shot("06-drafted");
console.log("drafted", JSON.stringify(await windowView()));

// the same medicine twice is refused
await page.select("#chronic-medicine", "3");
await page.type('input[aria-label="Posology"]', "1 sachet le soir");
await page.click("button::-p-text(Add to the treatment)");
await delay(300);
console.log(
  "duplicate",
  JSON.stringify(
    await page.evaluate(() =>
      document.querySelector('[role="alert"]')?.textContent.trim(),
    ),
  ),
);

// filing it puts the ordonnance in the history
await page.click("button::-p-text(File it in the record)");
await delay(700);
await shot("07-filed");
console.log("filed", JSON.stringify({ toast: await toast() }));
console.log("record filed", JSON.stringify(await recordView()));

// and it opens again, on its own timeline
await page.click('button[aria-label^="Open the traitement chronique"]');
await delay(600);
await shot("08-reopened");
console.log("reopened", JSON.stringify(await windowView()));

await browser.close();
console.log("done");
