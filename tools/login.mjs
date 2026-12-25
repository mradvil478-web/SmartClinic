/** The sign-in view: the form, its messages, and the way in and out of the dashboard. */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/login";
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

/** The sign-in view, and whether any of the app is showing behind it. */
const view = () =>
  page.evaluate(() => ({
    form: Boolean(document.querySelector('form[aria-label="Sign in"]')),
    title: document.querySelector("form h2")?.textContent.trim(),
    account: document.querySelector("#login-account")?.value,
    password: document.querySelector("#login-password")?.value,
    passwordType: document.querySelector("#login-password")?.type,
    error: document.querySelector("[role='alert']")?.textContent.trim(),
    app: {
      nav: Boolean(document.querySelector('nav[aria-label="Primary"]')),
      h1: document.querySelector("h1")?.textContent.trim() ?? null,
      menu: Boolean(document.querySelector('[role="menu"]')),
    },
    overflow: [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ],
  }));

const selectAll = async (selector) => {
  await page.click(selector);
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("Control");
};

await page.goto(url, { waitUntil: "networkidle0" });
await shot("01-login");
console.log("login", JSON.stringify(await view()));

// the eye shows what is typed, and hides it again
await page.click('button[aria-label="Show password"]');
console.log(
  "password shown",
  JSON.stringify(
    await page.evaluate(() => ({
      type: document.querySelector("#login-password")?.type,
      pressed: document
        .querySelector('button[aria-label="Hide password"]')
        ?.getAttribute("aria-pressed"),
    })),
  ),
);
await page.click('button[aria-label="Hide password"]');

// the account list opens on the field and picks a member out of the practice
await page.click("#login-account");
await new Promise((r) => setTimeout(r, 300));
console.log(
  "accounts",
  JSON.stringify(
    await page.$$eval('[role="listbox"] [role="option"]', (rows) =>
      rows.map((row) => row.textContent.replace(/\s+/g, " ").trim()),
    ),
  ),
);
await shot("02-accounts");
await page.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 250));

// a password that is too short stops the door
await selectAll("#login-password");
await page.keyboard.type("abc");
await page.click('form[aria-label="Sign in"] button[type="submit"]');
console.log("short password", JSON.stringify(await view()));

// the demo account opens the dashboard
await selectAll("#login-password");
await page.keyboard.type("healthcover");
await page.click('form[aria-label="Sign in"] button[type="submit"]');
await new Promise((r) => setTimeout(r, 500));
await shot("03-dashboard");
console.log(
  "signed in",
  JSON.stringify(
    await page.evaluate(() => ({
      nav: Boolean(document.querySelector('nav[aria-label="Primary"]')),
      current: document
        .querySelector('nav[aria-label="Primary"] [aria-current="page"]')
        ?.textContent.trim(),
      greeting: document.querySelector("h1")?.textContent.trim(),
      form: Boolean(document.querySelector('form[aria-label="Sign in"]')),
    })),
  ),
);

// Sign out in the corner menu comes back here, with the fields filled again
await page.click('button[aria-haspopup="menu"]');
await new Promise((r) => setTimeout(r, 300));
await shot("04-menu");
await page.click('[role="menu"] [role="menuitem"]::-p-text(Sign out)');
await shot("05-signed-out");
console.log("signed out", JSON.stringify(await view()));

await browser.close();
console.log("done");
