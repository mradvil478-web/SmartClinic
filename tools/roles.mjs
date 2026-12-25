/**
 * Vérification des profils infirmier·ère, médecin et médecin responsable : navigation,
 * autorisations, documents confidentiels et paramètres du cabinet.
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/roles";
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

const delay = (ms = 380) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await delay(420);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};
const toastText = () =>
  page.evaluate(
    () =>
      document
        .querySelector(".fixed.inset-x-0.bottom-6 p")
        ?.textContent.replace(/\s+/g, " ")
        .trim() ?? null,
  );

const navLabels = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('nav[aria-label="Primary"] button')].map((b) =>
      b.textContent.replace(/\s+/g, " ").trim(),
    ),
  );

const header = () =>
  page.evaluate(() => {
    const button = document.querySelector(
      '[aria-label^="Your profile"]',
    );
    return button?.getAttribute("aria-label") ?? null;
  });

const loginSummary = () =>
  page.evaluate(() => {
    const form = document.querySelector('form[aria-label="Sign in"]');
    const lines = [...form.querySelectorAll("p")].map((p) =>
      p.textContent.replace(/\s+/g, " ").trim(),
    );
    return {
      heading: form.querySelector("h2")?.textContent.trim() ?? null,
      summary: lines.filter((line) => line.includes("permissions")).pop() ?? null,
      mail: lines.find((line) => line.includes("@")) ?? null,
      account: form.querySelector("#login-account")?.value ?? null,
    };
  });

/** pick the account of a member by name on the sign-in card */
const choose = async (name) => {
  await page.click("#login-account");
  await delay(220);
  const count = await page.$$eval('[role="listbox"] [role="option"]', (rows) => rows.length);
  await page.type("#login-account", name);
  await delay(260);
  await page.keyboard.press("Enter");
  await delay(300);
  return count;
};

const signIn = async () => {
  await page.click('form[aria-label="Sign in"] button[type="submit"]');
  await page.waitForSelector('nav[aria-label="Primary"]');
  await delay(400);
};

const signOut = async () => {
  await page.click('[aria-label^="Your profile"]');
  await delay(260);
  await page.click('[role="menu"] button::-p-text(Sign out)');
  await page.waitForSelector('form[aria-label="Sign in"]');
  await delay(350);
};

const go = async (label) => {
  await page.click(`nav[aria-label="Primary"] button::-p-text(${label})`);
  await delay(450);
};

/** the two acts the desk and the doctors share, and the nurse only reads: a dossier, a slot */
const probes = async () => {
  await go("My patients");
  const register = await page.evaluate(() => {
    const button = [...document.querySelectorAll("main section button")].find((b) =>
      b.textContent.includes("Add patient"),
    );
    return button ? button.getAttribute("aria-disabled") : null;
  });
  await go("Schedule");
  const book = await page.evaluate(() => {
    const button = document.querySelector(
      "main section button[aria-label^='Book ']",
    );
    return button ? button.getAttribute("aria-disabled") : null;
  });
  return { register, book };
};

/** Le menu global Documents est retiré ; les résultats restent cliniques. */
const documents = async () => ({ routeAbsent: await page.$("button::-p-text(Documents)") === null });

await page.goto(url, { waitUntil: "networkidle0" });
await page.waitForSelector('form[aria-label="Sign in"]');
await page.click("#login-account");
await delay(400);
console.log(
  "accounts",
  JSON.stringify(
    await page.$$eval('[role="listbox"] [role="option"]', (rows) =>
      rows.map((row) => row.textContent.replace(/\s+/g, " ").trim()),
    ),
  ),
);
await shot("01-accounts");
await page.keyboard.press("Escape");
await delay(250);
console.log("login", JSON.stringify(await loginSummary()));

// Vérifier le profil infirmier, ses autorisations et les documents accessibles.
// Profil infirmier·ère
await choose("Karim Belkacem");
await signIn();
console.log("nurse nav", JSON.stringify(await navLabels()));
console.log("nurse header", JSON.stringify(await header()));
console.log("nurse probes", JSON.stringify(await probes()));
console.log("nurse documents", JSON.stringify(await documents()));
await shot("07-nurse-confidential");

// Médecin sans rôle de responsable
await signOut();
await choose("Olivia Bennett");
await signIn();
console.log("doctor nav", JSON.stringify(await navLabels()));
console.log("doctor header", JSON.stringify(await header()));
console.log("doctor probes", JSON.stringify(await probes()));
console.log("doctor documents", JSON.stringify(await documents()));
await shot("09-doctor-documents");
await page.click('nav[aria-label="Primary"] button::-p-text(Team)');
await delay(450);
console.log(
  "doctor team",
  JSON.stringify(
    await page.evaluate(() => {
      const add = [...document.querySelectorAll("main section button")].find((b) =>
        b.textContent.includes("Add member"),
      );
      return add ? add.getAttribute("aria-disabled") : null;
    }),
  ),
);
await shot("10-doctor-team");

// Médecin responsable
await signOut();
await choose("Alexander Vance");
await signIn();
console.log("principal nav", JSON.stringify(await navLabels()));
console.log("principal header", JSON.stringify(await header()));
console.log("principal documents", JSON.stringify(await documents()));
await shot("11-principal-documents");
await go("Settings");
console.log(
  "principal settings",
  JSON.stringify(
    await page.evaluate(
      () => document.querySelector("main section h2")?.textContent.trim() ?? null,
    ),
  ),
);
console.log(
  "overflow",
  JSON.stringify(
    await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]),
  ),
);
await shot("12-principal-settings");

await browser.close();
