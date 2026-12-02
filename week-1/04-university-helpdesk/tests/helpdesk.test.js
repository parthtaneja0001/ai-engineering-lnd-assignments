import { test } from "node:test";
import assert from "node:assert/strict";
import { getUniversityInformation } from "../src/lookup.js";
import { universityInformationTool } from "../src/tools.js";
import { createHelpdesk, createHelpdeskAgent, createChatModel, SYSTEM_PROMPT } from "../src/agent.js";
import { universityInformation } from "../src/data.js";
import { createApp } from "../src/app.js";
import { ScriptedChatModel, callTools, finalAnswer } from "./helpers/scripted-model.js";

test("lookup matches exact, case/space variants and paraphrases", () => {
  assert.deepEqual(getUniversityInformation("fees"), {
    found: true,
    topic: "fees",
    information: "The semester fee payment deadline is December 5.",
  });
  assert.equal(getUniversityInformation("  LIBRARY ").topic, "library");
  assert.equal(getUniversityInformation("End-Term Exams").topic, "examination");
  assert.equal(getUniversityInformation("exam").topic, "examination");
  assert.equal(getUniversityInformation("late submission").topic, "assignments");
  assert.equal(getUniversityInformation("library opening hours").topic, "library");
  assert.equal(getUniversityInformation("Merit Scholarships").topic, "scholarship");
});

test("lookup returns not-found for unknown topics", () => {
  for (const topic of ["hostel wifi password", "canteen", "", "exam fees"]) {
    const result = getUniversityInformation(topic);
    assert.equal(result.found, false, topic);
    assert.ok(Array.isArray(result.availableTopics));
  }
});

test("tool validates input with Zod and returns JSON", async () => {
  const output = JSON.parse(await universityInformationTool.invoke({ topic: "attendance" }));
  assert.equal(output.information, "Students must maintain a minimum attendance of 75%.");
  await assert.rejects(universityInformationTool.invoke({ topic: 42 }));
  await assert.rejects(universityInformationTool.invoke({}));
  assert.equal(universityInformationTool.name, "get_university_information");
});

test("system prompt names topics but does not leak the policies", () => {
  for (const { information } of universityInformation) {
    assert.ok(!SYSTEM_PROMPT.includes(information));
  }
  assert.ok(!SYSTEM_PROMPT.includes("75%"));
  assert.ok(!SYSTEM_PROMPT.includes("December"));
});

test("agent executes the tool for each topic and returns only final text", async () => {
  const model = new ScriptedChatModel([
    callTools(
      { name: "get_university_information", args: { topic: "examination" } },
      { name: "get_university_information", args: { topic: "fees" } }
    ),
    (messages) => {
      const toolOutputs = messages.filter((m) => m.type === "tool").map((m) => JSON.parse(m.content));
      assert.equal(toolOutputs.length, 2);
      assert.ok(toolOutputs.every((o) => o.found));
      return finalAnswer("Exams begin December 15 and fees are due December 5.");
    },
  ]);
  const ask = createHelpdesk({ agent: createHelpdeskAgent({ llm: model }) });
  const answer = await ask("When are exams and fees due?");
  assert.equal(answer, "Exams begin December 15 and fees are due December 5.");
});

test("Gemini model constructs with config", () => {
  const llm = createChatModel({ apiKey: "k", model: "gemini-2.5-flash" });
  assert.equal(typeof llm.bindTools, "function");
});

async function startApp(ask) {
  const server = createApp({ ask }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  const post = async (body) => {
    const res = await fetch(`http://localhost:${port}/helpdesk/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  return { post, close: () => server.close() };
}

test("HTTP: 200 / 400 / 502 behaviour", async () => {
  let calls = 0;
  const app = await startApp(async (prompt) => {
    calls += 1;
    if (prompt === "fail") throw new Error("upstream");
    return "answer";
  });
  assert.deepEqual((await app.post({ prompt: "Hi" })).body, { response: "answer" });
  for (const bad of [{}, { prompt: "" }, { prompt: "   " }, { prompt: 5 }, { prompt: "x".repeat(1001) }, "{oops"]) {
    assert.equal((await app.post(bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal(calls, 1);
  assert.equal((await app.post({ prompt: "fail" })).status, 502);
  app.close();
});
