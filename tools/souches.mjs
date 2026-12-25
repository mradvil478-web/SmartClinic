/**
 * The three souches: a psychotropic ordonnance leaves in three copies. This harness fills a
 * prescription, presses "Print 3 souches" next to Print, and holds the result against the rule:
 * three pages, the first the white pad exactly as it has always printed, the second the same sheet
 * on yellow paper and the third on pink — the same lines, in the same places, in the same ink. It
 * writes the PDFs at both paper sizes and a report of what the browser laid out.
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/souches.mjs \
 *     "http://127.0.0.1:3000/" .work/souches 1440 900
 *
 * `python3` with PyMuPDF then counts the pages and samples the paper of each.
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/souches";

const browser = await puppeteer.launch({
  args: [...chromium.args, "--hide-scrollbars", "--force-color-profile=srgb"],
  executablePath: await chromium.executablePath(),
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror:", e.message));
page.on(
  "console",
  (m) => m.type() === "error" && console.log("console error:", m.text()),
);

const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await delay(350);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// Amira Haddad, the patient the practice's own pad is written for
await page.click("button::-p-text(My patients)");
await delay(450);
await page.click("main section ul li button");
await delay(500);
await page.click("button::-p-text(New consultation)");
await delay(400);
await page.click("#consultation-reason");
await delay(300);
await page.click('[role="listbox"] li::-p-text(Blood pressure check)');
await delay(250);
await page.click('[role="dialog"] button[type="submit"]');
await delay(650);
await page.click('[role="tab"]::-p-text(Prescription)');
await delay(400);

/** puts one medicine on the sheet, the way the doctor does */
const prescribe = async (seedId, posology, amount, unit = "months") => {
  await page.select('[aria-label="Medicine"]', seedId);
  await delay(200);
  await page.type('[aria-label="Posology"]', posology);
  await page.type('[aria-label="Duration"]', amount);
  await page.select('[aria-label="Duration unit"]', unit);
  await page.click('form button[type="submit"]');
  await delay(400);
};

await prescribe("1", "1 comprimé le matin", "3");
await shot("card-before");

/** what is inside one sheet, in document order, so two sheets can be compared line by line */
const readSheet = (index, mode = "plain") =>
  page.evaluate(
    (index, mode) => {
      const sheet = document.querySelectorAll(
        `.print-sheet[data-print-mode="${mode}"]`,
      )[index];
      if (!sheet) return null;
      const box = (node) => {
        const r = node.getBoundingClientRect();
        return [
          +r.x.toFixed(2),
          +r.y.toFixed(2),
          +r.width.toFixed(2),
          +r.height.toFixed(2),
        ];
      };
      const style = getComputedStyle(sheet);
      const r = sheet.getBoundingClientRect();
      const pad = sheet.querySelector("[data-pad]") ?? sheet;
      return {
        background: style.backgroundColor,
        breakAfter: style.breakAfter,
        pageBreakAfter: style.pageBreakAfter,
        sheet: box(sheet),
        pad: box(pad),
        /* the pad's rules and bars are drawn in SVG, so they are counted rather than boxed */
        strokes: sheet.querySelectorAll("svg line, svg rect, svg path").length,
        texts: [...sheet.querySelectorAll("div,span,p,li,ol,strong")]
          .filter(
            (node) => node.children.length === 0 && node.textContent.trim(),
          )
          .map((node) => ({
            text: node.textContent.trim().slice(0, 60),
            /* where the line sits on its own sheet, so copy 1 and copy 2 compare page to page */
            box: (() => {
              const [x, y, w, h] = box(node);
              return [+(x - r.x).toFixed(2), +(y - r.y).toFixed(2), w, h];
            })(),
            colour: getComputedStyle(node).color,
            size: getComputedStyle(node).fontSize,
            weight: getComputedStyle(node).fontWeight,
          }))
          .filter(
            (item, index, all) =>
              all.findIndex(
                (other) =>
                  other.text === item.text &&
                  JSON.stringify(other.box) === JSON.stringify(item.box),
              ) === index,
          ),
      };
    },
    index,
    mode,
  );

// the plain pad, as it prints today: one sheet, white, from the Print button
await page.emulateMediaType("print");
await delay(400);
const plain = await readSheet(0, "plain");
const plainCount = await page.$$eval(
  '.print-sheet[data-print-mode="plain"]',
  (nodes) => nodes.length,
);
await page.pdf({
  path: `${dir}/plain.pdf`,
  width: "148mm",
  height: "210mm",
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  printBackground: true,
});
await page.emulateMediaType("screen");
await delay(300);
console.log(
  "plain",
  JSON.stringify({
    sheets: plainCount,
    background: plain?.background,
    texts: plain?.texts.length,
    strokes: plain?.strokes,
  }),
);

// and now the three souches — the printer is held so the sheets stay on the page while they are
// measured; the app is asked, not Chrome's own print dialog
await page.evaluate(() => {
  window.__printed = 0;
  window.print = () => {
    window.__printed += 1;
  };
});
await page.click('[aria-label="Print the three souches"]');
await delay(600);
console.log("print called", await page.evaluate(() => window.__printed));
console.log(
  "sheets on the page",
  await page.evaluate(() => ({
    plain: document.querySelectorAll('.print-sheet[data-print-mode="plain"]')
      .length,
    souches: document.querySelectorAll(
      '.print-sheet[data-print-mode="souches"]',
    ).length,
    asked: document.body.dataset.print,
  })),
);
await shot("card-after");
const toast = await page.evaluate(() => {
  const node = [...document.querySelectorAll("div,p,span")].find((n) =>
    n.textContent.trim().startsWith("Three souches sent"),
  );
  return node?.textContent.trim();
});
console.log("toast", JSON.stringify(toast));

await page.emulateMediaType("print");
await delay(500);
const sheets = [];
for (let i = 0; i < 3; i += 1) sheets.push(await readSheet(i, "souches"));
const count = await page.$$eval(
  '.print-sheet[data-print-mode="souches"]',
  (nodes) => nodes.length,
);
await page.screenshot({ path: `${dir}/three-on-paper.png` });
await page.pdf({
  path: `${dir}/souches.pdf`,
  width: "148mm",
  height: "210mm",
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  printBackground: true,
});
await page.emulateMediaType("screen");
await delay(300);

console.log(
  "sheets",
  JSON.stringify(
    sheets.map((sheet) => ({
      background: sheet?.background,
      breakAfter: sheet?.breakAfter ?? sheet?.pageBreakAfter,
      sheet: sheet?.sheet,
      lastText: sheet?.texts.at(-1)?.text,
      title: sheet?.texts.find((t) => t.text.startsWith("ORDONNANCE"))?.text,
      strokes: sheet?.strokes,
    })),
    null,
    1,
  ),
);
console.log("count", count);

// sheet 1 against the plain pad: every line of the plain sheet, in the same place, in the same ink
const first = sheets[0]?.texts ?? [];
const missed = (plain?.texts ?? []).filter(
  (item) =>
    !first.some(
      (other) =>
        other.text === item.text &&
        JSON.stringify(other.box) === JSON.stringify(item.box) &&
        other.colour === item.colour &&
        other.weight === item.weight,
    ),
);
console.log("plain lines", plain?.texts.length, "sheet 1 lines", first.length);
console.log(
  "lines of the plain pad missing from sheet 1",
  JSON.stringify(missed),
);
console.log(
  "sheet 1 pad same as plain",
  JSON.stringify(JSON.stringify(plain?.pad) === JSON.stringify(sheets[0]?.pad)),
);
// and the other two are the same sheet on another paper: every line of copy 1, in the same place,
// in the same ink — only the paper differs. The sheets sit 793.69px apart on the page, so a place is
// read to a twentieth of a pixel rather than to the bit.
const near = (a, b) => Math.abs(a - b) <= 0.05;
const samePlace = (a, b) =>
  a.length === b.length && a.every((v, i) => near(v, b[i]));
for (const index of [1, 2]) {
  const other = sheets[index]?.texts ?? [];
  const off = first.filter(
    (item) =>
      !other.some(
        (o) =>
          o.text === item.text &&
          samePlace(o.box, item.box) &&
          o.colour === item.colour &&
          o.weight === item.weight,
      ),
  );
  console.log(
    `souche ${index + 1} same as souche 1`,
    JSON.stringify({ lines: other.length, off: off.map((o) => o.text) }),
  );
}

/* the dialog's own events must not take the copies off the page: a browser fires `afterprint` the
   moment the preview takes over, long before the paper is drawn, and a pad unmounted in that gap
   prints one blank sheet — the bug this check exists to keep from coming back */
await page.evaluate(() => {
  window.dispatchEvent(new Event("beforeprint"));
  window.dispatchEvent(new Event("afterprint"));
});
await delay(500);
console.log(
  "sheets after the dialog events",
  await page.evaluate(() => {
    const asked = document.body.dataset.print ?? "plain";
    return {
      asked,
      taken: document.querySelectorAll(
        `.print-sheet[data-print-mode="${asked}"]`,
      ).length,
    };
  }),
);
await shot("card-armed");

// and Print puts the pad back to its one sheet, before it asks the printer again
await page.click('[aria-label="Print the prescription"]');
await delay(600);
console.log(
  "sheets after Print",
  await page.evaluate(() => {
    const asked = document.body.dataset.print ?? "plain";
    return {
      asked,
      taken: document.querySelectorAll(
        `.print-sheet[data-print-mode="${asked}"]`,
      ).length,
    };
  }),
);
console.log("print calls", await page.evaluate(() => window.__printed));
await shot("card-restored");

// A4, in the practice's default grey ink: the copies follow the Prescriptions setting — the pad at
// √2 centred on A4, and the tint of each copy still telling the desks apart
await page.keyboard.press("Escape");
await delay(500);
await page.click("button::-p-text(Settings)");
await delay(450);
await page.click('[role="tab"]::-p-text(Prescriptions)');
await delay(350);
await page.click('[aria-label="A4 paper"]');
await delay(300);
await page.click("button::-p-text(My patients)");
await delay(450);
await page.click("main section ul li button");
await delay(500);
await page.click(
  'main section ul li button[aria-label^="Open the consultation"]',
);
await delay(500);
await page.click('[role="tab"]::-p-text(Prescription)');
await delay(300);
await prescribe("3", "1 gélule le soir", "1");
// the plain pad at this paper size too, so the first copy can be held against it
await page.emulateMediaType("print");
await delay(400);
await page.pdf({
  path: `${dir}/plain-a4.pdf`,
  width: "210mm",
  height: "297mm",
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  printBackground: true,
});
await page.emulateMediaType("screen");
await delay(300);
await page.click('[aria-label="Print the three souches"]');
await delay(600);
await page.emulateMediaType("print");
await delay(500);
console.log(
  "a4 sheets",
  JSON.stringify(
    await page.evaluate(() =>
      [
        ...document.querySelectorAll('.print-sheet[data-print-mode="souches"]'),
      ].map((sheet) => {
        const r = sheet.getBoundingClientRect();
        const pad = sheet.querySelector("[data-pad]");
        const p = pad.getBoundingClientRect();
        return {
          background: getComputedStyle(sheet).backgroundColor,
          size: [+r.width.toFixed(2), +r.height.toFixed(2)],
          pad: [
            +p.x.toFixed(2),
            +p.y.toFixed(2),
            +p.width.toFixed(2),
            +p.height.toFixed(2),
          ],
          breakAfter: getComputedStyle(sheet).breakAfter,
          /* the pad in grey ink, and the copy's own line still in its colour */
          colours: [
            ...new Set(
              [...sheet.querySelectorAll("div")]
                .filter((n) => n.children.length === 0 && n.textContent.trim())
                .map((n) => getComputedStyle(n).color),
            ),
          ],
        };
      }),
    ),
    null,
    1,
  ),
);
await page.pdf({
  path: `${dir}/souches-a4.pdf`,
  width: "210mm",
  height: "297mm",
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  printBackground: true,
});
await page.emulateMediaType("screen");
console.log("pdf", `${dir}/souches-a4.pdf`);

await browser.close();
console.log("done");
