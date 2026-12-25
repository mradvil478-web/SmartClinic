/**
 * What the doctor's own prescribing teaches the app: the profile's reading of the book, the
 * prescription's lead-off list for the diagnosis on the visit, and the dose that comes with a
 * medicine — with the cohort it was read from.
 *
 *   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/learning.mjs \
 *     "http://127.0.0.1:3000/" .work/learning 1440 900
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/learning";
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

/** the profile's reading: the counts, the three rankings and the dose table */
const profile = () =>
  page.evaluate(() => {
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const heading = [...document.querySelectorAll("h3")].find((node) =>
      clean(node)?.startsWith("What the app has learned"),
    );
    const panel = heading?.parentElement?.parentElement;
    const card = (title) => {
      const head = [...(panel?.querySelectorAll("p") ?? [])].find(
        (node) => clean(node) === title,
      );
      return head?.parentElement?.parentElement ?? null;
    };
    const rows = (node) =>
      [...(node?.querySelectorAll("li") ?? [])].map((li) => {
        const cells = [...li.querySelectorAll("span")].map(clean);
        const note = clean(li.querySelector("p"));
        return { rank: cells[0], name: cells[1], count: cells[2], note };
      });
    const reasons = [
      ...(card("Reasons a visit is booked")?.querySelectorAll("li") ?? []),
    ].map((li) => [...li.querySelectorAll("span")].map(clean).slice(1));
    return {
      summary: clean(heading?.parentElement),
      medicinesHeading: clean(
        card("Medicines this doctor prescribes")?.firstElementChild,
      ),
      medicines: rows(card("Medicines this doctor prescribes")).slice(0, 12),
      diagnosesHeading: clean(card("Diagnoses they write")?.firstElementChild),
      diagnoses: rows(card("Diagnoses they write")).slice(0, 12),
      reasons: reasons.slice(0, 12),
      doses: [
        ...(card("The doses it would write")?.querySelectorAll("tbody tr") ??
          []),
      ].map((row) =>
        [...row.querySelectorAll("td")].map((cell) =>
          cell.textContent.replace(/\s+/g, " ").trim(),
        ),
      ),
      dosessHeading: clean(card("The doses it would write")?.firstElementChild),
      notes: clean(card("How the dose is read")),
      protocols: clean(document.querySelector("main")).includes("protocol"),
      over: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

/** the prescription tab: what leads the picker, and what the dose field says */
const prescribing = () =>
  page.evaluate(() => {
    const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const pick = document.querySelector('[aria-label="Medicine"]');
    const group = document.querySelector(
      '[aria-label="What you usually prescribe"]',
    );
    const note = [...document.querySelectorAll("p")].find((node) =>
      clean(node)?.startsWith("From your own prescriptions"),
    );
    const fallback = [...document.querySelectorAll("p")].find((node) =>
      clean(node)?.startsWith("From the cabinet's book"),
    );
    const none = [...document.querySelectorAll("p")].find((node) =>
      clean(node)?.includes("has never been written by this cabinet"),
    );
    return {
      habits: group ? clean(group) : null,
      order: [...(pick?.querySelectorAll("option") ?? [])]
        .map((option) => option.textContent.trim())
        .slice(0, 6),
      groups: [...(pick?.querySelectorAll("optgroup") ?? [])].map(
        (group) => `${group.label}: ${group.children.length}`,
      ),
      posology:
        document.querySelector('[aria-label="Posology"]')?.value ?? null,
      duration: `${document.querySelector('[aria-label="Duration"]')?.value ?? ""} ${document.querySelector('[aria-label="Duration unit"]')?.value ?? ""}`,
      note: note ? clean(note.parentElement) : null,
      fallback: fallback ? clean(fallback.parentElement) : null,
      none: none ? clean(none) : null,
      over: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

const toast = () =>
  page.evaluate(() =>
    document
      .querySelector("[aria-live='polite'] p")
      ?.textContent.replace(/\s+/g, " ")
      .trim(),
  );

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);

// ---- the profile: what has been read off this doctor's own prescriptions ----------------
await page.click('button[aria-haspopup="menu"]');
await delay(250);
await page.click('[role="menu"] [role="menuitem"]::-p-text(My profile)');
await delay(600);
await shot("01-profile");
console.log("profile", JSON.stringify(await profile()));

// the lists read as deep as the toggle says
await page.click("button::-p-text(Top 20)");
await delay(350);
await shot("01b-profile-top20");
console.log(
  "top 20",
  JSON.stringify(
    await page.evaluate(() => ({
      pressed: [
        ...document.querySelectorAll(
          '[aria-label="How deep the lists read"] button',
        ),
      ].map(
        (button) =>
          `${button.textContent.trim()}:${button.getAttribute("aria-pressed")}`,
      ),
      medicines: [...document.querySelectorAll("main li")].length,
    })),
  ),
);
await page.click("button::-p-text(Top 10)");
await delay(250);

// ---- a consultation: the diagnosis is on the tab, the prescription leads with the habits --
await page.click("button::-p-text(My patients)");
await delay(350);
await page.click('li button[title^="Open the record of Amira Haddad"]');
await delay(450);
await page.click("button::-p-text(New consultation)");
await delay(400);
await page.click("#consultation-reason");
await delay(300);
await page.click('[role="listbox"] li::-p-text(Blood pressure check)');
await delay(250);
await page.click('[role="dialog"] button[type="submit"]');
await delay(550);

// the diagnoses the doctor writes: blood pressure and diabetes on the same visit
await page.click("#consultation-diagnosis");
await page.type("#consultation-diagnosis", "I10");
await delay(300);
await page.click('[role="option"]');
await delay(300);
await page.type("#consultation-diagnosis", "E11");
await delay(300);
await page.click('[role="option"]');
await delay(300);
await page.keyboard.press("Escape");
await delay(250);

await page.click('[role="tab"]::-p-text(Prescription)');
await delay(400);
await shot("02-leadoff");
console.log("lead-off", JSON.stringify(await prescribing()));

// picking a medicine fills the dose this doctor's nearest patients were written
await page.select('[aria-label="Medicine"]', "2");
await delay(400);
await shot("03-dose");
console.log("dose", JSON.stringify(await prescribing()));

// a medicine this doctor has never written: the cabinet's book reads it, and says so
await page.select('[aria-label="Medicine"]', "8");
await delay(400);
await shot("04-cabinet");
console.log("cabinet", JSON.stringify(await prescribing()));

// ---- the prescription is filed: it becomes a case at once --------------------------------
await page.select('[aria-label="Medicine"]', "2");
await delay(350);
const before = await prescribing();
await page.click("form button::-p-text(Add)");
await delay(550);
await shot("05-filed");
console.log(
  "filed",
  JSON.stringify({
    toast: await toast(),
    before: before.habits,
    after: (await prescribing()).habits,
  }),
);

// ---- back to the profile: the new case is in the book ------------------------------------
await page.click("button::-p-text(Patient record)");
await delay(350);
await page.click('button[aria-haspopup="menu"]');
await delay(250);
await page.click('[role="menu"] [role="menuitem"]::-p-text(My profile)');
await delay(600);
await shot("06-profile-after");
console.log("profile after", JSON.stringify((await profile()).summary));

await browser.close();
console.log("done");
