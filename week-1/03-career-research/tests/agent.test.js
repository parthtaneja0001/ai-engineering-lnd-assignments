import { test } from "node:test";
import assert from "node:assert/strict";
import { tool } from "langchain";
import * as z from "zod";
import { ScriptedChatModel, callTools, finalAnswer } from "./helpers/scripted-model.js";
import {
  createCareerAgent,
  createCareerAnalyzer,
  createChatModel,
  createSearchTool,
  SEARCH_FAILURE_NOTICE,
} from "../src/agent.js";
import { removeUnretrievedUrls, extractFinalText, EmptyAgentAnswerError } from "../src/agent-utils.js";
import { buildProfileMessage } from "../src/prompt.js";

const profile = {
  targetRole: "Backend Developer",
  currentSkills: ["JavaScript", "Node.js"],
  experienceLevel: "Fresher",
  location: "India",
  weeksAvailable: 4,
};

const RESULTS = {
  query: "backend developer fresher india",
  results: [
    { title: "Backend Developer Jobs - Naukri", url: "https://www.naukri.com/backend-developer-jobs", content: "Node.js, SQL, REST APIs, Docker" },
    { title: "Backend roadmap", url: "https://roadmap.sh/backend", content: "Databases, APIs, caching" },
  ],
};

/** Fake search tool with the same name and input shape as TavilySearch. */
function fakeSearch(response, log = []) {
  return tool(
    async ({ query }) => {
      log.push(query);
      return response;
    },
    {
      name: "tavily_search",
      description: "Search the web",
      schema: z.object({ query: z.string() }),
    }
  );
}

test("real Tavily and Gemini objects construct and the tool is named tavily_search", () => {
  const search = createSearchTool({ apiKey: "test-key" });
  assert.equal(search.name, "tavily_search");
  const llm = createChatModel({ apiKey: "test-key", model: "gemini-2.5-flash" });
  assert.equal(typeof llm.invoke, "function");
});

test("agent searches, answer keeps retrieved URLs and the tool actually runs", async () => {
  const queries = [];
  const model = new ScriptedChatModel([
    callTools({ name: "tavily_search", args: { query: "backend developer fresher India 2026" } }),
    finalAnswer("## 1. Current market requirements (from search)\n- SQL (https://www.naukri.com/backend-developer-jobs)\n## 6. Sources\n- https://roadmap.sh/backend"),
  ]);
  const agent = createCareerAgent({ llm: model, searchTool: fakeSearch(RESULTS, queries) });
  const analyze = createCareerAnalyzer({ agent });
  const text = await analyze(profile);
  assert.deepEqual(queries, ["backend developer fresher India 2026"]);
  assert.match(text, /https:\/\/www\.naukri\.com\/backend-developer-jobs/);
  assert.ok(!text.includes("Search disclosure"));
  assert.ok(!text.includes("tool_call"));
});

test("fabricated URLs are removed and real sources appended", async () => {
  const model = new ScriptedChatModel([
    callTools({ name: "tavily_search", args: { query: "q" } }),
    finalAnswer("Requirements per https://fake-jobs.example.com/12345 report."),
  ]);
  const agent = createCareerAgent({ llm: model, searchTool: fakeSearch(RESULTS) });
  const text = await createCareerAnalyzer({ agent })(profile);
  assert.ok(!text.includes("fake-jobs.example.com"));
  assert.match(text, /^Requirements per report\./);
  assert.match(text, /Sources retrieved through search:\n- Backend Developer Jobs - Naukri: https:\/\/www\.naukri\.com/);
});

test("search failure produces a clear disclosure and no links", async () => {
  const model = new ScriptedChatModel([
    callTools({ name: "tavily_search", args: { query: "q" } }),
    finalAnswer("Search failed. General plan... see https://made-up.example.org"),
  ]);
  const agent = createCareerAgent({ llm: model, searchTool: fakeSearch({ error: "Unauthorized: invalid API key" }) });
  const text = await createCareerAnalyzer({ agent })(profile);
  assert.ok(text.startsWith(SEARCH_FAILURE_NOTICE));
  assert.ok(!text.includes("made-up.example.org"));
});

test("agent that skips search is retried once with a reminder", async () => {
  const queries = [];
  const model = new ScriptedChatModel([
    finalAnswer("Here is a roadmap without research."),
    callTools({ name: "tavily_search", args: { query: "retry query" } }),
    finalAnswer("Grounded answer https://roadmap.sh/backend"),
  ]);
  const agent = createCareerAgent({ llm: model, searchTool: fakeSearch(RESULTS, queries) });
  const text = await createCareerAnalyzer({ agent })(profile);
  assert.deepEqual(queries, ["retry query"]);
  assert.equal(text, "Grounded answer https://roadmap.sh/backend");
  const retryInput = model.seen[1].at(-1).content;
  assert.match(retryInput, /must call the tavily_search tool/);
});

test("final text extraction rejects empty or tool-call endings", () => {
  assert.throws(() => extractFinalText([finalAnswer("  ")]), EmptyAgentAnswerError);
  assert.throws(() => extractFinalText([callTools({ name: "x", args: {} })]), EmptyAgentAnswerError);
  assert.equal(extractFinalText([finalAnswer(" done ")]), "done");
});

test("URL guard tolerates trailing punctuation on real links", () => {
  const { text, removed } = removeUnretrievedUrls("See https://roadmap.sh/backend.", RESULTS.results);
  assert.equal(removed.length, 0);
  assert.equal(text, "See https://roadmap.sh/backend.");
});

test("profile message handles an empty skills list and custom weeks", () => {
  const msg = buildProfileMessage({ ...profile, currentSkills: [], weeksAvailable: 8 });
  assert.match(msg, /none listed \(complete beginner/);
  assert.match(msg, /8-week roadmap/);
});
