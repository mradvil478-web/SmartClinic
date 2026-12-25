/** Regression smoke test for the express prescription screen.
 * Run against a running server: LD_LIBRARY_PATH=/tmp/al2023/lib AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/express_workflow.mjs http://127.0.0.1:3100/
 * Browser dependencies are installed separately in tools/ (see tools/README.md).
 */
import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
const page = await browser.newPage();
const errorMessages = [];
page.on("pageerror", (error) => errorMessages.push(error.message));
const rows = () => page.$$eval('[aria-label="Médicaments prescrits"] > li', (items) => items.map((item) => item.innerText));
const replace = async (selector, value) => {
  await page.click(selector);
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("Control");
  await page.keyboard.type(value);
};
try {
  await page.setViewport({ width: 1000, height: 700 });
  await page.goto(process.argv[2] || "http://127.0.0.1:3100/", { waitUntil: "networkidle0" });
  await enterApp(page);
  await page.click('button::-p-text(My patients)');
  await page.waitForSelector('main section ul li button[title]');
  await page.click('main section ul li button[title]');
  await page.waitForSelector('[aria-label="Patient actions"]');
  await page.click('[aria-label="Patient actions"]');
  await page.click('button::-p-text(Ordonnance express)');
  await page.waitForSelector('#express-medicine');
  assert.equal(await page.$eval('[aria-label="Nombre pour durée ou quantité"]', (element) => element.value), "");
  assert.equal(await page.$eval('[aria-label="Unité de durée ou conditionnement"]', (element) => element.value), "");
  await page.click('#express-medicine');
  await page.type('#express-medicine', 'amlo');
  await page.keyboard.press('Enter');
  await page.type('[aria-label="Posologie"]', '1 gélule le matin');
  await page.type('[aria-label="Nombre pour durée ou quantité"]', '2');
  await page.click('form button[type="submit"]');
  assert.match(await page.$eval('[role="alert"]', (element) => element.innerText), /unité/i);
  await page.select('[aria-label="Unité de durée ou conditionnement"]', 'container');
  await page.click('form button[type="submit"]');
  assert.match((await rows())[0], /2 boîtes/);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'express-medicine');
  await page.click('button[aria-label^="Modifier Amlor"]');
  assert.equal(await page.$('#express-medicine'), null, 'medicine must not be editable');
  assert.equal(await page.$eval('[aria-label="Nombre pour durée ou quantité"]', (element) => element.value), '2');
  assert.equal(await page.$eval('[aria-label="Unité de durée ou conditionnement"]', (element) => element.value), 'container');
  await page.select('[aria-label="Unité de durée ou conditionnement"]', 'mois');
  assert.equal(await page.$eval('button::-p-text(Enregistrer l’ordonnance)', (element) => element.disabled), true);
  await page.click('form button[type="submit"]');
  assert.match((await rows())[0], /2 mois/);
  await page.click('button::-p-text(Ajouter les 2 lignes)');
  assert.equal((await rows()).length, 2, 'duplicate Amlor must not be added');
  await page.click('button[aria-label^="Descendre Amlor"]');
  assert.match((await rows())[0], /Metformin/);
  await page.keyboard.press('ArrowUp');
  assert.match((await rows())[0], /Amlor/);
  const handle = await page.$('button[data-order-handle]');
  const list = await page.$$('[aria-label="Médicaments prescrits"] > li');
  const start = await handle.boundingBox();
  const target = await list[1].boundingBox();
  await page.mouse.move(start.x + 10, start.y + 10);
  await page.mouse.down();
  await page.mouse.move(start.x + 10, start.y + 20, { steps: 5 });
  await page.mouse.move(target.x + 30, target.y + target.height - 3, { steps: 25 });
  await page.mouse.up();
  assert.match((await rows())[0], /Metformin/, 'drag must reorder the list');
  await page.evaluate(() => { window.print = () => { window.__prints = (window.__prints || 0) + 1; }; });
  await page.click('[aria-label="Imprimer 3 souches"]');
  await page.waitForFunction(() => window.__prints === 1);
  await page.emulateMediaType('print');
  const printed = await page.evaluate(() => [...document.querySelectorAll('.print-sheet')].filter((element) => getComputedStyle(element).display !== 'none').map((element) => element.textContent));
  assert.equal(printed.length, 3);
  for (const sheet of printed) {
    assert.ok(sheet.indexOf('Metformin') < sheet.indexOf('Amlor'), 'printed order must match the list');
    assert.match(sheet, /Qsp 2 mois/);
  }
  await page.emulateMediaType('screen');
  await page.setViewport({ width: 375, height: 700 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await page.click('button::-p-text(Enregistrer l’ordonnance)');
  assert.equal(await page.$('#express-medicine'), null, 'filing returns to the record');
  assert.deepEqual(errorMessages, []);
  console.log('Express prescription smoke test passed.');
} finally {
  await browser.close();
}
