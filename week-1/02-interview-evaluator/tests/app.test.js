import { test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage } from "@langchain/core/messages";
import { createApp } from "../src/app.js";
import {
  createEvaluator,
  extractText,
  validateEvaluationText,
  InvalidModelOutputError,
} from "../src/evaluator.js";
import { buildEvaluationInput } from "../src/prompt.js";

const GOOD_OUTPUT = `Score: 4/10
Verdict: Partially correct
Strengths: You identified nested functions.
Missing concepts: Lexical scope and retained access to variables.
Misconceptions: None
Improved answer: A closure is a function that retains access to its lexical environment.
Follow-up: Explain a practical use case of closures.`;

const valid = {
  topic: "JavaScript",
  difficulty: "beginner",
  question: "What is a closure in JavaScript?",
  candidateAnswer: "A closure is when a function is inside another function.",
};

async function startApp(evaluate) {
  const server = createApp({ evaluate }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  const post = async (body) => {
    const res = await fetch(`http://localhost:${port}/interview/evaluate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  return { post, close: () => server.close() };
}

/** Minimal fake LLM exposing invoke(), returning queued AI messages. */
function fakeLlm(...outputs) {
  const calls = [];
  return {
    calls,
    invoke: async (messages) => {
      calls.push(messages.map((m) => m.content));
      return outputs.shift();
    },
  };
}

test("valid request returns 200 with the response string", async () => {
  const app = await startApp(async () => GOOD_OUTPUT);
  const { status, body } = await app.post(valid);
  app.close();
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(body), ["response"]);
  assert.match(body.response, /^Score: 4\/10/);
});

test("invalid input returns 400 without calling the model", async () => {
  let calls = 0;
  const app = await startApp(async () => {
    calls += 1;
    return GOOD_OUTPUT;
  });
  const bad = [
    { ...valid, candidateAnswer: "" },
    { ...valid, candidateAnswer: "   \n " },
    { ...valid, topic: undefined },
    { ...valid, difficulty: 3 },
    { ...valid, question: null },
    { ...valid, referenceAnswer: "  " },
    { ...valid, referenceAnswer: 12 },
    "not-an-object",
  ];
  for (const body of bad) {
    const res = await app.post(body);
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  const malformed = await app.post("{bad json");
  assert.equal(malformed.status, 400);
  app.close();
  assert.equal(calls, 0);
});

test("upstream errors return 502", async () => {
  const app = await startApp(async () => {
    throw new Error("quota exceeded");
  });
  const { status } = await app.post(valid);
  app.close();
  assert.equal(status, 502);
});

test("evaluator calls llm.invoke with separated system and human messages", async () => {
  const llm = fakeLlm(new AIMessage(GOOD_OUTPUT));
  const evaluate = createEvaluator(llm);
  const text = await evaluate(valid);
  assert.equal(text, GOOD_OUTPUT);
  assert.equal(llm.calls.length, 1);
  const [system, human] = llm.calls[0];
  assert.match(system, /Scoring rubric/);
  assert.ok(!system.includes(valid.candidateAnswer));
  assert.ok(human.includes(valid.candidateAnswer));
});

test("evaluator retries once on bad format, then fails", async () => {
  const fixed = createEvaluator(fakeLlm(new AIMessage("Great answer!"), new AIMessage(GOOD_OUTPUT)));
  assert.equal(await fixed(valid), GOOD_OUTPUT);

  const broken = createEvaluator(fakeLlm(new AIMessage("Great answer!"), new AIMessage("")));
  await assert.rejects(broken(valid), InvalidModelOutputError);
});

test("score outside 0-10 is rejected; markdown bold is cleaned", () => {
  assert.throws(() => validateEvaluationText(GOOD_OUTPUT.replace("4/10", "11/10")), InvalidModelOutputError);
  assert.throws(() => validateEvaluationText(GOOD_OUTPUT.replace("4/10", "9/10")), /does not match verdict/);
  assert.throws(() => validateEvaluationText(GOOD_OUTPUT.replace("Partially correct", "Great")), /Unknown verdict/);
  const bold = GOOD_OUTPUT.replace("Score:", "**Score:**").replace("Verdict:", "**Verdict:**");
  assert.equal(validateEvaluationText(bold), GOOD_OUTPUT.replace("Score:", "Score:"));
});

test("extractText handles string and content-block messages", () => {
  assert.equal(extractText(new AIMessage("  hi  ")), "hi");
  assert.equal(
    extractText(new AIMessage({ content: [{ type: "text", text: "a" }, { type: "text", text: "b" }] })),
    "ab"
  );
  assert.equal(extractText(undefined), "");
});

test("reference answer is kept separate from candidate text", () => {
  const input = buildEvaluationInput({ ...valid, referenceAnswer: "REF TEXT" });
  const candidateBlock = input.slice(input.indexOf("<candidate_answer>"), input.indexOf("</candidate_answer>"));
  assert.ok(!candidateBlock.includes("REF TEXT"));
  assert.match(input, /<reference_answer>[\s\S]*REF TEXT[\s\S]*<\/reference_answer>/);
  assert.ok(!buildEvaluationInput(valid).includes("<reference_answer>"));
});
