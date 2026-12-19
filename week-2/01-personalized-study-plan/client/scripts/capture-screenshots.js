/**
 * Drives the real StudyPilot UI in the locally installed Google Chrome
 * (playwright-core, no browser download) and saves screenshots to ../screenshots/.
 *
 * Needs: `npm run seed` in server/, server on 4201 (real Gemini model), Vite on 5211.
 * Model-backed steps are spaced ~5 s apart and retried once after 30 s on failure.
 */
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";

const url = process.env.UI_URL ?? "http://localhost:5211";
const shots = new URL("../../screenshots/", import.meta.url);
await mkdir(shots, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
page.on("dialog", (dialog) => dialog.accept());

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (p, name, fullPage = true) => p.screenshot({ path: new URL(name, shots).pathname, fullPage });
const panel = () => page.locator("section.panel").filter({ hasText: "AI study plan" });
const goalSelect = () => panel().locator("select");

async function selectGoal(subject) {
  const value = await goalSelect().locator("option", { hasText: subject }).getAttribute("value");
  await goalSelect().selectOption(value);
}

/** Clicks Preview/Regenerate and waits until generation finishes (draft or error). */
async function generate({ expectError = false } = {}) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    await panel().getByRole("button", { name: /Preview plan|Regenerate/ }).click();
    await page.waitForFunction(() => !document.body.innerText.includes("Asking the AI planner"), null, { timeout: 120000 });
    const error = panel().locator(".error");
    if (expectError || !(await error.count())) break;
    console.log(`attempt ${attempt} failed: ${await error.first().textContent()}`);
    if (attempt === 1) await sleep(30000);
  }
  await sleep(expectError ? 500 : 5000);
}

// 1. Login
await page.goto(url);
await page.getByRole("heading", { name: "Welcome back" }).waitFor();
await page.getByLabel("Email").fill("learner@studypilot.example");
await page.getByLabel("Password").fill("synthetic-pass-2026");
await shot(page, "01-login.png", false);
await page.getByRole("button", { name: "Sign in" }).click();
await page.getByText("Make every study hour count.").waitFor();

// 2. Goals list (seeded)
await page.getByRole("button", { name: "Goals", exact: true }).click();
await page.locator(".cards article").first().waitFor();
await shot(page, "02-goals-list.png");

// 3. Preview: deadline four days after today at 1.5 h/day -> 5 days / 7.5 h
await page.getByRole("button", { name: "Plans", exact: true }).click();
await selectGoal("React");
await generate();
await shot(page, "03-preview-react-5-days-7-5-hours.png");

// 4. Regenerate: new draft, still nothing saved ("No saved plans yet.")
await generate();
await shot(page, "04-regenerate-new-draft-nothing-saved.png");

// 5. Confirm & save -> plan appears in the saved plans list
await panel().getByRole("button", { name: "Confirm & save" }).click();
await panel().locator(".success").waitFor();
await page.locator(".cards article").first().waitFor();
await shot(page, "05-confirm-saved-plan-in-list.png");

// 6. Deadline today -> one-day plan
await selectGoal("TypeScript Sprint");
await generate();
await shot(page, "06-deadline-today-one-day-preview.png");

// 7. Past deadline -> HTTP 400, no model call
await selectGoal("Node.js Streams");
await generate({ expectError: true });
await shot(page, "07-past-deadline-error.png", false);

// 8. Deadline 31 days away -> HTTP 400, no model call
await selectGoal("Data Structures");
await generate({ expectError: true });
await shot(page, "08-over-30-days-error.png", false);

// 9. Goal edited after preview (in a second tab) -> confirm returns 409
await selectGoal("React");
await generate();
const tab2 = await context.newPage();
tab2.on("dialog", (dialog) => dialog.accept());
await tab2.goto(url);
await tab2.getByRole("button", { name: "Goals", exact: true }).click();
const reactCard = tab2.locator(".cards article").filter({ has: tab2.getByRole("heading", { name: "React", exact: true }) });
await reactCard.getByRole("button", { name: "Edit" }).click();
await tab2.getByLabel("Hours per day").fill("2");
await tab2.getByRole("button", { name: "Save changes" }).click();
await tab2.getByText("2 h/day · Beginner").first().waitFor();
await shot(tab2, "09-goal-edited-in-another-tab.png");
await tab2.close();
await page.bringToFront();
await panel().getByRole("button", { name: "Confirm & save" }).click();
await panel().getByText("This goal changed after the preview").waitFor();
await shot(page, "10-stale-preview-409-preview-again.png");

// 10. Fresh preview after the edit -> 5 days x 2 h = 10 h
await generate();
await shot(page, "11-fresh-preview-after-edit-10-hours.png");
await panel().getByRole("button", { name: "Confirm & save" }).click();
await panel().locator(".success").waitFor();
await page.waitForFunction(() => document.querySelectorAll(".cards article").length === 2);
await shot(page, "12-fresh-preview-confirmed-two-plans.png");

await browser.close();
console.log("Screenshots saved to", shots.pathname);
