/**
 * Drives the real UI in the locally installed Google Chrome (playwright-core, no
 * browser download), saves screenshots to ../screenshots/ and records every /api
 * request the page makes (the "Network tab") to ../outputs/ui-network-log.md.
 *
 * Needs: server on 4302 started with FAULT_INJECTION=true, Vite dev server on 5312.
 * The 502 step adds the classroom-only x-fault-inject header to one request via
 * page.route, so the server really returns 502.
 */
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";

const url = process.env.UI_URL ?? "http://localhost:5312";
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
  try { body = req.postDataJSON(); } catch { /* no body */ }
  network.push({
    method: req.method(),
    path: new URL(req.url()).pathname,
    conversationId: body?.conversationId ?? new URL(req.url()).pathname.split("/").pop(),
    prompt: body?.prompt ?? "",
    status: res.status(),
    history: res.headers()["x-history-messages"] ?? "",
    injected: req.headers()["x-fault-inject"] ?? "",
  });
});

const checks = [];
const check = (description, ok) => { checks.push({ description, ok }); console.log(`${ok ? "PASS" : "FAIL"} ${description}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => page.screenshot({ path: new URL(name, shots).pathname });
const activeId = async () => (await page.getByTestId("active-id").textContent()).replace("conversationId: ", "").trim();
const assistantCount = () => page.locator(".bubble.assistant").count();

async function send(text) {
  const before = await assistantCount();
  await page.getByLabel("Message").fill(text);
  await page.getByRole("button", { name: "Send" }).click();
  return before;
}
async function waitForReply(before) {
  await page.waitForFunction((n) => document.querySelectorAll(".bubble.assistant").length > n || document.querySelector(".error"), before, { timeout: 90000 });
  await page.waitForSelector("button[type=submit]:not([disabled])");
}
async function sendAndWait(text) {
  const before = await send(text);
  await waitForReply(before);
  await sleep(5000); // free-tier rate limit spacing
}

await page.goto(url);
const idA = await activeId();
await shot("01-initial-new-chat.png");

await page.getByRole("button", { name: "Send" }).click();
check("Empty input shows a validation message and sends nothing", (await page.locator(".error").textContent()).includes("Type a question") && network.length === 0);
await shot("02-empty-input-error.png");

await sendAndWait("My preferred language is JavaScript.");
await sendAndWait("Which programming language did I say I prefer? One sentence.");
await shot("03-chat-a-two-messages.png");

await page.getByRole("button", { name: "+ New chat" }).click();
const idB = await activeId();
check("New chat B has a new ID and a blank transcript", idB !== idA && (await page.locator(".bubble").count()) === 0);
await shot("04-new-chat-b-blank.png");

const beforeB = await send("In my other chat I told you my preferred language. Which one was it?");
const chatAButton = page.locator(`.chat-item[title="${idA}"]`);
check("While loading: Send, New chat and the other chat are disabled",
  (await page.getByRole("button", { name: "Sending…" }).isDisabled()) &&
  (await page.getByRole("button", { name: "+ New chat" }).isDisabled()) &&
  (await chatAButton.isDisabled()));
await shot("05-pending-switch-blocked.png");
await chatAButton.click({ force: true }).catch(() => {});
check("Forced click on chat A during loading did not switch chats", (await activeId()) === idB);
await waitForReply(beforeB);
await sleep(5000);
await shot("06-chat-b-reply-without-a-history.png");

await chatAButton.click();
check("Switching back to A restores A's 4-message transcript", (await activeId()) === idA && (await page.locator(".bubble").count()) === 4);
await shot("07-switch-back-to-a.png");
await sendAndWait("Show a tiny closure example in my preferred language.");
await shot("08-chat-a-follow-up.png");

// One request with the fault-injection header -> real 502 from the server.
await page.route("**/api/tutor/chat", (route) => route.continue({ headers: { ...route.request().headers(), "x-fault-inject": "provider-error" } }), { times: 1 });
const beforeFail = await send("This request will fail on purpose.");
await waitForReply(beforeFail);
check("502: error visible, no new assistant bubble, question returned to the input",
  (await page.locator(".error").isVisible()) && (await assistantCount()) === beforeFail &&
  (await page.getByLabel("Message").inputValue()) === "This request will fail on purpose.");
await shot("09-backend-502-error.png");
await page.getByLabel("Message").fill("");

await page.locator(`.chat-item[title="${idB}"]`).click();
await page.getByRole("button", { name: "Delete chat" }).click();
await page.waitForFunction((id) => !document.querySelector(`.chat-item[title="${id}"]`), idB);
check("Delete chat (bonus) removed B locally and called DELETE for B's ID",
  network.some((n) => n.method === "DELETE" && n.conversationId === idB && n.status === 204));
await shot("10-after-delete-chat-b.png");

await page.reload();
const idAfter = await activeId();
check("Refresh: local chat list is gone (one fresh empty chat with a new ID)",
  (await page.locator(".chat-item").count()) === 1 && ![idA, idB].includes(idAfter) && (await page.locator(".bubble").count()) === 0);
await shot("11-after-refresh.png");

await browser.close();

const posts = network.filter((n) => n.method === "POST");
check("Every request from chat A carried the same UUID", posts.filter((n) => n.prompt && n.conversationId === idA).length === 4);
check("Chat B's request got no earlier messages from the server (history 0)", posts.find((n) => n.conversationId === idB)?.history === "0");

const md = [
  "# Browser network log (Week 3 / 02)",
  "",
  `Captured with playwright-core + local Google Chrome on ${new Date().toISOString()}. Chat A = \`${idA}\`, chat B = \`${idB}\`.`,
  "",
  "| # | Request | conversationId | Prompt | Status | X-History-Messages |",
  "| --- | --- | --- | --- | --- | --- |",
  ...network.map((n, i) => `| ${i + 1} | \`${n.method} ${n.path}\`${n.injected ? ` (x-fault-inject: ${n.injected})` : ""} | \`${n.conversationId}\` | ${n.prompt.replace(/\|/g, "\\|")} | ${n.status} | ${n.history} |`),
  "",
  "## Checks",
  "",
  ...checks.map((c) => `- ${c.ok ? "PASS" : "FAIL"}: ${c.description}`),
  "",
];
await writeFile(new URL("ui-network-log.md", outputs), md.join("\n"));
console.log(`${checks.filter((c) => c.ok).length}/${checks.length} checks passed. Saved screenshots/ and outputs/ui-network-log.md`);
process.exitCode = checks.every((c) => c.ok) ? 0 : 1;
