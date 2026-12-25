/**
 * The permission matrix, tested the way the cabinet edits it: a role is not a name, it is a set of
 * ticks. The principal opens the nurse's permissions, takes "Open documents" away and gives "See
 * billing" instead, and the nurse's app changes on the next sign-in — the ledger appears, the papers
 * filed under a result close and say why. Then the defaults are put back.
 *
 *   1  the principal ticks one permission off and one on for Karim Belkacem, and saves
 *   2  Karim signs in: Finances is in the nav, the papers under a result are shut with a reason
 *   3  the defaults go back; the nurse's app is what it was
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/access";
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
const flat = (text) => text.replace(/\s+/g, " ").trim();

await page.goto(url, { waitUntil: "networkidle2" });
await delay(500);

const signInAs = async (name) => {
  await page.waitForSelector('form[aria-label="Sign in"]');
  await page.click("#login-account");
  await delay(200);
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("Control");
  await page.keyboard.press("Backspace");
  await page.type("#login-account", name);
  await delay(240);
  await page.keyboard.press("Enter");
  await delay(260);
  await page.click('form[aria-label="Sign in"] button[type="submit"]');
  await page.waitForSelector('nav[aria-label="Primary"]');
  await delay(420);
};

const signOut = async () => {
  await page.click('[aria-label^="Your profile"]');
  await delay(240);
  await page.click('[role="menu"] button::-p-text(Sign out)');
  await page.waitForSelector('form[aria-label="Sign in"]');
  await delay(320);
};

const navLabels = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('nav[aria-label="Primary"] button')].map(
      (b) => b.textContent.replace(/\s+/g, " ").trim(),
    ),
  );

const go = async (label) => {
  await page.click(`nav[aria-label="Primary"] button::-p-text(${label})`);
  await delay(460);
};

/** open the permissions of a member by name, from the roster */
const openPermissions = async (name) => {
  const opened = await page.evaluate((who) => {
    const button = [
      ...document.querySelectorAll("li > button[title^='Set the permissions']"),
    ].find((b) => (b.closest("li")?.textContent ?? "").includes(who));
    button?.click();
    return Boolean(button);
  }, name);
  await delay(420);
  return opened;
};

/** tick or untick a permission by its label, and read the count back */
const tick = (label, on) =>
  page.evaluate(
    (text, want) => {
      const box = document.querySelector('[role="dialog"][aria-modal="true"]');
      const row = [...box.querySelectorAll("label")].find(
        (l) =>
          l.querySelector("span.min-w-0 > span")?.textContent.trim() === text,
      );
      if (!row) return null;
      const input = row.querySelector("input[type='checkbox']");
      if (input.checked !== want) input.click();
      return input.checked;
    },
    label,
    on,
  );

const dialogCount = () =>
  page.evaluate(() =>
    document
      .querySelector('[role="dialog"][aria-modal="true"] [aria-live="polite"]')
      ?.textContent.replace(/\s+/g, " ")
      .trim(),
  );

/* ---- 1 · the principal edits the nurse's ticks -------------------------------------------- */
await signInAs("Alexander Vance");
await go("Team");
console.log(
  "opened nurse permissions",
  await openPermissions("Karim Belkacem"),
);
console.log("documents before", await tick("Open documents", false));
console.log("billing before", await tick("See billing", true));
console.log("count", await dialogCount());
await shot("01-edited-nurse");
await page.click('[role="dialog"] button::-p-text(Save permissions)');
await delay(460);
console.log(
  "toast",
  await page.evaluate(
    () =>
      document
        .querySelector(".fixed.inset-x-0.bottom-6 p")
        ?.textContent.replace(/\s+/g, " ")
        .trim() ?? null,
  ),
);

/* ---- 2 · the nurse signs in to the app those ticks describe --------------------------------- */
await signOut();
await signInAs("Karim Belkacem");
console.log("nurse nav", JSON.stringify(await navLabels()));
await shot("02-nurse-nav");

console.log("documents navigation removed", await page.$("button::-p-text(Documents)") === null);
await shot("03-no-global-documents");

await go("Finances");
console.log(
  "finances heading",
  await page.evaluate(
    () => document.querySelector("main section h2")?.textContent.trim() ?? null,
  ),
);
await shot("04-finances-granted");

/* ---- 3 · put the role back --------------------------------------------------------------- */
await signOut();
await signInAs("Alexander Vance");
await go("Team");
await openPermissions("Karim Belkacem");
await page.click('[role="dialog"] button::-p-text(Reset to nurse defaults)');
await delay(300);
console.log("count after reset", await dialogCount());
await page.click('[role="dialog"] button::-p-text(Save permissions)');
await delay(420);
console.log(
  "toast",
  await page.evaluate(
    () =>
      document
        .querySelector(".fixed.inset-x-0.bottom-6 p")
        ?.textContent.replace(/\s+/g, " ")
        .trim() ?? null,
  ),
);

await signOut();
await signInAs("Karim Belkacem");
console.log("nurse nav restored", JSON.stringify(await navLabels()));
await shot("05-nurse-restored");

await browser.close();
