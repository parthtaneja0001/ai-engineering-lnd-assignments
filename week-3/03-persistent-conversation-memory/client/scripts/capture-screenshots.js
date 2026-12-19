/**
 * Drives the real UI in the locally installed Google Chrome (playwright-core),
 * proving chats reopen after a browser refresh via the GET history routes.
 * Saves ../screenshots/*.png and ../outputs/ui-network-log.md.
 * Needs: server on 4303 (MongoDB) and Vite dev server on 5313.
 */
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";

const url = process.env.UI_URL ?? "http://localhost:5313";
const shots = new URL("../../screenshots/", import.meta.url);
const outputs = new URL("../../outputs/", import.meta.url);
await mkdir(shots, { recursive: true });
await mkdir(outputs, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 820 } });
page.on("dialog", (dialog) => dialog.accept());

const network = [];
page.on("response", async (res) => {
  const req = res.request();
  if (!req.url().includes("/api/")) return;
  let body = null;
  try { body = req.postDataJSON(); } catch { /* none */ }
  let summary = "";
  if (req.method() === "GET") {
    const data = await res.json().catch(() => null);
    summary = Array.isArray(data) ? `${data.length} conversations` : data?.messages ? `${data.messages.length} messages` : "";
  }
  network.push({ method: req.method(), path: new URL(req.url()).pathname, conversationId: body?.conversationId ?? "", prompt: body?.prompt ?? "", status: res.status(), history: res.headers()["x-history-messages"] ?? "", summary });
});

const checks = [];
const check = (d, ok) => { checks.push({ d, ok }); console.log(`${ok ? "PASS" : "FAIL"} ${d}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => page.screenshot({ path: new URL(name, shots).pathname });
const activeId = async () => (await page.getByTestId("active-id").textContent()).replace("conversationId: ", "").trim();
async function sendAndWait(text) {
  const before = await page.locator(".bubble.assistant").count();
  await page.getByLabel("Message").fill(text);
  await page.getByRole("button", { name: "Send" }).click();
  await page.waitForFunction((n) => document.querySelectorAll(".bubble.assistant").length > n || document.querySelector("main .error"), before, { timeout: 90000 });
  await page.waitForSelector("button[type=submit]:not([disabled])");
  await sleep(5000);
}

await page.goto(url);
await page.waitForFunction(() => !document.querySelector(".list-status"));
await shot("01-initial-saved-chats-listed.png");
const savedBefore = await page.locator(".chat-item").count();

const id = await activeId();
await sendAndWait("UI demo: my preferred language is TypeScript.");
await sendAndWait("Which language did I say I prefer? One sentence.");
await shot("02-new-chat-two-turns.png");

await page.reload();
await page.waitForFunction(() => !document.querySelector(".list-status"));
const item = page.locator(`.chat-item[title="${id}"]`);
check("After refresh the chat is listed again (from GET /api/conversations)", (await item.count()) === 1 && (await page.locator(".chat-item").count()) === savedBefore + 1);
await shot("03-after-refresh-chat-listed.png");

await item.click();
await page.waitForFunction(() => document.querySelectorAll(".bubble").length === 4);
check("Selecting it loads the stored transcript (4 messages) and reuses the same ID", (await activeId()) === id);
await shot("04-reopened-transcript-from-db.png");

await sendAndWait("Give a one-line example in that language.");
const last = network.filter((n) => n.method === "POST").at(-1);
check("Follow-up after refresh uses the same ID and the server loaded 4 earlier messages", last.conversationId === id && last.history === "4");
await shot("05-follow-up-after-refresh.png");

await page.getByRole("button", { name: "Delete chat" }).click();
await page.waitForFunction((cid) => !document.querySelector(`.chat-item[title="${cid}"]`), id);
await page.reload();
await page.waitForFunction(() => !document.querySelector(".list-status"));
check("Delete chat (bonus) removed it from MongoDB: gone after another refresh", (await page.locator(`.chat-item[title="${id}"]`).count()) === 0);
await shot("06-after-delete-and-refresh.png");
await browser.close();

const md = [
  "# Browser network log (Week 3 / 03)", "",
  `Captured with playwright-core + local Google Chrome on ${new Date().toISOString()}. UI chat ID = \`${id}\`.`, "",
  "| # | Request | conversationId | Prompt | Status | X-History-Messages | Result |", "| --- | --- | --- | --- | --- | --- | --- |",
  ...network.map((n, i) => `| ${i + 1} | \`${n.method} ${n.path}\` | ${n.conversationId ? `\`${n.conversationId}\`` : ""} | ${n.prompt} | ${n.status} | ${n.history} | ${n.summary} |`),
  "", "## Checks", "", ...checks.map((c) => `- ${c.ok ? "PASS" : "FAIL"}: ${c.d}`), "",
];
await writeFile(new URL("ui-network-log.md", outputs), md.join("\n"));
console.log(`${checks.filter((c) => c.ok).length}/${checks.length} checks passed.`);
process.exitCode = checks.every((c) => c.ok) ? 0 : 1;
