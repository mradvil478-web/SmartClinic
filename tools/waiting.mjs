/** Drives the "Waiting" board: today's list, the room, the doctors, and calling patients through. */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { enterApp } from "./session.mjs";

const url = process.argv[2] || "http://127.0.0.1:3000/";
const dir = process.argv[3] || ".work/waiting";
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

/* Record what the board calls out instead of relying on a speech engine: headless Chromium has
   none, and the announcement is the part worth asserting. */
await page.evaluateOnNewDocument(() => {
  window.__spoken = [];
  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    value: {
      cancel() {},
      getVoices: () => [],
      speak: (utterance) => window.__spoken.push(utterance.text),
    },
  });
  Object.defineProperty(window, "SpeechSynthesisUtterance", {
    configurable: true,
    value: class {
      constructor(text) {
        this.text = text;
      }
    },
  });
});

const spoken = () => page.evaluate(() => window.__spoken);

const shot = async (name) => {
  await new Promise((r) => setTimeout(r, 450));
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log("shot", name);
};

/** Reads the three panels through their group labels, so the harness fails if a panel disappears. */
const read = () =>
  page.evaluate(() => {
    const panel = (label) => document.querySelector(`[aria-label="${label}"]`);
    const rows = (label) =>
      [...(panel(label)?.querySelectorAll("li button") ?? [])].map((b) =>
        b.textContent.replace(/\s+/g, " ").trim(),
      );
    return {
      nav: [
        ...document.querySelectorAll(
          "nav[aria-label='Primary'] [aria-current='page']",
        ),
      ].map((b) => b.textContent.trim()),
      appointments: rows("Arriving"),
      /* every row of that lane reads Expected and offers the check-in: the room is elsewhere */
      appointmentBadges: [
        ...(panel("Arriving")?.querySelectorAll("li button") ?? []),
      ].map((b) => b.textContent.replace(/\s+/g, " ").trim().split(" ").pop()),
      room: rows("Waiting room"),
      /* doctors are cards now: read the whole card, action button included */
      doctors: [
        ...(panel("Doctors on duty")?.querySelectorAll("li") ?? []),
      ].map((li) => li.textContent.replace(/\s+/g, " ").trim()),
      counts: [
        ...document.querySelectorAll("[role='group'] > div:first-child"),
      ].map((d) => d.textContent.replace(/\s+/g, " ").trim()),
      bar: [...document.querySelectorAll("div.bg-navy")]
        .pop()
        ?.innerText.replace(/\n/g, " | "),
      toast: document.querySelector("[aria-live='polite']")?.textContent.trim(),
      overflow: [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ],
    };
  });

await page.goto(url, { waitUntil: "networkidle0" });
await enterApp(page);
await page.click("button::-p-text(Waiting)");
await shot("01-board");
console.log("board", JSON.stringify(await read()));

await page.click("button::-p-text(Call next)");
await shot("02-called-next");
console.log("called next", JSON.stringify(await read()));
console.log("announced next", JSON.stringify(await spoken()));

// a doctor's own "Call next" calls out too
await page.click(
  '[aria-label="Doctors on duty"] li:nth-child(2) button::-p-text(Call next)',
);
console.log("announced by doctor", JSON.stringify(await spoken()));

// muting the board keeps the queue moving but not the sound
await page.click("button::-p-text(Sound on)");
const beforeMute = (await spoken()).length;
await page.click('[aria-label="Waiting room"] li button[data-call]');
await shot("06-muted");
console.log(
  "muted",
  JSON.stringify({
    spokenDelta: (await spoken()).length - beforeMute,
    button: await page.evaluate(() =>
      document.querySelector("[aria-pressed]")?.textContent.trim(),
    ),
    room: (await read()).room.length,
  }),
);
await page.click("button::-p-text(Muted)");
await shot("03-room-clear");
console.log("room clear", JSON.stringify(await read()));

await page.click("button::-p-text(Reset the board)");
await shot("04-reset");
const reset = await read();
console.log(
  "reset",
  JSON.stringify({
    room: reset.room.length,
    doctors: reset.doctors,
  }),
);

/* the recently-out modal: the desk's record of who has already left this morning */
const outButton = 'button[aria-haspopup="dialog"]::-p-text(Recently out)';
console.log(
  "recently out button",
  JSON.stringify(
    await page.evaluate(() => {
      const box = (text) =>
        [...document.querySelectorAll("button")]
          .find((b) => b.textContent.includes(text))
          ?.getBoundingClientRect();
      const out = box("Recently out");
      const back = box("Back to Teleconsultation");
      return {
        text: [...document.querySelectorAll("button")]
          .find((b) => b.textContent.includes("Recently out"))
          ?.textContent.replace(/\s+/g, " ")
          .trim(),
        beside: Boolean(out && back) && Math.abs(out.top - back.top) < 4,
        gapToBack: out && back ? Math.round(back.left - out.right) : null,
        hasPopup: [...document.querySelectorAll("button")]
          .find((b) => b.textContent.includes("Recently out"))
          ?.getAttribute("aria-haspopup"),
      };
    }),
  ),
);
await page.click(outButton);
await shot("07-recently-out");
console.log(
  "recently out",
  JSON.stringify(
    await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]');
      return {
        title: dialog?.querySelector("h2")?.textContent.trim(),
        subtitle: dialog
          ?.querySelector("h2")
          ?.nextElementSibling?.textContent.trim(),
        rows: [...(dialog?.querySelectorAll("li") ?? [])].map((li) =>
          li.innerText.replace(/\s+/g, " ").trim(),
        ),
        footer: [...(dialog?.querySelectorAll("button") ?? [])]
          .map((b) => b.textContent.trim())
          .pop(),
        count: dialog?.innerText.match(
          /\d+ patients? · \d+ min of consulting/,
        )?.[0],
        /* nothing sticks out of the card */
        fits: (() => {
          const card = dialog?.getBoundingClientRect();
          return [...(dialog?.querySelectorAll("li") ?? [])].every((li) => {
            const r = li.getBoundingClientRect();
            return card && r.right <= card.right && r.left >= card.left;
          });
        })(),
      };
    }),
  ),
);
// Escape closes it and hands focus back to the button that opened it
await page.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 400));
console.log(
  "recently out escaped",
  JSON.stringify(
    await page.evaluate(() => ({
      open: Boolean(document.querySelector('[role="dialog"]')),
      focus: document.activeElement?.textContent.replace(/\s+/g, " ").trim(),
    })),
  ),
);
// a row opens that patient's dossier, with no modal left behind
await page.click(outButton);
await new Promise((r) => setTimeout(r, 400));
await page.click(
  '[role="dialog"] li:first-child button::-p-text(Patient record)',
);
await new Promise((r) => setTimeout(r, 600));
console.log(
  "recently out record",
  JSON.stringify(
    await page.evaluate(() => ({
      dialogs: document.querySelectorAll('[role="dialog"]').length,
      dossier: document
        .querySelector("main")
        ?.innerText.includes("Dossier patient"),
      name: document
        .querySelector("main")
        ?.innerText.match(/\n([A-ZÉÈ][a-zéèû]+ [A-ZÉÈ][a-zéè]+)\n/)?.[1],
      back: [...document.querySelectorAll("main button, main a")]
        .map((b) => b.textContent.replace(/\s+/g, " ").trim())
        .find((t) =>
          /^(Waiting|My patients|Finances)/.test(t),
        ),
    })),
  ),
);
await shot("08-recently-out-record");
await page.click("button::-p-text(Waiting)");

// the Team page's role filter must not empty the board
await page.click("button::-p-text(Team)");
await page.click('[aria-label="Filter by role"] button::-p-text(Nurses)');
await page.click("button::-p-text(Waiting)");
await shot("05-after-team-filter");
console.log(
  "after team filter",
  JSON.stringify({
    doctors: (await read()).doctors,
    counts: (await read()).counts,
  }),
);

// the tooltip on a long wait still says when the patient checked in
await new Promise((r) => setTimeout(r, 250));
await page.hover(
  '[aria-label="Waiting room"] li button span span:nth-child(2) span',
);
await new Promise((r) => setTimeout(r, 350));
console.log(
  "wait tooltip",
  JSON.stringify(
    await page.evaluate(() => {
      const tips = [...document.querySelectorAll('[role="tooltip"]')];
      const visible = tips.find((t) => getComputedStyle(t).opacity === "1");
      return visible?.textContent.trim();
    }),
  ),
);

await browser.close();
console.log("done");
