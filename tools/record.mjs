/** Drives the patient record: open it from the panel, a result and the waiting board, read it, go back. */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/record";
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

/** Everything the screen says, whether it is the panel or an open record. */
const read = () =>
  page.evaluate(() => {
    const section = document.querySelector("main section");
    if (!section) return { open: false };
    const text = (el) => el?.innerText.replace(/\s+/g, " ").trim();
    const boxes = [...section.querySelectorAll("dt")].map((dt) =>
      [dt.innerText, dt.nextElementSibling?.innerText].join(" = "),
    );
    const history = [...(section.querySelectorAll("section ul li") ?? [])].map(
      (li) => text(li),
    );
    /* the record is two subjects now: the history, and the account behind the Billing tab */
    const tabs = [...section.querySelectorAll('[role="tab"]')].map((tab) => ({
      label: tab.textContent.trim(),
      on: tab.getAttribute("aria-selected") === "true",
    }));
    const account = section.querySelector("#record-panel-billing");
    const rect = section.getBoundingClientRect();
    const identity = section.querySelector("h2");
    return {
      open: boxes.length > 0,
      title: text(identity),
      subtitle: text(section.querySelector("h2 + p")),
      back: text(section.querySelector("button")),
      badge: text(
        [...section.querySelectorAll("span")].find((span) =>
          /^(New|Follow-up due|Monitoring)$/.test(span.textContent.trim()),
        ),
      ),
      boxes,
      history,
      tabs,
      account: text(account),
      box: [Math.round(rect.width), Math.round(rect.height)],
      overflow: [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ],
    };
  });

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);
await page.click("button::-p-text(My patients)");
await shot("01-panel");

// the panel row replaces the page with the record
await page.click('li button[title^="Open the record of Amira Haddad"]');
await shot("02-record");
console.log("amira", JSON.stringify(await read()));

// a consultation can be opened from the record: it replaces the page, then lands in the history
await page.click("button::-p-text(New consultation)");
await new Promise((r) => setTimeout(r, 350));
await shot("02b-consultation");
/* the sheet opens with the field focused and the list closed, so the form is readable */
console.log(
  "consult-open",
  JSON.stringify(
    await page.evaluate(() => ({
      list: Boolean(document.querySelector('[role="listbox"]')),
      focused: document.activeElement?.id,
      hint: document
        .querySelector("#consultation-error")
        ?.textContent.replace(/\s+/g, " ")
        .trim(),
    })),
  ),
);
await page.click("#consultation-reason");
await new Promise((r) => setTimeout(r, 300));
await shot("02c-reason-list");
console.log(
  "reasons",
  JSON.stringify(
    await page.evaluate(() =>
      [...document.querySelectorAll('[role="listbox"] li')].map((li) =>
        li.innerText.replace(/\s+/g, " ").trim(),
      ),
    ),
  ),
);

// the reason is picked from the practice's list: typing something else offers nothing
await page.type("#consultation-reason", "root canal");
await new Promise((r) => setTimeout(r, 300));
await shot("02c-reason-no-match");
console.log(
  "reason no match",
  JSON.stringify(
    await page.evaluate(() => ({
      list: [...document.querySelectorAll('[role="listbox"] li')].map((li) =>
        li.innerText.replace(/\s+/g, " ").trim(),
      ),
      value: document.querySelector("#consultation-reason")?.value,
    })),
  ),
);

// Escape closes the list, not the sheet
await page.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 250));
console.log(
  "reason escaped",
  JSON.stringify(
    await page.evaluate(() => ({
      sheet: Boolean(document.querySelector('[role="dialog"]')),
      list: Boolean(document.querySelector('[role="listbox"]')),
      value: document.querySelector("#consultation-reason")?.value,
    })),
  ),
);

// nothing picked, nothing starts
await page.click('[role="dialog"] button[type="submit"]');
await new Promise((r) => setTimeout(r, 250));
console.log(
  "consult-empty",
  JSON.stringify(
    await page.evaluate(() => ({
      error: document
        .querySelector("#consultation-error")
        ?.textContent.replace(/\s+/g, " ")
        .trim(),
      open: Boolean(document.querySelector('[role="dialog"]')),
    })),
  ),
);
await shot("02d-consultation-error");

// the doctor is a searchable select too
await page.click("#consultation-doctor");
await new Promise((r) => setTimeout(r, 300));
await shot("02d-doctor-list");
await page.keyboard.press("Escape");

// pick the reason from the list and the error goes away
await page.click("#consultation-reason");
await new Promise((r) => setTimeout(r, 300));
await shot("02e-reason-list");
await page.click('[role="listbox"] li::-p-text(Blood pressure check)');
await new Promise((r) => setTimeout(r, 300));
await shot("02f-consultation-filled");
console.log(
  "reason picked",
  JSON.stringify(
    await page.evaluate(() => ({
      value: document.querySelector("#consultation-reason")?.value,
      hint: document
        .querySelector("#consultation-error")
        ?.textContent.replace(/\s+/g, " ")
        .trim(),
      list: Boolean(document.querySelector('[role="listbox"]')),
    })),
  ),
);

await page.click('[role="dialog"] button[type="submit"]');
await new Promise((r) => setTimeout(r, 500));
await shot("02g-consultation-started");
/* the visit opens in its own window; the way back to the record is the link at its top */
console.log(
  "consultation-window",
  JSON.stringify(
    await page.evaluate(() => ({
      tabs: [...document.querySelectorAll('[role="tab"]')].map((tab) =>
        tab.textContent.trim(),
      ),
      back: document.querySelector("main section button")?.textContent.trim(),
      reason: document
        .querySelector('[role="tabpanel"] p:nth-of-type(2)')
        ?.textContent.trim(),
      record: Boolean(document.querySelector('[role="tabpanel"] textarea')),
    })),
  ),
);
await page.click("main section button::-p-text(Patient record)");
await new Promise((r) => setTimeout(r, 450));
await shot("02h-back-in-the-record");
console.log(
  "consult",
  JSON.stringify(
    await page.evaluate(() => {
      const section = document.querySelector("main section");
      const text = (el) => el?.innerText.replace(/\s+/g, " ").trim();
      const history = [...(section?.querySelectorAll("section") ?? [])].find(
        (part) => part.querySelector("h3")?.textContent.trim() === "History",
      );
      return {
        title: text(section?.querySelector("h2")),
        first: text(history?.querySelector("ul li")),
        count: history?.querySelectorAll("ul li").length,
        toast: text(document.querySelector("div[aria-live='polite'] p")),
        sheets: document.querySelectorAll('[role="dialog"]').length,
      };
    }),
  ),
);

// the back link names the section the record replaced, and Escape does the same
console.log(
  "back-link",
  JSON.stringify(
    await page.evaluate(() => {
      const section = document.querySelector("main section");
      return {
        label: section?.querySelector("button")?.textContent.trim(),
        width: Math.round(section?.getBoundingClientRect().width ?? 0),
        dialog: Boolean(document.querySelector('[role="dialog"]')),
      };
    }),
  ),
);
await page.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 300));
await shot("02e-back-to-panel");
console.log(
  "back",
  JSON.stringify(
    await page.evaluate(() => ({
      heading: document.querySelector("main section h2")?.textContent.trim(),
      search: Boolean(
        document.querySelector('input[aria-label="Search patients"]'),
      ),
    })),
  ),
);

// a patient with a result and a visit on the board today
await page.click('li button[title^="Open the record of Lucas Moreau"]');
await shot("03-record-visits");
console.log("lucas", JSON.stringify(await read()));

// the record's own actions
await page.click("button::-p-text(Add a note)");
await new Promise((r) => setTimeout(r, 250));
console.log(
  "note",
  JSON.stringify(
    await page.evaluate(() => ({
      toast: document
        .querySelector("div[aria-live='polite'] p")
        ?.textContent.trim(),
      heading: document.querySelector("main section h2")?.textContent.trim(),
    })),
  ),
);

// the back button, not Escape, this time
await page.click("main section button::-p-text(My patients)");
await new Promise((r) => setTimeout(r, 300));

// a patient nothing has been filed for yet
await page.type('input[aria-label="Search patients"]', "Farid");
await new Promise((r) => setTimeout(r, 250));
await page.click('li button[title^="Open the record of Farid Meziane"]');
await shot("04-record-empty");
console.log("farid", JSON.stringify(await read()));
await page.keyboard.press("Escape");
await page.click('button[aria-label="Clear patient search"]');
await new Promise((r) => setTimeout(r, 200));

// Le dossier est ouvert directement, sans vue globale Documents.
console.log("documents navigation removed", await page.$("button::-p-text(Documents)") === null);
await page.click("button::-p-text(My patients)");
await page.type('input[aria-label="Search patients"]', "Yasmine");
await page.click('li button[title^="Open the record of Yasmine Kaci"]');
await shot("05-from-result");
console.log("from result", JSON.stringify(await read()));
await page.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 250));

// from a slot on the waiting board
await page.click("button::-p-text(Waiting)");
await new Promise((r) => setTimeout(r, 300));
await page.click('button[title="Open the record of Mehdi Saidi"]');
await shot("06-from-waiting");
console.log("from waiting", JSON.stringify(await read()));

await browser.close();
console.log("done");
