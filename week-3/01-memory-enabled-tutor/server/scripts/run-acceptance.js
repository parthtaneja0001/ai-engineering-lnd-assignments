/**
 * Runs one acceptance suite against the RUNNING server with the real Gemini model.
 *   npm run acceptance -- <suite>        (suites: stateless | array | map | restart | bad-model)
 * Each run writes outputs/suites/<suite>.md and rebuilds outputs/acceptance-results.md
 * from every suite file present.
 */
import "dotenv/config";
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { SUITES, SUITE_ORDER, DEFAULT_PORT } from "./cases.js";

const suiteName = process.argv[2] ?? "map";
const suite = SUITES[suiteName];
if (!suite) {
  console.error(`Unknown suite "${suiteName}". Use one of: ${SUITE_ORDER.join(", ")}`);
  process.exit(1);
}
const baseUrl = process.env.BASE_URL ?? `http://localhost:${process.env.PORT ?? DEFAULT_PORT}`;
const delayMs = Number.parseInt(process.env.ACCEPTANCE_DELAY_MS ?? "5000", 10);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const outDir = new URL("../../outputs/", import.meta.url);

async function send(testCase) {
  const started = Date.now();
  try {
    const res = await fetch(baseUrl + testCase.path, {
      method: testCase.method,
      headers: { "Content-Type": "application/json", ...(testCase.headers ?? {}) },
      body: testCase.rawBody ?? (testCase.body ? JSON.stringify(testCase.body) : undefined),
    });
    const text = await res.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text }; }
    return {
      status: res.status,
      body,
      history: res.headers.get("x-history-messages"),
      mode: res.headers.get("x-memory-mode"),
      ms: Date.now() - started,
    };
  } catch (err) {
    return { status: "NETWORK_ERROR", body: { error: `Could not reach ${baseUrl}: ${err.message}` }, ms: Date.now() - started };
  }
}

const lines = [`## ${suite.title}`, ``, `Run at: ${new Date().toISOString()} against \`${baseUrl}\``, ``];
const summary = [];
let passed = 0;
let lastWasModel = false;

for (const [index, testCase] of suite.cases.entries()) {
  if (testCase.model && lastWasModel && delayMs > 0) await sleep(delayMs);
  let result = await send(testCase);
  if (testCase.expectStatus === 200 && [429, 502].includes(result.status) && !testCase.noRetry) {
    console.log(`  (HTTP ${result.status} - possible rate limit; retrying once in 30 s)`);
    await sleep(30000);
    result = await send(testCase);
  }
  lastWasModel = Boolean(testCase.model);

  const statusOk = result.status === testCase.expectStatus;
  const historyOk = testCase.expectHistory === undefined || Number(result.history) === testCase.expectHistory;
  const content = testCase.contentCheck ? testCase.contentCheck.fn(result.body) : null;
  const ok = statusOk && historyOk;
  if (ok) passed += 1;

  const label = `${index + 1}. ${testCase.name}`;
  const observed =
    `HTTP ${result.status}` +
    (result.history !== null && result.history !== undefined ? `, history ${result.history}` : "") +
    (content === null ? "" : `, content check (${testCase.contentCheck.describe}): ${content ? "yes" : "NO"}`);
  summary.push(`| ${label} | ${testCase.expected} | ${observed} | ${ok ? "PASS" : "FAIL"} |`);

  console.log(`\n=== ${label}`);
  console.log(`${testCase.method} ${testCase.path}${testCase.headers ? ` headers=${JSON.stringify(testCase.headers)}` : ""}`);
  console.log(`Expected: ${testCase.expected}`);
  console.log(`Observed: ${observed} (expected HTTP ${testCase.expectStatus}${testCase.expectHistory !== undefined ? `, history ${testCase.expectHistory}` : ""}) ${ok ? "OK" : "MISMATCH"} in ${result.ms} ms`);
  console.log(JSON.stringify(result.body, null, 2));

  const requestShown = testCase.rawBody ?? (testCase.body ? JSON.stringify(testCase.body, null, 2).replace(/x{200,}/, (m) => `x…(${m.length} chars)`) : "");
  lines.push(
    `### ${label}`,
    ``,
    `**Expected:** ${testCase.expected}`,
    ``,
    `**Request:** \`${testCase.method} ${testCase.path}\`${testCase.headers ? ` with headers \`${JSON.stringify(testCase.headers)}\`` : ""}`,
    ...(requestShown ? ["```json", requestShown, "```"] : []),
    ``,
    `**Response:** HTTP ${result.status} (expected ${testCase.expectStatus})` +
      (result.history !== null && result.history !== undefined ? `, \`X-History-Messages: ${result.history}\`` : "") +
      (result.mode ? `, \`X-Memory-Mode: ${result.mode}\`` : "") +
      `, ${result.ms} ms` +
      (content === null ? "" : ` - content check (${testCase.contentCheck.describe}): **${content ? "yes" : "no"}**`),
    ...(result.body === null ? ["(no body)"] : ["```json", JSON.stringify(result.body, null, 2), "```"]),
    ``
  );
}

console.log(`\n${passed}/${suite.cases.length} cases matched the expected status (and history count where checked).`);
lines.splice(4, 0, `| Case | Expected | Observed | Result |`, `| --- | --- | --- | --- |`, ...summary, ``,
  `${passed}/${suite.cases.length} cases matched the expected HTTP status and history count. Content checks are informational (model wording varies).`, ``);

await mkdir(new URL("suites/", outDir), { recursive: true });
await writeFile(new URL(`suites/${suiteName}.md`, outDir), lines.join("\n"));

// Rebuild the combined report from every suite file present.
const present = new Set(await readdir(new URL("suites/", outDir)));
const parts = [
  "# Acceptance results - Week 3 / 01 Memory-enabled tutor",
  "",
  "Real Gemini model, synthetic data. `X-History-Messages` = number of earlier messages the server put between the system prompt and the current prompt. See `server-log.txt` for the matching `[trace]` of every model input.",
  "",
];
for (const name of SUITE_ORDER) {
  if (present.has(`${name}.md`)) parts.push(await readFile(new URL(`suites/${name}.md`, outDir), "utf8"), "");
}
await writeFile(new URL("acceptance-results.md", outDir), parts.join("\n"));
console.log(`Saved outputs/suites/${suiteName}.md and outputs/acceptance-results.md`);
