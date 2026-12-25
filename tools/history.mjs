/**
 * The history page — allergies and intolerances beside the pathologies, active and cured, with the
 * timeline of everything ever done to them.
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/history.mjs \
 *     "http://127.0.0.1:3000/" .work/history 1440 900
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/history";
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

/** what the page says: the lists, the chips, the timeline and the box it all sits in */
const read = () =>
  page.evaluate(() => {
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const buttons = [...document.querySelectorAll("main button")];
    const label = (button) => button.getAttribute("aria-label") ?? "";
    const find = (text) =>
      [...document.querySelectorAll("main p")].find(
        (node) => clean(node) === text,
      );
    const card = (text) => find(text)?.parentElement?.parentElement ?? null;
    const span = (node, marker) =>
      [...(node?.querySelectorAll("span") ?? [])]
        .map(clean)
        .find((text) => text?.includes(marker));
    const summary = [...document.querySelectorAll("main span")]
      .map(clean)
      .find(
        (text) => text?.includes(" reactions") || text?.includes(" filtered"),
      );
    const history = card("Allergies and intolerances");
    const pathologies = card("Pathologies");
    const timeline = card("Timeline");
    return {
      role: document.querySelector("main h1")?.textContent ?? "",
      summary,
      allergens: buttons
        .filter((button) => label(button).startsWith("Take "))
        .map((button) => label(button).replace(/^Take | off the record$/g, "")),
      kinds: [...(history?.querySelectorAll("li span[aria-hidden]") ?? [])]
        .map(clean)
        .join(""),
      reactions: [...(history?.querySelectorAll("li") ?? [])].map(clean),
      active: buttons
        .filter((button) => label(button).startsWith("Mark "))
        .filter((button) => label(button).endsWith(" cured"))
        .map((button) => label(button).replace(/^Mark | cured$/g, "")),
      cured: buttons
        .filter((button) => label(button).endsWith(" active again"))
        .map((button) => label(button).replace(/^Mark | active again$/g, "")),
      pathologyCount: span(pathologies, "patholog"),
      timelineCount: span(timeline, "action"),
      timelineRows: [...(timeline?.querySelectorAll("ol > li") ?? [])].map(
        (row) => clean(row),
      ),
      activeGroup: clean(pathologies)?.split("Cured")[0] ?? "",
      error: clean(document.querySelector('main [role="alert"]')),
      empty: clean(history)?.includes("Nothing on the record") ?? false,
      /* the page must not scroll sideways: the two columns have to fit the window */
      over: document.documentElement.scrollWidth - window.innerWidth,
      bodyOver: (() => {
        const scroller = document.querySelector("main .scroll-thin");
        return scroller ? scroller.scrollHeight - scroller.clientHeight : 0;
      })(),
      columns: (() => {
        const grid = document.querySelector("main .scroll-thin");
        return grid ? getComputedStyle(grid).gridTemplateColumns : "";
      })(),
      visible: Boolean(
        document.querySelector('button[aria-label^="Open the history of"]'),
      ),
    };
  });

const toast = () =>
  page.evaluate(() =>
    document
      .querySelector("[aria-live='polite'] p")
      ?.textContent.replace(/\s+/g, " ")
      .trim(),
  );

const openPatient = async (index) => {
  await page.click('nav[aria-label="Primary"] button::-p-text(My patients)');
  await delay(400);
  const rows = await page.$$("main section ul li button[title]");
  await rows[index].click();
  await delay(550);
};

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// Amira Haddad: one allergy, three pathologies — two running, appendicitis cured in 1998
await openPatient(0);
console.log(
  "record",
  JSON.stringify({
    visible: Boolean(await page.$('button[aria-label^="Open the history of"]')),
  }),
);
await page.click('button[aria-label^="Open the history of"]');
await delay(400);
await shot("01-history");
console.log("history", JSON.stringify(await read()));

// an intolerance, told apart from an allergy
await page.type('input[aria-label="Allergen"]', "Iodine");
await page.type('input[aria-label="Reaction"]', "Rash within minutes");
await page.click("button::-p-text(Intolerance)");
await delay(150);
await page.click("button::-p-text(Add to the record)");
await delay(400);
await shot("02-intolerance");
console.log(
  "intolerance",
  JSON.stringify({ toast: await toast(), page: await read() }),
);

// the same one twice is refused, in the name it is on file with
await page.type('input[aria-label="Allergen"]', "iodine");
await page.keyboard.press("Enter");
await delay(350);
console.log("duplicate", JSON.stringify((await read()).error));

// hypertension is cured today
await page.click('button[aria-label="Mark Hypertension cured"]');
await delay(450);
await shot("03-cured");
console.log(
  "cured",
  JSON.stringify({ toast: await toast(), page: await read() }),
);

// and appendicitis, cured in 1998, comes back — that is an action too
await page.click('button[aria-label="Mark Appendicitis active again"]');
await delay(450);
console.log(
  "reactivated",
  JSON.stringify({ toast: await toast(), page: await read() }),
);

// a pathology that has never been on file, recorded with what was found
await page.type('input[aria-label="Pathology"]', "Migraine");
await page.type(
  'input[aria-label="What was found"]',
  "Visual aura, no deficit",
);
await page.click("button::-p-text(Record it)");
await delay(450);
await shot("04-recorded");
console.log(
  "recorded",
  JSON.stringify({ toast: await toast(), page: await read() }),
);

// back to the record: the count follows what the page wrote
await page.click("button::-p-text(Close)");
await delay(450);
await shot("05-back");
const record = await page.evaluate(() => {
  const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
  const heading = [...document.querySelectorAll("h3")].find(
    (node) => clean(node) === "Allergies",
  );
  const box = heading?.parentElement?.parentElement;
  return {
    chips: [...(box?.querySelectorAll("ul:not([aria-label]) li") ?? [])].map(
      clean,
    ),
    card: clean(box),
  };
});
console.log("back", JSON.stringify(record));

// the page keeps what it wrote when the record is left and reopened
await page.click('button[aria-label^="Open the history of"]');
await delay(400);
await shot("06-persisted");
console.log("persisted", JSON.stringify(await read()));

// a patient with nothing on file: both empty states, and still the form
await page.click("button::-p-text(Patient record)");
await delay(350);
await openPatient(1);
await page.click('button[aria-label^="Open the history of"]');
await delay(400);
await shot("07-empty");
console.log("empty", JSON.stringify(await read()));

await browser.close();
console.log("done");
