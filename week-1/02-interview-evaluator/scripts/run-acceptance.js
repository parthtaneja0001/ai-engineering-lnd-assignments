/**
 * Sends every acceptance-test request to the running server, prints the
 * results and saves them to outputs/acceptance-results.md (for screenshots).
 *
 * Usage: start the server (npm start), then in another terminal: npm run acceptance
 */
import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import { CASES, ENDPOINT, DEFAULT_PORT } from "./cases.js";

const baseUrl = process.env.BASE_URL ?? `http://localhost:${process.env.PORT ?? DEFAULT_PORT}`;
const url = `${baseUrl}${ENDPOINT}`;
const lines = [`# Acceptance results`, ``, `Endpoint: \`POST ${ENDPOINT}\``, `Run at: ${new Date().toISOString()}`, ``];
let passed = 0;

// Pause between model-backed requests to stay under free-tier per-minute rate limits.
const delayMs = Number.parseInt(process.env.ACCEPTANCE_DELAY_MS ?? "6000", 10);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

for (const [index, testCase] of CASES.entries()) {
  if (index > 0 && testCase.expectStatus === 200 && delayMs > 0) await sleep(delayMs);
  const started = Date.now();
  let status;
  let body;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof testCase.body === "string" ? testCase.body : JSON.stringify(testCase.body),
    });
    status = res.status;
    body = await res.json().catch(() => ({ error: "Non-JSON response" }));
  } catch (err) {
    status = "NETWORK_ERROR";
    body = { error: `Could not reach ${url}. Is the server running? (${err.message})` };
  }
  const ms = Date.now() - started;
  const statusOk = status === testCase.expectStatus;
  if (statusOk) passed += 1;

  const header = `${index + 1}. ${testCase.name}`;
  console.log(`\n=== ${header}`);
  console.log(`Expected: ${testCase.expected}`);
  console.log(`HTTP ${status} (expected ${testCase.expectStatus}) ${statusOk ? "OK" : "MISMATCH"} in ${ms} ms`);
  console.log(JSON.stringify(body, null, 2));

  lines.push(
    `## ${header}`,
    ``,
    `**Expected behaviour:** ${testCase.expected}`,
    ``,
    `**Request**`,
    "```json",
    typeof testCase.body === "string" ? testCase.body : JSON.stringify(testCase.body, null, 2),
    "```",
    ``,
    `**Response:** HTTP ${status} (expected ${testCase.expectStatus}), ${ms} ms`,
    "```json",
    JSON.stringify(body, null, 2),
    "```",
    ``
  );
}

console.log(`\n${passed}/${CASES.length} requests returned the expected HTTP status.`);
console.log("Check each response text against its expected behaviour above.");
lines.push(`---`, ``, `${passed}/${CASES.length} requests returned the expected HTTP status.`);

await mkdir(new URL("../outputs/", import.meta.url), { recursive: true });
await writeFile(new URL("../outputs/acceptance-results.md", import.meta.url), lines.join("\n"));
console.log("Saved outputs/acceptance-results.md");
