/**
 * Runs one acceptance suite with the real Gemini model and records HTTP + MongoDB evidence.
 *   npm run acceptance -- main       (server running with FAULT_INJECTION=true)
 *   npm run acceptance -- restart    (after restarting the server)
 *   npm run acceptance -- db-down    (server on 4303 STOPPED: this script starts its own
 *                                     server through a TCP proxy, then closes the proxy)
 * Writes outputs/suites/<suite>.md and rebuilds outputs/acceptance-results.md.
 * Database evidence is read directly from MongoDB (MONGO_URI), never through the API.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import mongoose from "mongoose";
import { buildSuites, SUITE_ORDER, DEFAULT_PORT } from "./cases.js";
import { startProxy } from "./db-outage-proxy.js";
import { Conversation } from "../models/Conversation.js";
import { Message } from "../models/Message.js";

const suiteName = process.argv[2] ?? "main";
if (!SUITE_ORDER.includes(suiteName)) {
  console.error(`Unknown suite "${suiteName}". Use one of: ${SUITE_ORDER.join(", ")}`);
  process.exit(1);
}
const port = process.env.PORT ?? DEFAULT_PORT;
const baseUrl = process.env.BASE_URL ?? `http://localhost:${port}`;
const mongoUri = process.env.MONGO_URI ?? "mongodb://127.0.0.1:27017/w3_tutor_memory";
const delayMs = Number.parseInt(process.env.ACCEPTANCE_DELAY_MS ?? "5000", 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outDir = new URL("../../outputs/", import.meta.url);
const suitesDir = new URL("suites/", outDir);
await mkdir(suitesDir, { recursive: true });

// Conversation IDs: fresh UUIDs for the main run, reused by later suites.
let ids;
if (suiteName === "main") {
  ids = { A: randomUUID(), B: randomUUID(), C: randomUUID() };
  await writeFile(new URL("ids.json", suitesDir), JSON.stringify(ids, null, 2));
} else {
  ids = JSON.parse(await readFile(new URL("ids.json", suitesDir), "utf8"));
}
const suite = buildSuites(ids)[suiteName];
const label = (id) => Object.entries(ids).find(([, v]) => v === id)?.[0] ?? id;

await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });

async function dbEvidence(expectDb) {
  const rows = [];
  let ok = true;
  for (const [id, [convs, msgs]] of Object.entries(expectDb)) {
    const c = await Conversation.countDocuments({ _id: id });
    const m = await Message.countDocuments({ conversationId: id });
    if (c !== convs || m !== msgs) ok = false;
    const meta = await Conversation.findById(id, { title: 1, createdAt: 1, updatedAt: 1 }).lean();
    rows.push({ chat: label(id), conversations: c, messages: m, expected: `${convs}/${msgs}`, meta });
  }
  return { ok, rows };
}

// db-down: own server process connected through a proxy we can cut.
let child;
let proxy;
if (suiteName === "db-down") {
  const proxyPort = 27399;
  proxy = await startProxy({ listenPort: proxyPort });
  const proxiedUri = mongoUri.replace(/\/\/[^/]+\//, `//127.0.0.1:${proxyPort}/`);
  const log = createWriteStream(new URL("server-log.txt", outDir), { flags: "a" });
  log.write(`\n===== db-down suite: server started by run-acceptance.js via proxy 127.0.0.1:${proxyPort} (${new Date().toISOString()}) =====\n`);
  child = spawn(process.execPath, ["index.js"], {
    cwd: new URL("..", import.meta.url).pathname,
    env: { ...process.env, PORT: String(port), MONGO_URI: proxiedUri, MONGO_SERVER_SELECTION_TIMEOUT_MS: "2000" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  for (let i = 0; i < 40; i += 1) {
    try { if ((await fetch(`${baseUrl}/health`)).ok) break; } catch { /* not up yet */ }
    await sleep(250);
  }
}

async function send(testCase) {
  const started = Date.now();
  try {
    const res = await fetch(baseUrl + testCase.path, {
      method: testCase.method,
      headers: { "Content-Type": "application/json", ...(testCase.headers ?? {}) },
      body: testCase.body ? JSON.stringify(testCase.body) : undefined,
    });
    const text = await res.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text }; }
    return { status: res.status, body, history: res.headers.get("x-history-messages"), ms: Date.now() - started };
  } catch (err) {
    return { status: "NETWORK_ERROR", body: { error: err.message }, ms: Date.now() - started };
  }
}

const lines = [];
const summary = [];
let passed = 0;
let lastWasModel = false;

for (const [index, testCase] of suite.cases.entries()) {
  if (testCase.cutDbBefore && proxy) {
    await proxy.close();
    proxy = null;
    console.log("  (TCP proxy closed: the server can no longer reach MongoDB)");
    await sleep(500);
  }
  if (testCase.model && lastWasModel && delayMs > 0) await sleep(delayMs);
  let result = await send(testCase);
  if (testCase.expectStatus === 200 && [429, 502].includes(result.status)) {
    console.log(`  (HTTP ${result.status} - possible rate limit; retrying once in 30 s)`);
    await sleep(30000);
    result = await send(testCase);
  }
  lastWasModel = Boolean(testCase.model);

  const db = testCase.expectDb ? await dbEvidence(testCase.expectDb) : null;
  const content = testCase.contentCheck ? testCase.contentCheck.fn(result.body) : null;
  const ok = result.status === testCase.expectStatus &&
    (testCase.expectHistory === undefined || Number(result.history) === testCase.expectHistory) &&
    (db === null || db.ok) &&
    (content === null || content || testCase.model); // model wording checks are informational only
  if (ok) passed += 1;

  const name = `${index + 1}. ${testCase.name}`;
  const observed = [
    `HTTP ${result.status}`,
    result.history !== null && result.history !== undefined ? `history ${result.history}` : null,
    db ? `DB ${db.rows.map((r) => `${r.chat}: ${r.conversations} conv/${r.messages} msg`).join(", ")}` : null,
    content === null ? null : `${testCase.contentCheck.describe}: ${content ? "yes" : "NO"}`,
  ].filter(Boolean).join("; ");
  summary.push(`| ${name} | ${testCase.expected} | ${observed} | ${ok ? "PASS" : "FAIL"} |`);

  console.log(`\n=== ${name}`);
  console.log(`${testCase.method} ${testCase.path}${testCase.headers ? ` headers=${JSON.stringify(testCase.headers)}` : ""}`);
  console.log(`Expected: ${testCase.expected}`);
  console.log(`Observed: ${observed} ${ok ? "OK" : "MISMATCH"} (${result.ms} ms)`);
  console.log(JSON.stringify(result.body, null, 2));

  lines.push(
    `### ${name}`, ``, `**Expected:** ${testCase.expected}`, ``,
    `**Request:** \`${testCase.method} ${testCase.path}\`${testCase.headers ? ` with \`${JSON.stringify(testCase.headers)}\`` : ""}`,
    ...(testCase.body ? ["```json", JSON.stringify(testCase.body, null, 2), "```"] : []), ``,
    `**Response:** HTTP ${result.status} (expected ${testCase.expectStatus})${result.history !== null && result.history !== undefined ? `, \`X-History-Messages: ${result.history}\`` : ""}, ${result.ms} ms`,
    ...(result.body === null ? ["(no body)"] : ["```json", JSON.stringify(result.body, null, 2), "```"]),
  );
  if (db) {
    lines.push(``, `**MongoDB (read directly):**`, ``, `| Chat | Conversation docs | Message docs | Expected | title / createdAt / updatedAt |`, `| --- | --- | --- | --- | --- |`,
      ...db.rows.map((r) => `| ${r.chat} | ${r.conversations} | ${r.messages} | ${r.expected} | ${r.meta ? `${r.meta.title} / ${r.meta.createdAt.toISOString()} / ${r.meta.updatedAt.toISOString()}` : "-"} |`));
  }
  lines.push(``);
}

// Snapshot of the synthetic records behind A (how history is stored and retrieved).
const snapshot = [`#### Database snapshot after this suite (conversation A)`, ``];
const metaA = await Conversation.findById(ids.A).lean();
snapshot.push("```json", JSON.stringify(metaA, null, 2), "```", ``);
const msgsA = await Message.find({ conversationId: ids.A }).sort({ createdAt: 1, _id: 1 }).lean();
snapshot.push(`| _id | role | createdAt | content (first 80 chars) |`, `| --- | --- | --- | --- |`,
  ...msgsA.map((m) => `| ${m._id} | ${m.role} | ${m.createdAt.toISOString()} | ${m.content.replace(/\s+/g, " ").replace(/\|/g, "\\|").slice(0, 80)} |`), ``);

await mongoose.disconnect();
if (proxy) await proxy.close();
if (child) { child.kill(); await new Promise((r) => child.once("exit", r)); }

console.log(`\n${passed}/${suite.cases.length} cases passed (status, history count and DB counts).`);
const header = [`## ${suite.title}`, ``, `Run at ${new Date().toISOString()} against \`${baseUrl}\`. A = \`${ids.A}\`, B = \`${ids.B}\`, C = \`${ids.C}\`.`, ``,
  `| Case | Expected | Observed | Result |`, `| --- | --- | --- | --- |`, ...summary, ``,
  `${passed}/${suite.cases.length} cases passed (HTTP status, \`X-History-Messages\`, MongoDB counts). Model-wording checks are shown but informational.`, ``];
await writeFile(new URL(`${suiteName}.md`, suitesDir), [...header, ...lines, ...snapshot].join("\n"));

const present = new Set(await readdir(suitesDir));
const parts = ["# Acceptance results - Week 3 / 03 Persistent conversation memory", "",
  "Real Gemini model, local MongoDB database `w3_tutor_memory`, synthetic data. `X-History-Messages` = number of stored messages the server loaded from MongoDB and placed between the system prompt and the current prompt. The matching `[trace]` lines are in `server-log.txt`.", ""];
for (const name of SUITE_ORDER) if (present.has(`${name}.md`)) parts.push(await readFile(new URL(`${name}.md`, suitesDir), "utf8"), "");
await writeFile(new URL("acceptance-results.md", outDir), parts.join("\n"));
console.log(`Saved outputs/suites/${suiteName}.md and outputs/acceptance-results.md`);
process.exitCode = passed === suite.cases.length ? 0 : 1;
