/**
 * The ordonnance: the A5 pad a prescription leaves on. This harness fills a prescription, prints it
 * to a real PDF at A5 and writes both the raster of that PDF and a report of where every piece of
 * the pad landed — the rules, the bars, the pill, the baselines — so the pad can be held against the
 * printed sheet it was measured from (`tools/ordonnance.py` does the comparing).
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/ordonnance.mjs \
 *     "http://127.0.0.1:3000/" .work/ordonnance 1440 900
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/ordonnance";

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
await delay(450);

/** a field emptied before it is typed into: picking a medicine fills in the learned dose, and a
    proof of the pad is written by hand, not appended to it */
const retype = async (label, value) => {
  await page.click(`[aria-label="${label}"]`);
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("Control");
  await page.keyboard.press("Backspace");
  await page.type(`[aria-label="${label}"]`, value);
};

/** puts one medicine on the sheet, the way the doctor does */
const prescribe = async (seedId, posology, amount, unit = "months") => {
  await page.select('[aria-label="Medicine"]', seedId);
  await delay(200);
  /* the learned supply may open the form on Quantity; the pad is written in durations */
  await page.click(
    '[role="group"][aria-label="Duration or quantity"] button::-p-text(Duration)',
  );
  await delay(150);
  await retype("Posology", posology);
  await retype("Duration", amount);
  await page.select('[aria-label="Duration unit"]', unit);
  await page.click('form button[type="submit"]');
  await delay(400);
};

await prescribe("1", "1 comprimé le matin", "3");
await prescribe("2", "1 comprimé matin et soir", "30", "days");
await shot("sheet-on-screen");

// on paper: what the pad carries, as measured in the browser
await page.emulateMediaType("print");
await delay(400);
const measured = await page.evaluate(() => {
  const sheet = document.querySelector(".print-sheet");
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
  const all = [...sheet.querySelectorAll("div, ol, li")];
  const sheetBox = box(sheet);
  return {
    sheet: sheetBox,
    rules: all
      .filter((node) => {
        const r = node.getBoundingClientRect();
        return r.height <= 2 && r.width > 100;
      })
      .map((node) => box(node)),
    bars: all
      .filter((node) => {
        const r = node.getBoundingClientRect();
        return r.width <= 4 && r.height > 20;
      })
      .map((node) => box(node)),
    texts: all
      .filter((node) => node.children.length === 0 && node.textContent.trim())
      .map((node) => ({
        text: node.textContent.trim().slice(0, 48),
        box: box(node),
        size: getComputedStyle(node).fontSize,
        color: getComputedStyle(node).color,
        weight: getComputedStyle(node).fontWeight,
      })),
  };
});
console.log("measured", JSON.stringify(measured, null, 1).slice(0, 6000));

// then the PDF itself: A5, no page margins — the pad owns the whole sheet
const onPaper = await page.evaluate(() => {
  const box = document.querySelector(".print-sheet").getBoundingClientRect();
  return { x: box.x, y: box.y, width: box.width, height: box.height };
});
await page.screenshot({ path: `${dir}/sheet-on-paper.png`, clip: onPaper });
console.log("shot sheet-on-paper");
await page.pdf({
  path: `${dir}/sheet.pdf`,
  width: "148mm",
  height: "210mm",
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  printBackground: true,
  pageRanges: "1",
});
await page.emulateMediaType("screen");
console.log("pdf", `${dir}/sheet.pdf`);

// the same pad in the practice's other ink: the pad prints in colour by default, so the second
// proof is the grey one — Settings -> Gray, then the visit again from its row
await page.keyboard.press("Escape");
await delay(500);
await page.click("button::-p-text(Settings)");
await delay(450);
await page.click('[role="tab"]::-p-text(Prescriptions)');
await delay(350);
await page.click('[aria-label="Gray ink"]');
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
await page.emulateMediaType("print");
await delay(400);
await page.pdf({
  path: `${dir}/sheet-gray.pdf`,
  width: "148mm",
  height: "210mm",
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  printBackground: true,
  pageRanges: "1",
});
await page.emulateMediaType("screen");
console.log("pdf", `${dir}/sheet-gray.pdf`);

// and on A4: the same pad at √2, filling the larger sheet edge to edge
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
await page.emulateMediaType("print");
await delay(400);
console.log(
  "a4 sheet",
  JSON.stringify(
    await page.evaluate(() => {
      const sheet = document.querySelector(".print-sheet");
      const pad = document.querySelector("[data-pad]");
      const r = sheet.getBoundingClientRect();
      const p = pad.getBoundingClientRect();
      return {
        sheet: [r.x, r.y, +r.width.toFixed(2), +r.height.toFixed(2)],
        pad: [
          +p.x.toFixed(2),
          +p.y.toFixed(2),
          +p.width.toFixed(2),
          +p.height.toFixed(2),
        ],
        transform: getComputedStyle(pad).transform,
      };
    }),
  ),
);
await page.pdf({
  path: `${dir}/sheet-a4.pdf`,
  width: "210mm",
  height: "297mm",
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  printBackground: true,
  pageRanges: "1",
});
await page.emulateMediaType("screen");
console.log("pdf", `${dir}/sheet-a4.pdf`);

await browser.close();
console.log("done");
