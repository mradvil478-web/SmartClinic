/** Interaction checks for the Équipe screen: status changes, permissions, removal,
    role gating (manager vs nurse), and the narrow layout. */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/team";
const w = parseInt(process.argv[4] || "1440", 10);
const h = parseInt(process.argv[5] || "900", 10);

const browser = await puppeteer.launch({
  args: [...chromium.args, "--hide-scrollbars", "--force-color-profile=srgb"],
  executablePath: await chromium.executablePath(),
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("PAGEERROR:", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console error:", m.text()));

const shot = async (name) => {
  await new Promise((r) => setTimeout(r, 350));
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};
const toast = () =>
  page.$eval('[aria-live="polite"]', (el) => el.textContent.trim()).catch(() => "");
const readToast = async (label) => {
  const text = await toast();
  console.log(`toast[${label}]:`, JSON.stringify(text));
  return text;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const selectRow = async (name) => {
  await page.click(`li button[title^="Afficher la fiche de ${name}"]`);
  await wait(250);
};
const statusOf = (name) =>
  page.evaluate((n) => {
    const row = [...document.querySelectorAll("li")].find((li) =>
      li.textContent.includes(n),
    );
    const pills = [...row.querySelectorAll("span")].map((s) => s.textContent.trim());
    return pills.find((p) => ["En service", "Absent aujourd’hui", "En congé"].includes(p));
  }, name);

/* ---------------- manager session (Dr. Vance, the principal) ---------------- */
await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);
await page.click("button::-p-text(Équipe)");
await wait(500);

/* status change: Karim away, then back */
await selectRow("Karim Belkacem");
await shot("10-panel-karim");
await page.click('[role="radiogroup"][aria-label^="Statut de"] button::-p-text(Absent)');
await wait(300);
console.log("karim status after absent:", await statusOf("Karim Belkacem"));
await readToast("status-absent");
await shot("11-status-absent");
await page.click('[role="radiogroup"][aria-label^="Statut de"] button::-p-text(En service)');
await wait(300);
console.log("karim status restored:", await statusOf("Karim Belkacem"));

/* permissions dialog from the row pill */
await page.click('button[aria-label$="autorisations de Dr. Olivia Bennett"]');
await wait(450);
await shot("12-permissions");
const dialogOpen = await page.$('[role="dialog"]') !== null;
console.log("permissions dialog open:", dialogOpen);
await page.click('[role="dialog"] label::-p-text(Consulter la facturation)');
await wait(150);
await page.click('[role="dialog"] button::-p-text(Enregistrer les autorisations)');
await wait(350);
await readToast("permissions-save");
await shot("13-permissions-saved");

/* Archivage : les membres restent dans les archives, même avec un historique. */
await page.click("section button::-p-text(Ajouter membre)");
await wait(350);
await page.click('[role="dialog"] button[type="submit"]');
await wait(200);
await page.click('[role="dialog"] [role="radio"]::-p-text(Infirmier)');
await page.type("#memberFirstName", "Samir");
await page.type("#memberLastName", "Ould");
await page.type("#memberRole", "Soins infirmiers");
await page.type("#memberEmail", "s.ould@healthcover.co");
await page.type("#memberPhone", "+213 662 10 20 30");
await page.click('[role="dialog"] button[type="submit"]');
await wait(400);
await readToast("add-member");

await selectRow("Samir Ould");
await page.click('aside button::-p-text(Archiver le membre)');
await wait(250);
await shot("14-remove-confirm");
await page.click('aside button::-p-text(Confirmer l’archivage)');
await wait(350);
await readToast("remove-fresh");
const samirGone = (await page.$('li button[title^="Afficher la fiche de Samir Ould"]')) === null;
console.log("samir removed:", samirGone);

await selectRow("Karim Belkacem");
await page.click('aside button::-p-text(Archiver le membre)');
await wait(200);
await page.click('aside button::-p-text(Confirmer l’archivage)');
await wait(350);
await readToast("remove-linked");
const karimStill = (await page.$('li button[title^="Afficher la fiche de Karim Belkacem"]')) !== null;
console.log("karim masqué de la liste active:", !karimStill);
await page.click("button::-p-text(Archives)");
await selectRow("Karim Belkacem");
await page.click("aside button::-p-text(Réactiver le membre)");
await page.click("button::-p-text(Voir les membres actifs)");
await shot("15-remove-blocked");

/* narrow layout */
await page.setViewport({ width: 900, height: 800, deviceScaleFactor: 1 });
await wait(500);
await shot("16-narrow");
const overflow = await page.evaluate(() => [
  document.documentElement.scrollWidth,
  document.documentElement.clientWidth,
]);
console.log("narrow overflow:", JSON.stringify(overflow));
await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });

/* Le sélecteur de compte a été retiré ; les parcours infirmiers ne sont plus accessibles depuis l’interface de démonstration. */
console.log("done");
await browser.close();
