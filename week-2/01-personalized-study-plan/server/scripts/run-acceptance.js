/**
 * Runs the acceptance scenarios against the RUNNING server (real Gemini model),
 * re-seeding synthetic data first and printing StudyPlan counts before/after
 * every request as MongoDB evidence.
 *
 *   npm start                                  # terminal 1
 *   npm run acceptance                         # terminal 2 -> outputs/acceptance-results.md
 *
 * Failure phases (restart the server with a fault first):
 *   PLANNER_FAULT=empty npm start              then  npm run acceptance -- --phase=empty-output
 *   GEMINI_MODEL=nonexistent-model npm start   then  npm run acceptance -- --phase=provider-failure
 */
import "dotenv/config";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { PHASES, DEFAULT_PORT } from "./cases.js";
import { seed } from "./seed.js";
import StudyPlan from "../models/StudyPlan.js";
import { User } from "../models/User.js";

const phaseName = process.argv.find((a) => a.startsWith("--phase="))?.split("=")[1] ?? "main";
const phase = PHASES[phaseName];
if (!phase) throw new Error(`Unknown phase ${phaseName}. Use one of: ${Object.keys(PHASES).join(", ")}`);

const baseUrl = process.env.BASE_URL ?? `http://localhost:${process.env.PORT ?? DEFAULT_PORT}`;
const delayMs = Number.parseInt(process.env.ACCEPTANCE_DELAY_MS ?? "5000", 10);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const outFile = phaseName === "main" ? "acceptance-results.md" : `acceptance-results-${phaseName}.md`;

await mongoose.connect(process.env.MONGO_URI);
await Promise.all([User.init(), StudyPlan.init()]);
const { user, goals } = await seed();
const ctx = { goals, previews: {}, saved: {} };
const jar = {};

const countPlans = () => StudyPlan.countDocuments({ owner: user._id });

async function http(who, method, path, body) {
  const res = await fetch(`${baseUrl}/api${path}`, {
    method,
    headers: { "Content-Type": "application/json", "X-StudyPilot": "1", Cookie: jar[who] ?? "" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.headers.has("set-cookie")) jar[who] = res.headers.get("set-cookie").split(";")[0];
  const data = res.status === 204 ? null : await res.json().catch(() => ({ error: "Non-JSON response" }));
  return { status: res.status, data, headers: res.headers };
}

// Shorten long strings in printed requests (e.g. the 50,001-character draft).
const shorten = (value) =>
  JSON.stringify(value, (k, v) => (typeof v === "string" && v.length > 400 ? `${v.slice(0, 120)}… [${v.length} chars]` : v), 2);

const lines = [
  `# Acceptance results — ${phase.title}`,
  ``,
  `Server: ${baseUrl} · Phase: \`${phaseName}\` · Run at: ${new Date().toISOString()}`,
  `Seeded user: ${user.email} · Goals: ${Object.entries(goals).map(([k, g]) => `${k}=${g.subject} (deadline ${g.deadline.toISOString().slice(0, 10)}, ${g.hoursPerDay} h/day)`).join("; ")}`,
  ``,
  `"StudyPlan count" is \`StudyPlan.countDocuments({ owner: <seeded user> })\` read directly from MongoDB before and after each request.`,
  ``,
];
const summary = [];
let passed = 0;
let modelSteps = 0;

for (const [index, step] of phase.steps.entries()) {
  const who = step.who ?? "learner";
  if (who === "outsider" && !jar.outsider) {
    const outsider = { email: `outsider-${randomUUID().slice(0, 8)}@studypilot.example`, password: "synthetic-pass-2026" };
    const r = await http("outsider", "POST", "/auth/signup", outsider);
    console.log(`(signed up second synthetic account ${outsider.email}: HTTP ${r.status})`);
  }
  if (step.model && modelSteps++ > 0 && delayMs > 0) await sleep(delayMs);
  const path = typeof step.path === "function" ? step.path(ctx) : step.path;
  const body = step.body?.(ctx);
  const before = await countPlans();
  const started = Date.now();
  let res;
  try {
    res = await http(who, step.method, path, body);
    // Free-tier rate limiting: retry a model-backed request once after 30 s.
    if (step.model && phaseName === "main" && (res.status === 502 || res.status === 429)) {
      console.log("Model request failed (possibly rate limited); retrying once in 30 s...");
      await sleep(30000);
      res = await http(who, step.method, path, body);
    }
  } catch (err) {
    res = { status: "NETWORK_ERROR", data: { error: `Could not reach ${baseUrl}. Is the server running? (${err.message})` }, headers: new Headers() };
  }
  const ms = Date.now() - started;
  const after = await countPlans();
  ctx.delta = after - before;
  const problems = res.status === step.expectStatus ? (step.verify?.(res, ctx) ?? []) : [`HTTP ${res.status}, expected ${step.expectStatus}`];
  if (res.status === step.expectStatus && step.after) step.after(res, ctx);
  const ok = problems.length === 0;
  if (ok) passed += 1;

  let evidence = "";
  if (ok && step.dbEvidence) {
    const doc = await StudyPlan.findById(step.dbEvidence(ctx)).lean();
    evidence = JSON.stringify({
      _id: doc._id, owner: doc.owner, goalId: doc.goalId, title: doc.title, source: doc.source,
      previewId: doc.previewId, generatedPlanLength: doc.generatedPlan.length,
      generatedPlanStart: doc.generatedPlan.slice(0, 160) + "…", tasks: doc.tasks, createdAt: doc.createdAt,
    }, null, 2);
  }

  const header = `${index + 1}. ${step.name}`;
  const verdict = ok ? "PASS" : `FAIL (${problems.join("; ")})`;
  const replay = res.headers?.get?.("idempotent-replay") ? ` · Idempotent-Replay: ${res.headers.get("idempotent-replay")}` : "";
  console.log(`\n=== ${header}`);
  console.log(`Expected: ${step.expected}`);
  console.log(`${step.method} /api${path} -> HTTP ${res.status} (expected ${step.expectStatus}) in ${ms} ms${replay}`);
  console.log(`StudyPlan count: ${before} -> ${after}   ${verdict}`);
  // Print the generated plan in full (as text) so its time allocations can be checked by hand.
  const plan = typeof res.data?.generatedPlan === "string" ? res.data.generatedPlan : null;
  const shown = plan ? { ...res.data, generatedPlan: `<${plan.length} chars, shown below>` } : res.data;
  const daySections = plan ? (plan.match(/^\s*Day \d+/gim) ?? []).length : 0;
  const bc = res.data?.budgetCheck;
  const planNote = plan && res.data.days
    ? `Day sections in plan text: ${daySections} (server days: ${res.data.days}). ` +
      (bc ? `Code budget check: ${bc.ok ? "OK" : "PROBLEMS"} — minutes per day [${bc.dayMinutes.join(", ")}]${bc.problems.length ? `; ${bc.problems.join(" ")}` : ""}` : "")
    : "";
  console.log(shorten(shown));
  if (plan) console.log(`${planNote}\n--- generatedPlan ---\n${plan}\n---------------------`);
  if (evidence) console.log(`MongoDB document:\n${evidence}`);

  lines.push(
    `## ${header}`,
    ``,
    `**Acceptance row:** ${step.row}  `,
    `**Expected behaviour:** ${step.expected}`,
    ``,
    `**Request:** \`${step.method} /api${path}\``,
    ...(body === undefined ? [] : ["```json", shorten(body), "```"]),
    ``,
    `**Response:** HTTP ${res.status} (expected ${step.expectStatus}), ${ms} ms${replay}  `,
    `**StudyPlan count (MongoDB):** ${before} → ${after}  `,
    `**Result:** ${verdict}`,
    "```json",
    shorten(shown),
    "```",
    ...(plan ? [``, ...(planNote ? [`${planNote}  `] : []), `**generatedPlan:**`, "```text", plan, "```"] : []),
    ...(evidence ? [``, `**Saved MongoDB document (sanitized):**`, "```json", evidence, "```"] : []),
    ``,
  );
  summary.push(`| ${index + 1} | ${step.name} | ${step.expectStatus} | ${res.status} | ${before} → ${after} | ${ok ? "PASS" : "FAIL"} |`);
}

const total = phase.steps.length;
console.log(`\n${passed}/${total} steps passed (status + deterministic checks). Final StudyPlan count: ${await countPlans()}`);
lines.splice(7, 0, `## Summary`, ``, `| # | Step | Expected | Actual | StudyPlan count | Result |`, `| --- | --- | --- | --- | --- | --- |`, ...summary, ``, `**${passed}/${total} steps passed.** Plan text is model output: check time allocations manually; wording is not graded.`, ``);

await mkdir(new URL("../../outputs/", import.meta.url), { recursive: true });
await writeFile(new URL(`../../outputs/${outFile}`, import.meta.url), lines.join("\n"));
console.log(`Saved outputs/${outFile}`);
await mongoose.disconnect();
