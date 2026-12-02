import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

const valid = {
  targetRole: "Backend Developer",
  currentSkills: ["JavaScript", "Node.js", "Express", "MongoDB", "node.js"],
  experienceLevel: "Fresher",
  location: "India",
};

async function startApp(analyze) {
  const server = createApp({ analyze }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  const post = async (body) => {
    const res = await fetch(`http://localhost:${port}/career/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  return { post, close: () => server.close() };
}

test("valid profile returns 200; skills deduplicated; weeks default to 4", async () => {
  let received;
  const app = await startApp(async (p) => {
    received = p;
    return "analysis";
  });
  const { status, body } = await app.post(valid);
  app.close();
  assert.equal(status, 200);
  assert.deepEqual(body, { response: "analysis" });
  assert.deepEqual(received.currentSkills, ["JavaScript", "Node.js", "Express", "MongoDB"]);
  assert.equal(received.weeksAvailable, 4);
});

test("empty skills array is allowed", async () => {
  const app = await startApp(async () => "ok");
  const { status } = await app.post({ ...valid, currentSkills: [] });
  app.close();
  assert.equal(status, 200);
});

test("invalid profiles return 400 without running the agent", async () => {
  let calls = 0;
  const app = await startApp(async () => {
    calls += 1;
    return "x";
  });
  const bad = [
    { ...valid, targetRole: undefined },
    { ...valid, targetRole: "  " },
    { ...valid, location: 5 },
    { ...valid, experienceLevel: null },
    { ...valid, currentSkills: "Node.js" },
    { ...valid, currentSkills: ["Node.js", 3] },
    { ...valid, currentSkills: ["Node.js", " "] },
    { ...valid, currentSkills: undefined },
    { ...valid, weeksAvailable: 0 },
    { ...valid, weeksAvailable: 2.5 },
    { ...valid, weeksAvailable: "8" },
    "[]",
  ];
  for (const body of bad) {
    const res = await app.post(body);
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  app.close();
  assert.equal(calls, 0);
});

test("agent failure returns 502", async () => {
  const app = await startApp(async () => {
    throw new Error("Gemini 503");
  });
  const { status, body } = await app.post(valid);
  app.close();
  assert.equal(status, 502);
  assert.ok(!body.error.includes("Gemini 503"));
});

test("bonus weeksAvailable is passed through", async () => {
  let received;
  const app = await startApp(async (p) => {
    received = p;
    return "ok";
  });
  await app.post({ ...valid, weeksAvailable: 8 });
  app.close();
  assert.equal(received.weeksAvailable, 8);
});
