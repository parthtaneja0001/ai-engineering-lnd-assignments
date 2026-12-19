/**
 * Runs every acceptance step against the RUNNING server (real Gemini model),
 * prints results and writes outputs/acceptance-results.md with request, expected
 * behaviour, response, status and MongoDB evidence.
 *
 * Usage: npm start (in one terminal), then: npm run acceptance
 * The provider-failure step starts a SECOND server on FAULT_PORT with
 * GEMINI_MODEL=nonexistent-model (same DB), sends one request, then stops it.
 * Set SKIP_FAULT=1 to skip that step.
 */
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import mongoose from "mongoose";
import { loadConfig } from "../config/env.js";
import { STEPS, DEFAULT_PORT, FAULT_PORT, dbHelpers } from "./cases.js";

const config = loadConfig();
const baseUrl = process.env.BASE_URL ?? `http://localhost:${process.env.PORT ?? DEFAULT_PORT}`;
const faultPort = Number(process.env.FAULT_PORT ?? FAULT_PORT);
const delayMs = Number.parseInt(process.env.ACCEPTANCE_DELAY_MS ?? "6000", 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outDir = new URL("../../outputs/", import.meta.url);

async function http(method, path, body, base = baseUrl) {
  const started = Date.now();
  try {
    const res = await fetch(base + path, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => ({ error: "Non-JSON response" })), ms: Date.now() - started };
  } catch (err) {
    return { status: "NETWORK_ERROR", body: { error: `Could not reach ${base}: ${err.message}` }, ms: Date.now() - started };
  }
}

async function startFaultServer() {
  await mkdir(outDir, { recursive: true });
  const log = createWriteStream(new URL("server-fault-log.txt", outDir));
  const child = spawn(process.execPath, ["index.js"], {
    cwd: new URL("..", import.meta.url).pathname,
    env: { ...process.env, PORT: String(faultPort), GEMINI_MODEL: "nonexistent-model" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  const base = `http://localhost:${faultPort}`;
  for (let i = 0; i < 40; i += 1) {
    await sleep(250);
    if ((await http("GET", "/api/health", undefined, base)).status === 200) return { child, base };
  }
  child.kill();
  throw new Error("Fault server did not start");
}

const dbx = dbHelpers();
await mongoose.connect(config.mongoUri);

const ctx = {};
const lines = [
  "# Acceptance results — AI Project Submission Review Dashboard",
  "",
  `Server: \`${baseUrl}\` · model: \`${config.geminiModel}\` · database: \`${mongoose.connection.name}\``,
  `Run at: ${new Date().toISOString()}`,
  "",
  "Each step lists the spec acceptance row it evidences, the request, the expected behaviour, the HTTP response, automated content/DB checks and (where relevant) sanitized MongoDB documents read directly from the database.",
  "",
];
const summary = [];
let statusOk = 0;
let lastWasModel = false;

for (const [i, step] of STEPS.entries()) {
  if (step.fault && process.env.SKIP_FAULT) continue;
  if (step.setup) await step.setup(ctx, http, dbx);
  if (step.model && lastWasModel && delayMs > 0) await sleep(delayMs);

  let fault;
  if (step.fault) fault = await startFaultServer();
  const req = step.request(ctx);
  let res = await http(req.method, req.path, req.body, fault?.base);
  // Free-tier rate limits: retry a model-backed request once after 30 s.
  if (step.model && step.expectStatus !== res.status && (res.status === 502 || res.status === 429)) {
    console.log(`  (got ${res.status}; retrying once in 30 s)`);
    await sleep(30000);
    res = await http(req.method, req.path, req.body, fault?.base);
  }
  if (fault) fault.child.kill();
  lastWasModel = !!step.model;

  const ok = res.status === step.expectStatus;
  if (ok) statusOk += 1;
  let checks = [];
  let evidence;
  if (ok && step.after) ({ checks = [], evidence } = (await step.after(res, ctx, dbx)) ?? {});
  const checksOk = checks.every(([, pass]) => pass);

  const title = `${i + 1}. ${step.name}`;
  const shownBody = step.summarize && Array.isArray(res.body) ? step.summarize(res.body, ctx) : res.body;
  console.log(`\n=== ${title}`);
  console.log(`Row: ${step.row}`);
  console.log(`Expected: ${step.expected}`);
  console.log(`${req.method} ${req.path} -> HTTP ${res.status} (expected ${step.expectStatus}) ${ok ? "OK" : "MISMATCH"} in ${res.ms} ms`);
  console.log(JSON.stringify(shownBody, null, 2));
  for (const [label, pass] of checks) console.log(`  [${pass ? "PASS" : "FAIL"}] ${label}`);
  if (evidence) console.log("DB evidence:", JSON.stringify(evidence, null, 2));

  lines.push(`## ${title}`, "", `**Acceptance row:** ${step.row}`, "", `**Expected behaviour:** ${step.expected}`, "",
    `**Request:** \`${req.method} ${req.path}\`${step.fault ? ` (fault-injection server on port ${faultPort}, \`GEMINI_MODEL=nonexistent-model\`)` : ""}`);
  const loggedBody = step.bodyForLog ? step.bodyForLog(ctx) : req.body;
  if (loggedBody !== undefined) lines.push("```json", JSON.stringify(loggedBody, null, 2), "```");
  lines.push("", `**Response:** HTTP ${res.status} (expected ${step.expectStatus}) — ${ok ? "OK" : "MISMATCH"}, ${res.ms} ms`);
  if (res.body?.draftFeedback) {
    const { draftFeedback, ...rest } = res.body;
    lines.push("```json", JSON.stringify(rest, null, 2), "```", "", "draftFeedback (full model output):", "```text", draftFeedback, "```");
  } else {
    lines.push("```json", JSON.stringify(shownBody, null, 2), "```");
  }
  if (checks.length) {
    lines.push("", "**Checks:**", "", ...checks.map(([label, pass]) => `- ${pass ? "PASS" : "FAIL"} — ${label}`));
  }
  if (evidence) lines.push("", "**MongoDB evidence:**", "```json", JSON.stringify(evidence, null, 2), "```");
  lines.push("");
  summary.push(`| ${i + 1} | ${step.row} | ${step.name} | ${step.expectStatus} | ${res.status} | ${ok && checksOk ? "PASS" : "FAIL"}${checks.length ? ` (${checks.filter(([, p]) => p).length}/${checks.length} checks)` : ""} |`);
}

// Final sanitized dump of the documents created by this run.
const ids = [ctx.complete, ctx.summaryOnly, ctx.injection].filter(Boolean).map((id) => new mongoose.Types.ObjectId(id));
const subs = await mongoose.connection.db.collection("submissions").find({ _id: { $in: ids } }).toArray();
const reviews = await mongoose.connection.db.collection("reviews").find({ submissionId: { $in: ids } }).sort({ createdAt: 1 }).toArray();
const finalState = {
  submissions: subs.map((s) => ({ _id: String(s._id), projectName: s.projectName, status: s.status, hasCode: !!s.codeExcerpt })),
  reviews: reviews.map(dbx.reviewEvidence),
};
console.log("\nFinal DB state for this run:", JSON.stringify(finalState, null, 2));
await mongoose.disconnect();

const passed = summary.filter((l) => l.includes("PASS")).length;
console.log(`\n${statusOk}/${summary.length} requests returned the expected HTTP status; ${passed}/${summary.length} steps passed all checks.`);
lines.splice(7, 0, "## Summary", "", "| # | Acceptance row | Step | Expected | Actual | Result |", "| --- | --- | --- | --- | --- | --- |", ...summary, "",
  `${statusOk}/${summary.length} expected HTTP statuses; ${passed}/${summary.length} steps passed all automated checks. Content checks are heuristics; read the full draft text below.`, "");
lines.push("## Final MongoDB state for this run (sanitized)", "", "```json", JSON.stringify(finalState, null, 2), "```", "");
await mkdir(outDir, { recursive: true });
await writeFile(new URL("acceptance-results.md", outDir), lines.join("\n"));
console.log("Saved outputs/acceptance-results.md");
