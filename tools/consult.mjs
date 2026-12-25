/**
 * The window a consultation opens in: the visit itself, the ＋ that adds a prescription, lab tests
 * or imaging as tabs beside it, what each tab collects, and the link back to the record.
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/consult";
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

const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await delay(400);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};
const text = (selector) =>
  page.evaluate(
    (selector) =>
      document.querySelector(selector)?.innerText.replace(/\s+/g, " ").trim() ??
      null,
    selector,
  );

/** the window as a person reads it */
const view = () =>
  page.evaluate(() => ({
    tabs: [...document.querySelectorAll('[role="tab"]')].map(
      (tab) => `${tab.textContent.trim()}:${tab.getAttribute("aria-selected")}`,
    ),
    panel: document.querySelector('[role="tabpanel"]')?.id ?? null,
    back: document.querySelector("main section button")?.textContent.trim(),
    patient: document
      .querySelector('main section span[class*="rounded-full"]')
      ?.textContent.trim(),
    status: [...document.querySelectorAll("main section span")]
      .map((span) => span.textContent.trim())
      .find((value) => value.startsWith("In consultation")),
    dialog: Boolean(document.querySelector('[role="dialog"]')),
    menu: Boolean(document.querySelector('[role="menu"]')),
    overflow: [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ],
  }));

/** whatever the toast at the foot of the screen is saying, if anything */
const toastText = () =>
  page.evaluate(
    () =>
      document
        .querySelector(".fixed.inset-x-0.bottom-6 p")
        ?.textContent.replace(/\s+/g, " ")
        .trim() ?? null,
  );

/** the serial the prescription sheet carries, "N°0000001" */
const serialOf = () =>
  page.evaluate(() => {
    const card = [...document.querySelectorAll("p")].find(
      (item) => item.textContent.trim() === "On the prescription",
    )?.parentElement?.parentElement;
    return (
      [...(card?.querySelectorAll("span") ?? [])]
        .map((span) => span.textContent.trim())
        .find((text) => /^N°\d{7}$/.test(text)) ?? null
    );
  });

/** the "On the prescription" card alone — the panel on the right has lists of its own */
const onThePrescription = () =>
  page.evaluate(() => {
    const heading = [...document.querySelectorAll("p")].find(
      (item) => item.textContent.trim() === "On the prescription",
    );
    const card = heading?.parentElement?.parentElement;
    return {
      rows: card
        ? [...card.querySelectorAll("ol li")].map((row) =>
            row.innerText.replace(/\s+/g, " ").trim(),
          )
        : [],
      count: card
        ? [...card.querySelectorAll("span")]
            .map((span) => span.textContent.trim())
            .find((value) => /^\d+ medicines?$/.test(value))
        : null,
    };
  });

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// ---- a visit starts in the dossier and opens in its own window -----------------------------
await page.click("button::-p-text(My patients)");
await delay(300);
await page.click("main section ul li button");
await delay(450);
await page.click("button::-p-text(New consultation)");
await delay(400);
await page.click("#consultation-reason");
await delay(300);
await page.click('[role="listbox"] li::-p-text(Blood pressure check)');
await delay(250);
await page.click('[role="dialog"] button[type="submit"]');
await delay(600);
await shot("01-window");
console.log("window", JSON.stringify(await view()));

// ---- the safety line: what the patient reacts to and what is still running, on every tab -----
const safety = () =>
  page.evaluate(() => {
    const strip = document.querySelector('[aria-label^="Safety line"]');
    if (!strip) return null;
    return {
      text: strip.innerText.replace(/\s*\n\s*/g, " · ").trim(),
      chips: [...strip.querySelectorAll("li")].map((chip) => ({
        name: chip.textContent.trim(),
        title: chip.getAttribute("title"),
      })),
    };
  });
console.log("safety", JSON.stringify(await safety()));
for (const tab of ["Prescription", "Lab tests", "Imaging", "Consultation"]) {
  await page.click(`[role="tab"]::-p-text(${tab})`);
  await delay(300);
  console.log(
    `safety on ${tab.toLowerCase()}`,
    JSON.stringify(Boolean(await safety())),
  );
}
console.log(
  "reason",
  JSON.stringify({
    title: await text('[role="tabpanel"] p:nth-of-type(2)'),
    chips: await page.evaluate(() =>
      [...document.querySelectorAll('[role="tabpanel"] span')]
        .map((span) => span.textContent.trim())
        .filter(Boolean)
        .slice(0, 6),
    ),
  }),
);

// the clinical examination and the vitals stay with the consultation
await page.type(
  '[aria-label="Clinical examination of the visit"]',
  "Alert and well. BP 128/82 both arms, heart regular, no murmur. Lungs clear, abdomen soft, no oedema.",
);
await page.click('[aria-label="Pulse"]');
await page.keyboard.down("Control");
await page.keyboard.press("KeyA");
await page.keyboard.up("Control");
await page.type('[aria-label="Pulse"]', "81");
console.log(
  "exam",
  JSON.stringify(
    await page.evaluate(() => ({
      exam: document.querySelector(
        '[aria-label="Clinical examination of the visit"]',
      )?.value,
      words: [...document.querySelectorAll('[role="tabpanel"] span')]
        .map((span) => span.textContent.trim())
        .find((value) => /^\d+ words$/.test(value)),
      pulse: document.querySelector('[aria-label="Pulse"]')?.value,
    })),
  ),
);

// ---- the diagnoses: a field that searches the list, a chip for each one on ------------------
await page.click("#consultation-diagnosis");
await page.type("#consultation-diagnosis", "hyper");
await delay(250);
console.log(
  "diagnosis search",
  JSON.stringify(
    await page.evaluate(() => ({
      options: [...document.querySelectorAll('[role="option"]')].map((option) =>
        option.innerText.replace(/\s+/g, " ").trim(),
      ),
    })),
  ),
);
await shot("02b-diagnosis-search");
await page.keyboard.press("Enter");
await delay(250);
await page.type("#consultation-diagnosis", "E11");
await delay(250);
await page.keyboard.press("Enter");
await delay(250);

// a word that matches nothing says so, and Escape shuts the list without leaving the window
await page.type("#consultation-diagnosis", "zzz");
await delay(250);
console.log(
  "no match",
  JSON.stringify({
    empty: await page.evaluate(() =>
      document.querySelector('[role="listbox"] li')?.innerText.trim(),
    ),
  }),
);
await page.keyboard.press("Escape");
await delay(250);

// one goes on, then comes off again by pressing its chip
await page.type("#consultation-diagnosis", "migraine");
await delay(250);
await page.keyboard.press("Enter");
await delay(250);
await page.keyboard.press("Escape");
await delay(250);
await page.click('[aria-label="Take Migraine off the diagnosis"]');
await delay(250);
console.log(
  "diagnoses",
  JSON.stringify(
    await page.evaluate(() => ({
      chips: [...document.querySelectorAll('[aria-label^="Take "]')].map(
        (chip) => chip.getAttribute("aria-label"),
      ),
      count: [...document.querySelectorAll('[role="tabpanel"] span')]
        .map((span) => span.textContent.trim())
        .find((value) => /^\d+ diagnoses?$/.test(value)),
      query: document.querySelector("#consultation-diagnosis")?.value,
      tabs: document.querySelectorAll('[role="tab"]').length,
    })),
  ),
);
await shot("02c-diagnoses");

// ---- the history panel: a third of the window on the right ---------------------------------
console.log(
  "history",
  JSON.stringify(
    await page.evaluate(() => {
      const heading = [...document.querySelectorAll("p")].find(
        (p) => p.textContent.trim() === "Previous consultations",
      );
      const card = heading?.parentElement?.parentElement;
      const row = card?.parentElement;
      return {
        card: Boolean(card),
        count: [
          ...document.querySelectorAll('[aria-label*="the consultation of"]'),
        ].length,
        rows: [
          ...document.querySelectorAll('[aria-label*="the consultation of"]'),
        ]
          .slice(0, 4)
          .map((row) => row.innerText.replace(/\s+/g, " ").trim().slice(0, 60)),
        share: card
          ? Math.round(
              (card.getBoundingClientRect().width /
                row.getBoundingClientRect().width) *
                100,
            )
          : null,
      };
    }),
  ),
);

// a row opens on a press, with the diagnoses, the medicines and the note of that visit
await page.evaluate(() =>
  document
    .querySelector('[aria-label^="Open the consultation of 12 Jun 2026"]')
    ?.scrollIntoView({ block: "center" }),
);
await delay(300);
await page.click('[aria-label^="Open the consultation of 12 Jun 2026"]');
await delay(300);
await shot("02d-history");
console.log(
  "history row",
  JSON.stringify(
    await page.evaluate(() => {
      const row = document.querySelector(
        '[aria-label*="the consultation of 12 Jun 2026"]',
      );
      return {
        expanded: row?.getAttribute("aria-expanded"),
        details: row?.parentElement?.innerText.replace(/\s+/g, " ").trim(),
      };
    }),
  ),
);
await page.click('[aria-label^="Close the consultation of 12 Jun 2026"]');
await delay(250);

// ---- the four tabs are always open: no ＋ to add one, no × to take one off -------------------
await shot("03-tabs");
console.log(
  "tabs",
  JSON.stringify(
    await page.evaluate(() => ({
      tabs: [...document.querySelectorAll('[role="tab"]')].map((tab) => ({
        label: tab.textContent.trim(),
        selected: tab.getAttribute("aria-selected"),
        controls: tab.getAttribute("aria-controls"),
      })),
      closes: document.querySelectorAll('button[aria-label^="Close the"]')
        .length,
      opens: document.querySelectorAll(
        'button[aria-label="Add to this consultation"]',
      ).length,
      menu: Boolean(document.querySelector('[role="menu"]')),
    })),
  ),
);
await page.click('[role="tab"]::-p-text(Prescription)');
await delay(450);
await shot("04-prescription");
console.log("prescription tab", JSON.stringify(await view()));

// and the tab it left stays where it was
await page.click('[role="tab"]::-p-text(Consultation)');
await delay(350);
console.log("back on the consultation", JSON.stringify(await view()));
await page.click('[role="tab"]::-p-text(Prescription)');
await delay(450);

// ---- the previous prescriptions, a third of the window on the right -------------------------
console.log(
  "previous prescriptions",
  JSON.stringify(
    await page.evaluate(() => {
      const heading = [...document.querySelectorAll("p")].find(
        (item) => item.textContent.trim() === "Previous prescriptions",
      );
      const card = heading?.parentElement?.parentElement;
      const row = card?.parentElement;
      return {
        card: Boolean(card),
        count: [
          ...document.querySelectorAll('[aria-label*="the prescription of"]'),
        ].length,
        rows: [
          ...document.querySelectorAll('[aria-label*="the prescription of"]'),
        ]
          .slice(0, 3)
          .map((item) =>
            item.innerText.replace(/\s+/g, " ").trim().slice(0, 70),
          ),
        share: card
          ? Math.round(
              (card.getBoundingClientRect().width /
                row.getBoundingClientRect().width) *
                100,
            )
          : null,
      };
    }),
  ),
);

// a row opens on its lines, and Renew puts them back on this prescription
await page.click('[aria-label^="Open the prescription of 12 Jun 2026"]');
await delay(300);
await shot("04b-previous-prescriptions");
console.log(
  "previous prescription lines",
  JSON.stringify(
    await page.evaluate(() => {
      const row = document.querySelector(
        '[aria-label*="the prescription of 12 Jun 2026"]',
      );
      return {
        expanded: row?.getAttribute("aria-expanded"),
        details: row?.parentElement?.innerText.replace(/\s+/g, " ").trim(),
      };
    }),
  ),
);
await page.click('[aria-label="Renew the prescription of 12 Jun 2026"]');
await delay(450);
await shot("04c-prescription-lines");
console.log("renewed", JSON.stringify(await onThePrescription()));

// the lines can be reordered — Metformin goes above Amlor
await page.click('[aria-label="Move Metformin 1 g tabl up"]');
await delay(300);
console.log("reordered", JSON.stringify(await onThePrescription()));

// what leaves the printer: the pad, A5, in the practice's grey — the app itself stays behind
await page.emulateMediaType("print");
await delay(400);
const onPaper = await page.evaluate(() => {
  const box = document.querySelector(".print-sheet").getBoundingClientRect();
  return { x: box.x, y: box.y, width: box.width, height: box.height };
});
await page.screenshot({ path: `${dir}/04d-on-paper.png`, clip: onPaper });
console.log(
  "default paper",
  JSON.stringify(
    await page.evaluate(() => {
      const sheet = document.querySelector(".print-sheet");
      const pad = sheet?.querySelector("[data-pad]");
      const box = pad?.getBoundingClientRect();
      const bars = [...(pad?.querySelectorAll("svg rect") ?? [])].map(
        (rect) => getComputedStyle(rect).fill,
      );
      return {
        page: [...document.querySelectorAll("style")]
          .map((tag) => tag.textContent.replace(/\s+/g, " ").trim())
          .find((text) => text.startsWith("@page")),
        sheet: box && [box.width, box.height].map((v) => +v.toFixed(2)),
        ink: bars[0],
        app: getComputedStyle(document.querySelector("body > div")).display,
      };
    }),
  ),
);
await page.emulateMediaType("screen");
await delay(250);

// Print hands the sheet to the printer
await page.click('[aria-label="Print the prescription"]');
await delay(400);
console.log(
  "print",
  JSON.stringify({
    toast: await page.evaluate(() =>
      [...document.querySelectorAll("div[aria-live='polite'] p")]
        .map((item) => item.textContent.trim())
        .find((text) => text.startsWith("Prescription sent")),
    ),
  }),
);

// Clear empties the prescription in one press
await page.click('[aria-label="Clear the prescription"]');
await delay(350);
await shot("04e-prescription-cleared");
console.log(
  "cleared",
  JSON.stringify({
    ...(await onThePrescription()),
    empty: await page.evaluate(() =>
      Boolean(
        [...document.querySelectorAll("p")].find((item) =>
          item.textContent.startsWith("Nothing prescribed yet"),
        ),
      ),
    ),
  }),
);
await delay(200);

// an empty medicine is refused, a filled one lands on the prescription
await page.click('form button[type="submit"]');
await delay(300);
console.log(
  "empty medicine",
  JSON.stringify({ error: await text("#med-error") }),
);
await page.select('[aria-label="Medicine"]', "1");
await page.type('[aria-label="Posology"]', "1 gél le soir");
await page.type('[aria-label="Duration"]', "30");
await page.select('[aria-label="Duration unit"]', "days");
await page.click('form button[type="submit"]');
await delay(450);
await shot("05-medicine");
console.log("serial", JSON.stringify({ number: await serialOf() }));

// the same medicine twice is refused before it reaches the list
await page.select('[aria-label="Medicine"]', "1");
await delay(250);
await page.click('form button[type="submit"]');
await delay(400);
console.log(
  "duplicate",
  JSON.stringify({
    error: await text("#med-error"),
    ...(await onThePrescription()),
  }),
);
await page.select('[aria-label="Medicine"]', "");
await delay(200);
console.log(
  "prescription",
  JSON.stringify({
    ...(await onThePrescription()),
    fields: [
      await page.evaluate(
        () => document.querySelector('[aria-label="Medicine"]')?.value,
      ),
      await page.evaluate(
        () => document.querySelector('[aria-label="Posology"]')?.value,
      ),
    ],
  }),
);

// the quantity switch counts containers instead: Metformin comes in a BOX, so 3 boxes
await page.select('[aria-label="Medicine"]', "2");
await page.type('[aria-label="Posology"]', "1 tabl le matin");
await page.click(
  '[role="group"][aria-label="Duration or quantity"] button::-p-text(Quantity)',
);
await delay(250);
await page.type('[aria-label="Quantity"]', "3");
await delay(200);
console.log(
  "quantity mode",
  JSON.stringify(
    await page.evaluate(() => ({
      unit: document.querySelector('[aria-label="Quantity unit"]')?.value,
      duration: Boolean(document.querySelector('[aria-label="Duration"]')),
    })),
  ),
);
await shot("05b-quantity");
await page.click('form button[type="submit"]');
await delay(400);
console.log("two medicines", JSON.stringify(await onThePrescription()));
await page.click('[aria-label="Remove Metformin 1 g tabl"]');
await delay(300);

// ---- lab tests: the chips order and unorder ------------------------------------------------
await page.click('[role="tab"]::-p-text(Lab tests)');
await delay(400);
await page.click(
  '[role="tabpanel"] button[aria-pressed="false"]::-p-text(HbA1c)',
);
await delay(200);
await page.click(
  '[role="tabpanel"] button[aria-pressed="false"]::-p-text(Ferritin)',
);
await delay(400);
await shot("06-labs");
console.log(
  "labs",
  JSON.stringify(
    await page.evaluate(() => ({
      tabs: [...document.querySelectorAll('[role="tab"]')].map((tab) =>
        tab.textContent.trim(),
      ),
      ordered: [
        ...document.querySelectorAll(
          '[role="tabpanel"] button[aria-pressed="true"]',
        ),
      ].map((chip) => chip.textContent.trim()),
      count: [...document.querySelectorAll('[role="tabpanel"] span')]
        .map((span) => span.textContent.trim())
        .find((value) => /ordered/.test(value)),
    })),
  ),
);

// ---- imaging: its own chip list, on its own tab --------------------------------------------
await page.click('[role="tab"]::-p-text(Imaging)');
await delay(400);
await page.click(
  '[role="tabpanel"] button[aria-pressed="false"]::-p-text(Chest X-ray)',
);
await delay(400);
await shot("07-imaging");
console.log("imaging", JSON.stringify(await view()));
// the count on the tab says what is on it, without opening it
console.log(
  "tab counts",
  JSON.stringify(
    await page.evaluate(() => ({
      tabs: [...document.querySelectorAll('[role="tab"]')].map((tab) =>
        tab.textContent.replace(/\s+/g, " ").trim(),
      ),
      panel: document.querySelector('[role="tabpanel"]')?.id,
    })),
  ),
);

// ---- back to the record: the visit is in the history with what it collected ----------------
await page.click("main section button::-p-text(Patient record)");
await delay(500);
await shot("08-back-in-record");
console.log(
  "record",
  JSON.stringify(
    await page.evaluate(() => ({
      title: document.querySelector("main section h2")?.textContent.trim(),
      consult: [...document.querySelectorAll("main section ul li button")]
        .map((row) => row.innerText.replace(/\n/g, " · "))
        .find((row) => row.includes("In consult")),
      tabs: document.querySelectorAll('[role="tab"]').length,
    })),
  ),
);

// the visit opens again from its row, with the examination and the diagnoses still there
await page.click(
  'main section ul li button[aria-label^="Open the consultation"]',
);
await delay(450);
await shot("09-reopened");
console.log(
  "reopened",
  JSON.stringify(
    await page.evaluate(() => ({
      exam: document.querySelector(
        '[aria-label="Clinical examination of the visit"]',
      )?.value,
      diagnoses: [...document.querySelectorAll('[aria-label^="Take "]')].map(
        (chip) => chip.getAttribute("aria-label"),
      ),
      tabs: [...document.querySelectorAll('[role="tab"]')].map((tab) =>
        tab.textContent.trim(),
      ),
    })),
  ),
);

// Escape leaves the window for the record
await page.keyboard.press("Escape");
await delay(400);
console.log(
  "escape",
  JSON.stringify(
    await page.evaluate(() => ({
      title: document.querySelector("main section h2")?.textContent.trim(),
      consult: Boolean(document.querySelector('[role="tab"]')),
    })),
  ),
);

/** the Settings -> Prescriptions card as the doctor sees it */
const setupCard = () =>
  page.evaluate(() => {
    const pressed = (suffix) =>
      [...document.querySelectorAll(`[aria-label$="${suffix}"]`)]
        .filter((button) => button.getAttribute("aria-pressed") === "true")
        .map((button) => button.getAttribute("aria-label"));
    const hint = [...document.querySelectorAll("p")]
      .map((item) => item.textContent.replace(/\s+/g, " ").trim())
      .find((text) => text.startsWith("The next prescription takes"));
    return {
      start: document.querySelector(
        '[aria-label="Start number of the prescription sequence"]',
      )?.value,
      paper: pressed("paper"),
      ink: pressed("ink"),
      hint,
    };
  });

// ---- Settings -> Prescriptions: where the numbers start, the paper and the ink ---------------
await page.click("button::-p-text(Settings)");
await delay(450);
await page.click('[role="tab"]::-p-text(Prescriptions)');
await delay(350);
await page.evaluate(() =>
  document
    .querySelector('[aria-label="Start number of the prescription sequence"]')
    ?.scrollIntoView({ block: "center" }),
);
await delay(300);
await shot("10-settings-prescription");
console.log("prescription settings", JSON.stringify(await setupCard()));

// the sequence never goes back over a number already on a sheet: 1 is taken, so the field puts
// itself on 2 as soon as it is left
await page.click('[aria-label="Start number of the prescription sequence"]');
await page.keyboard.down("Control");
await page.keyboard.press("KeyA");
await page.keyboard.up("Control");
await page.type(
  '[aria-label="Start number of the prescription sequence"]',
  "1",
);
await page.keyboard.press("Tab");
await delay(350);
console.log(
  "start number below the sequence",
  JSON.stringify({
    ...(await setupCard()),
    toast: await toastText(),
  }),
);
await shot("10a-start-number-clamped");

// the start number moves to 42, the paper to A4, the ink to colour
await page.click('[aria-label="Start number of the prescription sequence"]');
await page.keyboard.down("Control");
await page.keyboard.press("KeyA");
await page.keyboard.up("Control");
await page.type(
  '[aria-label="Start number of the prescription sequence"]',
  "42",
);
await page.click('[aria-label="A4 paper"]');
await page.click('[aria-label="Colours ink"]');
await delay(350);
await shot("10b-settings-changed");
console.log("changed settings", JSON.stringify(await setupCard()));

// a visit started after that takes the new number
await page.click("button::-p-text(My patients)");
await delay(400);
await page.click("main section ul li button");
await delay(450);
await page.click("button::-p-text(New consultation)");
await delay(400);
await page.click("#consultation-reason");
await delay(300);
await page.click('[role="listbox"] li::-p-text(Blood pressure check)');
await delay(250);
await page.click('[role="dialog"] button[type="submit"]');
await delay(600);
await page.click('[role="tab"]::-p-text(Prescription)');
await delay(400);
await page.select('[aria-label="Medicine"]', "5");
/* the learned supply for Ventoline is a bottle, so the form opens on Quantity: the harness asks
   for a duration instead, the way a doctor who disagrees with the reading would */
await page.click(
  '[role="group"][aria-label="Duration or quantity"] button::-p-text(Duration)',
);
/* the fields come prefilled with the learned dose: the harness clears them and types its own */
for (const label of ["Posology", "Duration"]) {
  await page.click(`[aria-label="${label}"]`);
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("Control");
  await page.keyboard.press("Backspace");
}
await page.type('[aria-label="Posology"]', "2 puffs when needed");
await page.type('[aria-label="Duration"]', "1");
await page.select('[aria-label="Duration unit"]', "months");
await page.click('form button[type="submit"]');
await delay(500);
await shot("11-serial-after-settings");
console.log(
  "serial after settings",
  JSON.stringify({
    number: await serialOf(),
    ...(await onThePrescription()),
  }),
);

// the sheet prints on the paper and in the ink Settings asked for
await page.emulateMediaType("print");
await delay(300);
await shot("11b-print-media");
console.log(
  "print media",
  JSON.stringify(
    await page.evaluate(() => {
      const sheet = document.querySelector(".print-sheet");
      const pad = sheet?.querySelector("[data-pad]");
      const page = [...document.querySelectorAll("style")]
        .map((tag) => tag.textContent.replace(/\s+/g, " ").trim())
        .find((text) => text.startsWith("@page"));
      const box = pad?.getBoundingClientRect();
      return {
        page,
        sheet: box && [box.width, box.height].map((v) => +v.toFixed(2)),
        ink: getComputedStyle(pad.querySelector("svg rect")).fill,
      };
    }),
  ),
);
await page.emulateMediaType("screen");

// the sheet that was just issued is out of reach too: 42 is on a prescription now
await page.keyboard.press("Escape");
await delay(500);
await page.click("button::-p-text(Settings)");
await delay(450);
await page.click('[role="tab"]::-p-text(Prescriptions)');
await delay(350);
await page.click('[aria-label="Start number of the prescription sequence"]');
await page.keyboard.down("Control");
await page.keyboard.press("KeyA");
await page.keyboard.up("Control");
await page.type(
  '[aria-label="Start number of the prescription sequence"]',
  "1",
);
await page.keyboard.press("Tab");
await delay(350);
console.log(
  "start number after issuing",
  JSON.stringify({ ...(await setupCard()), toast: await toastText() }),
);
await shot("12-start-number-after-issue");

await browser.close();
console.log("done");
