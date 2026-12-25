/**
 * The pre-consultation: the nurse takes the constants in the waiting room, the doctor opens the
 * visit on them.
 *
 *   1  Karim Belkacem signs in and lands on the board — Sofia's sheet is already taken, Lucas's is not
 *   2  the sheet opens empty, eight fields, the last visit underneath each one
 *   3  a pressure of "128" is refused in words, and nothing is filed
 *   4  eight constants and a word for the doctor are saved — the row wears the time, the toast says
 *      so, and the sheet reads back what was written
 *   5  Dr. Vance signs in, finds the sheet on the record, in the New consultation dialog and in the
 *      visit's own vitals panel — the visit continues the pre-consultation
 *   6  the desk holds no such permission: no pill on the board, and a sheet it can only read
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/preconsult";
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
  await delay(420);
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};
const clean = (text) => (text ?? "").replace(/\s+/g, " ").trim();

const toastText = () =>
  page.evaluate(
    () =>
      document
        .querySelector(".fixed.inset-x-0.bottom-6 p")
        ?.textContent.replace(/\s+/g, " ")
        .trim() ?? null,
  );

/** the board, as the nurse and the doctor see it */
const board = () =>
  page.evaluate(() => {
    const rows = (label) => {
      const panel = [...document.querySelectorAll('[role="group"]')].find(
        (node) => node.getAttribute("aria-label") === label,
      );
      return [...(panel?.querySelectorAll("li") ?? [])].map((li) => ({
        text: li.textContent.replace(/\s+/g, " ").trim(),
        pills: [...li.querySelectorAll("button")]
          .map((b) => b.textContent.replace(/\s+/g, " ").trim())
          .filter((t) => /Constants|^\d{2}:\d{2}/.test(t)),
      }));
    };
    return { arriving: rows("Arriving"), room: rows("Waiting room") };
  });

const signIn = async (name) => {
  await page.waitForSelector('form[aria-label="Sign in"]');
  await page.click("#login-account");
  await delay(220);
  await page.type("#login-account", name);
  await delay(260);
  await page.keyboard.press("Enter");
  await delay(280);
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

/** the nurse's sheet: fill it by field label */
const fill = async (values) => {
  for (const [label, value] of Object.entries(values)) {
    const field = `input[aria-label="${label}"]`;
    await page.focus(field);
    await page.keyboard.down("Control");
    await page.keyboard.press("KeyA");
    await page.keyboard.up("Control");
    await page.keyboard.press("Backspace");
    if (value) await page.type(field, value);
  }
};

const sheet = () =>
  page.evaluate(() => {
    const section = document.querySelector("main section");
    const heading = [...section.querySelectorAll("h2")].map((h) =>
      h.textContent.trim(),
    );
    const strip = [...section.querySelectorAll("div.bg-navy")].pop();
    return {
      title: heading[0] ?? null,
      status:
        [...section.querySelectorAll("span")]
          .map((s) => s.textContent.replace(/\s+/g, " ").trim())
          .find((t) => /^(Taken [0-9]{2}:[0-9]{2}|Not taken yet)/.test(t)) ??
        null,
      values: [...section.querySelectorAll("input")].map((input) => ({
        label: input.getAttribute("aria-label"),
        value: input.value,
        disabled: input.disabled,
      })),
      note: section.querySelector("textarea")?.value ?? null,
      strip:
        strip?.textContent.replace(/\s+/g, " ").trim().slice(0, 220) ?? null,
      alert:
        section.querySelector('[role="alert"]')?.textContent.trim() ?? null,
    };
  });

await page.goto(url, { waitUntil: "networkidle0" });

// 1 — the nurse
await signIn("Karim Belkacem");
console.log(
  "nurse lands on",
  clean(
    await page.$eval(
      'nav[aria-label="Primary"] [aria-current="page"]',
      (b) => b.textContent,
    ),
  ),
);
console.log("board", JSON.stringify(await board()));
await shot("01-nurse-board");

// 2 — Lucas's sheet, still to be taken
await page.evaluate(() => {
  const row = [...document.querySelectorAll('[role="group"]')]
    .find((node) => node.getAttribute("aria-label") === "Waiting room")
    ?.querySelectorAll("li");
  const target = [...row].find((li) => li.textContent.includes("Lucas Moreau"));
  const pill = [...target.querySelectorAll("button")].find((b) =>
    b.textContent.includes("Constants"),
  );
  pill?.click();
});
await delay(520);
const empty = await sheet();
console.log(
  "sheet empty",
  JSON.stringify({
    title: empty.title,
    status: empty.status,
    filled: empty.values.filter((v) => v.value).length,
    editable: empty.values.every((v) => !v.disabled),
  }),
);
await shot("02-sheet-empty");

// 3 — a pressure that is not two numbers over a slash is refused
await fill({ "Blood pressure": "128" });
await page.click("button::-p-text(Save for the doctor)");
await delay(360);
console.log("bad pressure", JSON.stringify((await sheet()).alert));
await shot("03-sheet-refused");

// 4 — the eight constants, and a word for the doctor
await fill({
  "Blood pressure": "132/86",
  Pulse: "88",
  Temperature: "36.9",
  Weight: "74",
  "SpO₂": "98",
  "Respiratory rate": "16",
  Height: "172",
  "Blood glucose": "1.02",
});
await page.click('textarea[aria-label="A word for the doctor"]');
await page.type(
  'textarea[aria-label="A word for the doctor"]',
  "Came from work, has not eaten since 7. Calm, no chest pain.",
);
await delay(300);
console.log("sheet filled", JSON.stringify((await sheet()).strip));
await shot("04-sheet-filled");
await page.click("button::-p-text(Save for the doctor)");
await delay(520);
console.log("saved toast", JSON.stringify(await toastText()));
console.log("board after", JSON.stringify(await board()));
await shot("05-nurse-board-saved");

// saved sheet reads back
await page.evaluate(() => {
  const row = [...document.querySelectorAll('[role="group"]')]
    .find((node) => node.getAttribute("aria-label") === "Waiting room")
    ?.querySelectorAll("li");
  const target = [...row].find((li) => li.textContent.includes("Lucas Moreau"));
  [...target.querySelectorAll("button")]
    .find((b) => /\d{2}:\d{2}/.test(b.textContent))
    ?.click();
});
await delay(500);
const again = await sheet();
console.log(
  "sheet read back",
  JSON.stringify({
    status: again.status,
    values: again.values.map((v) => v.value),
    note: again.note?.slice(0, 40),
  }),
);
await shot("06-sheet-read-back");
await page.keyboard.press("Escape");
await delay(420);

// 5 — the doctor
await signOut();
await signIn("Alexander Vance");
/* a doctor lands in the consult room; the board is one press away */
await page.click('nav[aria-label="Primary"] button::-p-text(Waiting)');
await delay(480);
console.log("doctor board", JSON.stringify(await board()));
await shot("07-doctor-board");

/* the dossier is the doctor's own road in: My patients, then the row */
await page.click('nav[aria-label="Primary"] button::-p-text(My patients)');
await delay(480);
await page.evaluate(() => {
  const row = [...document.querySelectorAll("main section li")].find((li) =>
    li.textContent.includes("Lucas Moreau"),
  );
  [...(row?.querySelectorAll("button") ?? [])][0]?.click();
});
await delay(560);
const record = await page.evaluate(() => {
  const section = document.querySelector("main section");
  const strip = [...section.querySelectorAll("div")].find((node) =>
    node.textContent.startsWith("Pre-consultation"),
  );
  return {
    strip: strip?.textContent.replace(/\s+/g, " ").trim().slice(0, 240) ?? null,
  };
});
console.log("record strip", JSON.stringify(record));
await shot("08-doctor-record");

await page.click("main section button::-p-text(New consultation)");
await delay(520);
const dialog = await page.evaluate(() => {
  const group = document.querySelector(
    '[role="group"][aria-label="Pre-consultation"]',
  );
  return {
    found: Boolean(group),
    text: group?.textContent.replace(/\s+/g, " ").trim().slice(0, 260) ?? null,
  };
});
console.log("dialog", JSON.stringify(dialog));
await shot("09-doctor-dialog");

// pick the reason the practice offers and start
await page.click("#consultation-reason");
await delay(300);
await page.keyboard.press("Enter");
await delay(300);
await page.click("button::-p-text(Start consultation)");
await delay(700);
const visit = await page.evaluate(() => {
  const section = document.querySelector("main section");
  return {
    vitals: [
      ...section.querySelectorAll(
        'input[aria-label="Blood pressure"], input[aria-label="Pulse"], input[aria-label="Weight"]',
      ),
    ].map((input) => `${input.getAttribute("aria-label")}: ${input.value}`),
    taken:
      [...section.querySelectorAll("p")]
        .map((p) => p.textContent.replace(/\s+/g, " ").trim())
        .find((t) => t.includes("waiting room")) ?? null,
  };
});
console.log("visit vitals", JSON.stringify(visit));
await shot("10-doctor-visit");

// 6 — the desk
await page.keyboard.press("Escape");
await delay(300);
await page.click('nav[aria-label="Primary"] button::-p-text(Waiting)');
await delay(400);
await signOut();
await signIn("Karim Belkacem");
console.log("nurse board", JSON.stringify(await board()));
await shot("11-nurse-board");

/* the desk opens the sheet from the record, and reads it without writing */
await page.click('nav[aria-label="Primary"] button::-p-text(My patients)');
await delay(460);
await page.evaluate(() => {
  const row = [...document.querySelectorAll("main section li")].find((li) =>
    li.textContent.includes("Lucas Moreau"),
  );
  [...(row?.querySelectorAll("button") ?? [])][0]?.click();
});
await delay(520);
await page.click("main section button::-p-text(Read the sheet)");
await delay(560);
const deskSheet = await sheet();
console.log(
  "nurse sheet",
  JSON.stringify({
    editable: deskSheet.values.some((v) => !v.disabled),
    strip: deskSheet.strip,
    saveDisabled: await page.evaluate(() => {
      const button = [...document.querySelectorAll("button")].find(
        (b) =>
          b.textContent.includes("Save again for the doctor") ||
          b.textContent.includes("Save for the doctor"),
      );
      return button?.disabled ?? null;
    }),
  }),
);
await shot("12-nurse-sheet");

await browser.close();
