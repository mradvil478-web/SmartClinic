/**
 * Three things the practice asked for: the order number reading year first, colour as the ink a
 * sheet leaves the printer in unless it is told otherwise, and the modèles de prescription that put
 * a whole ordonnance on the pad in one press — each doctor's own, written and rewritten in their
 * profile, offered on the pad of every visit that doctor runs.
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/templates.mjs \
 *     "http://127.0.0.1:3000/" .work/templates 1440 900
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/templates";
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
  await delay(300);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};
const clean = (text) => text?.replace(/\s+/g, " ").trim() ?? null;

const toast = () =>
  page.evaluate(() =>
    document
      .querySelector("[aria-live='polite'] p")
      ?.textContent.replace(/\s+/g, " ")
      .trim(),
  );

/** the Modèles card: the rows and how many lines each carries */
const templates = () =>
  page.evaluate(() => {
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const head = [...document.querySelectorAll("p")].find(
      (node) => clean(node) === "Modèles de prescription",
    );
    const card = head?.parentElement?.parentElement;
    return {
      heading: clean(head?.parentElement),
      names: [
        ...(card?.querySelectorAll("li button[aria-label^='Use the']") ?? []),
      ]
        .map((button) => button.getAttribute("aria-label"))
        .map((label) =>
          label
            .replace(/^Use the /, "")
            .replace(/ modèle — \d+ medicines?$/, ""),
        ),
      rows: [...(card?.querySelectorAll("li button") ?? [])].map((button) => ({
        label: button.getAttribute("aria-label"),
        text: clean(button),
      })),
      note: [...(card?.querySelectorAll("p") ?? [])].map(clean).at(-1),
      over: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

/** the lines on the pad, as the prescription card lists them */
const pad = () =>
  page.evaluate(() => {
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const head = [...document.querySelectorAll("p")].find(
      (node) => clean(node) === "On the prescription",
    );
    const card = head?.parentElement?.parentElement;
    return {
      count: [...(card?.querySelectorAll("span") ?? [])]
        .map(clean)
        .find((text) => /^\d+ medicines?$/.test(text)),
      rows: [...(card?.querySelectorAll("ol li") ?? [])].map((row) =>
        clean(row).slice(0, 80),
      ),
    };
  });

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// ---- Settings: the order number reads year first, and the ink starts on Colours -------------
await page.click("button::-p-text(Settings)");
await delay(500);
console.log(
  "cabinet",
  JSON.stringify(
    await page.evaluate(() => ({
      ordre: document.querySelector('[aria-label="N° d\'ordre"]')?.value,
    })),
  ),
);
await page.click('[role="tab"]::-p-text(Prescriptions)');
await delay(400);
await shot("01-settings");
console.log(
  "ink",
  JSON.stringify(
    await page.evaluate(() => {
      const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
      const group = document.querySelector('[role="group"][aria-label="Ink"]');
      return {
        order: [...group.querySelectorAll("button")].map((button) => ({
          label: button.textContent.trim(),
          pressed: button.getAttribute("aria-pressed"),
        })),
        paper: document
          .querySelector('[aria-label="A5 paper"]')
          ?.getAttribute("aria-pressed"),
        hint: clean(
          [...document.querySelectorAll("p")].find((node) =>
            clean(node)?.startsWith("The next prescription takes"),
          ),
        ),
      };
    }),
  ),
);

// ---- the profile: the models are the doctor's own, written where they live -----------------
await page.click('[aria-label^="Your profile"]');
await delay(250);
await page.click('[role="menu"] button::-p-text(My profile)');
await delay(450);
await page.click("#profile-tab-models");
await delay(450);

const models = () =>
  page.evaluate(() => {
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const panel = document.querySelector('[role="tabpanel"]');
    return {
      tab: clean(document.querySelector('[role="tab"][aria-selected="true"]')),
      rows: [...(panel?.querySelectorAll("ul > li") ?? [])].map((row) =>
        clean(row).slice(0, 96),
      ),
      reset: [...(panel?.querySelectorAll("button") ?? [])].find((button) =>
        clean(button)?.startsWith("Reset"),
      )?.disabled,
      over: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

const editDose = async (posology) => {
  await page.evaluate(() => {
    [...document.querySelectorAll('[role="tabpanel"] button')]
      .find(
        (button) =>
          button.getAttribute("aria-label") ===
          "Edit the HTA — hypertension artérielle modèle",
      )
      ?.click();
  });
  await delay(350);
  await page.focus('input[aria-label="Posology of line 1"]');
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("Control");
  await page.keyboard.type(posology);
  await page.click('button[type="submit"]::-p-text(Save the modèle)');
  await delay(450);
};

await shot("02-profile-models");
console.log("profile models", JSON.stringify(await models()));

// the dose of a line is rewritten where the model lives
await editDose("1 gél le soir");
console.log("edited", JSON.stringify({ toast: await toast() }));

// and the clinic's eight come back whole
await page.click("button::-p-text(Reset to the clinic's)");
await delay(450);
console.log(
  "reset",
  JSON.stringify({ toast: await toast(), after: await models() }),
);

// a model of his own, written whole: a diagnosis, two lines, a course of its own
await editDose("1 gél le soir");
await page.click("button::-p-text(New modèle)");
await delay(350);
await page.type('input[aria-label="Name of the modèle"]', "HTA — renforcé");
await page.select('select[aria-label="Diagnosis of the modèle"]', "I10");
await page.click('input[aria-label="What the modèle is for"]');
await page.type(
  'input[aria-label="What the modèle is for"]',
  "Quand la tension ne cède pas au seul Amlor",
);
await page.select('select[aria-label="Medicine of line 1"]', "1");
await page.click('input[aria-label="Posology of line 1"]');
await page.type('input[aria-label="Posology of line 1"]', "1 gél le soir");
await page.click("button::-p-text(+ Add a line)");
await delay(250);
await page.select('select[aria-label="Medicine of line 2"]', "4");
await page.click('input[aria-label="Posology of line 2"]');
await page.type('input[aria-label="Posology of line 2"]', "1 cp si douleur");
await page.focus('input[aria-label="Quantity of line 2"]');
await page.keyboard.down("Control");
await page.keyboard.press("KeyA");
await page.keyboard.up("Control");
await page.keyboard.type("5 days");
await shot("03-profile-new");
await page.click('button[type="submit"]::-p-text(Save the modèle)');
await delay(500);
console.log(
  "written",
  JSON.stringify({ toast: await toast(), after: await models() }),
);
await shot("04-profile-saved");

// ---- the pad of a visit this doctor runs: his models, and only his --------------------------
await page.click('button[aria-label^="Back to"]');
await delay(450);
await page.click("button::-p-text(My patients)");
await delay(400);
await page.click("main section ul li button");
await delay(500);
await page.click("button::-p-text(New consultation)");
await delay(450);
await page.click("#consultation-reason");
await delay(300);
await page.click('[role="listbox"] li::-p-text(Blood pressure check)');
await delay(250);
await page.click('[role="dialog"] button[type="submit"]');
await delay(600);
await page.click('[role="tab"]::-p-text(Prescription)');
await delay(400);
await shot("05-templates");
console.log(
  "save as modèle",
  JSON.stringify(
    await page.evaluate(() => {
      const button = document.querySelector(
        'button[aria-label="Save the prescription as a modèle"]',
      );
      return {
        present: !!button,
        disabled: button?.disabled,
        title: button?.getAttribute("title"),
        beside: button?.nextElementSibling?.getAttribute("aria-label"),
      };
    }),
  ),
);
console.log(
  "models list",
  JSON.stringify(
    await page.evaluate(() => {
      const rows = [
        ...document.querySelectorAll("button[aria-label^='Use the']"),
      ].map((button) => {
        const li = button.closest("li");
        const ul = li?.parentElement;
        return {
          name: button.getAttribute("aria-label")?.slice(8, 40),
          top: Math.round(li.getBoundingClientRect().top),
          height: Math.round(li.getBoundingClientRect().height),
          opacity: getComputedStyle(button).opacity,
          ul: ul
            ? {
                top: Math.round(ul.getBoundingClientRect().top),
                height: Math.round(ul.getBoundingClientRect().height),
                scroll: ul.scrollHeight,
              }
            : null,
        };
      });
      return rows;
    }),
  ),
);
console.log("templates", JSON.stringify(await templates()));

// another doctor's models are not his to press — Olivia keeps eczéma and rhinite
console.log(
  "foreign",
  JSON.stringify(
    await page.evaluate(() => {
      const labels = [
        ...document.querySelectorAll("button[aria-label^='Use the']"),
      ].map((button) => button.getAttribute("aria-label"));
      return {
        offered: labels.length,
        others: labels.filter((label) =>
          /Eczéma|Rhinite|Asthme|Angine/.test(label),
        ),
      };
    }),
  ),
);

// one press puts the whole ordonnance on the pad — at the dose the profile now reads
await page.click('button[aria-label^="Use the HTA — hypertension artérielle"]');
await delay(500);
await shot("06-applied");
console.log(
  "applied",
  JSON.stringify({ toast: await toast(), pad: await pad() }),
);

// the same model again: every line is already there
await page.click('button[aria-label^="Use the HTA — hypertension artérielle"]');
await delay(400);
console.log("again", JSON.stringify({ toast: await toast() }));

// a line comes off and the model puts it back
await page.click('button[aria-label^="Remove Kardégic"]');
await delay(350);
await page.click('button[aria-label^="Use the HTA — hypertension artérielle"]');
await delay(450);
console.log(
  "re-applied",
  JSON.stringify({ toast: await toast(), pad: await pad() }),
);

// the model written in the profile lands the half of itself the pad is missing
await page.click('button[aria-label^="Use the HTA — renforcé"]');
await delay(500);
await shot("06b-partial");
console.log(
  "partial",
  JSON.stringify({ toast: await toast(), pad: await pad() }),
);

// the sheet in front of the doctor becomes a modèle of their own, without touching it
await page.click('button[aria-label="Save the prescription as a modèle"]');
await delay(350);
await shot("07-as-model");
await page.click('button[type="submit"]::-p-text(Save the modèle)');
await delay(300);
console.log(
  "refused",
  JSON.stringify(
    await page.evaluate(() => ({
      alert: document
        .querySelector(
          'form[aria-label="Save the prescription as a modèle"] [role=alert]',
        )
        ?.textContent.trim(),
      pad: document.querySelectorAll(
        'form[aria-label="Save the prescription as a modèle"]',
      ).length,
    })),
  ),
);
await page.type(
  'input[aria-label="Name of the modèle"]',
  "HTA — première intention",
);
await page.click('button[type="submit"]::-p-text(Save the modèle)');
await delay(500);
const savedToast = await toast();
await shot("07b-as-model-saved");
console.log(
  "sheet as modèle",
  JSON.stringify({
    toast: savedToast,
    pad: await pad(),
    card: await page.evaluate(() => {
      const labels = [
        ...document.querySelectorAll("button[aria-label^='Use the']"),
      ].map((button) => button.getAttribute("aria-label"));
      return {
        count: labels.length,
        names: labels.map((label) =>
          label
            .replace(/^Use the /, "")
            .replace(/ modèle — \d+ medicines?$/, ""),
        ),
      };
    }),
  }),
);

// the modèle carries exactly the sheet it came from: pressed, every line is already there
await page.click('button[aria-label^="Use the HTA — première intention"]');
await delay(450);
console.log("as model again", JSON.stringify({ toast: await toast() }));

// the pad prints in colour, with the number the practice asked for ----------------------
await page.emulateMediaType("print");
await delay(500);
await shot("04-print");
console.log(
  "print",
  JSON.stringify(
    await page.evaluate(() => {
      const sheet = document.querySelector(".print-sheet");
      const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
      const rects = [...(sheet?.querySelectorAll("rect") ?? [])].slice(0, 3);
      return {
        ordre: [...(sheet?.querySelectorAll("*") ?? [])]
          .map(clean)
          .find((text) => text?.startsWith("N°d'ordre")),
        ink: rects.map((rect) => getComputedStyle(rect).fill),
        lines: [...(sheet?.querySelectorAll("ol li") ?? [])].length,
      };
    }),
  ),
);
await page.emulateMediaType("screen");
await delay(300);

await browser.close();
console.log("done");
