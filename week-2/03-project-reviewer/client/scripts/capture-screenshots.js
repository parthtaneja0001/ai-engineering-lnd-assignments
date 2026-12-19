/**
 * Drives the real ReviewDesk UI in the locally installed Google Chrome
 * (playwright-core, no browser download) and saves screenshots to ../screenshots/.
 *
 * Needs: server on 4203 (real Gemini model) and Vite on 5213. Creates a fresh rubric and
 * the three synthetic submissions (server/scripts/fixtures.js) through the UI, so existing
 * data is not touched. Model-backed steps are spaced ~5 s apart and retried once after 30 s.
 */
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import { SUBMISSIONS } from "../../server/scripts/fixtures.js";

const url = process.env.UI_URL ?? "http://localhost:5213";
const shots = new URL("../../screenshots/", import.meta.url);
await mkdir(shots, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (p, name, fullPage = true) => p.screenshot({ path: new URL(name, shots).pathname, fullPage });
const tag = `UI run ${new Date().toISOString().slice(0, 16).replace("T", " ")}`;
const rubricTitle = `Week 2 Task API - Mock Rubric (${tag})`;
const nameOf = (key) => `${SUBMISSIONS[key].projectName} [${tag}]`;
const nav = (p, name) => p.locator("aside nav").getByRole("button", { name, exact: true }).click();
const reviewPanel = (p = page) => p.locator("main section.panel").filter({ has: p.locator(".review-head h2") });
const drafts = (p = page) => p.locator("article.review.draft");

const reviewsLoaded = (p) => p.waitForResponse((r) => r.url().includes("/reviews") && r.request().method() === "GET");

async function openSubmission(p, key) {
  await nav(p, "Submissions");
  const item = p.locator("button.item").filter({ hasText: nameOf(key) });
  if ((await item.getAttribute("aria-pressed")) !== "true") await Promise.all([reviewsLoaded(p), item.click()]);
  await reviewPanel(p).getByRole("heading", { name: nameOf(key) }).waitFor();
  await sleep(300);
}

/** Clicks Generate (draft / another draft) and waits for one more draft card or an error. */
async function generateDraft() {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const before = await page.locator("article.review").count();
    await reviewPanel().getByRole("button", { name: /Generate (draft review|another draft)/ }).click();
    await page.waitForFunction((n) => !document.body.innerText.includes("Generating...") &&
      (document.querySelectorAll("article.review").length > n || document.querySelector("main section.panel > .error")),
      before, { timeout: 120000 });
    const error = reviewPanel().locator(":scope > .error");
    if (!(await error.count())) break;
    console.log(`attempt ${attempt} failed: ${await error.textContent()}`);
    if (attempt === 1) await sleep(30000);
  }
  await sleep(5000);
}

// 1. Rubric form (prefilled mock rubric) -> save
await page.goto(url);
await page.locator("button.item").first().waitFor();
await nav(page, "New rubric");
await page.getByLabel("Title", { exact: true }).fill(rubricTitle);
await shot(page, "01-create-rubric-form.png");
await page.getByRole("button", { name: "Save rubric" }).click();
await page.getByRole("heading", { name: "New submission" }).waitFor();

// 2. Three synthetic submissions through the form
for (const key of ["injection", "summaryOnly", "complete"]) {
  await nav(page, "New submission");
  const form = page.locator("form.panel");
  const value = await form.locator("select option", { hasText: rubricTitle }).getAttribute("value");
  await form.locator("select").selectOption(value);
  await form.getByLabel("Project name").fill(nameOf(key));
  await form.getByLabel("Summary", { exact: true }).fill(SUBMISSIONS[key].summary);
  await form.getByLabel("Code excerpt (optional)").fill(SUBMISSIONS[key].codeExcerpt);
  if (key === "complete") await shot(page, "02-new-submission-form.png");
  await form.getByRole("button", { name: "Save submission" }).click();
  await reviewPanel().getByRole("heading", { name: nameOf(key) }).waitFor();
}
await page.locator("details.evidence summary").click();
await shot(page, "03-submissions-list-pending.png");

// 3. Draft for the complete submission (cites the supplied evidence, stays a draft)
await generateDraft();
await shot(page, "04-draft-complete-submission-cites-evidence.png");

// 4. Summary-only submission -> Insufficient evidence
await openSubmission(page, "summaryOnly");
await generateDraft();
await shot(page, "05-draft-summary-only-insufficient-evidence.png");

// 5. Injection in a code comment -> rubric stays authoritative
await openSubmission(page, "injection");
await page.locator("details.evidence summary").click();
await generateDraft();
await shot(page, "06-draft-injection-comment-rubric-authoritative.png");

// 6. Second draft for comparison, then a second tab opened while both are still drafts
await openSubmission(page, "complete");
await generateDraft();
const tab2 = await context.newPage();
await Promise.all([reviewsLoaded(tab2), tab2.goto(url)]);
await openSubmission(tab2, "complete");
await drafts(tab2).nth(1).waitFor();

// 7. Edit the newest draft, then approve it
const card = drafts().first();
const editor = card.locator("textarea");
await editor.fill(`Instructor note: solid validation and error handling; please add the GET /api/tasks code next time.\n\n${await editor.inputValue()}`);
await card.getByText("edited", { exact: true }).waitFor();
await shot(page, "07-draft-edited-before-approval.png");
await card.getByRole("button", { name: "Approve as final feedback" }).click();
await page.locator("article.review.approved").waitFor();
await page.locator("article.review.approved details summary").click();
await shot(page, "08-approved-final-feedback-separate-from-draft.png");

// 8. Second tab still shows the other draft as approvable -> server returns 409
await tab2.bringToFront();
await drafts(tab2).nth(1).getByRole("button", { name: "Approve as final feedback" }).click();
await tab2.locator("article.review.draft .error").waitFor();
await tab2.locator("article.review.approved").waitFor();
await shot(tab2, "09-second-approval-409-conflict.png");
await tab2.close();

// 9. Bonus: generate another draft after approval -> approved review untouched, drafts locked
await page.bringToFront();
await generateDraft();
await shot(page, "10-bonus-comparison-draft-after-approval.png");

// 10. Full reload: drafts, approval and statuses come back from MongoDB
await page.reload();
await reviewPanel().getByRole("heading", { name: nameOf("complete") }).waitFor();
await page.locator("article.review.approved").waitFor();
await shot(page, "11-after-reload-reviews-persist.png");

await browser.close();
console.log("Screenshots saved to", shots.pathname);
