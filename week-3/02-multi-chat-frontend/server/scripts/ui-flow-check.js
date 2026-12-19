/**
 * Replays the exact request sequence the React UI makes (same endpoint, same body
 * shape, IDs from crypto.randomUUID() created once per chat) against the RUNNING
 * stack and checks the conversation IDs and the history the server used.
 *
 *   BASE_URL defaults to the Vite dev server (http://localhost:5312), so requests
 *   also go through the same /api proxy as the browser. Start the server with
 *   FAULT_INJECTION=true to include the 502 step.
 *
 * Writes outputs/ui-flow-results.md.
 */
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.BASE_URL ?? "http://localhost:5312";
const delayMs = Number.parseInt(process.env.ACCEPTANCE_DELAY_MS ?? "5000", 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rows = [];
let failures = 0;

async function call(step, method, path, body, headers = {}, { model = false } = {}) {
  if (model && rows.some((r) => r.model)) await sleep(delayMs);
  let res = await fetch(base + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body && JSON.stringify(body) });
  if (model && !headers["x-fault-inject"] && [429, 502].includes(res.status)) {
    console.log("  (rate limit? retrying once in 30 s)");
    await sleep(30000);
    res = await fetch(base + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body && JSON.stringify(body) });
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  const row = { step, method, path, body, status: res.status, history: res.headers.get("x-history-messages"), data, model };
  rows.push(row);
  console.log(`${step}: ${method} ${path} -> ${res.status}${row.history !== null ? ` (history ${row.history})` : ""}`);
  return row;
}

function check(description, ok) {
  if (!ok) failures += 1;
  rows.push({ check: description, ok });
  console.log(`  ${ok ? "PASS" : "FAIL"} ${description}`);
}

const chatA = randomUUID(); // New chat A (lazy initializer in the UI)
const chatB = randomUUID(); // New Chat button

const a1 = await call("A1 first message", "POST", "/api/tutor/chat", { conversationId: chatA, prompt: "My preferred language is JavaScript." }, {}, { model: true });
const a2 = await call("A2 second message", "POST", "/api/tutor/chat", { conversationId: chatA, prompt: "Which programming language did I say I prefer? One sentence." }, {}, { model: true });
check("A1 and A2 sent the same UUID and got it back", a1.body.conversationId === chatA && a2.body.conversationId === chatA && a1.data?.conversationId === chatA && a2.data?.conversationId === chatA);
check("A2 used A's history (2 earlier messages) and recalls JavaScript", a2.history === "2" && /javascript/i.test(a2.data?.response ?? ""));

check("New chat B has a different UUID", chatB !== chatA);
const b1 = await call("B1 question about A", "POST", "/api/tutor/chat", { conversationId: chatB, prompt: "In my other chat I told you my preferred language. Which one was it?" }, {}, { model: true });
check("B1 was sent with B's UUID and the server supplied NO earlier messages", b1.body.conversationId === chatB && b1.history === "0");
check("B1 reply does not claim JavaScript", !/javascript is|prefer javascript|was javascript/i.test(b1.data?.response ?? ""));

const a3 = await call("A3 after switching back", "POST", "/api/tutor/chat", { conversationId: chatA, prompt: "Show a tiny closure example in my preferred language." }, {}, { model: true });
check("Follow-up after switching back uses A's UUID and A's 4 earlier messages", a3.body.conversationId === chatA && a3.history === "4");

const f = await call("A4 provider failure (x-fault-inject)", "POST", "/api/tutor/chat", { conversationId: chatA, prompt: "This one fails." }, { "x-fault-inject": "provider-error" });
check("Backend 502 returns only an error (no response field)", f.status === 502 && f.data?.error && !("response" in (f.data ?? {})));

const del = await call("Delete chat B (bonus)", "DELETE", `/api/tutor/conversations/${chatB}`);
const b2 = await call("B2 after server delete", "POST", "/api/tutor/chat", { conversationId: chatB, prompt: "Did I ask you anything before?" }, {}, { model: true });
check("DELETE returned 204 and B restarted with empty server history", del.status === 204 && b2.history === "0");

const bad = await call("Invalid ID", "POST", "/api/tutor/chat", { conversationId: "not a uuid!", prompt: "hi" });
const empty = await call("Empty prompt", "POST", "/api/tutor/chat", { conversationId: chatA, prompt: "  " });
check("Invalid ID / empty prompt -> 400", bad.status === 400 && empty.status === 400);

const md = [
  "# UI request-sequence check (Week 3 / 02)",
  "",
  `Run at ${new Date().toISOString()} against \`${base}\` (Vite proxy -> server). Chat A = \`${chatA}\`, chat B = \`${chatB}\`.`,
  "",
  "| Step | Request | Status | X-History-Messages | Response (first 120 chars) |",
  "| --- | --- | --- | --- | --- |",
  ...rows.filter((r) => r.step).map((r) =>
    `| ${r.step} | \`${r.method} ${r.path}\` ${r.body ? `\`${JSON.stringify(r.body).replace(/\|/g, "\\|")}\`` : ""} | ${r.status} | ${r.history ?? ""} | ${String(r.data?.response ?? r.data?.error ?? "").replace(/\s+/g, " ").replace(/\|/g, "\\|").slice(0, 120)} |`),
  "",
  "## Checks",
  "",
  ...rows.filter((r) => r.check).map((r) => `- ${r.ok ? "PASS" : "FAIL"}: ${r.check}`),
  "",
];
await mkdir(new URL("../../outputs/", import.meta.url), { recursive: true });
await writeFile(new URL("../../outputs/ui-flow-results.md", import.meta.url), md.join("\n"));
console.log(`\n${failures === 0 ? "All checks passed" : `${failures} check(s) failed`}. Saved outputs/ui-flow-results.md`);
process.exitCode = failures ? 1 : 0;
